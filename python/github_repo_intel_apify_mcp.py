#!/usr/bin/env python3
"""Zero-dependency MIT-licensed Python MCP stdio server for GitHub Repository Intelligence on Apify.

Actor URL: https://apify.com/benthepythondev/github-repository-intelligence
Hosted MCP: https://mcp.apify.com/?actors=benthepythondev/github-repository-intelligence
Endpoint: POST https://api.apify.com/v2/acts/benthepythondev~github-repository-intelligence/run-sync-get-dataset-items
"""
from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Callable

SERVER_NAME = "apify-github-repository-intelligence-mcp"
SERVER_VERSION = "1.0.0"
PROTOCOL_VERSION = "2025-06-18"
ACTOR_SLUG = "benthepythondev~github-repository-intelligence"
ACTOR_URL = "https://apify.com/benthepythondev/github-repository-intelligence"
HOSTED_MCP_URL = "https://mcp.apify.com/?actors=benthepythondev/github-repository-intelligence"
APIFY_SYNC_URL = f"https://api.apify.com/v2/acts/{ACTOR_SLUG}/run-sync-get-dataset-items"

MAX_RESULTS = 1000
MAX_DIRECT_URLS = 1000
VALID_SORT_BY = ("stars", "forks", "updated", "help-wanted-issues")

TOOL_ANNOTATIONS = {
    "readOnlyHint": True,
    "destructiveHint": False,
    "idempotentHint": True,
    "openWorldHint": True,
}

ENRICHMENT_PROPERTIES: dict[str, Any] = {
    "includeReadme": {"type": "boolean", "default": True},
    "includeTopics": {"type": "boolean", "default": True},
    "includeLanguages": {"type": "boolean", "default": True},
    "githubToken": {"type": "string"},
    "maxTotalChargeUsd": {"type": "number", "minimum": 0.01, "maximum": 100},
}

TOOLS = [
    {
        "name": "search_github_repositories",
        "title": "Search Public GitHub Repositories with Full Metadata & READMEs",
        "description": "Search public GitHub repositories via Apify using GitHub search syntax and return 28 structured fields including full readme.content.",
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {
            "type": "object",
            "properties": {
                "searchQuery": {"type": "string", "default": "language:python stars:>1000"},
                "sortBy": {"type": "string", "enum": list(VALID_SORT_BY), "default": "stars"},
                "maxResults": {"type": "integer", "minimum": 1, "maximum": MAX_RESULTS, "default": 10},
                **ENRICHMENT_PROPERTIES,
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "get_github_repositories",
        "title": "Fetch Specific GitHub Repositories by URL or owner/repo Slug",
        "description": "Fetch up to 1,000 public GitHub repositories in direct mode via Apify with full README text, languages, topics, and license metadata.",
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {
            "type": "object",
            "required": ["repositoryUrls"],
            "properties": {
                "repositoryUrls": {
                    "type": "array",
                    "items": {"type": "string"},
                    "minItems": 1,
                    "maxItems": MAX_DIRECT_URLS,
                },
                **ENRICHMENT_PROPERTIES,
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "extract_github_readmes",
        "title": "Extract GitHub Repository READMEs for RAG & Documentation Pipelines",
        "description": "Fetch public GitHub repositories with includeReadme enabled, optional minStars and licenseQuery filters, and configurable maxReadmeChars truncation.",
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {
            "type": "object",
            "properties": {
                "repositoryUrls": {
                    "type": "array",
                    "items": {"type": "string"},
                    "minItems": 1,
                    "maxItems": MAX_DIRECT_URLS,
                },
                "searchQuery": {"type": "string"},
                "sortBy": {"type": "string", "enum": list(VALID_SORT_BY), "default": "stars"},
                "maxResults": {"type": "integer", "minimum": 1, "maximum": MAX_RESULTS, "default": 5},
                "maxReadmeChars": {"type": "integer", "minimum": 200, "maximum": 500000, "default": 12000},
                "minStars": {"type": "integer", "minimum": 0, "default": 0},
                "licenseQuery": {"type": "string", "default": ""},
                "githubToken": ENRICHMENT_PROPERTIES["githubToken"],
                "maxTotalChargeUsd": ENRICHMENT_PROPERTIES["maxTotalChargeUsd"],
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "summarize_github_ecosystem",
        "title": "Summarize GitHub Repository Ecosystem, Languages, Licenses & Topics",
        "description": "Aggregate stars, forks, open issues, primary languages, combined language byte totals, license distribution, top topics, and top repositories.",
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {
            "type": "object",
            "properties": {
                "repositoryUrls": {
                    "type": "array",
                    "items": {"type": "string"},
                    "minItems": 1,
                    "maxItems": MAX_DIRECT_URLS,
                },
                "searchQuery": {"type": "string", "default": "language:python stars:>1000"},
                "sortBy": {"type": "string", "enum": list(VALID_SORT_BY), "default": "stars"},
                "maxResults": {"type": "integer", "minimum": 1, "maximum": MAX_RESULTS, "default": 10},
                "includeReadme": {"type": "boolean", "default": False},
                "includeTopics": ENRICHMENT_PROPERTIES["includeTopics"],
                "includeLanguages": ENRICHMENT_PROPERTIES["includeLanguages"],
                "githubToken": ENRICHMENT_PROPERTIES["githubToken"],
                "maxTotalChargeUsd": ENRICHMENT_PROPERTIES["maxTotalChargeUsd"],
            },
            "additionalProperties": False,
        },
    },
]


def _clamp_int(value: Any, min_val: int, max_val: int, fallback: int) -> int:
    if value is None or value == "":
        return fallback
    if isinstance(value, bool):
        raise ValueError(f"Expected integer, got boolean {value!r}")
    iv = int(value)
    if iv < min_val or iv > max_val:
        raise ValueError(f"Value {iv} out of range [{min_val}, {max_val}]")
    return iv


def normalize_repository_urls(raw: Any) -> list[str]:
    if not isinstance(raw, list) or not raw:
        raise ValueError("repositoryUrls must be a non-empty list of GitHub URLs or owner/repo slugs")
    if len(raw) > MAX_DIRECT_URLS:
        raise ValueError(f"repositoryUrls supports at most {MAX_DIRECT_URLS} entries per call")
    cleaned = [str(item).strip() for item in raw if str(item).strip()]
    if not cleaned:
        raise ValueError("repositoryUrls must contain at least one non-empty GitHub URL or owner/repo slug")
    return cleaned


def build_search_payload(
    args: dict[str, Any] | None = None,
    *,
    include_readme_override: bool | None = None,
    default_max_results: int = 10,
) -> dict[str, Any]:
    args = args or {}
    query = str(args.get("searchQuery") if args.get("searchQuery") is not None else "language:python stars:>1000").strip()
    if not query:
        raise ValueError("searchQuery must be a non-empty GitHub search string")
    sort_by = str(args.get("sortBy") or "stars").strip().lower()
    if sort_by not in VALID_SORT_BY:
        raise ValueError(f"sortBy must be one of: {', '.join(VALID_SORT_BY)}")
    include_readme = (
        include_readme_override
        if include_readme_override is not None
        else (True if args.get("includeReadme") is None else bool(args.get("includeReadme")))
    )
    payload: dict[str, Any] = {
        "mode": "search",
        "searchQuery": query,
        "sortBy": sort_by,
        "maxResults": _clamp_int(args.get("maxResults"), 1, MAX_RESULTS, default_max_results),
        "includeReadme": include_readme,
        "includeTopics": True if args.get("includeTopics") is None else bool(args.get("includeTopics")),
        "includeLanguages": True if args.get("includeLanguages") is None else bool(args.get("includeLanguages")),
    }
    gh_token = str(args.get("githubToken") or os.environ.get("GITHUB_TOKEN") or "").strip()
    if gh_token:
        payload["githubToken"] = gh_token
    return payload


def build_direct_payload(
    args: dict[str, Any] | None = None,
    *,
    include_readme_override: bool | None = None,
) -> dict[str, Any]:
    args = args or {}
    urls = normalize_repository_urls(args.get("repositoryUrls"))
    include_readme = (
        include_readme_override
        if include_readme_override is not None
        else (True if args.get("includeReadme") is None else bool(args.get("includeReadme")))
    )
    payload: dict[str, Any] = {
        "mode": "direct",
        "repositoryUrls": "\n".join(urls),
        "includeReadme": include_readme,
        "includeTopics": True if args.get("includeTopics") is None else bool(args.get("includeTopics")),
        "includeLanguages": True if args.get("includeLanguages") is None else bool(args.get("includeLanguages")),
    }
    gh_token = str(args.get("githubToken") or os.environ.get("GITHUB_TOKEN") or "").strip()
    if gh_token:
        payload["githubToken"] = gh_token
    return payload


def build_apify_url(max_total_charge_usd: Any = None) -> str:
    params = {"clean": "true", "format": "json"}
    if max_total_charge_usd is not None and max_total_charge_usd != "":
        cap = float(max_total_charge_usd)
        if cap < 0.01 or cap > 100:
            raise ValueError("maxTotalChargeUsd must be between 0.01 and 100")
        params["maxTotalChargeUsd"] = str(cap)
    return f"{APIFY_SYNC_URL}?{urllib.parse.urlencode(params)}"


def call_apify_actor(
    payload: dict[str, Any],
    *,
    token: str | None = None,
    max_total_charge_usd: Any = None,
    http_post: Callable[[str, dict[str, str], bytes], tuple[int, str]] | None = None,
) -> list[dict[str, Any]]:
    tok = (token if token is not None else os.environ.get("APIFY_TOKEN", "")).strip()
    if not tok:
        raise RuntimeError(
            "APIFY_TOKEN environment variable is required. Get a token at https://console.apify.com/settings/integrations"
        )
    url = build_apify_url(max_total_charge_usd)
    headers = {"Authorization": f"Bearer {tok}", "Content-Type": "application/json", "Accept": "application/json"}
    body = json.dumps(payload).encode("utf-8")
    if http_post is not None:
        status, text = http_post(url, headers, body)
    else:
        req = urllib.request.Request(url, data=body, headers=headers, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=180) as resp:
                status, text = resp.status, resp.read().decode("utf-8")
        except urllib.error.HTTPError as exc:
            status, text = exc.code, exc.read().decode("utf-8", errors="replace")
    if status < 200 or status >= 300:
        raise RuntimeError(f"Apify API error HTTP {status}: {text[:300]}")
    parsed = json.loads(text)
    if not isinstance(parsed, list):
        raise RuntimeError("Unexpected Apify dataset response: expected JSON array")
    return [row for row in parsed if isinstance(row, dict) and row.get("full_name") and row.get("status") != "no_results"]


def shape_readme_documents(rows: list[dict[str, Any]], args: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    args = args or {}
    max_chars = _clamp_int(args.get("maxReadmeChars"), 200, 500000, 12000)
    min_stars = _clamp_int(args.get("minStars"), 0, 100000000, 0)
    license_query = str(args.get("licenseQuery") or "").strip().lower()

    docs = []
    for row in rows:
        stars = int(row.get("stars") or 0)
        if stars < min_stars:
            continue
        license_val = str(row["license"]) if row.get("license") else None
        if license_query and license_query not in (license_val or "").lower():
            continue
        readme = row.get("readme") if isinstance(row.get("readme"), dict) else None
        full_content = readme.get("content") if readme and isinstance(readme.get("content"), str) else ""
        truncated = len(full_content) > max_chars
        docs.append(
            {
                "full_name": row.get("full_name"),
                "url": row.get("url"),
                "description": row.get("description"),
                "stars": stars,
                "forks": int(row.get("forks") or 0),
                "language": row.get("language"),
                "license": license_val,
                "topics": row.get("topics") if isinstance(row.get("topics"), list) else [],
                "pushed_at": row.get("pushed_at"),
                "readme_name": readme.get("name") if readme else None,
                "readme_size": (readme.get("size") if readme else None) or len(full_content),
                "readme_html_url": readme.get("html_url") if readme else None,
                "readme_download_url": readme.get("download_url") if readme else None,
                "readme_content": full_content[:max_chars] if truncated else full_content,
                "truncated": truncated,
            }
        )
    return docs


def summarize_ecosystem(rows: list[dict[str, Any]], query: dict[str, Any] | None = None) -> dict[str, Any]:
    total_stars = 0
    total_forks = 0
    total_open_issues = 0
    archived_count = 0
    fork_count = 0
    with_readme_count = 0
    missing_license_count = 0

    primary_languages: dict[str, int] = {}
    language_bytes: dict[str, int] = {}
    licenses: dict[str, int] = {}
    topic_counts: dict[str, int] = {}

    for row in rows:
        total_stars += int(row.get("stars") or 0)
        total_forks += int(row.get("forks") or 0)
        total_open_issues += int(row.get("open_issues") or 0)
        if row.get("is_archived"):
            archived_count += 1
        if row.get("is_fork"):
            fork_count += 1
        readme = row.get("readme")
        if isinstance(readme, dict) and readme.get("content"):
            with_readme_count += 1

        lang = str(row.get("language") or "Unknown")
        primary_languages[lang] = primary_languages.get(lang, 0) + 1

        langs = row.get("languages")
        if isinstance(langs, dict):
            for k, v in langs.items():
                if isinstance(v, (int, float)):
                    language_bytes[str(k)] = language_bytes.get(str(k), 0) + int(v)

        if row.get("license"):
            lic = str(row["license"])
            licenses[lic] = licenses.get(lic, 0) + 1
        else:
            missing_license_count += 1
            licenses["None"] = licenses.get("None", 0) + 1

        topics = row.get("topics")
        if isinstance(topics, list):
            for topic in topics:
                key = str(topic or "").strip().lower()
                if key:
                    topic_counts[key] = topic_counts.get(key, 0) + 1

    def sort_map(data: dict[str, int], limit: int = 15) -> list[dict[str, Any]]:
        ordered = sorted(data.items(), key=lambda item: (-item[1], item[0]))[:limit]
        return [{"name": k, "value": v} for k, v in ordered]

    top_repos = [
        {
            "full_name": r.get("full_name"),
            "url": r.get("url"),
            "stars": int(r.get("stars") or 0),
            "forks": int(r.get("forks") or 0),
            "open_issues": int(r.get("open_issues") or 0),
            "language": r.get("language"),
            "license": r.get("license"),
            "pushed_at": r.get("pushed_at"),
            "has_readme": bool(isinstance(r.get("readme"), dict) and r["readme"].get("content")),
        }
        for r in sorted(rows, key=lambda item: int(item.get("stars") or 0), reverse=True)[:10]
    ]

    return {
        "actor": ACTOR_URL,
        "query": query or {},
        "totalRepositories": len(rows),
        "totalStars": total_stars,
        "totalForks": total_forks,
        "totalOpenIssues": total_open_issues,
        "archivedCount": archived_count,
        "forkCount": fork_count,
        "withReadmeCount": with_readme_count,
        "missingLicenseCount": missing_license_count,
        "primaryLanguages": sort_map(primary_languages),
        "languageBytes": sort_map(language_bytes),
        "licenses": sort_map(licenses),
        "topTopics": sort_map(topic_counts, 20),
        "topRepositories": top_repos,
    }


def handle_tool_call(
    name: str,
    args: dict[str, Any] | None = None,
    *,
    token: str | None = None,
    http_post: Callable[[str, dict[str, str], bytes], tuple[int, str]] | None = None,
) -> dict[str, Any]:
    args = args or {}
    if name == "search_github_repositories":
        payload = build_search_payload(args)
        repos = call_apify_actor(payload, token=token, max_total_charge_usd=args.get("maxTotalChargeUsd"), http_post=http_post)
        return {"actor": ACTOR_URL, "query": payload, "count": len(repos), "repositories": repos}
    if name == "get_github_repositories":
        payload = build_direct_payload(args)
        repos = call_apify_actor(payload, token=token, max_total_charge_usd=args.get("maxTotalChargeUsd"), http_post=http_post)
        return {"actor": ACTOR_URL, "query": payload, "count": len(repos), "repositories": repos}
    if name == "extract_github_readmes":
        use_direct = isinstance(args.get("repositoryUrls"), list) and len(args["repositoryUrls"]) > 0
        payload = (
            build_direct_payload(args, include_readme_override=True)
            if use_direct
            else build_search_payload(args, include_readme_override=True, default_max_results=5)
        )
        raw = call_apify_actor(payload, token=token, max_total_charge_usd=args.get("maxTotalChargeUsd"), http_post=http_post)
        docs = shape_readme_documents(raw, args)
        return {
            "actor": ACTOR_URL,
            "query": payload,
            "totalFetched": len(raw),
            "matchedCount": len(docs),
            "documents": docs,
        }
    if name == "summarize_github_ecosystem":
        use_direct = isinstance(args.get("repositoryUrls"), list) and len(args["repositoryUrls"]) > 0
        include_readme = False if args.get("includeReadme") is None else bool(args.get("includeReadme"))
        merged = {**args, "includeReadme": include_readme}
        payload = build_direct_payload(merged) if use_direct else build_search_payload(merged)
        raw = call_apify_actor(payload, token=token, max_total_charge_usd=args.get("maxTotalChargeUsd"), http_post=http_post)
        return summarize_ecosystem(raw, payload)
    raise ValueError(f"Unknown tool: {name}")


def handle_rpc_message(
    msg: dict[str, Any],
    *,
    token: str | None = None,
    http_post: Callable[[str, dict[str, str], bytes], tuple[int, str]] | None = None,
) -> dict[str, Any] | None:
    if not isinstance(msg, dict) or msg.get("jsonrpc") != "2.0" or not isinstance(msg.get("method"), str):
        return {
            "jsonrpc": "2.0",
            "id": msg.get("id") if isinstance(msg, dict) else None,
            "error": {"code": -32600, "message": "Invalid JSON-RPC 2.0 request"},
        }
    if "id" not in msg:
        return None
    req_id, method = msg["id"], msg["method"]
    try:
        if method == "initialize":
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "protocolVersion": PROTOCOL_VERSION,
                    "capabilities": {"tools": {}},
                    "serverInfo": {"name": SERVER_NAME, "version": SERVER_VERSION},
                },
            }
        if method == "ping":
            return {"jsonrpc": "2.0", "id": req_id, "result": {}}
        if method == "tools/list":
            return {"jsonrpc": "2.0", "id": req_id, "result": {"tools": TOOLS}}
        if method == "tools/call":
            params = msg.get("params") or {}
            data = handle_tool_call(params.get("name", ""), params.get("arguments") or {}, token=token, http_post=http_post)
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "content": [{"type": "text", "text": json.dumps(data, indent=2)}],
                    "structuredContent": data,
                    "isError": False,
                },
            }
        return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32601, "message": f"Method not found: {method}"}}
    except Exception as exc:
        if method == "tools/call":
            return {"jsonrpc": "2.0", "id": req_id, "result": {"content": [{"type": "text", "text": f"Error: {exc}"}], "isError": True}}
        return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32603, "message": str(exc)}}


def main() -> int:
    for line in sys.stdin:
        trimmed = line.strip()
        if not trimmed:
            continue
        try:
            parsed = json.loads(trimmed)
        except json.JSONDecodeError:
            sys.stdout.write(json.dumps({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}}) + "\n")
            sys.stdout.flush()
            continue
        resp = handle_rpc_message(parsed)
        if resp is not None:
            sys.stdout.write(json.dumps(resp) + "\n")
            sys.stdout.flush()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
