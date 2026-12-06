/* ---------- 出库分析 ---------- */
function renderOutbound(){
  var rows = fOrders();
  var r = calcOutbound(rows);
  var h = '';

  h += '<div class="sec"><div class="kpis">';
  h += kpi({ label:'出库单量', icon:'out', val: num(r.n), unit:'单', foot: '已出库 ' + num(r.shippedN) + ' · 待出库 ' + r.pending });
  h += kpi({ label:'24h 出库达成率', icon:'clock', val: r.rate == null ? '—' : pct(r.rate), cls: r.rate >= .95 ? 'k-ok' : r.rate >= .88 ? 'k-warn' : 'k-bad', foot: '达标 ' + num(r.in24) + ' / ' + num(r.denom) + ' 单' });
  h += kpi({ label:'平均出库时效', val: r.avg == null ? '—' : r.avg.toFixed(1), unit:'h', cls: r.avg > TH.out ? 'k-warn' : 'k-ok', foot: '中位 ' + (r.dist.p50 == null ? '—' : r.dist.p50.toFixed(1) + 'h') });
  h += kpi({ label:'P90 出库时效', val: r.dist.p90 == null ? '—' : r.dist.p90.toFixed(1), unit:'h', foot: '最长 ' + (r.dist.max == null ? '—' : r.dist.max.toFixed(0) + 'h') });
  h += kpi({ label:'单均打包时长', icon:'box', val: r.packAvg == null ? '—' : r.packAvg.toFixed(0), unit:'min', cls: r.packAvg > 50 ? 'k-warn' : 'k-ok', foot: '打印→打包完成，含拣货行走' });
  h += kpi({ label:'超 ' + TH.online + 'h 未上网', val: r.noOnline.length, unit:'单', cls: r.noOnline.length > 0 ? 'k-bad' : 'k-ok', foot: '上网及时率 ' + (r.onlineRate == null ? '—' : pct(r.onlineRate)) });
  h += '</div></div>';

  var byDay = {}, dayArr = [];
  rows.forEach(function(o){
    var k = fmtMD(o.created);
    if (!byDay[k]) byDay[k] = { d:0, s:0 };
    byDay[k].d++;
    if (o.shipped != null) byDay[k].s++;
  });
  var keys = Object.keys(byDay).sort();
  var dCreated = keys.map(function(k){ return { x:k, v:byDay[k].d }; });
  var dShipped = keys.map(function(k){ return { x:k, v:byDay[k].s }; });

  var whAgg = {};
  rows.forEach(function(o){
    if (!whAgg[o.wh]) whAgg[o.wh] = [];
    whAgg[o.wh].push(o);
  });
  var whBars = Object.keys(whAgg).map(function(k){
    var rr = calcOutbound(whAgg[k]);
    return { k:k, n:+(rr.avg == null ? 0 : rr.avg).toFixed(1), c: rr.avg > TH.out * 1.6 ? PAL[5] : rr.avg > TH.out ? PAL[3] : PAL[6] };
  }).sort(function(a, b){ return a.n - b.n; });

  h += '<div class="sec"><div class="grid23">';
  h += card('下单 vs 出库趋势', '<div class="chart">' +
    svgLine([{ name:'下单', data:dCreated, color:PAL[0], area:false }, { name:'已出库', data:dShipped, color:PAL[2], area:false }], { h:196 }) +
    '</div><div style="display:flex;gap:14px;margin-top:6px;font-size:12px;color:#54637a">' +
    '<span><i style="display:inline-block;width:10px;height:3px;background:' + PAL[0] + ';vertical-align:middle;margin-right:5px"></i>下单量</span>' +
    '<span><i style="display:inline-block;width:10px;height:3px;background:' + PAL[2] + ';vertical-align:middle;margin-right:5px"></i>已出库</span></div>',
    { tip:'两线间距即积压量' });
  h += card('分仓平均出库时效', '<div class="chart">' + svgHBars(whBars, { labW:96 }) + '</div><div style="font-size:11.5px;color:#8b98ab;margin-top:4px">单位：小时，短条=快。红条超 ' + TH.out + 'h</div>',
    { tip:'越小越好' });
  h += '</div></div>';

  /* 时效分布 */
  var dist = [
    { k:'≤12h', n:0, c:PAL[6] }, { k:'12-24h', n:0, c:PAL[2] }, { k:'24-36h', n:0, c:'#7cb342' },
    { k:'36-48h', n:0, c:PAL[3] }, { k:'>48h', n:0, c:PAL[5] }
  ];
  rows.forEach(function(o){
    if (o.shipped == null) return;
    var hh = hoursBetween(o.created, o.shipped);
    if (hh == null) return;
    if (hh <= 12) dist[0].n++; else if (hh <= 24) dist[1].n++;
    else if (hh <= 36) dist[2].n++; else if (hh <= 48) dist[3].n++; else dist[4].n++;
  });

  /* 维度表 */
  var sub = ST.subtab.out || 'wh';
  var dimHost = '<div class="seg" style="margin-right:auto">';
  [{ k:'wh', t:'按仓库' }, { k:'cust', t:'按客户' }, { k:'ch', t:'按渠道' }].forEach(function(d){
    dimHost += '<button class="' + (sub === d.k ? 'on' : '') + '" data-act="subtab" data-sec="out" data-v="' + d.k + '">' + d.t + '</button>';
  });
  dimHost += '</div>';

  var ag = {};
  rows.forEach(function(o){
    var k = sub === 'wh' ? o.wh : sub === 'cust' ? o.cust + '|' + o.custN : o.ch + '|' + o.chN;
    if (!ag[k]) ag[k] = { name: k.split('|')[1] || k, rows: [] };
    ag[k].rows.push(o);
  });
  var dimRows = Object.keys(ag).map(function(k){
    var rr = calcOutbound(ag[k].rows);
    return { name: ag[k].name, n: rr.n, rate: rr.rate, avg: rr.avg, p90: rr.dist.p90,
      online: rr.onlineRate, pickup: rr.packAvg, exc: rr.excN, late: rr.late.length };
  }).sort(function(a, b){ return b.n - a.n; });

  var dimTable = tblWrap([
    { t: sub === 'wh' ? '仓库' : sub === 'cust' ? '客户' : '渠道', f:function(x){ return '<b>' + esc(x.name) + '</b>'; } },
    { t:'单量', n:1, f:function(x){ return num(x.n); } },
    { t:'24h 达成', n:1, f:function(x){ return x.rate == null ? '—' : barMini(x.rate, x.rate >= .95 ? 'ok' : x.rate >= .85 ? 'warn' : 'bad') + ' ' + pct(x.rate, 0); } },
    { t:'平均时效', n:1, f:function(x){ return x.avg == null ? '—' : x.avg.toFixed(1) + 'h'; } },
    { t:'P90', n:1, f:function(x){ return x.p90 == null ? '—' : x.p90.toFixed(0) + 'h'; } },
    { t:'上网及时', n:1, f:function(x){ return x.online == null ? '—' : pct(x.online, 0); } },
    { t:'打包时长', n:1, f:function(x){ return x.pickup == null ? '—' : x.pickup.toFixed(0) + 'min'; } },
    { t:'超时单', n:1, f:function(x){ return x.late ? '<b style="color:#d93025">' + x.late + '</b>' : '0'; } }
  ], dimRows, { empty:'暂无出库数据' });

  h += '<div class="sec"><div class="grid2">' +
    card('出库时效分布', '<div class="chart">' + svgBars(dist, { h:190, unit:' 单' }) + '</div>', { tip:'已出库单 · 按下单→出库' }) +
    card('拣货与上网', '<div class="kpis four" style="grid-template-columns:1fr 1fr">' +
      kpi({ label:'单均打包', val: r.packAvg == null ? '—' : r.packAvg.toFixed(0), unit:'min' }) +
      kpi({ label:'上网时效', val: r.onlineAvg == null ? '—' : r.onlineAvg.toFixed(1), unit:'h' }) +
      kpi({ label:'派送时效', val: r.deliverAvg == null ? '—' : r.deliverAvg.toFixed(1), unit:'h' }) +
      kpi({ label:'派送 P90', val: r.deliverP90 == null ? '—' : (r.deliverP90 / 24).toFixed(1), unit:'天' }) +
      '</div>', { tip:'三段时间' }) +
    '</div></div>';

  h += '<div class="sec"><div class="sec-hd">' + dimHost + '</div>' + card(null, dimTable, { flush:true }) + '</div>';

  /* 异常与关注单 */
  var allAbn = [];
  r.late.forEach(function(o){ allAbn.push({ o:o, t: o.shipped != null ? '出库超 24h' : '超 24h 未出库', c:'bad' }); });
  r.noOnline.forEach(function(o){ allAbn.push({ o:o, t:'超 36h 未上网', c:'bad' }); });
  r.stale.forEach(function(o){ allAbn.push({ o:o, t:'轨迹 2 工作日未更新', c:'warn' }); });
  rows.filter(function(o){ return o.exc; }).forEach(function(o){ allAbn.push({ o:o, t:o.exc, c:'bad' }); });
  var seen = {};
  allAbn = allAbn.filter(function(x){
    if (seen[x.o.id]) return false;
    seen[x.o.id] = 1; return true;
  }).sort(function(a, b){ return a.o.created - b.o.created; });

  h += '<div class="sec">' + card('待关注订单', tblWrap([
    { t:'订单号', f:function(x){ return '<span class="mono">' + esc(x.o.no) + '</span>'; } },
    { t:'客户', f:function(x){ return esc(x.o.custN); } },
    { t:'仓库', f:function(x){ return esc(x.o.wh); } },
    { t:'渠道', f:function(x){ return '<span style="font-size:12px">' + esc(x.o.chN) + '</span>'; } },
    { t:'下单', f:function(x){ return fmtMDH(x.o.created); } },
    { t:'已等待', n:1, f:function(x){
      var hh = x.o.shipped != null ? hoursBetween(x.o.created, x.o.shipped) : (Date.now() - x.o.created) / 3600000;
      return '<b style="color:' + (hh > 36 ? '#d93025' : '#e8710a') + '">' + hh.toFixed(0) + 'h</b>';
    } },
    { t:'状态', f:function(x){ return tag(x.o.status, x.o.status === '异常件' ? 'bad' : x.o.status === '待发货' ? 'warn' : 'gray'); } },
    { t:'关注项', f:function(x){ return tag(x.t, x.c === 'bad' ? 'bad' : 'warn'); } }
  ], allAbn.slice(0, 24), { empty:'本时段没有需要关注的订单' }),
    { flush:true, tip:'共 ' + allAbn.length + ' 单，展示前 24 条' }) + '</div>';
  return h;
}
