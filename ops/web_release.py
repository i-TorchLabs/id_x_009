"""Release only the Next.js container of the standard id_x_009 Podman pod."""

import argparse
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import signal
import subprocess
import sys
import tempfile
import time
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

POD = "id_x_009"
WEB = POD + "-web"
IMAGE = "localhost/" + WEB
CURRENT, PREVIOUS = IMAGE + ":latest", IMAGE + ":previous"
NEXT, BACKUP = WEB + "-candidate", WEB + "-backup"
TREE = "cn.openprobe.web.tree"
REV = "org.opencontainers.image.revision"
STATE = Path.home() / ".local" / "state" / WEB
REPO = Path(__file__).resolve().parents[1]
PORT = 8009


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def output(*args, timeout=60):
    return subprocess.check_output(args, stdin=subprocess.DEVNULL, timeout=timeout,
                                   text=True).strip()


def git(*args):
    return output("git", "-C", str(REPO), *args, timeout=120)


def pod(*args):
    return output("podman", *args)


def exists(name):
    rc = subprocess.run(["podman", "container", "exists", name], timeout=15).returncode
    require(rc in (0, 1), "Podman 无法确认容器状态")
    return rc == 0


def inspect(name, fmt):
    return pod("container", "inspect", name, "--format", fmt)


def image_id(tag):
    return pod("image", "inspect", tag, "--format", "{{.Id}}")


def label(image, key):
    value = pod("image", "inspect", image, "--format", '{{index .Labels "' + key + '"}}')
    return value if re.fullmatch("[a-f0-9]{40,64}", value) else ""


def active():
    """Only replace the stock, stateless Web container. Never access the service .env."""
    require(not exists(NEXT) and not exists(BACKUP), "有未结束的切换，请检查候选与备份容器")
    group = pod("pod", "inspect", POD, "--format", "{{.Id}}")
    for name in (WEB, POD + "-haproxy"):
        require(inspect(name, "{{.Pod}} {{.State.Status}}") == group + " running",
                name + " 未运行或不在预期的 Pod 中")
    fmt = ('{{len .Mounts}} {{.HostConfig.RestartPolicy.Name}} '
           '{{.HostConfig.Privileged}} {{.HostConfig.ReadonlyRootfs}} {{.Config.User}} '
           '{{json .Config.Cmd}} {{json .Config.Entrypoint}} '
           '{{range .Config.Env}}{{if eq . "TZ=Asia/Hong_Kong"}}TZ_OK{{end}}{{end}}')
    expected = '0 unless-stopped false false app ["npm","start"] ["docker-entrypoint.sh"] TZ_OK'
    require(inspect(WEB, fmt) == expected, "非默认 Web 容器配置，停止自动切换")
    keys = inspect(WEB, '{{range .Config.Env}}{{index (split . "=") 0}} {{end}}').upper().split()
    allowed = set("PATH CONTAINER NODE_VERSION YARN_VERSION TZ PORT HOSTNAME NODE_ENV HOME "
                  "NO_PROXY HTTP_PROXY HTTPS_PROXY FTP_PROXY ALL_PROXY".split())
    require(set(keys) <= allowed, "Web 有额外环境变量，停止自动切换")
    return inspect(WEB, "{{.Id}} {{.Image}}").split()


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def fingerprint(port):
    """Probe the actual frontend and its assets, never GraphQL or an authenticated page."""
    client = build_opener(ProxyHandler({}), NoRedirect())

    def get(path):
        req = Request(f"http://127.0.0.1:{port}" + path, headers={"Cache-Control": "no-cache"})
        with client.open(req, timeout=4) as response:
            data = response.read(16_000_001)
            require(response.status == 200 and 0 < len(data) <= 16_000_000, "无效的 Web 响应")
            return data

    digest = hashlib.sha256()
    checked = set()
    for page in ("login", "home", "dashboard"):
        html = get("/f/009/" + page)
        files = sorted(set(re.findall(
            rb'(?:src|href)="(/_next/static/[a-zA-Z0-9_./~-]+\.(?:css|js))"', html)))
        require(b"OpenProbe" in html and 1 <= len(files) <= 80
                and any(f.endswith(b".js") for f in files)
                and any(f.endswith(b".css") for f in files), "页面缺少前端资源 " + page)
        digest.update(page.encode())
        for path in files:
            require(b"/../" not in path, "资源路径异常")
            digest.update(path)
            if path not in checked:
                digest.update(get(path.decode()))
                checked.add(path)
    return digest.hexdigest()


def wait_ready(port, expected=None):
    deadline = time.monotonic() + 45
    while True:
        try:
            actual = fingerprint(port)
            require(expected is None or actual == expected, "入口返回的版本与待发布镜像不符")
            return actual
        except (OSError, ValueError, RuntimeError):
            if time.monotonic() >= deadline:
                raise
            time.sleep(1)


def probe(image):
    """Boot the exact candidate outside the live Pod, bound to loopback only."""
    cid = pod("run", "-d", "--pull=never", "-p", "127.0.0.1::2000", image)
    try:
        host, port = pod("port", cid, "2000/tcp").rsplit(":", 1)
        require(host == "127.0.0.1", "预检端口必须在本机回环地址上")
        return wait_ready(int(port))
    finally:
        pod("rm", "-f", cid)


def fetch_target(approved):
    """Fetch objects only. Do not check out or execute ops code from a new commit."""
    ref = "refs/openprobe/web-master"
    git("fetch", "--no-tags", "--no-write-fetch-head", "origin", "refs/heads/master:" + ref)
    revision = git("rev-parse", "--verify", ref + "^{commit}")
    git("merge-base", "--is-ancestor", approved, revision)
    diff = git("diff", "--no-ext-diff", "--name-only", approved, revision, "--",
               "web", ":(exclude)web/src/**", ":(exclude)web/public/**")
    require(not diff, "前端构建文件或依赖已变更，需维护者审核并重新启用定时任务")
    return revision


def build(revision, tree):
    # Refuse links/gitlinks. Never copy the local worktree, .env, or private Git metadata.
    entries = git("ls-tree", "-r", revision + ":web").splitlines()
    require(entries and all(row.startswith(("100644 blob ", "100755 blob ")) for row in entries),
            "前端构建目录包含链接或特殊文件")
    with tempfile.TemporaryDirectory(prefix=WEB + "-") as tmp:
        archive = subprocess.check_output(["git", "-C", str(REPO), "archive", revision + ":web"])
        subprocess.run(["tar", "-xf", "-", "-C", tmp], input=archive, check=True)
        tag = IMAGE + ":candidate"
        subprocess.run(["podman", "build", "--format", "docker", "--label", REV + "=" + revision,
                        "--label", TREE + "=" + tree, "-t", tag, "-f", str(Path(tmp) / "Dockerfile"),
                        "--build-arg", "NEXT_PUBLIC_BASE_URL=",
                        "--build-arg", "NEXT_PUBLIC_SUB_VERSION=/b/id_x_009/graphql", tmp],
                       check=True, timeout=1800)
        image = image_id(tag)
        require(label(image, TREE) == tree and label(image, REV) == revision, "构建版本不一致")
        return image


def restore(old, new, image, before):
    if exists(WEB) and inspect(WEB, "{{.Id}}") == new:
        if inspect(new, "{{.State.Running}}") == "true":
            pod("stop", "-t", "10", new)
        pod("rename", new, NEXT)
    if exists(BACKUP) and inspect(BACKUP, "{{.Id}}") == old:
        pod("rename", old, WEB)
    require(inspect(WEB, "{{.Id}}") == old, "原容器名称发生变化，需人工核对")
    if inspect(old, "{{.State.Running}}") != "true":
        pod("start", old)
    pod("tag", image, CURRENT)
    wait_ready(PORT, before)
    if exists(NEXT) and inspect(NEXT, "{{.Id}}") == new:
        pod("rm", new)
    print("已恢复并复查原 Web 容器", old[:12])


def switch(original, image, expected):
    old, previous = original
    require(active() == original, "构建期间 Web 容器发生变化")
    latest = image_id(CURRENT)
    if latest not in (previous, image):
        # A previous --build could have moved :latest without replacing the live container.
        pod("tag", latest, IMAGE + ":unapplied")
    require(image != previous, "目标镜像已在运行")
    before = fingerprint(PORT)
    new = pod("create", "--pull=never", "--pod", POD, "--name", NEXT, "--restart", "unless-stopped",
              "-e", "TZ=Asia/Hong_Kong", "--health-cmd",
              "wget -q -O /dev/null http://127.0.0.1:2000/ || exit 1",
              "--health-interval", "15s", "--health-timeout", "5s", "--health-retries", "10",
              "--health-start-period", "20s", image)
    try:
        pod("stop", "-t", "10", old)
        pod("rename", old, BACKUP)
        pod("rename", new, WEB)
        pod("start", new)
        wait_ready(PORT, expected)
        require(inspect(WEB, "{{.Id}} {{.Image}}") == new + " " + image, "生效镜像不符")
        pod("tag", previous, PREVIOUS)
        pod("tag", image, CURRENT)
    except BaseException:
        print("切换未通过，尝试恢复原 Web", file=sys.stderr)
        restore(old, new, previous, before)
        raise
    # Commit point: the new service is healthy and the previous image is tagged.
    pod("rm", old)
    print("Web 已切换", previous[:12], "->", image[:12], "资源摘要", expected[:12])


def release(action, approved=None):
    blocked = STATE / "blocked-tree"
    if action == "status":
        _, image = active()
        print("当前镜像", image[:12], "latest", image_id(CURRENT)[:12],
              "提交", label(image, REV) or "旧版未标记", "资源摘要", fingerprint(PORT)[:12])
        if blocked.exists():
            print("自动发布暂停重试的前端版本", blocked.read_text().strip())
        return
    if action == "rollback":
        original = active()
        image = image_id(PREVIOUS)
        expected = probe(image)
        require(image != original[1], "回退镜像已经是当前版本")
        blocked.write_text(label(original[1], TREE))
        switch(original, image, expected)
        return

    auto = action == "sync"
    if auto:
        revision = fetch_target(approved)
    else:
        revision = git("rev-parse", "HEAD")
        require(not git("status", "--porcelain", "--", "web"), "请先提交或保留好 web 目录的改动")
    tree = git("rev-parse", revision + ":web")
    original = active()
    if auto and blocked.exists() and blocked.read_text().strip() == tree:
        print("本版本之前已失败或回退，跳过自动重试", tree[:12])
        return
    if action != "rebuild" and label(original[1], TREE) == tree:
        print("Web 内容未变", tree[:12])
        return
    running = label(original[1], REV)
    if running:
        # The timer fetches without advancing the deployment checkout's HEAD.
        git("merge-base", "--is-ancestor", running, revision)
    print("准备发布", revision[:12], "web", tree[:12], flush=True)
    try:
        image = build(revision, tree)
        expected = probe(image)
    except BaseException:
        blocked.write_text(tree)
        raise
    # A transient fetch failure should not quarantine a good build.
    if auto and fetch_target(approved) != revision:
        print("构建期间 master 有更新，留待下一轮")
        return
    if image != original[1]:
        try:
            switch(original, image, expected)
        except BaseException:
            blocked.write_text(tree)
            raise
    blocked.unlink(missing_ok=True)


def interrupted(signum, frame):
    raise InterruptedError(f"收到终止信号 {signum}")


def main():
    global REPO, PORT
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("status", "publish", "sync", "rebuild", "rollback"))
    parser.add_argument("--port", default=8009, type=int)
    args = parser.parse_args()
    approved = None
    signal.signal(signal.SIGTERM, interrupted)
    PORT = args.port
    if args.action == "sync":
        cfg = json.loads(Path(__file__).with_name("approved.json").read_text())
        REPO, PORT, approved = Path(cfg["repo"]), cfg["port"], cfg["revision"]
        require(hashlib.sha256(git("remote", "get-url", "origin").encode()).hexdigest() == cfg["origin"],
                "origin 已更改，请重新审核")
    require(0 < PORT <= 65535, "端口不合法")
    os.environ.update(GIT_TERMINAL_PROMPT="0", GIT_ASKPASS="/bin/false")
    STATE.mkdir(mode=0o700, parents=True, exist_ok=True)
    with (STATE / "release.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        release(args.action, approved)


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as error:
        sys.exit(f"[web] {error}")
