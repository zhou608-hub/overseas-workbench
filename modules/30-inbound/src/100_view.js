/* ---------- 上架分析 ---------- */
function renderInbound(){
  var rows = fInbound();
  var r = calcInbound(rows);
  var A = calcAll();
  var h = '';

  h += '<div class="sec"><div class="kpis">';
  h += kpi({ label:'入库单量', icon:'inb', val: num(r.n), unit:'单', foot: '总件数 ' + num(r.qty) });
  h += kpi({ label:'24h 上架达成率', icon:'clock', val: r.rate == null ? '—' : pct(r.rate), cls: r.rate >= .9 ? 'k-ok' : r.rate >= .75 ? 'k-warn' : 'k-bad', foot: '分母 ' + num(r.dueN) + ' 单（含超时未完成）' });
  h += kpi({ label:'48h 上架达成率', val: r.rate48 == null ? '—' : pct(r.rate48), foot: '放宽口径参考' });
  h += kpi({ label:'平均上架时长', icon:'clock', val: r.avg == null ? '—' : r.avg.toFixed(1), unit:'h', cls: r.avg > 48 ? 'k-bad' : '', foot: '中位 ' + (r.dist.p50 == null ? '—' : r.dist.p50.toFixed(1) + 'h') });
  h += kpi({ label:'已到仓未上架', val: r.notShelved.length, unit:'单', cls: r.notShelved.length ? 'k-bad' : 'k-ok', foot: '超 24h 仍未完全上架' });
  h += kpi({ label:'缺单号', val: r.noTrkN, unit:'单', cls: r.noTrkN ? 'k-warn' : 'k-ok', foot: '跟踪号与 D 单号均为空' });
  h += '</div></div>';

  /* 分布 */
  var dist = r.dist;
  var buckets = [
    { k:'≤12h', n:0, c:PAL[6] }, { k:'12-24h', n:0, c:PAL[2] }, { k:'24-36h', n:0, c:'#7cb342' },
    { k:'36-48h', n:0, c:PAL[3] }, { k:'>48h', n:0, c:PAL[5] }
  ];
  rows.forEach(function(i){
    if (i.shelved == null || i.status !== '完全上架') return;
    var hh = hoursBetween(i.arrived, i.shelved);
    if (hh == null) return;
    if (hh <= 12) buckets[0].n++;
    else if (hh <= 24) buckets[1].n++;
    else if (hh <= 36) buckets[2].n++;
    else if (hh <= 48) buckets[3].n++;
    else buckets[4].n++;
  });

  var stCount = {};
  rows.forEach(function(i){ stCount[i.status] = (stCount[i.status] || 0) + 1; });
  var stItems = ['完全上架', '部分上架', '收货中'].map(function(k, i){
    return { k: k, n: stCount[k] || 0, c: [PAL[6], PAL[3], PAL[7]][i] };
  }).filter(function(d){ return d.n > 0; });

  h += '<div class="sec"><div class="grid23">';
  h += card('上架时效分布', '<div class="chart">' + svgBars(buckets, { h:200, unit:' 单' }) + '</div>',
    { tip:'仅统计「完全上架」的单' });
  h += card('上架状态构成', '<div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">' +
    '<div class="chart">' + svgDonut(stItems, { unit:'单' }) + '</div>' +
    '<div style="flex:1;min-width:130px">' + legend(stItems) + '</div></div>', { tip:'收货中/部分上架不算完成' });
  h += '</div></div>';

  /* 维度表 */
  var sub = ST.subtab.inb || 'wh';
  var dims = [
    { k:'wh', t:'按仓库' }, { k:'cust', t:'按客户' }, { k:'sku', t:'按 SKU' }
  ];
  var dimHost = '<div class="seg" style="margin-right:auto">';
  dims.forEach(function(d){
    dimHost += '<button class="' + (sub === d.k ? 'on' : '') + '" data-act="subtab" data-sec="inb" data-v="' + d.k + '">' + d.t + '</button>';
  });
  dimHost += '</div><span class="tip" style="font-size:11.5px;color:#8b98ab">口径：24h 达成率分母含超时未完成单</span>';

  var ag = {}, keyFn;
  if (sub === 'wh') keyFn = function(x){ return x.wh + '|' + x.whN; };
  else if (sub === 'cust') keyFn = function(x){ return x.cust + '|' + x.custN; };
  else keyFn = function(x){ return x.sku; };
  rows.forEach(function(x){
    var k = keyFn(x);
    if (!ag[k]) ag[k] = { key:k.split('|')[0], name:k.split('|')[1] || k.split('|')[0], rows:[], qty:0 };
    ag[k].rows.push(x); ag[k].qty += x.qty;
  });
  var dimRows = Object.keys(ag).map(function(k){
    var g = ag[k], rr = calcInbound(g.rows);
    return { name:g.name, n:rr.n, qty:g.qty, rate:rr.rate, rate48:rr.rate48, avg:rr.avg,
      notSh:rr.notShelved.length, exc:rr.excN, noTrk:rr.noTrkN };
  }).sort(function(a, b){ return b.n - a.n; });

  var tabBody = tblWrap([
    { t: sub === 'sku' ? 'SKU' : (sub === 'wh' ? '仓库' : '客户'), f:function(r2){ return '<b>' + esc(r2.name) + '</b>'; } },
    { t:'入库单量', n:1, f:function(r2){ return num(r2.n); } },
    { t:'件数', n:1, f:function(r2){ return num(r2.qty); } },
    { t:'24h 达成', n:1, f:function(r2){ return r2.rate == null ? '—' : barMini(r2.rate, r2.rate >= .9 ? 'ok' : r2.rate >= .75 ? 'warn' : 'bad') + ' ' + pct(r2.rate, 0); } },
    { t:'48h 达成', n:1, f:function(r2){ return r2.rate48 == null ? '—' : pct(r2.rate48, 0); } },
    { t:'平均时长', n:1, f:function(r2){ return r2.avg == null ? '—' : r2.avg.toFixed(1) + 'h'; } },
    { t:'未上架', n:1, f:function(r2){ return r2.notSh ? '<b style="color:#d93025">' + r2.notSh + '</b>' : '0'; } },
    { t:'缺单号', n:1, f:function(r2){ return r2.noTrk ? '<b style="color:#e8710a">' + r2.noTrk + '</b>' : '0'; } },
    { t:'异常', n:1, f:function(r2){ return r2.exc ? tag(r2.exc + ' 单', 'bad') : '<span style="color:#8b98ab">—</span>'; } }
  ], dimRows, { empty:'暂无入库数据' });

  h += '<div class="sec"><div class="sec-hd">' + dimHost + '</div>' + card(null, tabBody, { flush:true }) + '</div>';

  /* 待办清单 */
  var todo = r.notShelved.slice().sort(function(a, b){ return a.arrived - b.arrived; });
  var todoBody = tblWrap([
    { t:'入库单号', f:function(x){ return '<span class="mono">' + esc(x.no) + '</span>'; } },
    { t:'客户', f:function(x){ return esc(x.custN) + '<div style="font-size:11px;color:#8b98ab">' + esc(x.cs) + '</div>'; } },
    { t:'仓库', f:function(x){ return esc(x.wh); } },
    { t:'到仓时间', f:function(x){ return fmtMDH(x.arrived); } },
    { t:'已等待', n:1, f:function(x){
      var wd = busdaysBetween(x.arrived, Date.now());
      var hh = (Date.now() - x.arrived) / 3600000;
      var txt = (wd != null && wd > 0) ? wd + ' 工作日' : Math.round(hh) + 'h';
      return '<b style="color:' + (hh > 48 ? '#d93025' : '#e8710a') + '">' + txt + '</b>';
    } },
    { t:'状态', f:function(x){ return tag(x.status, x.status === '部分上架' ? 'warn' : 'gray'); } },
    { t:'缺号', f:function(x){ return (!x.trk && !x.head) ? tag('待补单号', 'bad') : '<span style="color:#8b98ab">—</span>'; } }
  ], todo.slice(0, 20), { empty:'没有滞留的入库单' });

  h += '<div class="sec">' + (function(){
    var right = '<button class="btn sm" data-act="copy">' + ic('file','14') + ' 复制单号</button>';
    return card('已到仓未上架（按等待时长降序）', todoBody,
      { tip:'共 ' + todo.length + ' 单，展示前 20 条', flush:true, right:right });
  })() + '</div>';

  /* 异常 */
  var excRows = rows.filter(function(x){ return x.exc; });
  h += '<div class="sec"><div class="grid2">' +
    card('异常上架', tblWrap([
      { t:'入库单号', f:function(x){ return esc(x.no); } },
      { t:'仓库', f:function(x){ return esc(x.wh); } },
      { t:'客户', f:function(x){ return esc(x.custN); } },
      { t:'异常情况', f:function(x){ return tag(x.exc, 'bad'); } },
      { t:'到仓', f:function(x){ return fmtMD(x.arrived); } }
    ], excRows.slice(0, 12), { empty:'本时段无异常上架' }), { flush:true, tip:'共 ' + excRows.length + ' 单' }) +
    card('上架时效口径说明', noteBlock(), { }) +
    '</div></div>';
  return h;
}
function noteBlock(){
  return '<div class="note" style="font-size:12.5px;line-height:1.7">' +
    '<b>三条硬口径（勿改）</b><br>' +
    '① 只有「完全上架」算完成，收货中 / 部分上架不计；<br>' +
    '② 分母是到仓超 24h 的<b>全部</b>入库单（含超时未完成的），否则仓库不点完成就能刷高指标；<br>' +
    '③ 到仓时间多数据源合并，优先级：轨迹精确时分 → 轨迹日期 → V5 头程日期 → 标缺失并进确认队列。<br>' +
    '<span style="color:#8b98ab">到仓仅精确到天时，结果给区间（00:00 起算为下限 / 23:59 为上限），不硬凑单值。</span></div>';
}
