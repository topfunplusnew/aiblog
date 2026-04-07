#!/usr/bin/env python3
from __future__ import annotations

import argparse
import base64
import json
import re
import sys
import socket
from html import unescape
from http.cookiejar import CookieJar
from typing import Any
from urllib.error import HTTPError
from urllib.parse import urlencode, quote
from urllib.request import HTTPCookieProcessor, ProxyHandler, Request, build_opener


BASE_URL = "https://www.tmtpost.com"
API_BASE_URL = "https://api.tmtpost.com"
SEARCH_URL = f"{BASE_URL}/search?q={{query}}"
LOAD_MORE_URL = f"{BASE_URL}/api/search/load_search_more"
GET_CODE_URL = f"{BASE_URL}/api/search/get_code"
DETAIL_URL = f"{API_BASE_URL}/v1/word/detail/{{word_id}}?"
USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/135.0.0.0 Safari/537.36"
)
XOR_KEY = "00000008d78d46a"
DETAIL_APP_VERSION = "1.0.0"
DEFAULT_DETAIL_COUNT = 5
SOURCE_NAME = "tmtpost"
DEFAULT_HTTP_TIMEOUT = 20
DEFAULT_IMPORT_TIMEOUT = 600
ID_PATTERN = re.compile(r"\b\d{5,}\.html\b")
INPUT_PATTERN = re.compile(
    r'<input[^>]+name="(?P<name>time|code)"[^>]+value="(?P<value>[^"]*)"',
    re.IGNORECASE,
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
        "Referer": BASE_URL,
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


def xor_transform(value: str, key: str) -> str:
    result = []
    key_len = len(key)
    for idx, ch in enumerate(value):
        result.append(chr(ord(ch) ^ ord(key[(idx + 10) % key_len])))
    return "".join(result)


def build_code(payload: dict[str, object], api_path: str, code_seed: str) -> str:
    reversed_values = "".join(str(v) for v in reversed(list(payload.values())))
    step1 = base64.b64encode(reversed_values.encode("utf-8")).decode("ascii")
    step2 = xor_transform(f"{step1}@#{api_path}@#{code_seed}@#1", XOR_KEY)
    return base64.b64encode(step2.encode("utf-8")).decode("ascii")


def extract_hidden_fields(html: str) -> dict[str, str]:
    return {match.group("name"): unescape(match.group("value")) for match in INPUT_PATTERN.finditer(html)}


def extract_ids(html_fragment: str) -> list[str]:
    seen: set[str] = set()
    ordered: list[str] = []
    for match in ID_PATTERN.findall(html_fragment):
        if match not in seen:
            seen.add(match)
            ordered.append(match)
    return ordered


def normalize_word_id(raw_id: str) -> str:
    return raw_id.removesuffix(".html")


def fetch_code_seed(opener, timeout: int = DEFAULT_HTTP_TIMEOUT) -> tuple[str, str]:
    payload = request_json(opener, GET_CODE_URL, timeout=timeout)
    return str(payload["time"]), str(payload["code"])


def fetch_search_page(opener, query: str, timeout: int = DEFAULT_HTTP_TIMEOUT) -> tuple[str, str]:
    html = request_text(opener, SEARCH_URL.format(query=quote(query)), timeout=timeout)
    fields = extract_hidden_fields(html)
    time_value = fields.get("time")
    code_value = fields.get("code")

    if time_value and code_value:
        return time_value, code_value

    return fetch_code_seed(opener, timeout=timeout)


def fetch_search_ids(
    opener,
    query: str,
    subtype: str,
    basis: str,
    limit: int,
    max_pages: int,
    timeout: int = DEFAULT_HTTP_TIMEOUT,
) -> list[str]:
    time_value, code_seed = fetch_search_page(opener, query, timeout=timeout)
    found: list[str] = []
    seen: set[str] = set()

    for page in range(max_pages):
        offset = page * limit
        payload = {
            "subtype": subtype,
            "limit": limit,
            "offset": offset,
            "q": query,
            "basis": basis,
            "time": time_value,
        }
        api_path = "/api/search/load_search_more"
        response = request_json(
            opener,
            LOAD_MORE_URL,
            params={
                "data": json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
                "code": build_code(payload, api_path, code_seed),
            },
            timeout=timeout,
        )
        if response.get("result") != "ok":
            raise RuntimeError(f"unexpected search API result: {response!r}")

        html_fragment = response.get("data") or ""
        page_ids = extract_ids(html_fragment)
        if not page_ids:
            break

        new_count = 0
        for item in page_ids:
            if item not in seen:
                seen.add(item)
                found.append(item)
                new_count += 1

        if new_count == 0 or len(page_ids) < limit:
            break

    return found


def fetch_word_detail(opener, word_id: str, timeout: int = DEFAULT_HTTP_TIMEOUT) -> dict[str, Any]:
    response = request_json(
        opener,
        DETAIL_URL.format(word_id=word_id),
        extra_headers={"app_version": DETAIL_APP_VERSION},
        timeout=timeout,
    )
    if response.get("result") != "ok":
        raise RuntimeError(f"unexpected detail API result for {word_id}: {response!r}")
    return response


def collect_word_details(
    opener,
    ids_with_suffix: list[str],
    detail_count: int,
    timeout: int = DEFAULT_HTTP_TIMEOUT,
) -> list[dict[str, Any]]:
    detail_results: list[dict[str, Any]] = []
    for item in ids_with_suffix:
        if len(detail_results) >= detail_count:
            break

        word_id = normalize_word_id(item)
        response = fetch_word_detail(opener, word_id, timeout=timeout)
        detail_results.append(
            {
                "source_id": item,
                "word_id": word_id,
                "detail": response.get("data", {}),
            }
        )
    return detail_results


def build_import_items(detail_results: list[dict[str, Any]]) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    for result in detail_results:
        detail = result.get("detail") or {}
        word_id = str(result["word_id"])

        items.append(
            {
                "external_id": word_id,
                "source_label": detail.get("author_name") or "钛媒体",
                "title": detail.get("title") or None,
                "content": detail.get("detail") or detail.get("main") or "",
                "cover_image": None,
                "raw_payload": detail,
            }
        )
    return items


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
    ids: list[str],
    candidate_ids: list[str],
    detail_results: list[dict[str, Any]],
    existing_external_ids: set[str],
    import_result: dict[str, Any] | None,
) -> dict[str, Any]:
    output: dict[str, Any] = {
        "query": args.query,
        "detail_count": args.detail_count,
        "matched_id_count": len(ids),
        "existing_id_count": len(existing_external_ids),
        "candidate_id_count": len(candidate_ids),
        "requested_ids": [result["source_id"] for result in detail_results],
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
    subtype: str,
    requested_count: int,
    items: list[dict[str, Any]],
    timeout: int,
) -> dict[str, Any]:
    payload = {
        "query": query,
        "subtype": subtype,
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
    parser = argparse.ArgumentParser(description="Fetch TMTPost ids and word details.")
    parser.add_argument("--query", default="ai", help="Search keyword, default: ai")
    parser.add_argument("--subtype", default="news", help="Search subtype, default: news")
    parser.add_argument(
        "--basis",
        default="time",
        choices=["time", "score"],
        help="Sort order, default: time",
    )
    parser.add_argument("--limit", type=int, default=10, help="Items per page, default: 10")
    parser.add_argument("--max-pages", type=int, default=10, help="Maximum pages to fetch, default: 10")
    parser.add_argument(
        "--detail-count",
        type=int,
        default=DEFAULT_DETAIL_COUNT,
        help=f"Number of ids to request detail for, default: {DEFAULT_DETAIL_COUNT}",
    )
    parser.add_argument(
        "--http-timeout",
        type=int,
        default=DEFAULT_HTTP_TIMEOUT,
        help=f"Timeout in seconds for TMTPost search/detail requests, default: {DEFAULT_HTTP_TIMEOUT}",
    )
    parser.add_argument(
        "--import-timeout",
        type=int,
        default=DEFAULT_IMPORT_TIMEOUT,
        help=f"Timeout in seconds for the import POST request, default: {DEFAULT_IMPORT_TIMEOUT}",
    )
    parser.add_argument(
        "--import-url",
        help="Optional Next.js ingest endpoint, for example: http://localhost:3000/api/ingest/tmtpost",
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

    if args.detail_count <= 0:
        print("detail fetch failed: --detail-count must be greater than 0", file=sys.stderr)
        return 3

    if args.http_timeout <= 0 or args.import_timeout <= 0:
        print("search fetch failed: --http-timeout and --import-timeout must be greater than 0", file=sys.stderr)
        return 3

    try:
        ids = fetch_search_ids(
            opener=opener,
            query=args.query,
            subtype=args.subtype,
            basis=args.basis,
            limit=args.limit,
            max_pages=args.max_pages,
            timeout=args.http_timeout,
        )
    except Exception as exc:
        print(f"search fetch failed: {exc}", file=sys.stderr)
        return 1

    if not ids:
        print("search fetch failed: no valid *.html ids found", file=sys.stderr)
        return 2

    existing_external_ids: set[str] = set()
    candidate_ids = ids

    if args.import_url:
        if not args.bot_token:
            print("import failed: --bot-token is required when --import-url is provided", file=sys.stderr)
            return 6
        try:
            existing_external_ids = lookup_existing_external_ids(
                opener=opener,
                import_url=args.import_url,
                bot_token=args.bot_token,
                external_ids=[normalize_word_id(item) for item in ids],
                timeout=args.import_timeout,
            )
        except Exception as exc:
            print(f"existing id lookup failed: {exc}", file=sys.stderr)
            return 7
        candidate_ids = [item for item in ids if normalize_word_id(item) not in existing_external_ids]

    detail_results: list[dict[str, Any]] = []
    if candidate_ids:
        try:
            detail_results = collect_word_details(
                opener,
                candidate_ids,
                args.detail_count,
                timeout=args.http_timeout,
            )
        except Exception as exc:
            print(f"detail fetch failed: {exc}", file=sys.stderr)
            return 4

        if not detail_results:
            print("detail fetch failed: no detail data collected", file=sys.stderr)
            return 5

    import_result: dict[str, Any] | None = None

    if args.import_url:
        items = build_import_items(detail_results)
        if items:
            try:
                import_result = import_to_project(
                    opener=opener,
                    import_url=args.import_url,
                    bot_token=args.bot_token,
                    query=args.query,
                    subtype=args.subtype,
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
        ids=ids,
        candidate_ids=candidate_ids,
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
