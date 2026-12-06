function calcCustomers(){
  var orders = fOrders(), inbound = fInbound(), inv = fInventory();
  var codes = {};
  CUSTS.forEach(function(c){ codes[c.c] = c; });
  var map = {};
  function ensure(c){
    if (!map[c]) {
      var m = codes[c] || { c:c, n:c, cs:'—' };
      map[c] = { c:c, name:m.n, cs:m.cs, orders:[], inbound:[], inv:[] };
    }
    return map[c];
  }
  orders.forEach(function(o){ ensure(o.cust).orders.push(o); });
  inbound.forEach(function(i){ if (i.cust && i.cust !== '未标注') ensure(i.cust).inbound.push(i); });
  inv.forEach(function(i){ if (i.cust && i.cust !== '未标注') ensure(i.cust).inv.push(i); });
  // 有余额/关联但本期没有订单的客户也要出现在档案里（欠费无单正是要盯的对象）
  if (typeof DATA !== 'undefined' && DATA.balances) {
    Object.keys(DATA.balances).forEach(function(k){ if (k) ensure(k); });
  }
  if (typeof DATA !== 'undefined' && DATA.relations) {
    Object.keys(DATA.relations).forEach(function(k){ if (k) ensure(k); });
  }

  return Object.keys(map).map(function(k){
    var g = map[k];
    var rel = (typeof relOf === 'function') ? relOf(k) : null;
    var ro = calcOutbound(g.orders);
    var ri = calcInbound(g.inbound);
    var rv = calcInventory(g.inv);
    var sh = ri.rate == null ? 0.85 : ri.rate;
    var ou = ro.rate == null ? 0.85 : ro.rate;
    var on = ro.onlineRate == null ? 0.85 : ro.onlineRate;
    var ih = rv.skus ? rv.score / 100 : 0.85;
    var ex = ro.excRate == null ? 0 : ro.excRate;
    var score = Math.round(sh * 25 + ou * 30 + on * 20 + ih * 15 + (1 - ex * 4 > 0 ? 1 - ex * 4 : 0) * 10);
    score = Math.max(0, Math.min(100, score));
    var grade = score >= 90 ? 'A' : score >= 78 ? 'B' : score >= 66 ? 'C' : 'D';
    var flags = [];
    if (!g.orders.length && !g.inbound.length && !g.inv.length) flags.push('本期无单量');
    if (ri.rate != null && ri.rate < 0.8) flags.push('上架超时');
    if (ro.rate != null && ro.rate < 0.85) flags.push('出库超时');
    if (ro.onlineRate != null && ro.onlineRate < 0.8) flags.push('上网慢');
    if (rv.deadRate > 0.22 && rv.skus > 0) flags.push('滞销偏高');
    if (rv.risk > 0) flags.push('缺货风险');
    if (ro.excRate != null && ro.excRate > 0.05) flags.push('异常率高');
    if (ri.noTrkN > 0) flags.push('缺跟踪号');
    var obj = {
      c: g.c, name: g.name, cs: g.cs,
      orders: g.orders, inbound: g.inbound, inv: g.inv,
      nOrder: g.orders.length, nInb: g.inbound.length, nSku: g.inv.length,
      rateSh: ri.rate, rateOut: ro.rate, rateOnline: ro.onlineRate,
      invScore: rv.skus ? rv.score : null, invDead: rv.dead, invRisk: rv.risk,
      excRate: ro.excRate, avgOut: ro.avg, avgSh: ri.avg,
      pieces: ro.pieces, score: score, grade: grade, flags: flags
    };
    // 关联关系：客服 / 业务 / 团队
    obj.kf = rel ? (rel.kf || '') : '';
    obj.sales = rel ? (rel.sales || '') : '';
    obj.team = rel ? (rel.team || '') : '';
    obj.relName = rel ? (rel.name || '') : '';
    if (!obj.kf && g.cs && g.cs !== '—') obj.kf = g.cs;
    if (obj.relName) obj.name = obj.relName;
    // 余额与充值
    var bal = (typeof balOf === 'function') ? balOf(k) : null;
    obj.balVal = bal ? bal.val : null;
    obj.balCredit = bal ? bal.credit : null;
    obj.balHold = bal ? bal.hold : null;
    obj.balCur = bal ? (bal.cur || 'USD') : 'USD';
    obj.balAt = bal ? bal.at : null;
    obj.balSrc = bal ? (bal.src || '') : '';
    obj.recharge90 = (typeof rechargeSum === 'function') ? rechargeSum(k, 90) : 0;
    obj.rechargeN = (typeof rechargeList === 'function') ? rechargeList(k).length : 0;
    // 自定义分类（依赖上面的字段，放在最后算）
    obj.cls = (typeof classOf === 'function') ? classOf(obj) : { name: '—', color: 'gray' };
    return obj;
  }).sort(function(a, b){ return a.score - b.score; });
}
