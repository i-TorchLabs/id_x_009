#!/usr/bin/env bash
# Explicit, one-time opt-in by the operator of the existing rootless Podman pod.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
port="${1:-8009}"
if [[ $EUID == 0 || $(uname -s) != Linux ]]; then
  echo "仅支持 Linux 上运行该 Pod 的非 root 用户。" >&2
  exit 1
fi
systemctl --user list-unit-files --type=timer --no-pager >/dev/null
if systemctl --user is-active --quiet id_x_009-web-sync.timer ||
   systemctl --user is-active --quiet id_x_009-web-sync.service; then
  echo "请先停用已有定时器并等待发布完成，再重新审核安装。" >&2
  exit 1
fi
if [[ -n $(git status --porcelain -- ops web) ]]; then
  echo "请先核实 ops、web 的未提交改动。" >&2
  exit 1
fi
# Keep the reviewed runner separate: future fetches must not change the host program.
data="$HOME/.local/share/id_x_009-web"
units="$HOME/.config/systemd/user"
unit=id_x_009-web-sync
mkdir -p "$data" "$units"
python3 -I ops/web_release.py status --port "$port"
python3 -I - "$data" "$port" <<'PY'
from pathlib import Path
import hashlib
import json
import os
import subprocess
import sys

def git(*args):
    return subprocess.check_output(["git", *args], text=True).strip()

origin = git("remote", "get-url", "origin")
revision = git("rev-parse", "HEAD")
head = subprocess.check_output(["git", "ls-remote", "--exit-code", "origin", "refs/heads/master"],
                               text=True, env={**os.environ, "GIT_TERMINAL_PROMPT": "0"}).split()[0]
if revision != head:
    sys.exit("请先同步并审核当前 origin/master。")
cfg = dict(repo=str(Path.cwd()), port=int(sys.argv[2]), revision=revision,
           origin=hashlib.sha256(origin.encode()).hexdigest())
root = Path(sys.argv[1])
for name, data in [("approved.json", json.dumps(cfg).encode()),
                   ("web_release.py", Path("ops/web_release.py").read_bytes())]:
    tmp = root / (name + ".tmp")
    tmp.write_bytes(data)
    tmp.replace(root / name)
print("已固定审核版本", revision[:12])
PY
cat >"$units/$unit.service" <<'UNIT'
[Unit]
Description=Check and release OpenProbe frontend from approved master

[Service]
Type=oneshot
UMask=0077
TimeoutStartSec=45min
ExecStart=/usr/bin/python3 -I %h/.local/share/id_x_009-web/web_release.py sync
UNIT
cat >"$units/$unit.timer" <<'UNIT'
[Unit]
Description=Watch OpenProbe web changes every five minutes

[Timer]
OnStartupSec=5min
OnUnitInactiveSec=5min

[Install]
WantedBy=timers.target
UNIT
systemctl --user daemon-reload
systemctl --user start "$unit.service"
systemctl --user enable --now "$unit.timer"
echo "已启用 $unit.timer。请核对学校入口和当前用户的 Linger 状态。"
