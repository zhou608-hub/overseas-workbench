# 协作规范

这份规范的目的只有一个：**让多个模块、多个人、多台设备同时推进时，互不踩脚**。

---

## 1. 改动的第一步：认领模块

```bash
python tools/wb.py session open <模块ID> --by 你的名字
```

`session open` 的语义是「这台机器上有人正在改这个模块」。**同一时间同一个模块只允许一个人持有。**

如果你只是看、不改，不要 open，直接 `resume` 读上下文即可。

---

## 2. 只改自己模块的文件

允许改：

```
modules/<你的模块>/src/           ← 你的全部代码
modules/<你的模块>/SESSION.md      ← 当前状态
modules/<你的模块>/DECISIONS.md    ← 决策（只追加）
sessions/<你的模块>/*.md           ← 会话记录
```

需要跨模块改时，按情况处理：

| 情况 | 做法 |
|---|---|
| 要复用别的模块的函数 | 直接调用（依赖已声明），不要复制代码 |
| 要改别的模块的函数签名 | **不要改**。在 `DECISIONS.md` 记下需求，找该模块负责人改 |
| 要加全局常量/工具 | 提到 `10-core-data`，不要在自己的模块里另起一套 |
| 要加按钮/交互 | 按钮写在你的模块，事件分支必须是别人在 `95-runtime` 加，或你改 `95-runtime` 后在会话里注明（这是唯一允许的公共文件改动） |
| 要加新页面 | `90-ui-shell` 的 `TABS` + `95-runtime` 的 `RENDERERS`，两处 `k` 必须一致 |

---

## 3. 提交前必做三项

```bash
python tools/wb.py build      # 能构建
python tools/wb.py check      # 无重复定义、无「有按钮没事件」
python tools/wb.py verify     # 影响面只落在自己的模块
```

`verify` 的输出要贴进会话记录。如果影响面越界（你改了 A 模块却动了 B 模块的函数），先解释清楚再提交。

若差异确认无误，更新基准并一起提交：

```bash
python tools/wb.py baseline --yes
git add baseline/ && git commit -m "baseline: 更新一致性基准"
```

---

## 4. 提交信息

格式：

```
<模块>: <动词> <对象>

例：
struct: 接入轨迹导入，派送时效改为按跟踪号回填
customer: 增加余额与充值展示，分类规则支持自定义
core-data: 修正 Excel 序列号时区换算
```

`<模块>` 用模块 ID 去掉数字前缀（`struct` / `customer` / `core-data`），便于 `git log --oneline | grep struct` 追溯。

一次提交只做一件事。**不要**把「加功能」和「改格式」混在一起——`verify` 里就分不清哪些是真实改动。

---

## 5. 收尾：写会话记录

```bash
python tools/wb.py session close <模块ID> \
  --summary "做了什么（一句话，可验证）" \
  --next "下次从哪继续（具体到文件或函数）"
```

同时在 `DECISIONS.md` 追加一条，如果你做了**会影响别人的决定**：

```markdown
## D002 派送时效改为按跟踪号回填

- **背景**：订单接口不返回上网/签收时间，之前整段留空。
- **决定**：轨迹按 `tracking_no` 匹配，最早事件为上网、Delivered 为签收。
- **代价 / 约束**：不导入轨迹时该页指标为空，需运营配合导数据。
- **影响文件**：`modules/32-structure/src/010_calc.js`
```

决策要写「被否的方案」——三个月后有人问「为什么不用另一种做法」，答案在这里，不用重新讨论一遍。

---

## 6. 会话记录的边界（别误解）

会话记录**不保存聊天原文**，保存的是可执行的上文：

- 这个模块负责什么、不负责什么
- 上次改到哪、为什么这么改
- 下一步具体做什么
- 涉及哪些文件、哪些提交

好处是不会因为换人/换设备丢失上下文；代价是细节讨论过程不留档（要留就写进 `DECISIONS.md`）。

---

## 7. 冲突处理

**同一模块两人同时改**：Git 冲突是正常的，不要靠「谁先 push」解决。约定：后来者 `resume` 读完、`git pull` 合并、在自己的会话里写明「与 XXX 的改动合并点」。

**`workbench.json` 冲突**：这个文件是模块清单，最容易冲突。处理原则：按 `order` 排序后合并，不要手工乱序。改完后跑 `doctor` 确认依赖闭包没断。

**`95-runtime` 的 `340_events.js` 冲突**：事件是集中式委托，多人同时加分支必冲突。解决办法是按模块拆出独立 handler 文件（`34x_events_<module>.js`），只保留路由；这属于结构性改动，先提 issue 再动。

---

## 8. 删模块

```bash
# 1. 从 workbench.json 移除该模块（不要只删目录）
# 2. 删除 modules/<id> 与 sessions/<id>
# 3. build + check + verify，确认没有悬空引用
python tools/wb.py build && python tools/wb.py check
```

`check --verbose` 会列出跨模块调用，若还有别的模块调用被删的函数，会显式报出来。
