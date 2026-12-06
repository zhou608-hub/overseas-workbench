/* ---------- 2. 状态 ---------- */
var ST = {
  demo: true,
  tab: 'overview',
  range: '7d',
  dFrom: '', dTo: '',
  wh: [],      // 空 = 全部
  cust: [],
  ch: [],
  subtab: { inb:'wh', out:'wh', st:'ch', inv:'age', cus:'' },
  issSt: 'open', issType: '',
  cusCls: '',
  page: { inb:1, out:1, inv:1, cus:1, st:1, log:1, iss:1 },
  pageSize: 12,
  cloud: false,
  covTotal: 0, covBad: 0, covDetail: [],
  syncState: 'ok',   // ok | syncing | offline
  lastSync: null
};
var DATA = { orders:[], inbound:[], inventory:[], sources:[], logs:[], asOf: today0() };
