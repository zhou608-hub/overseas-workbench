/* ---------- 异常跟进（记录 / 状态 / 处理进度） ---------- */
var ISSUE_DB = 'Oa5XDsdQqaD6svNvdQpAzH';
var ISS_LS = 'wb_owh_issues';
var ISS = {};        // id -> {st, owner, note, at}
var ISS_LIMIT = 600; // 列表上限，避免 2 万单把页面拖死

function loadIssLocal(){
  try { ISS = JSON.parse(localStorage.getItem(ISS_LS) || '{}') || {}; }
  catch (e) { ISS = {}; }
}
function saveIssLocal(){
  try { localStorage.setItem(ISS_LS, JSON.stringify(ISS)); } catch (e) {}
}
function issId(type, obj){ return type + '|' + obj; }

function calcIssues(){
  var now = Date.now();
  var orders = fOrders(), inbound = fInbound(), inv = fInventory();
  var list = [], counts = {}, byLevel = { 'P0 紧急':0, 'P1 高':0, 'P2 常规':0 };
  var objs = {}, byWh = {};

  function add(type, level, obj, wh, cust, detail, at){
    counts[type] = (counts[type] || 0) + 1;
    byLevel[level]++;
    objs[issId(type, obj)] = 1;
    byWh[wh] = (byWh[wh] || 0) + 1;
    if (list.length >= ISS_LIMIT) return;
    list.push({ id: issId(type, obj), type: type, level: level, obj: obj,
      wh: wh, cust: cust, detail: detail, foundAt: at || now });
  }

  orders.forEach(function(o){
    if (o.shipped == null) {
      var h1 = (now - o.created) / 3600000;
      if (h1 > TH.out) add('超时未出库', h1 > 48 ? 'P0 紧急' : 'P1 高', o.no, o.wh, o.custN,
        '下单 ' + Math.round(h1) + 'h 仍未出库', o.created);
    } else {
      var h2 = hoursBetween(o.created, o.shipped);
      if (h2 != null && h2 > TH.out) add('超时未出库', h2 > 48 ? 'P1 高' : 'P2 常规', o.no, o.wh, o.custN,
        '出库耗时 ' + h2.toFixed(0) + 'h（超 ' + TH.out + 'h）', o.created);
    }
    if (o.shipped != null && o.online == null) {
      var h3 = (now - o.shipped) / 3600000;
      if (h3 > TH.online) add('超时未上网', h3 > 96 ? 'P0 紧急' : 'P1 高', o.no, o.wh, o.custN,
        '出库 ' + Math.round(h3) + 'h 未上网', o.shipped);
    }
    if (o.delivered == null) {
      var last = o.online || o.shipped;
      if (last != null) {
        var wd = busdaysBetween(last, now);
        if (wd > TH.track) add('轨迹停滞', wd > 5 ? 'P0 紧急' : 'P1 高', o.no, o.wh, o.custN,
          '轨迹 ' + wd + ' 个工作日未更新', last);
      }
    }
    if (o.exc) add('订单异常', 'P0 紧急', o.no, o.wh, o.custN, o.exc, o.created);
  });

  inbound.forEach(function(i){
    if (i.shelved == null) {
      var h4 = (now - i.arrived) / 3600000;
      if (h4 > TH.shelve) add('未上架', h4 > 72 ? 'P0 紧急' : 'P1 高', i.no, i.wh, i.custN,
        '到仓 ' + Math.round(h4) + 'h 未上架', i.arrived);
    }
    if (!i.trk && !i.head) add('缺单号', 'P2 常规', i.no, i.wh, i.custN, '跟踪号与头程单号均为空', i.arrived);
  });

  inv.forEach(function(x){
    if (x.safety > 0 && x.avail < x.safety) add('缺货风险', 'P1 高', x.sku, x.wh, x.custN,
      '可用 ' + x.avail + ' < 安全库存 ' + x.safety, now);
  });
  var dead = inv.filter(function(x){ return x.age > 180 && x.out30 === 0; });
  dead.slice(0, 120).forEach(function(x){
    add('滞销积压', 'P2 常规', x.sku, x.wh, x.custN,
      '库龄 ' + x.age + ' 天且 30 天零出库', now - x.age * 86400000);
  });

  list.forEach(function(it){
    var s = ISS[it.id];
    it.status = s ? (s.st || '待处理') : '待处理';
    it.owner = s ? (s.owner || '') : '';
    it.note = s ? (s.note || '') : '';
    it.updatedAt = s ? s.at : null;
    var rank = { 'P0 紧急': 0, 'P1 高': 1, 'P2 常规': 2 };
    it._rank = rank[it.level];
  });
  list.sort(function(a, b){
    if (a._rank !== b._rank) return a._rank - b._rank;
    return a.foundAt - b.foundAt;
  });

  var total = 0, pending = 0, doing = 0, done = 0, ignored = 0;
  Object.keys(counts).forEach(function(k){ total += counts[k]; });
  list.forEach(function(it){
    if (it.status === '待处理') pending++;
    else if (it.status === '处理中') doing++;
    else if (it.status === '已解决') done++;
    else if (it.status === '已忽略') ignored++;
  });
  return { list: list, counts: counts, byLevel: byLevel, byWh: byWh,
    total: total, objects: Object.keys(objs).length,
    shown: list.length, pending: pending, doing: doing, done: done, ignored: ignored };
}

function setIssue(id, patch){
  var cur = ISS[id] || { st:'待处理', owner:'', note:'', at:null };
  if (patch.st) cur.st = patch.st;
  if (patch.owner != null) cur.owner = patch.owner;
  if (patch.note != null) cur.note = patch.note;
  cur.at = Date.now();
  ISS[id] = cur;
  saveIssLocal();
}
