# 资料库数据表读写与同步日志

> 本文件是模块的「当前状态卡」。接手时先读这里，再读 DECISIONS.md，最后看最近一次会话记录。
> 只描述本模块，不写别人的模块。

- 模块 ID：`11-core-cloud`
- 层：`core` · 构建顺序：`11`
- 依赖：`10-core-data`
- 负责人：待分配

## 职责边界

资料库数据表（数据源配置 / 同步日志 / 日报快照 / 异常跟进）的读写封装，以及本地无 SDK 时的降级。

**本模块拥有这些文件**（改它们只影响本模块）

```
  010_cloud.js             4733 B
  300_addlog.js             257 B
```

**本模块主要函数**：sdb、withTimeout、cloudLoadSources、cloudLoadLogs、cloudPushSource、cloudPushLog、cloudPushSnapshot、addLog

**不要在这里改**：其他模块的 `src/`、`workbench.json` 的 order、事件路由（在 `95-runtime`）。

## 已知口径与限制

- SDK 缺失时所有 cloud* 函数必须静默降级，页面不能因此白屏
- 查询统一 6 秒超时（withTimeout），避免云端慢拖死首屏

## 状态

- [x] 功能已实现并接入页面
- [x] 已在本机浏览器自测（空数据 / 全量数据两种状态）
- [ ] 待真实业务数据验证
- [ ] 待补充边界用例

## 下一步

1. 新增表时先建表拿 databaseId，再在 DB_IDS 里登记

## 最近一次会话

- 摘要：工程化迁移，8 个手工拼接分片按函数边界拆到模块目录，函数集合 151/151 与旧产物一致
- 下一步：详见上方「下一步」
- 记录：`sessions/11-core-cloud/20261206-2250.md`
