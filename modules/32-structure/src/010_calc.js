function calcStructure(rows){
  var byMode = {}, byCh = {}, byState = {};
  var chAgg = {};
  rows.forEach(function(o){
    byMode[o.mode] = (byMode[o.mode] || 0) + 1;
    byState[o.stateN] = (byState[o.stateN] || 0) + 1;
    if (!chAgg[o.ch]) chAgg[o.ch] = { c:o.ch, n:o.chN, mode:o.mode, cnt:0, hrs:[], online:[], deliver:[] };
    var g = chAgg[o.ch];
    g.cnt++;
    if (o.shipped != null) g.hrs.push(hoursBetween(o.created, o.shipped));
    if (o.shipped != null && o.online != null) g.online.push(hoursBetween(o.shipped, o.online));
    if (o.online != null && o.delivered != null) g.deliver.push(hoursBetween(o.online, o.delivered));
  });
  var chs = Object.keys(chAgg).map(function(k){
    var g = chAgg[k];
    var d1 = hDist(g.hrs), d2 = hDist(g.online), d3 = hDist(g.deliver);
    return { c:g.c, n:g.n, mode:g.mode, cnt:g.cnt,
      outAvg:d1.avg, out24: g.hrs.length ? g.hrs.filter(function(h){ return h <= 24; }).length / g.hrs.length : null,
      onlineAvg:d2.avg, onlineRate: g.online.length ? g.online.filter(function(h){ return h <= TH.online; }).length / g.online.length : null,
      deliverAvg:d3.avg };
  }).sort(function(a, b){ return b.cnt - a.cnt; });

  // 派送时效分段
  var dHrs = rows.filter(function(o){ return o.online != null && o.delivered != null; })
    .map(function(o){ return hoursBetween(o.online, o.delivered); }).filter(function(h){ return h != null; });
  var buckets = [
    { k:'≤2天', n:0 }, { k:'2-3天', n:0 }, { k:'3-5天', n:0 }, { k:'5-7天', n:0 }, { k:'>7天', n:0 }
  ];
  dHrs.forEach(function(h){
    var dd = h / 24;
    if (dd <= 2) buckets[0].n++;
    else if (dd <= 3) buckets[1].n++;
    else if (dd <= 5) buckets[2].n++;
    else if (dd <= 7) buckets[3].n++;
    else buckets[4].n++;
  });
  return { total: rows.length, byMode: byMode, byState: byState, channels: chs, buckets: buckets, deliverN: dHrs.length };
}
