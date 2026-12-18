# OpenProbe 前端发布

适用于本仓库 ops/up.sh 启动的标准 Podman Pod。学校维护者可以选择手动发布，或在服务器上一次性启用自动检查。单独推送代码不会安装定时器，也不会直接连接学校服务器。

## 首次启用

由维护者使用原部署用户，在 Linux 发布机的 id_x_009 仓库根目录执行。自动模式适用于非 root 用户和 systemd 用户服务，要求有 Python 3.8+、Git 2.29+、tar、Podman，以及能非交互读取 origin 的账号。确认 master 的写入与合并权限仅授予受信任的前端发布者。启用后，他们合入的前端代码将能在生产环境运行。

先确认是标准的 id_x_009、id_x_009-web、id_x_009-haproxy 服务，Web 无持久数据、额外环境变量、挂载、自定义运行参数或其他编排管理。工具仅检查部分配置。Compose、多实例、定制部署请使用原有发布流程。构建时建议至少有 4 GB **可用**内存。切换会短暂中断网页，请在维护窗口首次执行。

```bash
git status --short --branch
# 确认位于 master，工作区干净，审核 origin 以及待合并的代码
git pull --ff-only origin master
./ops/up.sh --web-status
# 阅读 ops/web_release.py 和 ops/install_web_timer.sh，确认允许自动发布后执行
./ops/up.sh --install-web-timer
```

安装命令会先检查并尝试发布一次，然后启用用户级定时器。默认使用本机 HTTP 入口 127.0.0.1:8009。若映射端口不同，执行命令前先 export POD_PORT 为实际端口。独立前端命令不读取 ops/.env。无需把密码、令牌或 SSH 私钥写入仓库或定时任务。

```bash
systemctl --user list-timers id_x_009-web-sync.timer
journalctl --user -u id_x_009-web-sync.service -n 60 --no-pager
loginctl show-user "$USER" -p Linger
```

若 Linger=no，请让管理员按学校政策确认用户退出登录后服务会继续运行。定时器只在用户服务管理器运行期间生效。首次发布后从校园网打开 /f/009/home 与 /f/009/dashboard，分别在榜单、评测集选择条件、收起左栏并重新展开，确认正文变宽、结果保留。

## 自动模式的边界

- 每次检查结束约五分钟后再次检查。只 fetch origin/master，使用独立的 refs/openprobe/web-master，保持工作目录和 HEAD 不变。运行的是安装时复制到 ~/.local/share/id_x_009-web 的审核版本，不自动执行新提交中的运维脚本。
- 根据整个 web 目录的 Git 树判断是否变化。手动部署的旧镜像若还没有版本标签，首次会构建一次。普通页面代码与静态资源改动可自动发布。若 web/src、web/public 以外的前端文件有变动，或 origin 更换、提交历史回退，停止自动发布。维护者应先停用定时器，核实变动、快进同步并重新安装。发布脚本自身的升级也需要重新安装。
- 构建只使用已提交的 web 目录和仓库规定的两个构建参数，不启动数据库、后端或评测任务。先把候选镜像绑定到临时回环端口，检查登录页、首页、公开榜单和引用的脚本及样式。切换后通过本机 HAProxy 比对这些资源。验证一致才删除旧 Web 容器，保留上一个镜像为 localhost/id_x_009-web:previous。
- 构建、预检失败时保留现有服务。切换失败会尝试恢复原容器。已失败或被回退的前端版本会暂停自动重试，直到新前端版本到来或维护者手动重试。若主机断电或进程被强制终止，请检查 id_x_009-web-backup 与 id_x_009-web-candidate，确认当前镜像和流量后再恢复。不要重启整个 Pod 来处理未完成的切换。

## 手动操作及回退

以下命令各自独立。停用定时器后先确认 service 已结束，再进行手动发布、回退或其他运维。自动同步不会修改本地 HEAD，手动发布前须先确认检出版本。

```bash
# 暂停定时器，不中断正在进行的发布
systemctl --user disable --now id_x_009-web-sync.timer
systemctl --user is-active id_x_009-web-sync.service

# 仅查看运行中 Web 的镜像、提交和资源摘要
./ops/up.sh --web-status

# 在干净的 master 目录手动发布当前提交，或重试已修复的环境故障
git pull --ff-only origin master
./ops/up.sh --web-only

# 仅需撤回时执行。使用保留的上一版镜像重建 Web，并暂停被撤版本的自动重试
./ops/up.sh --web-rollback

# 审核基线未变时恢复定时检查
systemctl --user enable --now id_x_009-web-sync.timer
```

原有 ./ops/up.sh 继续用于首次安装或补齐缺失容器。显式 --build 会重建后端镜像，已有标准 Web 容器时还会强制构建并切换已提交的前端。日常改页面只需 --web-only 或启用定时器。请勿与其他部署命令并发运行。

若服务器的版本和资源已经更新、域名仍返回旧版，检查 8009 对应的转发目标、其他实例或上游缓存。不要仅凭 HTTP 200 判断版本。若构建日志出现 SIGKILL，请核对系统内存及 OOM 记录。
