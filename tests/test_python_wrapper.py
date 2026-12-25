import json
import pathlib
import sys
import unittest

REPO_ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO_ROOT / "python"))

import github_repo_intel_apify_mcp as mcp  # noqa: E402

SAMPLE_PATH = REPO_ROOT / "examples" / "live-sample-repositories.json"


class TestGitHubRepoIntelPythonMcp(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.sample_rows = json.loads(SAMPLE_PATH.read_text(encoding="utf-8"))

    def test_sample_dataset_shape(self) -> None:
        self.assertEqual(len(self.sample_rows), 3)
        self.assertEqual(self.sample_rows[0]["full_name"], "octocat/Spoon-Knife")
        self.assertEqual(self.sample_rows[0]["stars"], 14378)
        self.assertEqual(self.sample_rows[1]["full_name"], "EbookFoundation/free-programming-books")
        self.assertEqual(self.sample_rows[2]["license"], "MIT License")

    def test_initialize_and_tools_list(self) -> None:
        init = mcp.handle_rpc_message({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}})
        self.assertEqual(init["result"]["serverInfo"]["name"], mcp.SERVER_NAME)
        listed = mcp.handle_rpc_message({"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}})
        names = [t["name"] for t in listed["result"]["tools"]]
        self.assertEqual(
            names,
            [
                "search_github_repositories",
                "get_github_repositories",
                "extract_github_readmes",
                "summarize_github_ecosystem",
            ],
        )

    def test_payload_validation(self) -> None:
        search = mcp.build_search_payload({"searchQuery": "topic:mcp stars:>100", "sortBy": "updated", "maxResults": 15})
        self.assertEqual(search["mode"], "search")
        self.assertEqual(search["sortBy"], "updated")
        self.assertEqual(search["maxResults"], 15)
        direct = mcp.build_direct_payload({"repositoryUrls": ["https://github.com/octocat/Spoon-Knife"]})
        self.assertEqual(direct["mode"], "direct")
        self.assertEqual(direct["repositoryUrls"], "https://github.com/octocat/Spoon-Knife")
        with self.assertRaises(ValueError):
            mcp.build_search_payload({"searchQuery": "   "})
        with self.assertRaises(ValueError):
            mcp.build_direct_payload({"repositoryUrls": []})

    def test_summarize_and_extract_readmes_tool_calls(self) -> None:
        calls = []

        def fake_post(url: str, headers: dict[str, str], body: bytes) -> tuple[int, str]:
            calls.append((url, headers, json.loads(body.decode("utf-8"))))
            return 200, json.dumps(self.sample_rows)

        resp = mcp.handle_rpc_message(
            {
                "jsonrpc": "2.0",
                "id": 3,
                "method": "tools/call",
                "params": {
                    "name": "summarize_github_ecosystem",
                    "arguments": {"searchQuery": "language:python stars:>1000", "maxTotalChargeUsd": 0.25},
                },
            },
            token="test-token",
            http_post=fake_post,
        )
        self.assertFalse(resp["result"]["isError"])
        data = resp["result"]["structuredContent"]
        self.assertEqual(data["totalRepositories"], 3)
        self.assertEqual(data["missingLicenseCount"], 1)
        self.assertEqual(data["primaryLanguages"][0]["name"], "Python")
        self.assertIn("maxTotalChargeUsd=0.25", calls[0][0])
        self.assertFalse(calls[0][2]["includeReadme"])

        docs = mcp.handle_tool_call(
            "extract_github_readmes",
            {"repositoryUrls": ["https://github.com/octocat/Spoon-Knife"], "licenseQuery": "mit", "maxReadmeChars": 400},
            token="test-token",
            http_post=fake_post,
        )
        self.assertEqual(docs["matchedCount"], 1)
        self.assertTrue(docs["query"]["includeReadme"])
        self.assertEqual(docs["query"]["mode"], "direct")
        self.assertEqual(len(docs["documents"][0]["readme_content"]), 400)
        self.assertTrue(docs["documents"][0]["truncated"])

    def test_manifests_and_hygiene(self) -> None:
        server_json = json.loads((REPO_ROOT / "server.json").read_text(encoding="utf-8"))
        self.assertEqual(server_json["name"], "io.github.benthepythondev00/github-repository-intelligence")
        self.assertLessEqual(len(server_json["description"]), 100)
        self.assertEqual(server_json["websiteUrl"], mcp.ACTOR_URL)
        schema = json.loads((REPO_ROOT / "schema.jsonld").read_text(encoding="utf-8"))
        self.assertEqual(schema["@context"], "https://schema.org")
        self.assertEqual(schema["@graph"][0]["@type"], "SoftwareSourceCode")
        glama = json.loads((REPO_ROOT / "glama.json").read_text(encoding="utf-8"))
        self.assertIn("benthepythondev00", glama["maintainers"])


if __name__ == "__main__":
    unittest.main()
