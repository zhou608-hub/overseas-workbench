function calcInbound(rows){
  var done = rows.filter(function(i){ return i.shelved != null && i.status === '完全上架'; });
  var hrs = done.map(function(i){ return hoursBetween(i.arrived, i.shelved); });
  var dist = hDist(hrs);
  // 分母：到仓超 24h 的全部入库单（含未完成）
  var now = Date.now();
  var due = rows.filter(function(i){ return (now - i.arrived) / 3600000 > TH.shelve; });
  var dueOk = due.filter(function(i){ return i.shelved != null && hoursBetween(i.arrived, i.shelved) <= TH.shelve; });
  var due48 = due.filter(function(i){ return i.shelved != null && hoursBetween(i.arrived, i.shelved) <= TH.shelve2; });
  var notShelved = rows.filter(function(i){ return i.shelved == null && (now - i.arrived) / 3600000 > TH.shelve; });
  var noTrk = rows.filter(function(i){ return !i.trk && !i.head; });
  var exc = rows.filter(function(i){ return i.exc; });
  var qty = rows.reduce(function(a, i){ return a + i.qty; }, 0);
  return {
    n: rows.length,
    doneN: done.length,
    rate: due.length ? dueOk.length / due.length : null,
    rate48: due.length ? due48.length / due.length : null,
    dueN: due.length,
    dist: dist,
    avg: dist.avg,
    notShelved: notShelved,
    excN: exc.length,
    excRate: rows.length ? exc.length / rows.length : null,
    noTrkN: noTrk.length,
    qty: qty,
    pending: rows.filter(function(i){ return i.shelved == null; }).length
  };
}
