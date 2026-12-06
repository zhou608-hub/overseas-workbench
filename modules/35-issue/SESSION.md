# 异常跟进

> 本文件是模块的「当前状态卡」。接手时先读这里，再读 DECISIONS.md，最后看最近一次会话记录。
> 只描述本模块，不写别人的模块。

- 模块 ID：`35-issue`
- 层：`feature` · 构建顺序：`35`
- 依赖：`20-filter`、`61-ops-ext`
- 负责人：待分配

## 职责边界

异常跟进：按 8 类规则从真实数据自动识别异常、分级 P0/P1/P2、四档状态跟进、责任人/处理记录、CSV 导出。

**本模块拥有这些文件**（改它们只影响本模块）

```
  010_calc.js              4561 B
  200_view.js              7730 B
  300_drawer.js            5960 B
```

**本模块主要函数**：loadIssLocal、saveIssLocal、issId、calcIssues、setIssue、renderIssue、saveIssCloud、openIssue、saveIssueForm、pushIssueCloud、exportIssues

**不要在这里改**：其他模块的 `src/`、`workbench.json` 的 order、事件路由（在 `95-runtime`）。

## 已知口径与限制

- 异常编号 = 类型|单号，状态绑在业务对象上，重新抓数不会冲掉跟进记录
- 列表上限 600 条（按等级排序截断），KPI 仍按全量统计，避免 2 万单拖死页面

## 状态

- [x] 功能已实现并接入页面
- [x] 已在本机浏览器自测（空数据 / 全量数据两种状态）
- [ ] 待真实业务数据验证
- [ ] 待补充边界用例

## 下一步

1. 若要「超时自动升级」，需要定时任务扫描并用 updatedAt 判断挂起时长

## 最近一次会话

- 摘要：工程化迁移，8 个手工拼接分片按函数边界拆到模块目录，函数集合 151/151 与旧产物一致
- 下一步：详见上方「下一步」
- 记录：`sessions/35-issue/20261206-2250.md`
