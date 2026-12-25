# Ready-to-Run Prompts for GitHub Repository Intelligence MCP

Paste any prompt below into Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, or Codex CLI once the MCP server is connected.

## 1. Build a RAG documentation pack from GitHub repos
> Use `extract_github_readmes` with `repositoryUrls: ["https://github.com/octocat/Spoon-Knife", "https://github.com/EbookFoundation/free-programming-books"]` and `maxReadmeChars: 6000`. Return a markdown table listing repo name, license, stars, README size, and a three-sentence technical summary from each README.

## 2. Scan top open-source repositories by language and stars
> Use `search_github_repositories` with `searchQuery: "language:rust stars:>1000 topic:cli"`, `sortBy: "stars"`, `maxResults: 10`, and `maxTotalChargeUsd: 0.25`. Rank the results by stars and list each repo's license, open issues, last push date, and primary language breakdown.

## 3. Audit licenses and tech stacks across a dependency watchlist
> Use `summarize_github_ecosystem` with `repositoryUrls: ["facebook/react", "pallets/flask", "tiangolo/fastapi", "microsoft/vscode"]` and `includeReadme: false`. Report license distribution, combined language byte shares, any missing license or archived flag, and total open issues.

## 4. Filter MIT-licensed high-star repositories for internal adoption
> Use `extract_github_readmes` with `searchQuery: "topic:mcp stars:>500"`, `maxResults: 10`, `licenseQuery: "mit"`, `minStars: 500`, and `maxReadmeChars: 4000`. Compare installation steps and runtime requirements from each README.
