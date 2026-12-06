# 海外仓运营分析工作台

单文件 HTML 工作台（7 个分析模块 + 数据源管理），源码按业务模块拆分，构建可复现，模块会话可跨设备接续。

当前规模：**18 个模块 / 41 个源文件 / 151 个函数 / 构建产物 266,694 字节**（不含内嵌数据）。

---

## 一、新设备恢复（从零到能跑，约 5 分钟）

前提：装好 **Git**、**Python 3.9+**（脚本只用标准库，无第三方依赖）。

```bash
# 1. 拿代码
git clone <仓库地址> overseas-workbench && cd overseas-workbench

# 2. 自检（会检查编码、换行、模块完整性、依赖闭包）
python tools/wb.py doctor

# 3. 构建模板（生成 dist/app.template.html）
python tools/wb.py build

# 4. 一致性校验（应显示「与基准完全一致」）
python tools/wb.py verify

# 5. 打开看效果
#    双击 dist/app.template.html —— 无数据时显示引导页，这是正常状态
```

要看到**真实数据**，还需要凭证和抓数（见第五节）。

> `dist/app.template.html` 不入库（可重现产物）。clone 后必须先 `build` 一次。

---

## 二、目录结构

```
overseas-workbench/
├── README.md                  ← 本文件
├── CONTRIBUTING.md            ← 协作与提交规范
├── docs/github-setup.md       ← 同步到 GitHub 的完整流程（含排查表）
├── .githooks/pre-push         ← 推送前自动跑构建 + 边界检查
├── workbench.json             ← 唯一真相源：模块清单、构建顺序、依赖
├── tools/wb.py                ← 统一 CLI（构建/校验/会话/自检）
│
├── modules/                   ← 全部源码，按业务模块隔离
│   ├── 00-core-shell/
│   │   ├── src/000_shell.html        ← HTML 骨架 + 全局 CSS
│   │   ├── SESSION.md                ← 当前状态卡（接手先读这个）
│   │   └── DECISIONS.md              ← 设计决策（只追加）
│   ├── 10-core-data/  …（共 18 个）
│   └── 95-runtime/
│
├── sessions/                  ← 每次会话的独立记录（按模块分目录）
│   ├── 32-structure/20261206-2257.md
│   └── …
│
├── datasources/               ← 数据抓取层（与页面解耦）
│   └── wms/
│       ├── wms_pull.py               ← 抓数脚本（SOAP 调 WMS）
│       ├── config.example.json       ← 配置模板（脱敏，入库）
│       ├── config.local.json         ← 真实凭证（不入库！）
│       └── 接口实测.md                ← 已探明的接口/方法/字段
│
├── baseline/                  ← 一致性基准（入库）
│   ├── fingerprint.json              ← 函数名 + 函数体哈希
│   └── template.sha256
│
├── dist/                      ← 产物（不入库，可重现）
│   ├── app.template.html             ← 构建产物（无数据）
│   ├── seed.json                     ← 抓数产物
│   └── 海外仓运营分析工作台.html        ← 内嵌数据的成品
│
└── device.json                ← 本机标识（不入库，首次运行自动生成）
```

**为什么源码按业务拆**：一个模块的改动只落在 `modules/<id>/src/` 下，两个人在不同模块上并行开发时，不会因为抢同一个文件产生冲突。改派送分析不需要动客户档案的文件。

---

## 三、三条命令

| 命令 | 作用 | 什么时候跑 |
|---|---|---|
| `python tools/wb.py build` | 按 `workbench.json` 的 order 拼接所有模块，生成模板 | 每次改完源码 |
| `python tools/wb.py check` | 检查重复函数定义、重复顶层 var、有按钮没事件处理 | 提交前 |
| `python tools/wb.py verify` | 与 baseline 比对，列出「新增/删除/修改了哪些函数」及其所属模块 | 提交前，或怀疑改坏了 |

辅助命令：

```bash
python tools/wb.py status          # 模块一览：文件数/行数/函数数/最近会话
python tools/wb.py build --check   # 只算指纹不写文件（CI 用）
python tools/wb.py session list    # 所有模块的会话记录
```

`verify` 的输出示例：

```
一致性校验
  基准 sha256 29363a31… / 当前 8f21b0cc…
  + 新增函数 2: calcCost, renderCost
  ~ 函数体变化 1: calcStructure
     影响模块 32-structure    calcStructure
     影响模块 45-cost         calcCost, renderCost
```

这就是「改动范围」的机器判定：**只看你该动的模块被动过，其他模块没被误伤**。

---

## 四、模块清单

| ID | 层 | 职责 | 依赖 |
|---|---|---|---|
| `00-core-shell` | shell | HTML 骨架、全局 CSS 变量与组件样式 | — |
| `10-core-data` | core | 常量阈值、时间/数字工具、状态容器、seed 注入、本地持久化 | shell |
| `11-core-cloud` | core | 资料库数据表读写、同步日志、无 SDK 时降级 | core-data |
| `90-ui-kit` | ui | SVG 图表、KPI 卡、标签、表格封装（纯函数） | core-data |
| `90-ui-shell` | ui | 顶部导航、页头状态、空状态页、覆盖告警条 | ui-kit |
| `20-filter` | core | 时间范围 + 仓库/客户/渠道三维筛选 | core-data |
| `30-inbound` | feature | 上架分析（达成率、时效、未上架、缺单号） | filter, ui-kit |
| `31-outbound` | feature | 出库分析（达成率、P90、打包时长、交运及时率） | filter, ui-kit |
| `32-structure` | feature | 订单结构·派送分析（渠道/州分布、派送时效） | filter, ui-kit |
| `33-inventory` | feature | 库存健康（库龄、周转、滞销、缺货、账实） | filter, ui-kit |
| `34-customer` | feature | 客户健康档案（评分、余额、充值、归属、分类） | filter, ops-ext |
| `35-issue` | feature | 异常跟进（8 类规则、分级、状态、导出） | filter, ops-ext |
| `40-dashboard` | feature | 总览与今日待处理 | filter, ui-kit |
| `50-datasource` | feature | 数据源配置、API 对接、同步日志 | cloud |
| `60-import-xls` | feature | CSV/粘贴导入、XLSX/XLS 纯前端解析 | core-data |
| `61-ops-ext` | feature | 轨迹/关联关系/余额/客户分类数据层 | core-data |
| `62-ops-import` | feature | 追加型导入器、分类规则编辑器 | ops-ext, import-xls |
| `95-runtime` | runtime | 事件路由、刷新入口、初始化、备份恢复 | *（全部） |

每个模块的 `SESSION.md` 里有该模块的职责、文件清单、已知口径限制、下一步。

---

## 五、数据管线（凭证与抓数）

**凭证绝不入库。** 目录里有两个同名不同后缀的配置：

```
datasources/wms/config.example.json   ← 入库，只有占位符
datasources/wms/config.local.json     ← 不入库，真凭证
```

在新设备上恢复抓数能力：

```bash
cd datasources/wms
cp config.example.json config.local.json
# 编辑 config.local.json，填入 appToken / appKey（accounts[] 支持多客户）
```

然后：

```bash
python datasources/wms/wms_pull.py --check --days 30    # 验通，看各账号数据量
python datasources/wms/wms_pull.py --all --days 30      # 抓数 + 生成页面
python datasources/wms/wms_pull.py --embed              # 用已有 seed 重新生成页面
```

产物落在 `dist/`：`seed.json`、`海外仓运营分析工作台.html`（全量）、`海外仓工作台_在线版.html`（近 2 天切片，用于发布到在线链接）。

**注意 `--embed` 依赖 `dist/app.template.html`**，所以顺序是 `wb.py build` → `wms_pull.py --all`。

---

## 六、一致性：保证什么，不保证什么

| 对象 | 是否跨设备一致 | 机制 |
|---|---|---|
| 源码 → 模板产物 | **保证字节一致** | 固定拼接顺序（workbench.json 的 order）、UTF-8、统一 LF、文件按名排序 |
| 函数集合与函数体 | **保证** | `baseline/fingerprint.json` + `verify` |
| 数据产物（内嵌 seed 的 HTML） | **不保证字节一致** | seed 含 `generatedAt`、抓数时刻的「已过 24h」判定，跨机器必然不同 |
| 页面渲染结果 | 保证同数据下一致 | 无随机数（`uid` 用 Math.random 只用于本地临时 id，不进产物） |

所以团队约定是：

- **源和模板用 Git 保证一致**（可校验哈希）
- **数据产物各自生成**，靠 `seed.json` 的记录数 + 日期范围 + 指纹沟通，而不是对比 HTML 字节

`verify` 报「与基准完全一致」指的是模板。数据版差异是正常的。

`.gitattributes` 强制 `eol=lf`，`doctor` 会拦住 CRLF/BOM —— 这两项是 Windows/macOS 混用时最常见的「同一份代码产出不同」的根因。

---

## 七、新增一个模块

```bash
python tools/wb.py new-module 45-cost \
  --title "成本分析" \
  --layer feature \
  --order 45 \
  --depends 20-filter 90-ui-kit
```

它会：创建 `modules/45-cost/src/010_main.js` + `SESSION.md` + `DECISIONS.md`，并把模块登记进 `workbench.json`（按 order 自动排序插入）。

然后：

1. 在 `src/` 里写代码。**文件名前缀决定同模块内的拼接顺序**（010、020…），跨模块顺序由 order 决定。
2. 如果是新页面：在 `modules/90-ui-shell/src/100_tabs.js` 的 `TABS` 加一项，在 `modules/95-runtime/src/320_refresh.js` 的 `RENDERERS` 加同名项 —— 两处的 `k` 必须一致。
3. 按钮的 `data-act` 要在 `modules/95-runtime/src/340_events.js` 里加分支，否则 `check` 会报「有按钮没事件处理」。
4. `build` → `check` → `verify`。
5. `session open 45-cost --by 你的名字`。

**依赖方向**：feature 层可以依赖 core/ui，不能反向依赖。`check --verbose` 会列出跨模块调用，反向依赖会在这里暴露。

---

## 八、接续某个模块的会话（核心）

### 本地接续（同一台机器，隔了几天）

```bash
python tools/wb.py session resume 32-structure
```

会打印：模块元数据、文件清单、`SESSION.md` 全文、`DECISIONS.md`、最近 3 次会话摘要、该模块最近 5 条提交。看完就知道上次改到哪、为什么这么改、下一步是什么。

### 跨设备接续（同事或另一台机器）

```bash
git pull
python tools/wb.py doctor
python tools/wb.py session resume 32-structure
python tools/wb.py session open 32-structure --by 你的名字
# …改代码…
python tools/wb.py build && python tools/wb.py check && python tools/wb.py verify
python tools/wb.py session close 32-structure \
  --summary "做了什么" --next "下次接着做什么"
git add -A && git commit -m "struct: …" && git push
```

`session close` 会同时更新两处：

- `sessions/32-structure/<时间>.md` —— 这次会话的完整记录（追加，不覆盖历史）
- `modules/32-structure/SESSION.md` 的「最近一次会话」段 —— 覆盖式，永远是最新状态

**边界说明（重要）**：会话记录同步的是**可执行的上文**——模块边界、设计决策、改动范围、当前状态、下一步待办、涉及的提交。它**不同步对话原文**。接手的人（或 AI）读完 `resume` 的输出，能准确接着改，不需要重放之前的聊天。

这也是为什么每个模块要有独立的 `DECISIONS.md`：决策一旦写下，就不会因为换人、换设备而丢失或被误改。

### 会话目录长什么样

```
sessions/32-structure/
├── 20261206-2250.md   ← 工程化迁移
└── 20261206-2257.md   ← 轨迹导入
```

只追加，不删除。要追溯「为什么派送时效是空的」，翻决策记录，不靠回忆。

---

## 八点五、同步到 GitHub

完整流程见 **[docs/github-setup.md](docs/github-setup.md)**（准备 → 建仓 → 关联 → 认证 → 推送 → 日常同步 → 排查）。最短路径：

```bash
# 一次性：配身份 + 关联远端
git config --global user.name "你的名字"
git config --global user.email "你的GitHub邮箱"
git remote add origin https://github.com/yourname/overseas-workbench.git

# 首次推送（分支已是 main）
git push -u origin main

# 以后每次
git pull --rebase && git add -A && git commit -m "模块: 改动" && git push
```

仓库已配置：
- 分支 `main`（与 GitHub 默认一致）
- `.githooks/pre-push` 已启用 —— 推送前自动跑 `build --check` + `check`，不通过就拦住
- `.gitignore` 排除 `dist/`、`config.local.json`、`.workbuddy/`，推送清单 109 个文件、最大 28KB

## 九、需要你提供的前置信息

| # | 信息 | 用途 | 是否阻塞 |
|---|---|---|---|
| 1 | **Git 仓库地址**（及是否已有内容） | 让多设备真正同步 | 阻塞跨设备 |
| 2 | Git 托管方（GitHub / GitLab / 内网 Gitea / CNB） | 决定认证方式与 CI 配置 | 阻塞推送 |
| 3 | **现有模块清单确认**：是否认可这 18 个模块的划分，有没有要合并/拆分的 | 目录结构与职责边界一旦定，改名成本高 | 建议先定 |
| 4 | **构建命令**：是否沿用 `python tools/wb.py build`，还是要接 npm/CI | 影响 CI 与钩子写法 | 不阻塞本地 |
| 5 | Node 是否可用（≥18） | 若要加构建期校验（如 ESLint、headless 渲染断言） | 不阻塞，属增强 |
| 6 | 协作者数量与分工 | 决定是否要 CODEOWNERS、模块负责人 | 不阻塞 |
| 7 | 数据凭证的保管方式（谁持有 appToken/appKey） | 新设备恢复抓数 | 阻塞抓数，不阻塞开发 |

**当前状态**：本地仓库已就绪 —— 分支 `main`、3 次提交、推送前钩子已启用、`.gitignore` 已排除凭证与产物。**只差远端地址**。

拿到地址后（或直接告诉我，我来执行）：

```bash
git remote add origin https://github.com/你的用户名/overseas-workbench.git
git push -u origin main
```

推送前建议先配好提交身份（否则 GitHub 不关联你的账号）：

```bash
git config --global user.name "你的名字"
git config --global user.email "你的GitHub邮箱"
```

---

## 十、常见问题

**Q：`verify` 报差异，但我只是加了个函数？**
正常。差异就是改动范围。确认差异都在你负责的模块里，然后 `python tools/wb.py baseline --yes` 建立新基准，一起提交。

**Q：`dist/app.template.html` 为什么不在 Git 里？**
它是可重现产物。入库会导致每次构建都产生无意义 diff。需要成品时 `build` 一次即可，哈希由 `baseline/template.sha256` 保证一致。

**Q：数据版 HTML 为什么两台机器大小不同？**
seed 里含抓数时间戳和「已过 24h」的实时判定，跨机器必然不同。这不是 bug。要比对就比 `seed.json` 的记录数和日期范围。

**Q：改一个模块会不会影响别的？**
文件层面不会（各自目录）。逻辑层面可能，因为共用 `ST`/`DATA`。所以改完必须 `verify` 看影响面，并在该模块 `DECISIONS.md` 记一笔。

**Q：两个人同时改同一个模块怎么办？**
Git 会冲突，这是预期的。约定：**同一时间只让一个人持有某个模块**（`session open` 即视为持有）。要并行就拆模块，而不是抢文件。
