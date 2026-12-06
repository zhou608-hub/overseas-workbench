/* ============================================================
   海外仓运营分析工作台 · 数据层 / 计算层
   架构：数据层（读写）→ 计算层（纯函数）→ 渲染层（DOM）
   调用链单向，渲染统一由 refresh() 调度
   ============================================================ */

/* ---------- 0. 常量 ---------- */
var DB_IDS = {
  ds:   'RZTWtxq1KSXIgR2HYsFrbx',
  log:  'fOqZ0u0aJt2iFqqvvFNzgb',
  snap: 'uwlcJ06T4gV1Fas0IpTN3D'
};
var LS_KEY = 'wb_owh_v1';
var TH = { out: 24, online: 36, track: 2, shelve: 24, shelve2: 48 };

var WHS = [];     // 仓库列表由真实数据注入，不预置
var CUSTS = [];   // 客户列表由真实数据注入
var CHS = [];     // 渠道列表由真实数据注入
