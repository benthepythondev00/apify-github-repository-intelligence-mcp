"""Connect OpenAI Agents SDK to the local GitHub Repository Intelligence MCP stdio server."""
import asyncio
import os
from agents import Agent, Runner
from agents.mcp import MCPServerStdio


async def main() -> None:
    token = os.environ["APIFY_TOKEN"]
    async with MCPServerStdio(
        params={
            "command": "node",
            "args": ["/ABSOLUTE/PATH/TO/apify-github-repository-intelligence-mcp/src/server.mjs"],
            "env": {"APIFY_TOKEN": token},
        }
    ) as server:
        agent = Agent(
            name="GitHub Ecosystem Analyst",
            instructions="Use the GitHub Repository Intelligence MCP tools to search public GitHub repositories, inspect licenses, languages, and README documentation.",
            mcp_servers=[server],
        )
        result = await Runner.run(
            agent,
            "Fetch https://github.com/octocat/Spoon-Knife and summarize its star count, language breakdown, and README contents.",
        )
        print(result.final_output)


if __name__ == "__main__":
    asyncio.run(main())
