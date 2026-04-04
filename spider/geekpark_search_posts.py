#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import re
import sys
import socket
from html import unescape
from http.cookiejar import CookieJar
from typing import Any
from urllib.error import HTTPError
from urllib.parse import quote, urlencode
from urllib.request import HTTPCookieProcessor, ProxyHandler, Request, build_opener


API_BASE_URL = "https://mainssl.geekpark.net/api/v1/posts/es_search"
DETAIL_URL = "https://www.geekpark.net/news/{post_id}"
USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/135.0.0.0 Safari/537.36"
)
SOURCE_LABEL = "极客公园"
DEFAULT_HTTP_TIMEOUT = 20
DEFAULT_IMPORT_TIMEOUT = 600
SOURCE_NAME = "geekpark"
OG_IMAGE_PATTERN = re.compile(
    r'<meta[^>]+(?:name|property)="og:image"[^>]+content="(?P<url>[^"]+)"',
    re.IGNORECASE,
)
TAG_PATTERN = re.compile(r"<[^>]+>")
INITIAL_STATE_PREFIX = "window.__INITIAL_STATE__="
INITIAL_STATE_SUFFIX = ";(function(){var s;(s=document.currentScript||document.scripts[document.scripts.length-1]).parentNode.removeChild(s);}());"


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
        "Referer": "https://www.geekpark.net/",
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


def strip_html(value: str) -> str:
    return TAG_PATTERN.sub("", unescape(value)).strip()


def normalize_url(value: str | None) -> str | None:
    if not value:
        return None
    if value.startswith("//"):
        return f"https:{value}"
    return value


def fetch_search_page(opener, query: str, page: int, timeout: int = DEFAULT_HTTP_TIMEOUT) -> dict[str, Any]:
    return request_json(
        opener,
        API_BASE_URL,
        params={
            "query": query,
            "page": str(page),
        },
        timeout=timeout,
    )


def collect_search_posts(
    opener,
    query: str,
    page_start: int,
    max_pages: int,
    limit: int | None,
    timeout: int = DEFAULT_HTTP_TIMEOUT,
) -> list[dict[str, Any]]:
    collected: list[dict[str, Any]] = []
    seen_ids: set[int] = set()

    for page in range(page_start, page_start + max_pages):
        payload = fetch_search_page(opener, query, page, timeout=timeout)
        posts = payload.get("posts") or []
        if not posts:
            break

        for post in posts:
            post_id = post.get("id")
            if not isinstance(post_id, int) or post_id in seen_ids:
                continue
            seen_ids.add(post_id)
            collected.append(post)
            if limit is not None and len(collected) >= limit:
                return collected

        meta = payload.get("meta") or {}
        total_pages = int(meta.get("total_pages") or 0)
        if total_pages and page >= total_pages:
            break

    return collected


def parse_initial_state(html: str) -> dict[str, Any]:
    start = html.find(INITIAL_STATE_PREFIX)
    if start < 0:
        raise RuntimeError("window.__INITIAL_STATE__ not found")

    start += len(INITIAL_STATE_PREFIX)
    end = html.find(INITIAL_STATE_SUFFIX, start)
    if end < 0:
        raise RuntimeError("window.__INITIAL_STATE__ terminator not found")

    return json.loads(html[start:end])


def extract_post_from_detail(html: str) -> dict[str, Any]:
    state = parse_initial_state(html)
    post = ((state.get("news") or {}).get("post") or {})
    if not post:
        raise RuntimeError("post payload not found in initial state")

    if not post.get("cover_url"):
        image_match = OG_IMAGE_PATTERN.search(html)
        if image_match:
            post["cover_url"] = image_match.group("url")

    return post


def fetch_post_detail(opener, post_id: int, timeout: int = DEFAULT_HTTP_TIMEOUT) -> dict[str, Any]:
    html = request_text(opener, DETAIL_URL.format(post_id=post_id), timeout=timeout)
    post = extract_post_from_detail(html)
    return {
        "detail_url": DETAIL_URL.format(post_id=post_id),
        "html": html,
        "post": post,
    }


def build_import_item(search_post: dict[str, Any], detail_result: dict[str, Any]) -> dict[str, Any]:
    post = detail_result["post"]
    title = post.get("title")
    content = post.get("content") or ""
    if not isinstance(title, str):
        title_candidates = search_post.get("title") or []
        title = strip_html(title_candidates[0]) if title_candidates else None

    cover_image = normalize_url(post.get("cover_url"))

    return {
        "external_id": str(search_post["id"]),
        "source_label": SOURCE_LABEL,
        "source_url": detail_result["detail_url"],
        "title": title or None,
        "content": content,
        "cover_image": cover_image,
        "raw_payload": {
          "search_post": search_post,
          "detail_post": post,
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
    existing_external_ids: set[str],
    import_result: dict[str, Any] | None,
) -> dict[str, Any]:
    output: dict[str, Any] = {
        "query": args.query,
        "page_start": args.page_start,
        "max_pages": args.max_pages,
        "detail_count": args.detail_count,
        "matched_post_count": len(posts),
        "existing_post_count": len(existing_external_ids),
        "candidate_post_count": len(candidate_posts),
        "requested_ids": [str(result["post_id"]) for result in detail_results],
    }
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
    parser = argparse.ArgumentParser(description="Fetch GeekPark posts and article details.")
    parser.add_argument("--query", default="ai", help="Search keyword, default: ai")
    parser.add_argument("--page-start", type=int, default=1, help="First page to fetch, default: 1")
    parser.add_argument("--max-pages", type=int, default=10, help="Maximum pages to fetch, default: 10")
    parser.add_argument("--limit", type=int, default=10, help="Maximum posts to collect, default: 10")
    parser.add_argument("--detail-count", type=int, default=5, help="Number of posts to fetch detail for, default: 5")
    parser.add_argument(
        "--http-timeout",
        type=int,
        default=DEFAULT_HTTP_TIMEOUT,
        help=f"Timeout in seconds for GeekPark search/detail requests, default: {DEFAULT_HTTP_TIMEOUT}",
    )
    parser.add_argument(
        "--import-timeout",
        type=int,
        default=DEFAULT_IMPORT_TIMEOUT,
        help=f"Timeout in seconds for the import POST request, default: {DEFAULT_IMPORT_TIMEOUT}",
    )
    parser.add_argument(
        "--import-url",
        help="Optional Next.js ingest endpoint, for example: http://localhost:3000/api/ingest/geekpark",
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
                external_ids=[str(post["id"]) for post in posts],
                timeout=args.import_timeout,
            )
        except Exception as exc:
            print(f"existing id lookup failed: {exc}", file=sys.stderr)
            return 7
        candidate_posts = [
            post for post in posts
            if str(post["id"]) not in existing_external_ids
        ]

    detail_results: list[dict[str, Any]] = []
    for post in candidate_posts[: args.detail_count]:
        try:
            detail = fetch_post_detail(opener, int(post["id"]), timeout=args.http_timeout)
        except Exception as exc:
            print(f"detail fetch failed for {post.get('id')}: {exc}", file=sys.stderr)
            return 5

        detail_results.append(
            {
                "post_id": post["id"],
                "search_post": post,
                "detail_post": detail["post"],
                "detail_url": detail["detail_url"],
            }
        )

    import_result: dict[str, Any] | None = None

    if args.import_url:
        items = [build_import_item(result["search_post"], {
            "post": result["detail_post"],
            "detail_url": result["detail_url"],
        }) for result in detail_results]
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
        existing_external_ids=existing_external_ids,
        import_result=import_result,
    )
    if args.full_output:
        output["details"] = detail_results

    print(json.dumps(output, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
