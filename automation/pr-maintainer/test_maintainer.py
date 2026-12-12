import unittest
from unittest.mock import Mock
from maintainer import path_allowed, sensitive, feature_context, verification, ai_review
from unittest.mock import patch

class PolicyTests(unittest.TestCase):
    def test_path_traversal(self):
        for path in ("../a", "a/../b", "a//b", "/a", "a\\b"):
            self.assertFalse(path_allowed(path, ["*"]))
    def test_sensitive_paths(self):
        for path in (".github/workflows/ci.yml", "automation/pr-maintainer/policy.json",
                     "packages/a/tests/x.js", "packages/a/package.json",
                     "packages/a/install-desktop.ps1", "packages/a/foo.test.js"):
            self.assertTrue(sensitive(path))
        self.assertFalse(sensitive("packages/a/lib/render.js"))
    def test_feature_mapping(self):
        config={"features":[{"id":"x","paths":["packages/x/*"]}]}
        self.assertEqual(feature_context(config,["packages/x/lib/a.js"])[0]["id"],"x")
        self.assertEqual(feature_context(config,["packages/y/a.js"]),[])
    def test_behind_base_blocks(self):
        gh=Mock()
        gh.call.return_value={"behind_by":1}
        pr={"head":{"sha":"a"*40},"base":{"sha":"b"*40}}
        self.assertFalse(verification(gh,pr,{})[0])
    def test_missing_provider_blocks(self):
        with patch.dict("os.environ",{},clear=True):
            with self.assertRaises(RuntimeError):
                ai_review({}, {})
    def test_inconsistent_model_blocks(self):
        with patch.dict("os.environ",{"AI_PROVIDER":"openai","AI_MODEL":"test","AI_API_KEY":"test"},clear=True):
            with patch("maintainer.request",return_value={"choices":[{"message":{"content":'{"verdict":"pass","summary":"x","findings":["bug"],"repairs":[]}'}}]}):
                with self.assertRaises(RuntimeError):
                    ai_review({}, {})
if __name__ == "__main__":
    unittest.main()
