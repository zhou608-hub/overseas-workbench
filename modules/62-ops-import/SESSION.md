# 追加型导入器与分类规则编辑器

> 本文件是模块的「当前状态卡」。接手时先读这里，再读 DECISIONS.md，最后看最近一次会话记录。
> 只描述本模块，不写别人的模块。

- 模块 ID：`62-ops-import`
- 层：`feature` · 构建顺序：`62`
- 依赖：`61-ops-ext`、`60-import-xls`
- 负责人：待分配

## 职责边界

追加型导入器（轨迹/关联关系/充值/余额四类）与客户分类规则可视化编辑器。

**本模块拥有这些文件**（改它们只影响本模块）

```
  010_ops_import.js       28328 B
```

**本模块主要函数**：openOpsImport、drawOps、OPPreview、parsePasted、autoMapOps、applyOpsImport、handleOpsFile、openClassRules、collectClassDom、drawClassRules、saveClassRules

**不要在这里改**：其他模块的 `src/`、`workbench.json` 的 order、事件路由（在 `95-runtime`）。

## 已知口径与限制

- 导入是合并而非替换：同键覆盖、异键保留、完全重复跳过（客户+时间+金额）
- 轨迹导入后报告匹配率，低于 60% 明确警告，避免「导入成功但其实一条没匹配上」

## 状态

- [x] 功能已实现并接入页面
- [x] 已在本机浏览器自测（空数据 / 全量数据两种状态）
- [ ] 待真实业务数据验证
- [ ] 待补充边界用例

## 下一步

1. 若要做「按客户拆分导入」，可在预览页加客户代码过滤

## 最近一次会话

- 摘要：工程化迁移，8 个手工拼接分片按函数边界拆到模块目录，函数集合 151/151 与旧产物一致
- 下一步：详见上方「下一步」
- 记录：`sessions/62-ops-import/20261206-2250.md`
