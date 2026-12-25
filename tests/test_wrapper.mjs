import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  ACTOR_URL,
  PROTOCOL_VERSION,
  SERVER_NAME,
  TOOLS,
  buildApifyUrl,
  buildDirectPayload,
  buildSearchPayload,
  handleRpcMessage,
  shapeReadmeDocuments,
  summarizeEcosystem,
} from "../src/server.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SAMPLE_PATH = path.resolve(__dirname, "../examples/live-sample-repositories.json");
const SAMPLE_ROWS = JSON.parse(fs.readFileSync(SAMPLE_PATH, "utf-8"));

function mockFetch(rows = SAMPLE_ROWS) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init, body: JSON.parse(init.body) });
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify(rows),
    };
  };
  return { fetchImpl, calls };
}

test("initialize and tools/list return four read-only tools", async () => {
  const init = await handleRpcMessage({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
  assert.equal(init.result.protocolVersion, PROTOCOL_VERSION);
  assert.equal(init.result.serverInfo.name, SERVER_NAME);

  const listed = await handleRpcMessage({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
  assert.equal(listed.result.tools.length, 4);
  assert.deepEqual(
    listed.result.tools.map((t) => t.name),
    [
      "search_github_repositories",
      "get_github_repositories",
      "extract_github_readmes",
      "summarize_github_ecosystem",
    ]
  );
  for (const tool of TOOLS) {
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.destructiveHint, false);
  }
});

test("buildSearchPayload and buildDirectPayload validate inputs and bounds", () => {
  const search = buildSearchPayload({ searchQuery: "language:rust stars:>500", sortBy: "forks", maxResults: 25 });
  assert.deepEqual(search, {
    mode: "search",
    searchQuery: "language:rust stars:>500",
    sortBy: "forks",
    maxResults: 25,
    includeReadme: true,
    includeTopics: true,
    includeLanguages: true,
  });
  const direct = buildDirectPayload({ repositoryUrls: ["https://github.com/octocat/Spoon-Knife", "pallets/flask"] });
  assert.equal(direct.mode, "direct");
  assert.equal(direct.repositoryUrls, "https://github.com/octocat/Spoon-Knife\npallets/flask");

  assert.throws(() => buildSearchPayload({ searchQuery: "   " }), /non-empty/);
  assert.throws(() => buildSearchPayload({ sortBy: "invalid" }), /sortBy/);
  assert.throws(() => buildDirectPayload({ repositoryUrls: [] }), /non-empty/);
  assert.match(buildApifyUrl(0.25), /maxTotalChargeUsd=0\.25/);
});

test("extract_github_readmes filters by license and minStars and caps README length", async () => {
  const { fetchImpl, calls } = mockFetch();
  const resp = await handleRpcMessage(
    {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "extract_github_readmes",
        arguments: {
          searchQuery: "language:python stars:>1000",
          licenseQuery: "mit",
          minStars: 100000,
          maxReadmeChars: 500,
          maxTotalChargeUsd: 0.2,
        },
      },
    },
    { token: "test-token", fetchImpl }
  );
  assert.equal(resp.result.isError, false);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.mode, "search");
  assert.equal(calls[0].body.includeReadme, true);
  assert.match(calls[0].url, /maxTotalChargeUsd=0\.2/);
  const data = resp.result.structuredContent;
  assert.equal(data.totalFetched, 3);
  assert.equal(data.matchedCount, 1);
  assert.equal(data.documents[0].full_name, "practical-tutorials/project-based-learning");
  assert.equal(data.documents[0].truncated, true);
  assert.equal(data.documents[0].readme_content.length, 500);

  const spoonOnly = shapeReadmeDocuments(SAMPLE_ROWS, { maxReadmeChars: 1000 });
  assert.equal(spoonOnly[0].full_name, "octocat/Spoon-Knife");
  assert.equal(spoonOnly[0].truncated, false);
});

test("summarize_github_ecosystem aggregates live sample repositories", async () => {
  const summary = summarizeEcosystem(SAMPLE_ROWS, { mode: "search" });
  assert.equal(summary.actor, ACTOR_URL);
  assert.equal(summary.totalRepositories, 3);
  assert.equal(summary.totalStars, 14378 + 404266 + 292165);
  assert.equal(summary.withReadmeCount, 3);
  assert.equal(summary.missingLicenseCount, 1);
  assert.equal(summary.primaryLanguages[0].name, "Python");
  assert.equal(summary.primaryLanguages[0].value, 2);
  assert.equal(summary.topRepositories[0].full_name, "EbookFoundation/free-programming-books");
});

test("tools/call returns isError when APIFY_TOKEN is missing", async () => {
  const resp = await handleRpcMessage(
    {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "search_github_repositories", arguments: { searchQuery: "language:python" } },
    },
    { token: "" }
  );
  assert.equal(resp.result.isError, true);
  assert.match(resp.result.content[0].text, /APIFY_TOKEN/);
});
