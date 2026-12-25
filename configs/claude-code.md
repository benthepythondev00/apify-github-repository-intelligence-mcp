# Claude Code Setup

## Option 1: Hosted Apify MCP (Streamable HTTP, no local clone)

```bash
claude mcp add --transport http apify-github-repository-intelligence \
  "https://mcp.apify.com/?actors=benthepythondev/github-repository-intelligence" \
  --header "Authorization: Bearer YOUR_APIFY_TOKEN"
```

## Option 2: Local Node.js stdio wrapper (MIT, 4 specialized tools)

```bash
claude mcp add apify-github-repository-intelligence \
  -e APIFY_TOKEN=YOUR_APIFY_TOKEN \
  -- node "/ABSOLUTE/PATH/TO/apify-github-repository-intelligence-mcp/src/server.mjs"
```

## Option 3: Local Python stdio wrapper (MIT, 4 specialized tools)

```bash
claude mcp add apify-github-repository-intelligence \
  -e APIFY_TOKEN=YOUR_APIFY_TOKEN \
  -- python3 "/ABSOLUTE/PATH/TO/apify-github-repository-intelligence-mcp/python/github_repo_intel_apify_mcp.py"
```
