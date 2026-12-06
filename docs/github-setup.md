# 同步到 GitHub：从本地到远程的完整流程

> 面向本项目当前状态：**本地已有 Git 仓库、3 次提交、分支 `main`、尚未关联远端**。
> 每一步都写清「目的 / 命令 / 预期结果」，照着做即可。

---

## 0. 速查：如果你只想跑命令

```bash
# ① 配置身份（只需一次，全机生效）
git config --global user.name "你的名字"
git config --global user.email "你的GitHub邮箱"

# ② 在 GitHub 网页建一个空仓库（不要勾 README/.gitignore/LICENSE）
#    拿到地址，例如 https://github.com/yourname/overseas-workbench.git

# ③ 关联并推送
cd "E:/0-work/2-工作台"
git remote add origin https://github.com/yourname/overseas-workbench.git
git push -u origin main

# ④ 以后每次改完
python tools/wb.py build && python tools/wb.py check && python tools/wb.py verify
git pull --rebase
git add -A && git commit -m "struct: 你的改动"
git push
```

以下为每一步的详细说明。

---

## 1. 准备工作

### 1.1 确认 Git 已安装

**目的**：版本控制的基础工具。

**命令**

```bash
git --version
```

**预期结果**

```
git version 2.55.0.windows.3
```

你这台机器已经装好了，跳过安装。若换新机器没有 Git：装 [Git for Windows](https://git-scm.com/download/win)，一路默认，装完在「Git Bash」里执行上面的命令。

---

### 1.2 配置提交身份（重要，别跳过）

**目的**：每次提交都会记录作者名和邮箱。GitHub 靠**邮箱**把提交关联到你的账号，显示头像、计入贡献图。配错了不会报错，但你的提交在 GitHub 上会是「无头像的陌生人」。

**命令**

```bash
git config --global user.name "你的名字"
git config --global user.email "你的GitHub邮箱"
```

**预期结果**

```bash
git config --global user.name    # 回显：你的名字
git config --global user.email   # 回显：你的邮箱
```

**两个坑**

- 邮箱必须是**你在 GitHub 账号里验证过的邮箱**（Settings → Emails），否则不关联。
- 用 `--global`，不要用 `--local`。项目级的配置在换设备后会丢。

**本项目的现状**：3 个已存在的提交作者是 `舟 <dev@local>`（我代跑时用的临时身份）。这不影响代码，只是 GitHub 上不显示头像关联。要修正历史提交（**仅在你还没推送时可用**）：

```bash
# 配好 user.name / user.email 之后执行，会把 3 个提交的作者改写成当前身份
git rebase --root --exec 'git commit --amend --no-edit --reset-author'
```

> 一旦推送过就别再改写历史，会影响别人。首次推送前做这件事最干净。

---

### 1.3 检查本地仓库状态

**目的**：确认要推的东西是对的，且没有夹带凭证。

**命令**

```bash
cd "E:/0-work/2-工作台"

git status                 # 工作区是否干净
git branch                 # 在哪个分支
git log --oneline | head   # 有哪些提交
git ls-files | wc -l       # 会被推送的文件数
```

**预期结果**

```
On branch main
nothing to commit, working tree clean
* main
607ad97 fix(wb): status 最近会话列不再截断扩展名
…
109
```

**已经验证过的两件事**

| 检查项 | 结果 |
|---|---|
| 敏感文件（`config.local.json` / token / .env） | 不在推送清单里 |
| 大文件（9.6MB 数据版 HTML） | 已被 `.gitignore` 排除，最大文件 28KB |

推送前建议再自查一遍：

```bash
git ls-files | grep -iE "config\.local|secret|\.env|token|credential" || echo "无敏感文件 ✓"
```

---

## 2. 本地仓库：已完成的部分

**目的**：理解「为什么不用再 init」。

本项目的本地仓库已经就绪，不需要 `git init` 和 `git add`：

- ✅ 已 `git init`
- ✅ 已有 3 次提交
- ✅ 分支已从 `master` 改名为 `main`（与 GitHub 默认一致）
- ✅ `.gitignore` / `.gitattributes` 已配置
- ✅ 推送前钩子已启用（`.githooks/pre-push`，自动跑构建与边界检查）

**分支选择：`main` 还是 `master`？**

| 选项 | 说明 |
|---|---|
| **`main`（本项目已用）** | GitHub 新建仓库的默认分支名，新协作者不会困惑 |
| `master` | Git 老默认名。GitHub 仍支持，但新建仓库默认是 `main` |

结论：**统一用 `main`**。如果你手上还有别的老仓库用 `master`，不必强改，两边不冲突。

---

## 3. 在 GitHub 创建远程仓库

**目的**：建一个空仓库作为同步目标。

**操作**（网页）

1. 打开 https://github.com/new
2. **Repository name**：`overseas-workbench`（或你喜欢的名字）
3. **Visibility**：建议 **Private**（私有）
   - 项目含业务口径、客户字段结构、接口说明，公开没必要
4. **不要勾选**下面三项：
   - ❌ Add a README file
   - ❌ Add .gitignore
   - ❌ Choose a license
5. 点 **Create repository**

**为什么要「空仓库」**：本地已经有 README 和提交。如果远端也有 README，首次推送会因「历史不相关」被拒（`refusing to merge unrelated histories`），要多一步 `--allow-unrelated-histories`。**建空仓库可以直接推，最省事。**

**预期结果**

创建后页面显示一段 Quick setup，形如：

```
https://github.com/yourname/overseas-workbench.git
```

这就是你的仓库地址。

---

## 4. 关联远端仓库

**目的**：告诉本地 Git「同步到哪里」。这个动作叫添加 remote，只做一次。

**命令**

```bash
git remote add origin https://github.com/yourname/overseas-workbench.git

# 确认
git remote -v
```

**预期结果**

```
origin  https://github.com/yourname/overseas-workbench.git (fetch)
origin  https://github.com/yourname/overseas-workbench.git (push)
```

**常见小错**：如果提示 `remote origin already exists`，说明之前加过，改地址用：

```bash
git remote set-url origin https://github.com/yourname/overseas-workbench.git
```

---

## 5. 身份验证：三种方式选一种

**目的**：GitHub 需要确认「推送的人是你」。

> ⚠️ **不能再用账号密码**。GitHub 在 2021 年就移除了密码认证，用密码会报：
> `remote: Support for password authentication was removed on August 13, 2021.`

### 5.1 三种方式对比

| 方式 | 适合谁 | 优点 | 缺点 |
|---|---|---|---|
| **HTTPS + PAT**（推荐先用） | 新手、单机 | 5 分钟搞定，不用管密钥 | token 会过期，需要重新生成 |
| **SSH 密钥**（推荐长期） | 多设备、频繁推送 | 一次配置永久免密 | 初次配置稍复杂 |
| **gh CLI** | 喜欢命令行 | 建仓+认证一步到位 | 要额外装工具 |

---

### 5.2 方式 A：HTTPS + 个人访问令牌（PAT）

**目的**：用「令牌」代替密码。

**步骤**

1. GitHub 右上角头像 → **Settings**
2. 左侧最下 → **Developer settings**
3. **Personal access tokens** → **Tokens (classic)** → **Generate new token (classic)**
4. 填写：
   - **Note**：`workbench-push`
   - **Expiration**：90 天（或 No expiration，看你公司策略）
   - **Scopes**：勾选 **`repo`**（完整仓库读写权限，必须）
5. 点 **Generate token**
6. **复制那串 `ghp_xxx`**——页面只显示一次，关掉就再也看不到

**推送时怎么用**

```bash
git push -u origin main
```

会提示：

```
Username for 'https://github.com': 你的GitHub用户名
Password for 'https://...': 粘贴 PAT（不是账号密码，输入时不显示字符）
```

**预期结果**

```
Enumerating objects: 120, done.
…
To https://github.com/yourname/overseas-workbench.git
 * [new branch]      main -> main
branch 'main' set up to track 'origin/main'.
```

Windows 上会自动用 **Git Credential Manager** 把令牌存进系统凭据管理器，**之后不用再输**。

**令牌过期了怎么办**：重新生成一个，然后清掉旧凭据：

```bash
# Windows
cmdkey /delete:LegacyGeneric:target=git:https://github.com
```

下次推送会重新询问。

---

### 5.3 方式 B：SSH 密钥（长期推荐）

**目的**：本机生成一对密钥，公钥交给 GitHub，之后免密推送。

**步骤 1：生成密钥**

```bash
ssh-keygen -t ed25519 -C "你的GitHub邮箱"
```

一路回车（默认路径 `~/.ssh/id_ed25519`，密码可留空）。

**预期结果**

```
Your identification has been saved in C:\Users\你\.ssh\id_ed25519
Your public key has been saved in C:\Users\你\.ssh\id_ed25519.pub
```

**步骤 2：复制公钥**

```bash
cat ~/.ssh/id_ed25519.pub
```

**步骤 3：添加到 GitHub**

GitHub → Settings → **SSH and GPG keys** → **New SSH key** → 粘贴 → Add。

**步骤 4：验证**

```bash
ssh -T git@github.com
```

**预期结果**（首次会问 `yes/no`，输 `yes`）

```
Hi yourname! You've successfully authenticated, but GitHub does not provide shell access.
```

看到 `successfully authenticated` 就成了。

**步骤 5：把 remote 改成 SSH**

```bash
git remote set-url origin git@github.com:yourname/overseas-workbench.git
```

> SSH 只认 `git@github.com:用户名/仓库.git` 这种格式，不是 https 地址。

---

### 5.4 方式 C：GitHub CLI

```bash
winget install --id GitHub.cli        # 安装
gh auth login                          # 按提示选 GitHub.com → HTTPS → 浏览器登录
gh repo create overseas-workbench --private --source=. --remote=origin --push
```

最后一条命令会**建仓 + 关联 + 推送**一次完成。适合想少点手动操作的人。

---

## 6. 首次推送

**目的**：把本地 3 个提交送到 GitHub。

**命令**

```bash
git push -u origin main
```

`-u` 的作用：把本地 `main` 和远端 `origin/main` 绑定，**以后直接 `git push` 就行**，不用再写 `origin main`。

**预期结果**

```
Enumerating objects: 120, done.
Counting objects: 100% (120/120), done.
Writing objects: 100% (120/120), 312.45 KiB | 1.02 MiB/s, done.
To https://github.com/yourname/overseas-workbench.git
 * [new branch]      main -> main
branch 'main' set up to track 'origin/main'.
```

推送时会先跑本地钩子（本项目已启用）：

```
[pre-push] 1/2 构建校验 …
[pre-push] 2/2 模块边界检查 …
模块边界检查
结论：未发现问题
[pre-push] 通过，开始推送。
```

**验证推送成功**

```bash
git log --oneline origin/main | head -3    # 远端有的提交
git status                                  # 应显示 up to date
```

浏览器打开仓库，应能看到 `modules/`、`tools/`、`README.md`、`baseline/` 等目录，**且看不到 `dist/`、`wms/`、`config.local.json`**——这是对的，它们被 `.gitignore` 排除了。

---

## 7. 第二台设备：把项目拉下来

**目的**：在新机器上获得同一份代码。

```bash
git clone https://github.com/yourname/overseas-workbench.git
cd overseas-workbench

python tools/wb.py doctor    # 预期：结论「可以构建」
python tools/wb.py build     # 预期：sha256 29363a31afed38ff…
python tools/wb.py verify    # 预期：✓ 与基准完全一致（字节级）
```

克隆后**没有 `dist/` 目录**是正常的：产物不入库，`build` 一次就有了。

要恢复抓数能力：

```bash
cd datasources/wms
cp config.example.json config.local.json
# 编辑 config.local.json，填入 appToken / appKey
```

---

## 8. 日常同步循环

**目的**：把「改 → 验 → 提 → 推」固化成肌肉记忆。

```bash
# ① 先拉，避免在旧代码上改
git pull --rebase

# ② 改代码（只动你负责的模块）
python tools/wb.py session open 32-structure --by 舟

# ③ 三重校验，缺一不可
python tools/wb.py build
python tools/wb.py check
python tools/wb.py verify      # 看改动是否只落在预期模块

# ④ 提交
git add -A
git commit -m "struct: 派送时效改为按跟踪号回填"

# ⑤ 推送（钩子会自动再校验一次）
git push

# ⑥ 收尾，写会话记录
python tools/wb.py session close 32-structure \
  --summary "…" --next "…"
```

**为什么 `pull --rebase` 而不是 `pull`**：`rebase` 把你的本地提交「接」到远端最新提交之后，历史是一条直线。默认的 `merge` 会造出「Merge branch 'main' of …」这类无意义提交，多人协作时越滚越乱。

**提交信息格式**（`CONTRIBUTING.md` 有约定）：

```
<模块>: <动词> <对象>
例：struct: 接入轨迹导入
    customer: 增加余额展示
```

---

## 9. 常见失败情形排查

| 报错 | 原因 | 处理 |
|---|---|---|
| `Support for password authentication was removed` | 用了账号密码 | 改用 PAT 或 SSH（见第 5 节） |
| `Authentication failed` / `403` | PAT 过期、或没勾 `repo` 权限 | 重新生成 token，`cmdkey /delete` 清旧凭据 |
| `Permission denied (publickey)` | SSH key 没加、或 remote 用了 https | `ssh -T git@github.com` 测试；`git remote set-url` 改 SSH 地址 |
| `! [rejected] main -> main (non-fast-forward)` / `fetch first` | 远端有你本地没有的提交（别人推过） | `git pull --rebase` 后再 push |
| `refusing to merge unrelated histories` | 远端建仓时勾了 README，两边历史无关 | `git pull --rebase origin main --allow-unrelated-histories` |
| `fatal: remote origin already exists` | 已配过 remote | `git remote set-url origin <新地址>` |
| `error: src refspec main does not match any` | 分支名不对，或还没提交 | `git branch` 确认；`git log` 确认有提交 |
| `warning: LF will be replaced by CRLF` | Windows 换行转换提示 | 本项目有 `.gitattributes`（强制 LF），属正常提示，可忽略 |
| `file is 123.45 MB; this exceeds GitHub's file size limit` | 大文件进了暂存区 | `git rm --cached <文件>` + 写进 `.gitignore`；本项目已排除 9.6MB 产物 |
| `RPC failed; HTTP 413` / 推送中途断开 | 单次体积过大或网络不稳 | `git config http.postBuffer 524288000`，或改用 SSH |
| `Your local changes would be overwritten by merge` | 有未提交改动又要 pull | `git stash` → `pull` → `git stash pop` |
| `pre-push` 钩子挡住推送 | 构建失败或有「按钮没事件」 | 按提示修；确认无风险才用 `git push --no-verify` |

**排查通用三步**

```bash
git status              # 现在什么状态
git remote -v           # 远端地址对不对
git log --oneline -5    # 本地有哪些提交
```

绝大多数问题出在「远端地址错」或「本地落后远端」。

---

## 10. 多人协作注意事项

### 10.1 模块持锁（本项目特有）

本项目的模块是物理隔离的，所以并行开发的核心规矩很简单：

```bash
python tools/wb.py session open <模块ID> --by 你的名字   # 视为持有该模块
```

**同一时间只让一个人持有同一个模块。** 要并行，就分模块，不要抢同一个文件。

### 10.2 冲突高发文件

| 文件 | 为什么冲突 | 怎么处理 |
|---|---|---|
| `workbench.json` | 模块清单，新增模块必改 | 按 `order` 排序合并；改完跑 `doctor` 确认依赖没断 |
| `modules/95-runtime/src/340_events.js` | 所有按钮事件集中在这里 | 冲突时按功能块合并，别整段覆盖 |
| `baseline/fingerprint.json` | 每次改动都会变 | 由 `verify` + `baseline --yes` 生成，**不要手改** |

### 10.3 提交前必做

```bash
git pull --rebase        # 先合远端
python tools/wb.py verify  # 确认改动范围只在自己模块
```

### 10.4 不许做的事

- ❌ `git push --force` 到 `main`（会抹掉别人的提交）
- ❌ 提交 `dist/`、`config.local.json`、`.workbuddy/`（已在 `.gitignore`）
- ❌ 手改 `baseline/`（那是机器生成的）
- ❌ 把别人的模块文件和自己的改动混在一个提交里

### 10.5 代码评审

私有仓库也可以开 Pull Request：开分支 → 推送 → 提 PR → 自己或同事 review 后合并。对小团队，直接推 `main` + 提交前自检也够用；但只要超过两人，建议开 PR。

---

## 10.5 本机网络环境（重要，换设备必看）

**现象**：`https://github.com` 直连超时（`HTTP 000`），但 `api.github.com` 正常。

**实测结论**

| 目标 | 直连 | 走系统代理 |
|---|---|---|
| `github.com` | 超时 | HTTP 200 |
| `api.github.com` | 200 | 200 |
| `git ls-remote` 公共仓库 | `expected flush after ref listing`（数据被截断） | 返回真实 hash |

**已配置**（git 全局，走系统代理 `127.0.0.1:12334`）

```bash
git config --global http.proxy  http://127.0.0.1:12334
git config --global https.proxy http://127.0.0.1:12334
```

**含义**

- **推送时必须开着代理**。代理关了，`git push` 会卡住或报 `Failed to connect`。
- 代理端口因软件而异（Clash 常见 7890、V2Ray 常见 10809、部分加速器 12334）。换设备先确认系统代理端口：

```bash
python -c "import winreg;k=winreg.OpenKey(winreg.HKEY_CURRENT_USER,r'Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings');print(winreg.QueryValueEx(k,'ProxyServer')[0])"
```

**临时关掉代理**（换到可直连的网络时）

```bash
git config --global --unset http.proxy
git config --global --unset https.proxy
```

**若公司网络禁止代理**：用 SSH over 443，绕过 22 端口封锁。在 `~/.ssh/config` 写：

```
Host github.com
  HostName ssh.github.com
  Port 443
  User git
```

---

## 10.6 踩坑：不要在 Windows 上用 `git rebase --exec` 改写作者

**想做**：把已有提交的作者从临时身份改成本人。

**实际**：Git 2.55 on Windows 报 `error: could not mark as interactive: No such file or directory`，随后**整个 `.git` 目录被破坏**——历史、remote、hooks 配置全丢，只剩工作区文件。

**为什么危险**：`.git` 不只有历史，还有远端配置、钩子路径、分支引用。

**正确做法**

```bash
# 只改最后一次提交（最安全）
git commit --amend --reset-author --no-edit

# 或先备份再做批量改写
git branch backup-before-rewrite
pip install git-filter-repo
git filter-repo --force --email-callback 'return b"你的邮箱"'
```

**结论**：本地提交作者写错了、又还没推送，最简单是**不要改写历史**—— amend 最后一次，或直接重新 `git init` 提交一次（本项目就这么处理：4 个提交合并为 1 个初始提交，代价几乎为零）。

**通用原则**：改写历史前先 `git branch backup-xxx`，并确认备份能 `git checkout` 出来再动手。

---

## 11. 本项目的额外提醒

**凭证永远不进 Git**

```
datasources/wms/config.example.json   ← 入库（只有占位符）
datasources/wms/config.local.json     ← 不入库（真 token）
```

新设备上抓数前，先 `cp config.example.json config.local.json` 再填。

**数据版 HTML 不进 Git**

`dist/*.html` 和根目录的 `海外仓运营分析工作台.html` 都在 `.gitignore` 里。它们能用 `wms_pull.py --embed` 重现，入库只会让仓库膨胀。

**不需要提交构建产物**

`dist/app.template.html` 也不入库。一致性由 `baseline/template.sha256` 保证——任何人 clone 后 `build` 都得到同一个 sha256。

---

## 一页流程图

```
本地改代码
   ↓
wb.py build / check / verify   ← 本地钩子也会跑
   ↓
git pull --rebase              ← 先合远端，避免被拒
   ↓
git add -A && git commit -m "模块: 改动"
   ↓
git push                       ← PAT 或 SSH 认证
   ↓
GitHub 仓库更新
   ↓
同事 git pull → wb.py session resume <模块> → 接着改
```
