# CSV / 粘贴导入与 XLSX·XLS 解析

> 本文件是模块的「当前状态卡」。接手时先读这里，再读 DECISIONS.md，最后看最近一次会话记录。
> 只描述本模块，不写别人的模块。

- 模块 ID：`60-import-xls`
- 层：`feature` · 构建顺序：`60`
- 依赖：`10-core-data`
- 负责人：待分配

## 职责边界

文件导入底层：CSV/TSV 解析、Excel 直接粘贴、XLSX（ZIP+inflate+OOXML）与 XLS（CFB+BIFF8）纯前端解析、字段自动映射。

**本模块拥有这些文件**（改它们只影响本模块）

```
  200_xlsx_xls.js         26213 B
  300_csv.js              13931 B
```

**本模块主要函数**：inflateRaw、utf8、unzip、xml、tags、attr、dec、serialToStr、isDateFmt、readXlsx、readXls、readArrayBuffer、openFile、openImport、drawImport、parseTable、autoMap、parseDT …共 19 个

**不要在这里改**：其他模块的 `src/`、`workbench.json` 的 order、事件路由（在 `95-runtime`）。

## 已知口径与限制

- 自研解析器，不引 CDN/第三方库，保证离线与分享可用
- Excel 日期以序列号出现，必须按本地时区还原：`(serial-25569)*86400000 + getTimezoneOffset()*60000`
- xls 走 mini stream 分支（<4096 字节的小文件），两条路径都要能过

## 状态

- [x] 功能已实现并接入页面
- [x] 已在本机浏览器自测（空数据 / 全量数据两种状态）
- [ ] 待真实业务数据验证
- [ ] 待补充边界用例

## 下一步

1. 若要支持 .xlsb 或 .ods，在 readArrayBuffer 里加魔数分支

## 最近一次会话

- 摘要：工程化迁移，8 个手工拼接分片按函数边界拆到模块目录，函数集合 151/151 与旧产物一致
- 下一步：详见上方「下一步」
- 记录：`sessions/60-import-xls/20261206-2250.md`
