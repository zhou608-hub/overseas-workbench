
/* ============================================================
   运营扩展层：轨迹 / 客户关联 / 余额与充值 / 客户分类
   —— 全部为"追加型"数据，不改动订单主数据
   ============================================================ */

/* ---------- 1. 容器 ---------- */
DATA.tracks = [];        // 轨迹聚合：每跟踪号一条
DATA.relations = {};     // 客户代码 -> {kf, sales, team, note, at}
DATA.balances = {};      // 客户代码 -> {val, credit, hold, cur, at, src}
DATA.recharges = [];     // 充值/扣费流水
DATA.custClass = { rules: [], override: {}, def: '普通' };
DATA.importStats = {};   // 各导入类型的最后一次结果

var OPS_LS = 'wb_owh_ops_v1';

function defaultClassRules(){
  return [
    { id: 'r-svip', name: 'SVIP', color: 'gold', en: true,
      conds: [{ f: 'nOrder', op: '>=', v: 3000 }] },
    { id: 'r-vip', name: 'VIP', color: 'blue', en: true,
      conds: [{ f: 'nOrder', op: '>=', v: 800 }] },
    { id: 'r-risk', name: '风险', color: 'red', en: true,
      conds: [{ f: 'balance', op: '<', v: 100 }] },
    { id: 'r-normal', name: '普通', color: 'gray', en: true,
      conds: [] }
  ];
}
var CLS_FIELDS = [
  { k:'nOrder',  t:'出库单量',   u:'单' },
  { k:'nInb',    t:'入库单量',   u:'单' },
  { k:'nSku',    t:'在库 SKU',   u:'个' },
  { k:'score',   t:'健康分',     u:'分' },
  { k:'balance', t:'账户余额',   u:'元' },
  { k:'recharge',t:'周期内充值', u:'元' },
  { k:'dead',    t:'滞销 SKU',   u:'个' },
  { k:'excPct',  t:'异常率',     u:'%' },
  { k:'grade',   t:'健康等级',   u:'A/B/C/D' }
];
var CLS_COLORS = { gold:'#b8860b', blue:'#14539a', gray:'#6b7789', red:'#d93025', green:'#0f9d58', purple:'#7b3fa0' };

function loadOpsLocal(){
  try {
    var raw = localStorage.getItem(OPS_LS);
    if (raw) {
      var o = JSON.parse(raw) || {};
      if (o.tracks) DATA.tracks = o.tracks;
      if (o.relations) DATA.relations = o.relations;
      if (o.balances) DATA.balances = o.balances;
      if (o.recharges) DATA.recharges = o.recharges;
      if (o.custClass && o.custClass.rules && o.custClass.rules.length) DATA.custClass = o.custClass;
    }
  } catch (e) { /* 忽略 */ }
  if (!DATA.custClass.rules || !DATA.custClass.rules.length) DATA.custClass.rules = defaultClassRules();
}
function saveOpsLocal(){
  var payload = {
    tracks: DATA.tracks.slice(0, 6000),
    relations: DATA.relations,
    balances: DATA.balances,
    recharges: DATA.recharges.slice(0, 3000),
    custClass: DATA.custClass
  };
  try { localStorage.setItem(OPS_LS, JSON.stringify(payload)); }
  catch (e) {
    // 空间不足：先丢轨迹明细，保住关联/余额/分类
    try {
      payload.tracks = [];
      localStorage.setItem(OPS_LS, JSON.stringify(payload));
    } catch (e2) { /* 静默 */ }
  }
}

/* ---------- 2. 金额与时间工具 ---------- */
function money(v, cur){
  if (v == null || v === '' || isNaN(+v)) return '—';
  var n = +v;
  var s = n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (cur === 'USD' ? '$' : cur === 'EUR' ? '€' : cur === 'CNY' || cur === 'RMB' ? '¥' : '') + s +
    (cur && ['USD', 'EUR', 'CNY', 'RMB'].indexOf(cur) < 0 ? ' ' + cur : '');
}
function normTrk(s){
  return String(s == null ? '' : s).replace(/[\s\-_]/g, '').toUpperCase();
}
function balOf(cust){ return DATA.balances[cust] || null; }
function relOf(cust){ return DATA.relations[cust] || null; }
function rechargeSum(cust, days){
  var from = Date.now() - (days || 90) * 86400000;
  return DATA.recharges.filter(function(r){
    return r.cust === cust && (r.amt > 0) && (r.at || 0) >= from;
  }).reduce(function(a, r){ return a + r.amt; }, 0);
}
function rechargeList(cust){
  return DATA.recharges.filter(function(r){ return r.cust === cust; })
    .sort(function(a, b){ return (b.at || 0) - (a.at || 0); });
}

/* ---------- 3. 轨迹写入订单 ---------- */
function applyTracks(){
  if (!DATA.tracks.length) return { hit: 0, miss: 0, skipped: 0 };
  var byTrk = {};
  DATA.tracks.forEach(function(t){
    var k = normTrk(t.trk);
    if (k) byTrk[k] = t;
  });
  var hit = 0, skipped = 0;
  DATA.orders.forEach(function(o){
    var k = normTrk(o.trk);
    if (!k) { skipped++; return; }
    var t = byTrk[k];
    if (!t) return;
    // 上网时间取最早轨迹；已有更早的真实值则保留
    if (t.first != null && (o.online == null || t.first < o.online)) o.online = t.first;
    if (t.deliv != null) o.delivered = t.deliv;
    o.trkLast = t.lastAt || null;
    o.trkStat = t.lastSt || '';
    o.trkCity = t.city || '';
    o.trkState = t.state || '';
    o.trkSrc = t.src || '导入';
    hit++;
  });
  return { hit: hit, skipped: skipped, tabs: Object.keys(byTrk).length };
}

/* 把事件行聚合成"每跟踪号一条" */
function aggregateTracks(rows){
  var map = {};
  rows.forEach(function(r){
    var k = normTrk(r.trk);
    if (!k) return;
    if (!map[k]) map[k] = { trk:String(r.trk).trim(), first:null, deliv:null, lastAt:null, lastSt:'', city:'', state:'', n:0, src:r.src || '文件导入' };
    var t = map[k];
    t.n++;
    var at = r.at;
    if (at != null) {
      if (t.first == null || at < t.first) t.first = at;
      if (t.lastAt == null || at > t.lastAt) { t.lastAt = at; t.lastSt = r.st || t.lastSt; }
    }
    var st = String(r.st || '').toLowerCase();
    if (r.isDeliv === true || /delivered|签收|delivery|zustellt/i.test(st)) {
      if (at != null && (t.deliv == null || at > t.deliv)) t.deliv = at;
    }
    if (r.city) t.city = r.city;
    if (r.state) t.state = r.state;
  });
  return Object.keys(map).map(function(k){ return map[k]; });
}

/* ---------- 4. 客户分类引擎 ---------- */
function ruleMatch(c, rule){
  if (!rule.conds || !rule.conds.length) return true;
  for (var i = 0; i < rule.conds.length; i++) {
    var cnd = rule.conds[i];
    var v = c[cnd.f];
    if (cnd.f === 'grade') {
      if (String(v) !== String(cnd.v)) return false;
      continue;
    }
    if (v == null) return false;
    var n = +v, t = +cnd.v;
    if (isNaN(t)) { if (String(v).indexOf(String(cnd.v)) < 0) return false; continue; }
    if (cnd.op === '>=') { if (!(n >= t)) return false; }
    else if (cnd.op === '>') { if (!(n > t)) return false; }
    else if (cnd.op === '<=') { if (!(n <= t)) return false; }
    else if (cnd.op === '<') { if (!(n < t)) return false; }
    else if (cnd.op === '=') { if (!(n === t)) return false; }
  }
  return true;
}
function classOf(c){
  var ov = DATA.custClass.override[c.c];
  if (ov) {
    var r0 = DATA.custClass.rules.filter(function(r){ return r.id === ov; })[0];
    if (r0) return { id: r0.id, name: r0.name, color: r0.color, manual: true };
  }
  var rules = DATA.custClass.rules.filter(function(r){ return r.en !== false; });
  for (var i = 0; i < rules.length; i++) {
    if (ruleMatch(c, rules[i])) return { id: rules[i].id, name: rules[i].name, color: rules[i].color, manual: false };
  }
  return { id: '', name: DATA.custClass.def || '未分类', color: 'gray', manual: false };
}
function clsTag(cls){
  var col = CLS_COLORS[cls.color] || CLS_COLORS.gray;
  return '<span class="tag" style="color:' + col + ';border-color:' + col + '33;background:' + col + '14">' +
    esc(cls.name) + (cls.manual ? ' · 手' : '') + '</span>';
}

/* ---------- 5. 模板下载 ---------- */
function downloadTemplate(kind){
  var TPL = {
    tracks: {
      name: '轨迹导入模板',
      head: ['跟踪号', '轨迹时间', '轨迹状态', '城市', '州/省', '备注'],
      demo: [['00340434715975010809', '2026-12-01 09:20', '已揽收', 'LOS ANGELES', 'CA', '承运商上网'],
             ['00340434715975010809', '2026-12-03 14:05', '派送中', 'PHOENIX', 'AZ', ''],
             ['00340434715975010809', '2026-12-04 10:30', '已签收', 'PHOENIX', 'AZ', 'Delivered']]
    },
    relation: {
      name: '客户关联关系模板',
      head: ['客户代码', '客户名称', '客服', '业务负责人', '客服组', '备注'],
      demo: [['CPSZXCH', '深圳某某', '张敏', '李伟', '华东组', '']]
    },
    recharge: {
      name: '充值记录模板',
      head: ['客户代码', '发生时间', '金额', '币种', '类型', '备注'],
      demo: [['CPSZXCH', '2026-11-20 10:00', '5000', 'USD', '充值', '网银转账'],
             ['CPSZXCH', '2026-11-28 16:30', '-320.5', 'USD', '扣费', '11月仓储费']]
    },
    balance: {
      name: '账户余额模板',
      head: ['客户代码', '账户余额', '信用额度', '冻结金额', '币种'],
      demo: [['CPSZXCH', '27.84', '0', '0', 'USD']]
    }
  }[kind];
  if (!TPL) return;
  var lines = [TPL.head.join(',')];
  TPL.demo.forEach(function(r){
    lines.push(r.map(function(v){ return '"' + String(v).replace(/"/g, '""') + '"'; }).join(','));
  });
  var blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = TPL.name + '.csv';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function(){ URL.revokeObjectURL(a.href); }, 2000);
  toast('模板已下载，填好后可另存为 xlsx / xls / csv 再导入');
}

/* ---------- 6. 轨迹覆盖度 ---------- */
function trackCoverage(rows){
  var withTrk = 0, matched = 0, noTrk = 0, delivered = 0, onlineOnly = 0;
  rows.forEach(function(o){
    if (normTrk(o.trk)) withTrk++; else noTrk++;
    if (o.trkLast != null) matched++;
    if (o.delivered != null) delivered++;
    else if (o.online != null) onlineOnly++;
  });
  return {
    n: rows.length, withTrk: withTrk, matched: matched, noTrk: noTrk,
    delivered: delivered, onlineOnly: onlineOnly,
    rate: withTrk ? matched / withTrk : 0,
    tabs: DATA.tracks.length
  };
}

function trackStatusCard(st){
  var cells = [
    { k:'已导入跟踪号', v: num(st.tabs), s:'个' },
    { k:'本范围匹配订单', v: num(st.matched), s:'单' },
    { k:'订单有跟踪号', v: num(st.withTrk), s:'单' },
    { k:'含签收节点的订单', v: num(st.delivered), s:'单' }
  ];
  var h = '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(126px,1fr));gap:9px">';
  cells.forEach(function(c){
    h += '<div style="background:#fafbfd;border:1px solid #eef1f6;border-radius:8px;padding:9px 11px">' +
      '<div style="font-size:11.5px;color:#8b98ab">' + c.k + '</div>' +
      '<div style="margin-top:3px"><b style="font-size:17px">' + c.v + '</b>' +
      '<span style="font-size:10.5px;color:#8b98ab;margin-left:3px">' + c.s + '</span></div></div>';
  });
  h += '</div>';
  if (!st.tabs) {
    h += '<div style="margin-top:11px;font-size:12.5px;color:#8b98ab;line-height:1.7">' +
      '还没有导入任何轨迹。导入后，本页的「上网时效 / 交运及时率 / 派送时效 / 派送超 7 天」等指标才会基于真实轨迹计算。' +
      '在此之前这些位置保持为空。</div>';
  } else if (st.matched === 0) {
    h += '<div style="margin-top:11px;font-size:12.5px;color:#b3241b;line-height:1.7">' +
      '已导入 ' + num(st.tabs) + ' 个跟踪号，但当前筛选范围内没有匹配上订单。请检查跟踪号格式，或把时间范围调到轨迹覆盖的区间。</div>';
  } else {
    var lastAt = 0;
    DATA.tracks.forEach(function(t){ if (t.lastAt && t.lastAt > lastAt) lastAt = t.lastAt; });
    h += '<div style="margin-top:11px;font-size:12px;color:#54637a;line-height:1.7">' +
      '最近一条轨迹时间：<b>' + (lastAt ? fmtMDH(lastAt) : '—') + '</b>' +
      (st.n && st.withTrk < st.n ? '　·　有 ' + num(st.noTrk) + ' 单在系统里没有跟踪号，无法匹配轨迹' : '') +
      '</div>';
  }
  return h;
}
