# 轨迹 / 关联关系 / 余额 / 客户分类数据层

> 本文件是模块的「当前状态卡」。接手时先读这里，再读 DECISIONS.md，最后看最近一次会话记录。
> 只描述本模块，不写别人的模块。

- 模块 ID：`61-ops-ext`
- 层：`feature` · 构建顺序：`61`
- 依赖：`10-core-data`
- 负责人：待分配

## 职责边界

运营扩展数据层：轨迹聚合与回填、客户关联关系、账户余额、充值流水、自定义分类规则引擎、导入模板下载。

**本模块拥有这些文件**（改它们只影响本模块）

```
  010_ops_data.js         11764 B
```

**本模块主要函数**：defaultClassRules、loadOpsLocal、saveOpsLocal、money、normTrk、balOf、relOf、rechargeSum、rechargeList、applyTracks、aggregateTracks、ruleMatch、classOf、clsTag、downloadTemplate、trackCoverage、trackStatusCard

**不要在这里改**：其他模块的 `src/`、`workbench.json` 的 order、事件路由（在 `95-runtime`）。

## 已知口径与限制

- 扩展数据是「追加型」，不改订单主数据；轨迹只回填 online/delivered 两个字段
- 分类规则按顺序匹配第一条命中，无条件规则作兜底；保存时自动补「其他」防未分类

## 状态

- [x] 功能已实现并接入页面
- [x] 已在本机浏览器自测（空数据 / 全量数据两种状态）
- [ ] 待真实业务数据验证
- [ ] 待补充边界用例

## 下一步

1. 若充值接口后续开放，把 applySeed 里的 recharges 换成接口数据，页面无需改

## 最近一次会话

- 摘要：工程化迁移，8 个手工拼接分片按函数边界拆到模块目录，函数集合 151/151 与旧产物一致
- 下一步：详见上方「下一步」
- 记录：`sessions/61-ops-ext/20261206-2250.md`
