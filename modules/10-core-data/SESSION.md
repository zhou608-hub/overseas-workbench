# 常量 / 工具 / 状态 / 持久化

> 本文件是模块的「当前状态卡」。接手时先读这里，再读 DECISIONS.md，最后看最近一次会话记录。
> 只描述本模块，不写别人的模块。

- 模块 ID：`10-core-data`
- 层：`core` · 构建顺序：`10`
- 依赖：`00-core-shell`
- 负责人：待分配

## 职责边界

全局常量（阈值 TH、LS_KEY、DB_IDS）、通用工具（时间/数字/金额格式化、字符串转义、工作日计算）、状态容器 ST/DATA、seed 注入、localStorage 持久化。

**本模块拥有这些文件**（改它们只影响本模块）

```
  010_const.js              759 B
  020_util.js              2816 B
  030_state.js              567 B
  040_seed.js              2273 B
  050_defaults.js           137 B
  060_persist.js            750 B
```

**本模块主要函数**：rngFactory、pad2、dayKey、dayKeyToTs、today0、addDays、hoursBetween、fmtMD、fmtMDH、fmtYMD、num、pct、hDist、esc、busdaysBetween、uid、applySeed、genDemo …共 22 个

**不要在这里改**：其他模块的 `src/`、`workbench.json` 的 order、事件路由（在 `95-runtime`）。

## 已知口径与限制

- TH 阈值是口径源头：out=24 / online=36 / track=2 工作日 / shelve=24（48 为二级）
- genDemo 在无 seed 时保持空数组，绝不生成占位数据

## 状态

- [x] 功能已实现并接入页面
- [x] 已在本机浏览器自测（空数据 / 全量数据两种状态）
- [ ] 待真实业务数据验证
- [ ] 待补充边界用例

## 下一步

1. 阈值要做成可配置的话，加在 ST 里并持久化，不要直接改 TH

## 最近一次会话

- 摘要：工程化迁移，8 个手工拼接分片按函数边界拆到模块目录，函数集合 151/151 与旧产物一致
- 下一步：详见上方「下一步」
- 记录：`sessions/10-core-data/20261206-2250.md`
