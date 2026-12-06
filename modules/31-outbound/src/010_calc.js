function calcOutbound(rows){
  var shipped = rows.filter(function(o){ return o.shipped != null; });
  var hrs = shipped.map(function(o){ return hoursBetween(o.created, o.shipped); });
  var dist = hDist(hrs);
  // 24h 出库达成率：分母 = 已过 24h 的订单（含未出库）+ 未过 24h 但已出库的
  var nowMs = Date.now();
  var mature = rows.filter(function(o){ return o.created <= nowMs - TH.out * 3600000; });
  var earlyShipped = rows.filter(function(o){ return o.created > nowMs - TH.out * 3600000 && o.shipped != null; });
  var denom = mature.length + earlyShipped.length;
  var in24 = rows.filter(function(o){
    if (o.shipped == null) return false;
    var hh = hoursBetween(o.created, o.shipped);
    return hh != null && hh <= TH.out;
  }).length;
  var onlineRows = rows.filter(function(o){ return o.shipped != null; });
  var onHrs = onlineRows.map(function(o){ return hoursBetween(o.shipped, o.online); });
  var onOk = onHrs.filter(function(h){ return h != null && h <= TH.online; }).length;
  var onlineKnown = onHrs.filter(function(h){ return h != null; }).length;
  var pick = rows.filter(function(o){ return o.printed != null && o.packed != null; })
    .map(function(o){ return hoursBetween(o.printed, o.packed); })
    .filter(function(h){ return h != null && h > 0 && h <= 8; });
  var pieces = rows.reduce(function(a, o){ return a + o.qty; }, 0);
  var pickHours = pick.reduce(function(a, h){ return a + h; }, 0);
  var packAvg = pick.length ? pickHours / pick.length * 60 : null;
  var dHrs = rows.filter(function(o){ return o.online != null && o.delivered != null; })
    .map(function(o){ return hoursBetween(o.online, o.delivered); });
  var dd = hDist(dHrs);
  var exc = rows.filter(function(o){ return o.exc; });
  var late = rows.filter(function(o){
    if (o.shipped == null) return (Date.now() - o.created) / 3600000 > TH.out;
    return hoursBetween(o.created, o.shipped) > TH.out;
  });
  var noOnline = rows.filter(function(o){
    if (o.shipped == null || o.online != null) return false;
    return (Date.now() - o.shipped) / 3600000 > TH.online;
  });
  var stale = rows.filter(function(o){
    if (o.delivered != null) return false;
    var last = o.online || o.shipped;
    if (last == null) return false;
    return busdaysBetween(last, Date.now()) > TH.track;
  });
  return {
    n: rows.length,
    shippedN: shipped.length,
    rate: denom ? in24 / denom : null,
    denom: denom,
    in24: in24,
    dist: dist,
    avg: dist.avg,
    pickEff: pickHours > 0 ? pieces / pickHours : null,
    packAvg: packAvg,
    pieces: pieces,
    onlineRate: onlineKnown ? onOk / onlineKnown : null,
    onlineAvg: hDist(onHrs).avg,
    deliverAvg: dd.avg,
    deliverP90: dd.p90,
    excN: exc.length,
    excRate: rows.length ? exc.length / rows.length : null,
    late: late,
    noOnline: noOnline,
    stale: stale,
    pending: rows.filter(function(o){ return o.shipped == null; }).length
  };
}
