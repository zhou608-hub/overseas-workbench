/* ---------- 7. 计算层（全部纯函数） ---------- */
function rangeBounds(){
  var t0 = today0();
  if (ST.range === 'today') return { from: t0, to: t0 + 86399999 };
  if (ST.range === '7d')    return { from: addDays(t0, -6), to: t0 + 86399999 };
  if (ST.range === '14d')   return { from: addDays(t0, -13), to: t0 + 86399999 };
  if (ST.range === '30d')   return { from: addDays(t0, -29), to: t0 + 86399999 };
  if (ST.range === 'month') {
    var d = new Date(t0);
    return { from: new Date(d.getFullYear(), d.getMonth(), 1).getTime(), to: t0 + 86399999 };
  }
  var f = ST.dFrom ? dayKeyToTs(ST.dFrom) : addDays(t0, -6);
  var t = ST.dTo ? dayKeyToTs(ST.dTo) + 86399999 : t0 + 86399999;
  if (t < f) { var tmp = f; f = t; t = tmp; }
  return { from: f, to: t };
}
function passFilter(row){
  if (ST.wh.length && ST.wh.indexOf(row.wh) < 0) return false;
  if (ST.cust.length && ST.cust.indexOf(row.cust) < 0) return false;
  if (ST.ch.length && ST.ch.indexOf(row.ch) < 0) return false;
  return true;
}
function fOrders(){
  var b = rangeBounds();
  return DATA.orders.filter(function(o){
    return o.created >= b.from && o.created <= b.to && passFilter(o);
  });
}
function fInbound(){
  var b = rangeBounds();
  return DATA.inbound.filter(function(i){
    return i.arrived >= b.from && i.arrived <= b.to && passFilter(i);
  });
}
function fInventory(){
  return DATA.inventory.filter(function(i){
    if (ST.wh.length && ST.wh.indexOf(i.wh) < 0) return false;
    if (ST.cust.length && ST.cust.indexOf(i.cust) < 0) return false;
    if (ST.ch.length) return false;
    return true;
  });
}
