function calcPendingTasks(){
  var orders = fOrders(), inbound = fInbound(), inv = fInventory();
  var ro = calcOutbound(orders.filter(function(o){ return o.shipped == null; }));
  var pendingOrders = orders.filter(function(o){ return o.shipped == null; });
  var lateOut = pendingOrders.filter(function(o){ return (Date.now() - o.created) / 3600000 > TH.out; });
  var noOnline = orders.filter(function(o){
    return o.shipped != null && o.online == null && (Date.now() - o.shipped) / 3600000 > TH.online;
  });
  var stale = orders.filter(function(o){
    if (o.delivered != null) return false;
    var last = o.online || (o.shipped != null ? o.shipped : null);
    if (last == null) return false;
    return busdaysBetween(last, Date.now()) > TH.track;
  });
  var excOut = orders.filter(function(o){ return o.exc; });
  var lateInb = inbound.filter(function(i){
    return i.shelved == null && (Date.now() - i.arrived) / 3600000 > TH.shelve;
  });
  var noTrk = inbound.filter(function(i){ return !i.trk && !i.head; });
  var invRisk = inv.filter(function(i){ return i.avail < i.safety; });
  var invDead = inv.filter(function(i){ return i.age > 90 && i.out30 === 0; });
  var custs = calcCustomers();
  var badCust = custs.filter(function(c){ return c.grade === 'C' || c.grade === 'D'; });
  function topBy(rows, key){
    var m = {};
    rows.forEach(function(r){ m[r[key]] = (m[r[key]] || 0) + 1; });
    return Object.keys(m).sort(function(a, b){ return m[b] - m[a]; }).slice(0, 2)
      .map(function(k){ return k + ' ' + m[k]; }).join('、');
  }
  return {
    lateOut: lateOut, noOnline: noOnline, stale: stale, excOut: excOut,
    lateInb: lateInb, noTrk: noTrk, invRisk: invRisk, invDead: invDead,
    badCust: badCust, custs: custs,
    sums: {
      lateOut: lateOut.length, noOnline: noOnline.length, stale: stale.length,
      excOut: excOut.length, lateInb: lateInb.length, invRisk: invRisk.length,
      invDead: invDead.length, badCust: badCust.length
    },
    where: {
      lateOut: topBy(lateOut, 'whN'), noOnline: topBy(noOnline, 'whN'),
      lateInb: topBy(lateInb, 'whN'), badCust: badCust.slice(0, 2).map(function(c){ return c.name; }).join('、')
    }
  };
}

/* 全站汇总（供总览用，纯函数） */
function calcAll(){
  var orders = fOrders(), inbound = fInbound(), inv = fInventory();
  return {
    orders: orders, inbound: inbound, inventory: inv,
    out: calcOutbound(orders), inb: calcInbound(inbound),
    st: calcStructure(orders), iv: calcInventory(inv),
    cus: calcCustomers(), pend: calcPendingTasks(),
    byWh: WHS.map(function(w){
      var o = orders.filter(function(x){ return x.wh === w.c; });
      var ib = inbound.filter(function(x){ return x.wh === w.c; });
      var iv2 = inv.filter(function(x){ return x.wh === w.c; });
      var ro = calcOutbound(o), ri = calcInbound(ib), rv = calcInventory(iv2);
      return { w:w, o:ro, i:ri, iv:rv, n:o.length };
    }).filter(function(x){ return x.n > 0 || x.i.n > 0 || x.iv.skus > 0; })
  };
}
