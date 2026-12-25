# GitHub Repository Intelligence MCP Wrapper Kit for Apify (MIT)

GitHub Repository Intelligence MCP is an open-source, MIT-licensed Model Context Protocol (MCP) stdio wrapper and hosted MCP configuration kit for the [GitHub Repository Intelligence - GitHub Repository Scraper](https://apify.com/benthepythondev/github-repository-intelligence) Actor on Apify. It connects Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, Codex CLI, and OpenAI Agents SDK to structured public GitHub repository metadata (stars, forks, watchers, open issues, language byte counts, topics, license, timestamps) plus full decoded README documentation via the official GitHub REST API v3 with automatic public fallbacks.

- **Runtimes:** Zero-dependency Node.js (`>= 18`, `src/server.mjs`) and Python (`>= 3.10`, `python/github_repo_intel_apify_mcp.py`)
- **Apify Actor:** [benthepythondev/github-repository-intelligence](https://apify.com/benthepythondev/github-repository-intelligence) (Actor ID `VoHq0w6n9VgnANxZF`, build `1.0.57`, 1,955 total runs, 93 total users)
- **Hosted Apify MCP:** `https://mcp.apify.com/?actors=benthepythondev/github-repository-intelligence` (tool `benthepythondev--github-repository-intelligence`)
- **REST Endpoint:** `POST https://api.apify.com/v2/acts/benthepythondev~github-repository-intelligence/run-sync-get-dataset-items?clean=true&format=json`
- **Companion templates:** [n8n and Make.com workflow templates](https://github.com/benthepythondev00/apify-github-repository-intelligence-n8n-make-templates)
- **License:** MIT (`LICENSE`)
- **Author:** [benthepythondev00](https://github.com/benthepythondev00)
- **Last verified:** 2026-12-25 (live Apify build `1.0.57` runs `t59xZqxylLhoRjWtD` and `GcUeNz1Ik7TNkQVXw`, datasets `JQWmPzdCxA2yMKXUY` and `BiU8WXjLDDQ2dYZh6`)

## Why use this instead of writing a custom GitHub API and README pipeline?

| Requirement | DIY GitHub API Client | GitHub Repository Intelligence on Apify |
|---|---|---|
| Multi-endpoint assembly | Separate REST calls for search, repo metadata, topics, language bytes, and base64 README decoding | Single synchronous call returns 28 to 29 flat fields including decoded `readme.content`, `languages`, `topics`, and `license` |
| Rate-limit and 5xx resilience | Manual backoff, raw branch probing, and error recovery | Bounded retries plus automatic `raw.githubusercontent.com` and public `github.com` fallback handling |
| Search and batch direct lookups | Separate scripts for GitHub search syntax vs URL lists | Both `mode: "search"` (GitHub search syntax, up to 1,000 results) and `mode: "direct"` (up to 1,000 repo URLs or `owner/repo` slugs) |
| AI and RAG readiness | Extra parsing code to handle missing READMEs, truncation, and schema drift | Built-in `extract_github_readmes` with `maxReadmeChars`, `minStars`, and `licenseQuery` filters plus `summarize_github_ecosystem` |
| Spend predictability | Unbounded compute and API glue maintenance | Transparent Apify pay-per-event pricing ($0.02/repo on Free, down to $0.016/repo on Gold) with optional `maxTotalChargeUsd` cap |

This project is an independent open-source wrapper and is not affiliated with, endorsed by, or sponsored by GitHub, Inc. It reads public GitHub repository data only.

## What tools does this MCP server provide?

All four tools are read-only (`readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, `openWorldHint: true`).

| Tool | Purpose | Key arguments |
|---|---|---|
| `search_github_repositories` | Search public repositories using GitHub search syntax and return all 28 fields including full README text | `searchQuery`, `sortBy`, `maxResults`, `includeReadme`, `includeTopics`, `includeLanguages`, `githubToken`, `maxTotalChargeUsd` |
| `get_github_repositories` | Fetch specific public repositories by URL or `owner/repo` slug (up to 1,000) with 29 fields including `source_url` | `repositoryUrls`, `includeReadme`, `includeTopics`, `includeLanguages`, `githubToken`, `maxTotalChargeUsd` |
| `extract_github_readmes` | Pull README documentation for RAG and LLM pipelines with optional star, license, and character-budget filters | `repositoryUrls` or `searchQuery`, `maxResults`, `maxReadmeChars`, `minStars`, `licenseQuery`, `githubToken`, `maxTotalChargeUsd` |
| `summarize_github_ecosystem` | Aggregate stars, forks, open issues, primary languages, language byte totals, license counts, top topics, and top repos | `repositoryUrls` or `searchQuery`, `sortBy`, `maxResults`, `includeReadme`, `includeTopics`, `includeLanguages`, `githubToken`, `maxTotalChargeUsd` |

## Quick start (2 minutes)

1. Get your Apify API token from [Apify Console Integrations](https://console.apify.com/settings/integrations) and inspect the Actor on [Apify Store](https://apify.com/benthepythondev/github-repository-intelligence).
2. Clone this repository (no `npm install` or `pip install` needed):

```bash
git clone https://github.com/benthepythondev00/apify-github-repository-intelligence-mcp.git
cd apify-github-repository-intelligence-mcp
```

3. Run the offline test suite to verify both runtimes:

```bash
node --test tests/test_wrapper.mjs
python3 -m unittest discover -s tests -p "test_*.py" -v
```

4. Add the server to your MCP client using the copy-paste configs below, or connect directly to Hosted Apify MCP without cloning.

## Copy-paste MCP client configs

Ready-to-use config files live in `configs/`.

### Hosted Apify MCP (Streamable HTTP, no local clone)

```json
{
  "mcpServers": {
    "apify-github-repository-intelligence": {
      "url": "https://mcp.apify.com/?actors=benthepythondev/github-repository-intelligence",
      "headers": {
        "Authorization": "Bearer YOUR_APIFY_TOKEN"
      }
    }
  }
}
```

### Claude Desktop (`configs/claude-desktop.json`)

```json
{
  "mcpServers": {
    "apify-github-repository-intelligence": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/TO/apify-github-repository-intelligence-mcp/src/server.mjs"],
      "env": {
        "APIFY_TOKEN": "YOUR_APIFY_TOKEN"
      }
    }
  }
}
```

### Claude Code (`configs/claude-code.md`)

```bash
claude mcp add apify-github-repository-intelligence \
  -e APIFY_TOKEN=YOUR_APIFY_TOKEN \
  -- node "/ABSOLUTE/PATH/TO/apify-github-repository-intelligence-mcp/src/server.mjs"
```

### Cursor (`configs/cursor.mcp.json`) and Windsurf (`configs/windsurf.mcp.json`)

```json
{
  "mcpServers": {
    "apify-github-repository-intelligence": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/TO/apify-github-repository-intelligence-mcp/src/server.mjs"],
      "env": {
        "APIFY_TOKEN": "YOUR_APIFY_TOKEN"
      }
    }
  }
}
```

### VS Code (`configs/vscode.mcp.json`)

Copy `configs/vscode.mcp.json` into `.vscode/mcp.json`. VS Code prompts for `APIFY_TOKEN` securely instead of storing it in plaintext.

### Codex CLI (`configs/codex-cli.toml`)

```toml
[mcp_servers.apify-github-repository-intelligence]
command = "node"
args = ["/ABSOLUTE/PATH/TO/apify-github-repository-intelligence-mcp/src/server.mjs"]

[mcp_servers.apify-github-repository-intelligence.env]
APIFY_TOKEN = "YOUR_APIFY_TOKEN"
```

### Python runtime alternative

Replace `"command": "node"` and `"src/server.mjs"` with `"command": "python3"` and `"python/github_repo_intel_apify_mcp.py"` in any config above. Both runtimes expose the exact same four MCP tools and JSON-RPC 2.0 interface.

### OpenAI Responses API and Agents SDK

- Remote MCP config: `configs/chatgpt-responses-api.json`
- Python Agents SDK stdio script: `configs/openai-agents-sdk.py`
- Ready-to-run prompts: `prompts.md`

## Live sample output (verified 2026-12-25)

Three verbatim live rows from Apify build `1.0.57` runs `t59xZqxylLhoRjWtD` (dataset `JQWmPzdCxA2yMKXUY`, direct mode `octocat/Spoon-Knife`) and `GcUeNz1Ik7TNkQVXw` (dataset `BiU8WXjLDDQ2dYZh6`, search mode `language:python stars:>1000`) are committed in `examples/live-sample-repositories.json`.

Direct-mode request payload:

```json
{
  "mode": "direct",
  "repositoryUrls": "https://github.com/octocat/Spoon-Knife",
  "includeReadme": true,
  "includeTopics": true,
  "includeLanguages": true
}
```

Excerpt from `octocat/Spoon-Knife` (run `t59xZqxylLhoRjWtD`, 29 fields):

```json
{
  "name": "Spoon-Knife",
  "full_name": "octocat/Spoon-Knife",
  "owner": {
    "login": "octocat",
    "type": "User",
    "url": "https://github.com/octocat"
  },
  "description": "This repo is for demonstration purposes only.",
  "url": "https://github.com/octocat/Spoon-Knife",
  "language": "HTML",
  "stars": 14378,
  "forks": 162596,
  "watchers": 14378,
  "open_issues": 22110,
  "topics": [],
  "license": null,
  "default_branch": "main",
  "languages": {
    "HTML": 355,
    "CSS": 256
  },
  "readme": {
    "name": "README.md",
    "path": "README.md",
    "size": 780,
    "html_url": "https://github.com/octocat/Spoon-Knife/blob/main/README.md",
    "download_url": "https://raw.githubusercontent.com/octocat/Spoon-Knife/main/README.md"
  },
  "index": 1,
  "source_url": "https://github.com/octocat/Spoon-Knife"
}
```

## Apify pay-per-event pricing

Verified from [GitHub Repository Intelligence on Apify](https://apify.com/benthepythondev/github-repository-intelligence) on 2026-12-25:

| Apify Plan | Per Repository Result (`apify-default-dataset-item`) | Per 1,000 Repositories | Run Start (`apify-actor-start`, per GB) |
|---|---|---|---|
| Free | $0.02 | $20.00 | $0.00005 |
| Bronze | $0.018 | $18.00 | $0.000045 |
| Silver | $0.017 | $17.00 | $0.0000425 |
| Gold | $0.016 | $16.00 | $0.00004 |

## Frequently asked questions

### Do I need a GitHub Personal Access Token to run this MCP server?
No. Only `APIFY_TOKEN` is required. Without a GitHub token, GitHub allows 60 unauthenticated REST requests per hour, which is fine for small batches. For larger runs, pass an optional `githubToken` argument (or set `GITHUB_TOKEN` in the MCP server environment) to raise GitHub's limit to 5,000 requests per hour.

### Does the Actor return the complete README file or a truncated preview?
The Apify Actor returns the complete decoded README in `readme.content` whenever `includeReadme` is `true`. Use `extract_github_readmes` with `maxReadmeChars` if you want this MCP wrapper to cap README length before passing it to an LLM context window.

### How do I cap Apify spend per MCP tool call?
Pass `maxTotalChargeUsd` (for example `0.25`) on any tool call. The wrapper forwards it as the `maxTotalChargeUsd` query parameter on the Apify synchronous run endpoint.
