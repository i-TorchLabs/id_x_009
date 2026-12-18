"""Offline release tests. No real remotes, containers, HTTP requests or system services."""

import importlib.util
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import call, patch

SCRIPT = Path(__file__).resolve().parents[1] / "ops" / "web_release.py"
spec = importlib.util.spec_from_file_location("web_release", SCRIPT)
web = importlib.util.module_from_spec(spec)
spec.loader.exec_module(web)


class ReleaseTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.state = self.root / "state"
        self.state.mkdir()
        self.repo = self.root / "repo"
        self.repo.mkdir()
        self.replace("REPO", self.repo)
        self.replace("STATE", self.state)

    def replace(self, name, *args, **kwargs):
        stub = patch.object(web, name, *args, **kwargs)
        self.addCleanup(stub.stop)
        return stub.start()

    def test_fetch_keeps_checkout_and_fences_build_files(self):
        def git(*args):
            return subprocess.check_output(["git", "-C", str(self.repo), *args], text=True).strip()

        def save(name):
            path = self.repo / name
            path.parent.mkdir(exist_ok=True, parents=True)
            path.write_text("test")
            git("add", name)
            git("-c", "user.name=Test", "-c", "user.email=test@example.org",
                "-c", "commit.gpgsign=false", "commit", "-qm", "test")
            git("update-ref", "refs/heads/master", "HEAD")
            return git("rev-parse", "HEAD")

        git("init", "-q")
        git("symbolic-ref", "HEAD", "refs/heads/master")
        git("remote", "add", "origin", str(self.repo))
        approved = save("web/Dockerfile")
        save("web/src/view.tsx")
        save("web/public/logo.svg")
        wanted = save("ops/up.sh")
        newer = save("web/package-lock.json")
        git("checkout", "-q", "--detach", approved)
        git("update-ref", "refs/heads/master", wanted)
        self.assertEqual(web.fetch_target(approved), wanted)
        self.assertEqual(git("rev-parse", "HEAD"), approved)
        self.assertFalse((self.repo / "ops/up.sh").exists())
        git("update-ref", "refs/heads/master", newer)
        with self.assertRaisesRegex(RuntimeError, "依赖"):
            web.fetch_target(approved)

    def stub_release(self):
        self.replace("fetch_target", return_value="commit")
        self.replace("git", return_value="tree")
        self.replace("active", return_value=["old", "old-image"])
        self.replace("label", return_value="")
        self.build = self.replace("build", return_value="candidate")
        self.probe = self.replace("probe", return_value="assets")
        self.switch = self.replace("switch")

    def test_unchanged_tree_is_a_noop(self):
        self.stub_release()
        web.label.return_value = "tree"
        web.release("sync", "base")
        self.build.assert_not_called()
        self.switch.assert_not_called()

    def test_changed_tree_switches_after_preflight(self):
        self.stub_release()
        web.release("sync", "base")
        self.probe.assert_called_once_with("candidate")
        self.switch.assert_called_once_with(["old", "old-image"], "candidate", "assets")

    def test_build_failure_never_stops_existing_web_or_retries_bad_tree(self):
        self.stub_release()
        self.build.side_effect = RuntimeError("build failed")
        with self.assertRaises(RuntimeError):
            web.release("sync", "base")
        web.release("sync", "base")
        self.build.assert_called_once()
        self.switch.assert_not_called()

    def test_probe_failure_keeps_current_web(self):
        self.stub_release()
        self.probe.side_effect = RuntimeError("missing chunk")
        with self.assertRaises(RuntimeError):
            web.release("sync", "base")
        self.switch.assert_not_called()

    def test_newer_master_during_build_is_not_overwritten(self):
        self.stub_release()
        web.fetch_target.side_effect = ["first", "newer"]
        web.release("sync", "base")
        self.switch.assert_not_called()
        self.assertFalse((self.state / "blocked-tree").exists())

    def test_failure_after_start_restores_original(self):
        self.replace("active", return_value=["old", "before"])
        self.replace("image_id", return_value="before")
        self.replace("fingerprint", return_value="before-assets")
        pod = self.replace("pod", return_value="new")
        self.replace("wait_ready", side_effect=RuntimeError("asset mismatch"))
        restore = self.replace("restore")
        with self.assertRaises(RuntimeError):
            web.switch(["old", "before"], "after", "after-assets")
        self.assertIn(call("start", "new"), pod.call_args_list)
        self.assertNotIn(call("rm", "old"), pod.call_args_list)
        restore.assert_called_once_with("old", "new", "before", "before-assets")

    def test_manual_rollback_stops_automatic_redeployment(self):
        self.stub_release()
        self.replace("image_id", return_value="backup")
        web.label.return_value = "tree"
        web.release("rollback")
        web.label.return_value = ""
        web.release("sync", "base")
        self.build.assert_not_called()
        self.switch.assert_called_once_with(["old", "old-image"], "backup", "assets")


if __name__ == "__main__":
    unittest.main()
