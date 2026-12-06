# 事件路由、刷新、初始化与备份

> 本文件是模块的「当前状态卡」。接手时先读这里，再读 DECISIONS.md，最后看最近一次会话记录。
> 只描述本模块，不写别人的模块。

- 模块 ID：`95-runtime`
- 层：`runtime` · 构建顺序：`95`
- 依赖：`*`
- 负责人：待分配

## 职责边界

事件路由（单一 click/change 委托）、多选筛选控件、refresh 统一刷新入口、数据源表单读取、备份恢复、初始化与 boot。

**本模块拥有这些文件**（改它们只影响本模块）

```
  300_toast.js              359 B
  310_multiselect.js       1884 B
  320_refresh.js           1147 B
  330_backup.js            1775 B
  340_events.js           13938 B
  350_sticky.js             308 B
  360_init.js              3372 B
```

**本模块主要函数**：toast、buildMS、syncMS、closeMS、refresh、doBackup、doRestore、bindEvents、closeDrawer、copyText、fallbackCopy、saveSource、syncSticky、init、boot

**不要在这里改**：其他模块的 `src/`、`workbench.json` 的 order、事件路由（在 `95-runtime`）。

## 已知口径与限制

- 所有 DOM 事件走同一个委托，新增 action 必须在 bindEvents 里加分支，否则按钮没反应（wb.py check 会报）
- refresh 是唯一刷新入口，任何模块不要自己 render

## 状态

- [x] 功能已实现并接入页面
- [x] 已在本机浏览器自测（空数据 / 全量数据两种状态）
- [ ] 待真实业务数据验证
- [ ] 待补充边界用例

## 下一步

1. 事件分支已 60+ 个，若继续膨胀可按模块拆 handler 表

## 最近一次会话

- 摘要：工程化迁移，8 个手工拼接分片按函数边界拆到模块目录，函数集合 151/151 与旧产物一致
- 下一步：详见上方「下一步」
- 记录：`sessions/95-runtime/20261206-2250.md`
