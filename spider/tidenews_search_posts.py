#!/usr/bin/env python3
from __future__ import annotations

import argparse
import hashlib
import json
import re
import socket
import sys
import time
import uuid
from html import unescape
from http.cookiejar import CookieJar
from typing import Any
from urllib.error import HTTPError
from urllib.parse import parse_qsl, quote, urlencode, urlsplit, urlunsplit
from urllib.request import HTTPCookieProcessor, ProxyHandler, Request, build_opener


CLIENTAPI_URL = "https://tidenews.com.cn/clientapi/clientapi"
DETAIL_SOURCE_PARAM = "1"
SEARCH_PAGE_URL = "https://tidenews.com.cn/search.html?keyword={query}"
CLIENTAPI_SEARCH_PATH = "/api/article/search"
CLIENTAPI_SECRET = "opj!89#%$kddd"
CLIENTAPI_SESSION_ID = "111111111111111111111111"
USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/147.0.0.0 Safari/537.36"
)
SOURCE_LABEL = "潮新闻"
SOURCE_NAME = "tidenews"
DEFAULT_PAGE_SIZE = 9
DEFAULT_HTTP_TIMEOUT = 20
DEFAULT_IMPORT_TIMEOUT = 600
OG_IMAGE_PATTERN = re.compile(
    r'<meta[^>]+(?:name|property)="og:image"[^>]+content="(?P<url>[^"]+)"',
    re.IGNORECASE,
)
NEXT_DATA_PATTERN = re.compile(
    r'<script id="__NEXT_DATA__" type="application/json">(?P<payload>.*?)</script>',
    re.DOTALL,
)


def build_opener_with_cookies():
    cookie_jar = CookieJar()
    return build_opener(ProxyHandler({}), HTTPCookieProcessor(cookie_jar))


def request_text(
    opener,
    url: str,
    params: dict[str, str] | None = None,
    extra_headers: dict[str, str] | None = None,
    method: str = "GET",
    body: bytes | None = None,
    timeout: int = DEFAULT_HTTP_TIMEOUT,
) -> str:
    if params:
        query = urlencode(params)
        url = f"{url}?{query}"

    headers = {
        "User-Agent": USER_AGENT,
        "Accept": "text/html,application/json,*/*;q=0.8",
        "Referer": "https://tidenews.com.cn/",
    }
    if extra_headers:
        headers.update(extra_headers)

    req = Request(url, headers=headers, data=body, method=method)
    try:
        with opener.open(req, timeout=timeout) as resp:
            return resp.read().decode("utf-8", errors="replace")
    except HTTPError as exc:
        return exc.read().decode("utf-8", errors="replace")


def request_json(
    opener,
    url: str,
    params: dict[str, str] | None = None,
    extra_headers: dict[str, str] | None = None,
    method: str = "GET",
    body: bytes | None = None,
    timeout: int = DEFAULT_HTTP_TIMEOUT,
) -> dict[str, Any]:
    return json.loads(
        request_text(
            opener,
            url,
            params=params,
            extra_headers=extra_headers,
            method=method,
            body=body,
            timeout=timeout,
        )
    )


def normalize_url(value: str | None) -> str | None:
    if not value:
        return None
    if value.startswith("//"):
        return f"https:{value}"
    return value


def build_external_id(post: dict[str, Any]) -> str | None:
    post_uuid = post.get("uuid")
    if isinstance(post_uuid, str) and post_uuid.strip():
        return post_uuid.strip()

    post_id = post.get("id")
    if post_id is not None:
        return str(post_id)

    return None


def build_clientapi_headers(api_path: str, referer: str) -> dict[str, str]:
    request_id = str(uuid.uuid4())
    timestamp = str(int(time.time() * 1000))
    signature = hashlib.sha256(
        f"{api_path}||{CLIENTAPI_SESSION_ID}||{request_id}||{timestamp}||{CLIENTAPI_SECRET}".encode("utf-8")
    ).hexdigest()

    return {
        "User-Agent": USER_AGENT,
        "Accept": "application/json, text/plain, */*",
        "Content-Type": "application/json",
        "Referer": referer,
        "X-SESSION-ID": CLIENTAPI_SESSION_ID,
        "X-REQUEST-ID": request_id,
        "X-SIGNATURE": signature,
        "X-TIMESTAMP": timestamp,
        "X-XSOURCE": "PC",
    }


def request_clientapi_json(
    opener,
    api_path: str,
    data: dict[str, Any],
    referer: str,
    timeout: int = DEFAULT_HTTP_TIMEOUT,
) -> dict[str, Any]:
    body = json.dumps(
        {
            "method": "get",
            "url": api_path,
            "data": data,
        },
        ensure_ascii=False,
    ).encode("utf-8")

    return request_json(
        opener,
        CLIENTAPI_URL,
        extra_headers=build_clientapi_headers(api_path, referer),
        method="POST",
        body=body,
        timeout=timeout,
    )


def fetch_search_page(
    opener,
    query: str,
    offset: int,
    page_size: int,
    sort_by: int,
    timeout: int = DEFAULT_HTTP_TIMEOUT,
) -> dict[str, Any]:
    payload = {
        "keyword": query,
        "from": offset,
        "check_token": "",
        "search_type": 1,
        "sort_by": sort_by,
        "size": page_size,
    }
    if offset > 0:
        payload["time_stamp"] = int(time.time() * 1000)

    response = request_clientapi_json(
        opener,
        CLIENTAPI_SEARCH_PATH,
        payload,
        referer=SEARCH_PAGE_URL.format(query=quote(query)),
        timeout=timeout,
    )

    if response.get("code") != 0:
        raise RuntimeError(f"unexpected Tide News search API result: {response!r}")

    data = response.get("data") or {}
    if not isinstance(data, dict):
        raise RuntimeError(f"unexpected Tide News search API payload: {response!r}")
    return data


def collect_search_posts(
    opener,
    query: str,
    page_start: int,
    max_pages: int,
    limit: int | None,
    page_size: int,
    sort_by: int,
    timeout: int = DEFAULT_HTTP_TIMEOUT,
) -> list[dict[str, Any]]:
    collected: list[dict[str, Any]] = []
    seen_external_ids: set[str] = set()

    for page in range(page_start, page_start + max_pages):
        offset = (page - 1) * page_size
        payload = fetch_search_page(
            opener,
            query=query,
            offset=offset,
            page_size=page_size,
            sort_by=sort_by,
            timeout=timeout,
        )
        posts = payload.get("article_list") or []
        if not posts:
            break

        for post in posts:
            external_id = build_external_id(post)
            if not external_id or external_id in seen_external_ids:
                continue
            seen_external_ids.add(external_id)
            collected.append(post)
            if limit is not None and len(collected) >= limit:
                return collected

        if not payload.get("has_more") or len(posts) < page_size:
            break

    return collected


def with_detail_source_param(url: str) -> str:
    parts = urlsplit(url)
    query_items = dict(parse_qsl(parts.query, keep_blank_values=True))
    query_items.setdefault("source", DETAIL_SOURCE_PARAM)
    return urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(query_items), parts.fragment))


def parse_next_data(html: str) -> dict[str, Any]:
    match = NEXT_DATA_PATTERN.search(html)
    if not match:
        raise RuntimeError("__NEXT_DATA__ not found in detail HTML")
    return json.loads(match.group("payload"))


def extract_post_from_detail(html: str) -> dict[str, Any]:
    next_data = parse_next_data(html)
    page_props = ((next_data.get("props") or {}).get("pageProps") or {})
    article = page_props.get("article") or {}
    if not article:
        raise RuntimeError("article payload not found in detail page")

    if not extract_cover_image({}, article, html):
        image_match = OG_IMAGE_PATTERN.search(html)
        if image_match:
            article["og_image"] = image_match.group("url")

    return article


def extract_cover_image(search_post: dict[str, Any], article: dict[str, Any], html: str | None = None) -> str | None:
    candidates: list[str | None] = []
    candidates.extend(article.get("custom_list_pics") or [])
    candidates.extend(article.get("list_pics") or [])
    candidates.extend(search_post.get("custom_list_pics") or [])
    candidates.extend(search_post.get("list_pics") or [])
    candidates.extend(
        [
            article.get("card_url"),
            article.get("article_pic"),
            article.get("image_url"),
            article.get("og_image"),
        ]
    )

    if html:
        image_match = OG_IMAGE_PATTERN.search(html)
        if image_match:
            candidates.append(image_match.group("url"))

    for item in candidates:
        normalized = normalize_url(item)
        if normalized:
            return normalized
    return None


def extract_title(search_post: dict[str, Any], article: dict[str, Any]) -> str | None:
    for candidate in (
        article.get("doc_title"),
        article.get("list_title"),
        search_post.get("doc_title"),
        search_post.get("list_title"),
        search_post.get("raw_list_title"),
    ):
        if isinstance(candidate, str) and candidate.strip():
            return unescape(candidate).strip()
    return None


def extract_content(search_post: dict[str, Any], article: dict[str, Any]) -> str:
    for candidate in (
        article.get("content"),
        search_post.get("content"),
    ):
        if not isinstance(candidate, str):
            continue
        content = candidate.strip()
        if content and content != "详情":
            return content
    return ""


def fetch_post_detail(
    opener,
    detail_url: str,
    timeout: int = DEFAULT_HTTP_TIMEOUT,
) -> dict[str, Any]:
    normalized_url = with_detail_source_param(detail_url)
    html = request_text(opener, normalized_url, timeout=timeout)
    article = extract_post_from_detail(html)
    return {
        "detail_url": normalized_url,
        "html": html,
        "post": article,
    }


def build_import_item(search_post: dict[str, Any], detail_result: dict[str, Any]) -> dict[str, Any]:
    article = detail_result["post"]
    title = extract_title(search_post, article)
    content = extract_content(search_post, article)
    if not content:
        raise RuntimeError("detail content is empty")

    return {
        "external_id": build_external_id(search_post),
        "source_label": SOURCE_LABEL,
        "source_url": detail_result["detail_url"],
        "title": title,
        "content": content,
        "cover_image": extract_cover_image(search_post, article, detail_result.get("html")),
        "raw_payload": {
            "search_post": search_post,
            "detail_post": article,
        },
    }


def lookup_existing_external_ids(
    opener,
    import_url: str,
    bot_token: str,
    external_ids: list[str],
    timeout: int,
) -> set[str]:
    if not external_ids:
        return set()

    response = request_json(
        opener,
        import_url,
        params={"external_ids": ",".join(external_ids)},
        extra_headers={
            "Authorization": f"Bearer {bot_token}",
            "Accept": "application/json",
        },
        timeout=timeout,
    )
    payload = response.get("data") or {}
    return {str(item) for item in (payload.get("existing_external_ids") or [])}


def build_summary_output(
    args: argparse.Namespace,
    posts: list[dict[str, Any]],
    candidate_posts: list[dict[str, Any]],
    detail_results: list[dict[str, Any]],
    detail_failures: list[dict[str, str]],
    existing_external_ids: set[str],
    import_result: dict[str, Any] | None,
) -> dict[str, Any]:
    output: dict[str, Any] = {
        "query": args.query,
        "page_start": args.page_start,
        "max_pages": args.max_pages,
        "page_size": args.page_size,
        "detail_count": args.detail_count,
        "matched_post_count": len(posts),
        "existing_post_count": len(existing_external_ids),
        "candidate_post_count": len(candidate_posts),
        "successful_detail_count": len(detail_results),
        "failed_detail_count": len(detail_failures),
        "requested_external_ids": [result["external_id"] for result in detail_results],
    }
    if detail_failures:
        output["detail_failures"] = detail_failures
    if import_result is not None:
        payload = import_result.get("data") or {}
        output["import_result"] = {
            "success": import_result.get("success"),
            "message": import_result.get("message"),
            "job_id": ((payload.get("job") or {}).get("id")),
            "stats": payload.get("stats"),
            "imported_article_count": len(payload.get("imported_articles") or []),
        }
    return output


def import_to_project(
    opener,
    import_url: str,
    bot_token: str,
    query: str,
    requested_count: int,
    items: list[dict[str, Any]],
    timeout: int,
) -> dict[str, Any]:
    payload = {
        "query": query,
        "requested_count": requested_count,
        "items": items,
    }
    return request_json(
        opener,
        import_url,
        method="POST",
        body=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        extra_headers={
            "Authorization": f"Bearer {bot_token}",
            "Content-Type": "application/json; charset=utf-8",
            "Accept": "application/json",
        },
        timeout=timeout,
    )


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Fetch Tide News posts and article details.")
    parser.add_argument("--query", default="ai", help="Search keyword, default: ai")
    parser.add_argument("--page-start", type=int, default=1, help="First search page to fetch, default: 1")
    parser.add_argument("--max-pages", type=int, default=10, help="Maximum pages to fetch, default: 10")
    parser.add_argument("--page-size", type=int, default=DEFAULT_PAGE_SIZE, help="Search page size, default: 9")
    parser.add_argument("--sort-by", type=int, default=0, help="Sort strategy used by Tide News search API, default: 0")
    parser.add_argument("--limit", type=int, default=10, help="Maximum posts to collect, default: 10")
    parser.add_argument("--detail-count", type=int, default=5, help="Number of posts to fetch detail for, default: 5")
    parser.add_argument(
        "--http-timeout",
        type=int,
        default=DEFAULT_HTTP_TIMEOUT,
        help=f"Timeout in seconds for Tide News search/detail requests, default: {DEFAULT_HTTP_TIMEOUT}",
    )
    parser.add_argument(
        "--import-timeout",
        type=int,
        default=DEFAULT_IMPORT_TIMEOUT,
        help=f"Timeout in seconds for the import POST request, default: {DEFAULT_IMPORT_TIMEOUT}",
    )
    parser.add_argument(
        "--import-url",
        help="Optional Next.js ingest endpoint, for example: http://localhost:3000/api/ingest/tidenews",
    )
    parser.add_argument(
        "--bot-token",
        help="Bot token used when posting to the Next.js ingest endpoint",
    )
    parser.add_argument(
        "--full-output",
        action="store_true",
        help="Print full detail payloads instead of the default compact summary",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    opener = build_opener_with_cookies()

    if args.page_start <= 0:
        print("search fetch failed: --page-start must be greater than 0", file=sys.stderr)
        return 1

    if args.page_size <= 0 or args.max_pages <= 0:
        print("search fetch failed: --page-size and --max-pages must be greater than 0", file=sys.stderr)
        return 2

    if args.limit <= 0 or args.detail_count <= 0:
        print("search fetch failed: --limit and --detail-count must be greater than 0", file=sys.stderr)
        return 2

    if args.http_timeout <= 0 or args.import_timeout <= 0:
        print("search fetch failed: --http-timeout and --import-timeout must be greater than 0", file=sys.stderr)
        return 2

    search_limit = args.limit
    if args.import_url:
        search_limit = None

    try:
        posts = collect_search_posts(
            opener=opener,
            query=args.query,
            page_start=args.page_start,
            max_pages=args.max_pages,
            limit=search_limit,
            page_size=args.page_size,
            sort_by=args.sort_by,
            timeout=args.http_timeout,
        )
    except Exception as exc:
        print(f"search fetch failed: {exc}", file=sys.stderr)
        return 3

    if not posts:
        print("search fetch failed: no valid posts found", file=sys.stderr)
        return 4

    existing_external_ids: set[str] = set()
    candidate_posts = posts

    if args.import_url:
        if not args.bot_token:
            print("import failed: --bot-token is required when --import-url is provided", file=sys.stderr)
            return 6
        try:
            existing_external_ids = lookup_existing_external_ids(
                opener=opener,
                import_url=args.import_url,
                bot_token=args.bot_token,
                external_ids=[external_id for post in posts if (external_id := build_external_id(post))],
                timeout=args.import_timeout,
            )
        except Exception as exc:
            print(f"existing id lookup failed: {exc}", file=sys.stderr)
            return 7
        candidate_posts = [
            post
            for post in posts
            if (external_id := build_external_id(post)) and external_id not in existing_external_ids
        ]

    detail_results: list[dict[str, Any]] = []
    detail_failures: list[dict[str, str]] = []

    for post in candidate_posts:
        if len(detail_results) >= args.detail_count:
            break

        external_id = build_external_id(post)
        detail_url = post.get("url")
        if not external_id or not isinstance(detail_url, str) or not detail_url.strip():
            detail_failures.append(
                {
                    "external_id": external_id or "<missing>",
                    "reason": "search payload missing external id or detail url",
                }
            )
            continue

        try:
            detail = fetch_post_detail(opener, detail_url, timeout=args.http_timeout)
            item = build_import_item(post, detail)
        except Exception as exc:
            print(f"detail fetch skipped for {external_id}: {exc}", file=sys.stderr)
            detail_failures.append(
                {
                    "external_id": external_id,
                    "reason": str(exc),
                }
            )
            continue

        detail_results.append(
            {
                "external_id": external_id,
                "search_post": post,
                "detail_post": detail["post"],
                "detail_url": detail["detail_url"],
                "html": detail["html"],
                "import_item": item,
            }
        )

    if not detail_results:
        print("detail fetch failed: no importable detail pages found", file=sys.stderr)
        return 5

    import_result: dict[str, Any] | None = None

    if args.import_url:
        items = [result["import_item"] for result in detail_results]
        if items:
            try:
                import_result = import_to_project(
                    opener=opener,
                    import_url=args.import_url,
                    bot_token=args.bot_token,
                    query=args.query,
                    requested_count=len(items),
                    items=items,
                    timeout=args.import_timeout,
                )
            except TimeoutError:
                print(
                    f"import failed: timed out after {args.import_timeout}s; increase --import-timeout if translation/import is slow",
                    file=sys.stderr,
                )
                return 8
            except socket.timeout:
                print(
                    f"import failed: timed out after {args.import_timeout}s; increase --import-timeout if translation/import is slow",
                    file=sys.stderr,
                )
                return 8
            except Exception as exc:
                print(f"import failed: {exc}", file=sys.stderr)
                return 8

    output = build_summary_output(
        args=args,
        posts=posts,
        candidate_posts=candidate_posts,
        detail_results=detail_results,
        detail_failures=detail_failures,
        existing_external_ids=existing_external_ids,
        import_result=import_result,
    )
    if args.full_output:
        output["details"] = [
            {
                "external_id": result["external_id"],
                "detail_url": result["detail_url"],
                "search_post": result["search_post"],
                "detail_post": result["detail_post"],
                "import_item": result["import_item"],
            }
            for result in detail_results
        ]

    print(json.dumps(output, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
