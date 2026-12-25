#!/usr/bin/env node
/**
 * Zero-dependency MIT-licensed MCP stdio server for:
 * GitHub Repository Intelligence - GitHub Repository Scraper on Apify.
 *
 * Actor URL: https://apify.com/benthepythondev/github-repository-intelligence
 * Hosted MCP: https://mcp.apify.com/?actors=benthepythondev/github-repository-intelligence
 * Endpoint: POST https://api.apify.com/v2/acts/benthepythondev~github-repository-intelligence/run-sync-get-dataset-items
 */

import readline from "node:readline";
import { fileURLToPath } from "node:url";

export const SERVER_NAME = "apify-github-repository-intelligence-mcp";
export const SERVER_VERSION = "1.0.0";
export const PROTOCOL_VERSION = "2025-06-18";
export const ACTOR_SLUG = "benthepythondev~github-repository-intelligence";
export const ACTOR_URL = "https://apify.com/benthepythondev/github-repository-intelligence";
export const HOSTED_MCP_URL = "https://mcp.apify.com/?actors=benthepythondev/github-repository-intelligence";
export const APIFY_SYNC_URL = `https://api.apify.com/v2/acts/${ACTOR_SLUG}/run-sync-get-dataset-items`;

export const MAX_RESULTS = 1000;
export const MAX_DIRECT_URLS = 1000;
export const VALID_SORT_BY = ["stars", "forks", "updated", "help-wanted-issues"];

const TOOL_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

const ENRICHMENT_PROPERTIES = {
  includeReadme: {
    type: "boolean",
    default: true,
    description: "Fetch and decode the full README text into readme.content.",
  },
  includeTopics: {
    type: "boolean",
    default: true,
    description: "Include repository topics array.",
  },
  includeLanguages: {
    type: "boolean",
    default: true,
    description: "Include programming language byte counts in languages.",
  },
  githubToken: {
    type: "string",
    description: "Optional GitHub Personal Access Token for 5,000 req/hr instead of 60 req/hr.",
  },
  maxTotalChargeUsd: {
    type: "number",
    minimum: 0.01,
    maximum: 100,
    description: "Optional Apify run spend cap in USD passed as query parameter maxTotalChargeUsd.",
  },
};

export const TOOLS = [
  {
    name: "search_github_repositories",
    title: "Search Public GitHub Repositories with Full Metadata & READMEs",
    description:
      "Search public GitHub repositories via the benthepythondev/github-repository-intelligence Apify Actor using GitHub search syntax (language, stars, topic, org). Returns 28 structured fields per repository including stars, forks, watchers, open_issues, languages, topics, license, dates, and full readme.content.",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: {
      type: "object",
      properties: {
        searchQuery: {
          type: "string",
          default: "language:python stars:>1000",
          description: "GitHub repository search query (for example 'language:rust stars:>500 topic:cli').",
        },
        sortBy: {
          type: "string",
          enum: VALID_SORT_BY,
          default: "stars",
          description: "Sort order: stars, forks, updated, or help-wanted-issues.",
        },
        maxResults: {
          type: "integer",
          minimum: 1,
          maximum: MAX_RESULTS,
          default: 10,
          description: "Maximum repositories to return (1 to 1000).",
        },
        ...ENRICHMENT_PROPERTIES,
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_github_repositories",
    title: "Fetch Specific GitHub Repositories by URL or owner/repo Slug",
    description:
      "Fetch specific public GitHub repositories in direct mode via Apify. Accepts up to 1,000 GitHub URLs or owner/repo slugs and returns 29 fields per repository including source_url, languages byte breakdown, topics, license, timestamps, and full readme.content.",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: {
      type: "object",
      required: ["repositoryUrls"],
      properties: {
        repositoryUrls: {
          type: "array",
          items: { type: "string" },
          minItems: 1,
          maxItems: MAX_DIRECT_URLS,
          description: "GitHub repository URLs or owner/repo slugs (for example ['https://github.com/octocat/Spoon-Knife']).",
        },
        ...ENRICHMENT_PROPERTIES,
      },
      additionalProperties: false,
    },
  },
  {
    name: "extract_github_readmes",
    title: "Extract GitHub Repository READMEs for RAG & Documentation Pipelines",
    description:
      "Fetch public GitHub repositories by direct URLs or search query with includeReadme forced on, optionally filter by minimum stars or license substring, and cap readme.content length for LLM context windows.",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: {
      type: "object",
      properties: {
        repositoryUrls: {
          type: "array",
          items: { type: "string" },
          minItems: 1,
          maxItems: MAX_DIRECT_URLS,
          description: "Optional list of GitHub URLs or owner/repo slugs. When provided, runs in direct mode.",
        },
        searchQuery: {
          type: "string",
          description: "GitHub search query used when repositoryUrls is not provided.",
        },
        sortBy: {
          type: "string",
          enum: VALID_SORT_BY,
          default: "stars",
          description: "Search sort order when using searchQuery.",
        },
        maxResults: {
          type: "integer",
          minimum: 1,
          maximum: MAX_RESULTS,
          default: 5,
          description: "Maximum repositories to fetch in search mode (1 to 1000).",
        },
        maxReadmeChars: {
          type: "integer",
          minimum: 200,
          maximum: 500000,
          default: 12000,
          description: "Maximum characters of readme.content returned per repository (default 12000).",
        },
        minStars: {
          type: "integer",
          minimum: 0,
          default: 0,
          description: "Optional minimum star count filter applied to returned repositories.",
        },
        licenseQuery: {
          type: "string",
          default: "",
          description: "Optional case-insensitive substring matched against license (for example 'mit' or 'apache').",
        },
        githubToken: ENRICHMENT_PROPERTIES.githubToken,
        maxTotalChargeUsd: ENRICHMENT_PROPERTIES.maxTotalChargeUsd,
      },
      additionalProperties: false,
    },
  },
  {
    name: "summarize_github_ecosystem",
    title: "Summarize GitHub Repository Ecosystem, Languages, Licenses & Topics",
    description:
      "Fetch repositories by searchQuery or repositoryUrls and compute aggregate intelligence: total stars, forks, open issues, primary language counts, combined language byte totals, license distribution, top topics, README coverage, and top repositories.",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: {
      type: "object",
      properties: {
        repositoryUrls: {
          type: "array",
          items: { type: "string" },
          minItems: 1,
          maxItems: MAX_DIRECT_URLS,
          description: "Optional list of GitHub URLs or owner/repo slugs for direct comparison.",
        },
        searchQuery: {
          type: "string",
          default: "language:python stars:>1000",
          description: "GitHub search query used when repositoryUrls is omitted.",
        },
        sortBy: {
          type: "string",
          enum: VALID_SORT_BY,
          default: "stars",
        },
        maxResults: {
          type: "integer",
          minimum: 1,
          maximum: MAX_RESULTS,
          default: 10,
        },
        includeReadme: {
          type: "boolean",
          default: false,
          description: "Whether to include README payloads during ecosystem aggregation (defaults to false for faster scans).",
        },
        includeTopics: ENRICHMENT_PROPERTIES.includeTopics,
        includeLanguages: ENRICHMENT_PROPERTIES.includeLanguages,
        githubToken: ENRICHMENT_PROPERTIES.githubToken,
        maxTotalChargeUsd: ENRICHMENT_PROPERTIES.maxTotalChargeUsd,
      },
      additionalProperties: false,
    },
  },
];

function clampInt(value, minVal, maxVal, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") throw new Error(`Expected an integer, got boolean ${JSON.stringify(value)}`);
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`Expected an integer, got ${JSON.stringify(value)}`);
  const i = Math.trunc(n);
  if (i < minVal || i > maxVal) throw new Error(`Value ${i} out of range [${minVal}, ${maxVal}]`);
  return i;
}

export function normalizeRepositoryUrls(raw) {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error("repositoryUrls must be a non-empty array of GitHub repository URLs or owner/repo slugs");
  }
  if (raw.length > MAX_DIRECT_URLS) {
    throw new Error(`repositoryUrls supports at most ${MAX_DIRECT_URLS} entries per call`);
  }
  const cleaned = raw.map((item) => String(item ?? "").trim()).filter(Boolean);
  if (cleaned.length === 0) {
    throw new Error("repositoryUrls must contain at least one non-empty GitHub URL or owner/repo slug");
  }
  return cleaned;
}

export function buildSearchPayload(args = {}, overrides = {}) {
  const searchQuery = String(args.searchQuery ?? "language:python stars:>1000").trim();
  if (!searchQuery) {
    throw new Error("searchQuery must be a non-empty GitHub search string");
  }
  const sortBy = String(args.sortBy ?? "stars").trim().toLowerCase();
  if (!VALID_SORT_BY.includes(sortBy)) {
    throw new Error(`sortBy must be one of: ${VALID_SORT_BY.join(", ")}`);
  }
  const payload = {
    mode: "search",
    searchQuery,
    sortBy,
    maxResults: clampInt(args.maxResults, 1, MAX_RESULTS, overrides.defaultMaxResults ?? 10),
    includeReadme:
      overrides.includeReadme !== undefined
        ? Boolean(overrides.includeReadme)
        : args.includeReadme === undefined
          ? true
          : Boolean(args.includeReadme),
    includeTopics: args.includeTopics === undefined ? true : Boolean(args.includeTopics),
    includeLanguages: args.includeLanguages === undefined ? true : Boolean(args.includeLanguages),
  };
  const ghToken = String(args.githubToken ?? process.env.GITHUB_TOKEN ?? "").trim();
  if (ghToken) payload.githubToken = ghToken;
  return payload;
}

export function buildDirectPayload(args = {}, overrides = {}) {
  const urls = normalizeRepositoryUrls(args.repositoryUrls);
  const payload = {
    mode: "direct",
    repositoryUrls: urls.join("\n"),
    includeReadme:
      overrides.includeReadme !== undefined
        ? Boolean(overrides.includeReadme)
        : args.includeReadme === undefined
          ? true
          : Boolean(args.includeReadme),
    includeTopics: args.includeTopics === undefined ? true : Boolean(args.includeTopics),
    includeLanguages: args.includeLanguages === undefined ? true : Boolean(args.includeLanguages),
  };
  const ghToken = String(args.githubToken ?? process.env.GITHUB_TOKEN ?? "").trim();
  if (ghToken) payload.githubToken = ghToken;
  return payload;
}

export function buildApifyUrl(maxTotalChargeUsd) {
  const params = new URLSearchParams({ clean: "true", format: "json" });
  if (maxTotalChargeUsd !== undefined && maxTotalChargeUsd !== null && maxTotalChargeUsd !== "") {
    const cap = Number(maxTotalChargeUsd);
    if (!Number.isFinite(cap) || cap < 0.01 || cap > 100) {
      throw new Error("maxTotalChargeUsd must be between 0.01 and 100");
    }
    params.set("maxTotalChargeUsd", String(cap));
  }
  return `${APIFY_SYNC_URL}?${params.toString()}`;
}

export async function callApifyActor(payload, options = {}) {
  const token = (options.token ?? process.env.APIFY_TOKEN ?? "").trim();
  if (!token) {
    throw new Error(
      "APIFY_TOKEN environment variable is required. Get a token at https://console.apify.com/settings/integrations"
    );
  }
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const url = buildApifyUrl(options.maxTotalChargeUsd);
  const response = await fetchImpl(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Apify API error HTTP ${response.status}: ${text.slice(0, 300)}`);
  const parsed = JSON.parse(text);
  if (!Array.isArray(parsed)) throw new Error("Unexpected Apify dataset response: expected JSON array");
  return parsed.filter((row) => row && typeof row === "object" && row.full_name && row.status !== "no_results");
}

export function shapeReadmeDocuments(rows, args = {}) {
  const maxReadmeChars = clampInt(args.maxReadmeChars, 200, 500000, 12000);
  const minStars = clampInt(args.minStars, 0, 100000000, 0);
  const licenseQuery = String(args.licenseQuery ?? "").trim().toLowerCase();

  const docs = [];
  for (const row of rows) {
    const stars = Number(row.stars ?? 0);
    if (stars < minStars) continue;
    const license = row.license ? String(row.license) : null;
    if (licenseQuery && !(license || "").toLowerCase().includes(licenseQuery)) continue;
    const readme = row.readme && typeof row.readme === "object" ? row.readme : null;
    const fullContent = readme && typeof readme.content === "string" ? readme.content : "";
    const truncated = fullContent.length > maxReadmeChars;
    docs.push({
      full_name: row.full_name,
      url: row.url ?? null,
      description: row.description ?? null,
      stars,
      forks: Number(row.forks ?? 0),
      language: row.language ?? null,
      license,
      topics: Array.isArray(row.topics) ? row.topics : [],
      pushed_at: row.pushed_at ?? null,
      readme_name: readme?.name ?? null,
      readme_size: readme?.size ?? fullContent.length,
      readme_html_url: readme?.html_url ?? null,
      readme_download_url: readme?.download_url ?? null,
      readme_content: truncated ? fullContent.slice(0, maxReadmeChars) : fullContent,
      truncated,
    });
  }
  return docs;
}

export function summarizeEcosystem(rows, query = {}) {
  let totalStars = 0;
  let totalForks = 0;
  let totalOpenIssues = 0;
  let archivedCount = 0;
  let forkCount = 0;
  let withReadmeCount = 0;
  let missingLicenseCount = 0;

  const primaryLanguages = new Map();
  const languageBytes = new Map();
  const licenses = new Map();
  const topicCounts = new Map();

  for (const row of rows) {
    totalStars += Number(row.stars ?? 0);
    totalForks += Number(row.forks ?? 0);
    totalOpenIssues += Number(row.open_issues ?? 0);
    if (row.is_archived) archivedCount += 1;
    if (row.is_fork) forkCount += 1;
    if (row.readme && typeof row.readme === "object" && row.readme.content) withReadmeCount += 1;

    const lang = row.language ? String(row.language) : "Unknown";
    primaryLanguages.set(lang, (primaryLanguages.get(lang) ?? 0) + 1);

    if (row.languages && typeof row.languages === "object") {
      for (const [k, v] of Object.entries(row.languages)) {
        const bytes = Number(v ?? 0);
        if (Number.isFinite(bytes)) languageBytes.set(k, (languageBytes.get(k) ?? 0) + bytes);
      }
    }

    if (row.license) {
      const lic = String(row.license);
      licenses.set(lic, (licenses.get(lic) ?? 0) + 1);
    } else {
      missingLicenseCount += 1;
      licenses.set("None", (licenses.get("None") ?? 0) + 1);
    }

    if (Array.isArray(row.topics)) {
      for (const topic of row.topics) {
        const key = String(topic ?? "").trim().toLowerCase();
        if (key) topicCounts.set(key, (topicCounts.get(key) ?? 0) + 1);
      }
    }
  }

  const sortEntries = (map, limit = 15) =>
    Array.from(map.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, limit)
      .map(([name, value]) => ({ name, value }));

  const topRepositories = [...rows]
    .sort((a, b) => Number(b.stars ?? 0) - Number(a.stars ?? 0))
    .slice(0, 10)
    .map((r) => ({
      full_name: r.full_name,
      url: r.url ?? null,
      stars: Number(r.stars ?? 0),
      forks: Number(r.forks ?? 0),
      open_issues: Number(r.open_issues ?? 0),
      language: r.language ?? null,
      license: r.license ?? null,
      pushed_at: r.pushed_at ?? null,
      has_readme: Boolean(r.readme && r.readme.content),
    }));

  return {
    actor: ACTOR_URL,
    query,
    totalRepositories: rows.length,
    totalStars,
    totalForks,
    totalOpenIssues,
    archivedCount,
    forkCount,
    withReadmeCount,
    missingLicenseCount,
    primaryLanguages: sortEntries(primaryLanguages),
    languageBytes: sortEntries(languageBytes),
    licenses: sortEntries(licenses),
    topTopics: sortEntries(topicCounts, 20),
    topRepositories,
  };
}

export async function handleToolCall(name, args = {}, options = {}) {
  if (name === "search_github_repositories") {
    const payload = buildSearchPayload(args);
    const repositories = await callApifyActor(payload, { ...options, maxTotalChargeUsd: args.maxTotalChargeUsd });
    return { actor: ACTOR_URL, query: payload, count: repositories.length, repositories };
  }
  if (name === "get_github_repositories") {
    const payload = buildDirectPayload(args);
    const repositories = await callApifyActor(payload, { ...options, maxTotalChargeUsd: args.maxTotalChargeUsd });
    return { actor: ACTOR_URL, query: payload, count: repositories.length, repositories };
  }
  if (name === "extract_github_readmes") {
    const useDirect = Array.isArray(args.repositoryUrls) && args.repositoryUrls.length > 0;
    const payload = useDirect
      ? buildDirectPayload(args, { includeReadme: true })
      : buildSearchPayload(args, { includeReadme: true, defaultMaxResults: 5 });
    const raw = await callApifyActor(payload, { ...options, maxTotalChargeUsd: args.maxTotalChargeUsd });
    const documents = shapeReadmeDocuments(raw, args);
    return {
      actor: ACTOR_URL,
      query: payload,
      totalFetched: raw.length,
      matchedCount: documents.length,
      documents,
    };
  }
  if (name === "summarize_github_ecosystem") {
    const useDirect = Array.isArray(args.repositoryUrls) && args.repositoryUrls.length > 0;
    const includeReadme = args.includeReadme === undefined ? false : Boolean(args.includeReadme);
    const payload = useDirect
      ? buildDirectPayload({ ...args, includeReadme })
      : buildSearchPayload({ ...args, includeReadme });
    const raw = await callApifyActor(payload, { ...options, maxTotalChargeUsd: args.maxTotalChargeUsd });
    return summarizeEcosystem(raw, payload);
  }
  throw new Error(`Unknown tool: ${name}`);
}

export async function handleRpcMessage(msg, options = {}) {
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return { jsonrpc: "2.0", id: msg?.id ?? null, error: { code: -32600, message: "Invalid JSON-RPC 2.0 request" } };
  }
  if (msg.id === undefined) return null;
  try {
    if (msg.method === "initialize") {
      return {
        jsonrpc: "2.0",
        id: msg.id,
        result: {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: { tools: {} },
          serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
        },
      };
    }
    if (msg.method === "ping") return { jsonrpc: "2.0", id: msg.id, result: {} };
    if (msg.method === "tools/list") return { jsonrpc: "2.0", id: msg.id, result: { tools: TOOLS } };
    if (msg.method === "tools/call") {
      const data = await handleToolCall(msg.params?.name, msg.params?.arguments ?? {}, options);
      return {
        jsonrpc: "2.0",
        id: msg.id,
        result: {
          content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
          structuredContent: data,
          isError: false,
        },
      };
    }
    return { jsonrpc: "2.0", id: msg.id, error: { code: -32601, message: `Method not found: ${msg.method}` } };
  } catch (err) {
    if (msg.method === "tools/call") {
      return {
        jsonrpc: "2.0",
        id: msg.id,
        result: { content: [{ type: "text", text: `Error: ${err.message}` }], isError: true },
      };
    }
    return { jsonrpc: "2.0", id: msg.id, error: { code: -32603, message: err.message } };
  }
}

function startStdioServer() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      process.stdout.write(
        JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }) + "\n"
      );
      return;
    }
    const response = await handleRpcMessage(parsed);
    if (response !== null) process.stdout.write(JSON.stringify(response) + "\n");
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  startStdioServer();
}
