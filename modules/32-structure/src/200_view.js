/* ---------- 订单结构 · 提取派送 ---------- */
function renderStructure(){
  var rows = fOrders();
  var s = calcStructure(rows);
  var h = '';
  var dAvg = null, dN = 0, dSum = 0, dOver7 = 0;
  rows.forEach(function(o){
    if (o.online == null || o.delivered == null) return;
    var hh = hoursBetween(o.online, o.delivered);
    if (hh == null) return;
    dN++; dSum += hh;
    if (hh > 168) dOver7++;
  });
  dAvg = dN ? dSum / dN : null;

  h += '<div class="sec"><div class="kpis">';
  h += kpi({ label:'订单总量', icon:'box', val: num(s.total), unit:'单', foot: '覆盖 ' + Object.keys(s.byState).length + ' 个州' });
  h += kpi({ label:'派送方式', val: Object.keys(s.byMode).length, unit:'种', foot: Object.keys(s.byMode).map(function(k){ return k; }).slice(0,2).join(' / ') });
  h += kpi({ label:'在用渠道', val: s.channels.length, unit:'个', foot: 'Top1：' + (s.channels[0] ? s.channels[0].n : '—') });
  h += kpi({ label:'平均派送时效', icon:'map', val: dAvg == null ? '—' : (dAvg / 24).toFixed(1), unit:'天', cls: dAvg > 120 ? 'k-warn' : 'k-ok', foot: '上网→签收，已签收 ' + num(dN) + ' 单' });
  h += kpi({ label:'派送超 7 天', val: dOver7, unit:'单', cls: dOver7 > 0 ? 'k-bad' : 'k-ok', foot: '占已签收 ' + (dN ? pct(dOver7 / dN) : '—') });
  var trkStat = trackCoverage(rows);
  h += kpi({ label:'轨迹覆盖', icon:'map', val: pct(trkStat.rate, 1), cls: trkStat.rate >= .8 ? 'k-ok' : trkStat.rate > 0 ? 'k-warn' : 'k-bad',
    foot: num(trkStat.matched) + ' / ' + num(trkStat.withTrk) + ' 单有轨迹' });
  h += '</div></div>';

  h += '<div class="sec"><div class="sec-hd">' +
    '<button class="btn pri sm" data-act="opimport" data-v="tracks">' + ic('file') + ' 导入轨迹数据</button>' +
    '<span style="font-size:12px;color:#8b98ab;margin-left:2px">支持 .xlsx / .xls / .csv，或直接从 Excel 粘贴</span>' +
    '</div>' + card('轨迹数据状态', trackStatusCard(trkStat), { flush:false,
      tip:'轨迹用来补齐「上网时间」和「签收时间」，系统订单接口本身不返回这两个字段' }) + '</div>';

  var modeItems = Object.keys(s.byMode).map(function(k){
    return { k:k, n:s.byMode[k] };
  }).sort(function(a, b){ return b.n - a.n; });
  var chTop = s.channels.slice(0, 7).map(function(c, i){ return { k:c.n, n:c.cnt, v:c.cnt, c:PAL[i % PAL.length] }; });
  var stItems = Object.keys(s.byState).map(function(k){ return { k:k, n:s.byState[k] }; })
    .sort(function(a, b){ return b.n - a.n; }).slice(0, 8);

  h += '<div class="sec"><div class="grid3">';
  h += card('派送方式构成', '<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">' +
    '<div class="chart">' + svgDonut(modeItems, { w:150 }) + '</div><div style="flex:1;min-width:120px">' + legend(modeItems) + '</div></div>',
    { tip:'结构字段可配置提取' });
  h += card('渠道 Top 7', '<div class="chart">' + svgHBars(chTop, { labW:104, rowH:28 }) + '</div>', { tip:'按单量' });
  h += card('目的地州 Top 8', '<div class="chart">' + svgHBars(stItems.map(function(x){ return { k:x.k, n:x.n, v:x.n, c:PAL[2] }; }), { labW:74, rowH:28 }) + '</div>', { tip:'按收货州' });
  h += '</div></div>';

  h += '<div class="sec"><div class="grid23">' +
    card('派送时效分段', '<div class="chart">' + svgBars(s.buckets.map(function(b, i){
      return { k:b.k, n:b.n, c: i >= 4 ? PAL[5] : i === 3 ? PAL[3] : PAL[6] };
    }), { h:200, unit:' 单' }) + '</div>', { tip:'上网→签收，共 ' + num(s.deliverN) + ' 单' }) +
    card('渠道 × 派送方式矩阵', tblWrap([
      { t:'渠道', f:function(r){ return '<b>' + esc(r.n) + '</b>'; } },
      { t:'派送方式', f:function(r){ return tag(r.mode, 'blue'); } },
      { t:'单量', n:1, f:function(r){ return num(r.cnt); } },
      { t:'占比', n:1, f:function(r){ return pct(s.total ? r.cnt / s.total : 0, 1); } }
    ], s.channels, { empty:'暂无渠道数据' }), { flush:true }) +
    '</div></div>';

  h += '<div class="sec"><div class="note ' + (trkStat.rate > 0 ? '' : 'warn') + '" style="font-size:12.5px;line-height:1.8">' +
    (trkStat.rate > 0
      ? '<b>派送时效的数据来源</b>：已导入轨迹 <b>' + num(DATA.tracks.length) + '</b> 个跟踪号，' +
        '覆盖当前范围 <b>' + pct(trkStat.rate, 1) + '</b> 的订单。<br>' +
        '· <b>上网时间</b> = 该跟踪号最早一条轨迹的扫描时间（不是订单的出库/交运时间）；<br>' +
        '· <b>签收时间</b> = 状态含「已签收 / Delivered」的最晚一条轨迹；<br>' +
        '· <b>派送时效</b> = 签收 − 上网，只统计两者都有的订单；' +
        (trkStat.rate < 1 ? '未覆盖的订单这些指标为空，不做估算。' : '当前范围已全覆盖。')
      : '<b>关于「派送时效」为什么是空的</b>：OMS 的订单接口只提供下单、审核、打包、出库、交运五个时间点，' +
        '<b>没有承运商上网时间和签收时间</b>。派送时效 = 签收 − 上网，这两个字段系统都没有，' +
        '所以这里不做估算、直接留空，而不是填一个看起来合理的数字。') +
    '<br>补齐方式：点上方「导入轨迹数据」，把承运商/运多导出的轨迹表（xlsx / xls / csv）导进来，' +
    '按跟踪号匹配订单，上网与签收时间会自动回填到本页所有派送指标。</div></div>';
  h += '<div class="sec">' + card('渠道全量指标', tblWrap([
    { t:'渠道', f:function(r){ return '<b>' + esc(r.n) + '</b><div style="font-size:11px;color:#8b98ab">' + esc(r.c) + '</div>'; } },
    { t:'派送方式', f:function(r){ return esc(r.mode); } },
    { t:'单量', n:1, f:function(r){ return num(r.cnt); } },
    { t:'出库时效', n:1, f:function(r){ return r.outAvg == null ? '—' : r.outAvg.toFixed(1) + 'h'; } },
    { t:'24h 出库率', n:1, f:function(r){ return r.out24 == null ? '—' : pct(r.out24, 0); } },
    { t:'上网时效', n:1, f:function(r){ return r.onlineAvg == null ? '—' : r.onlineAvg.toFixed(1) + 'h'; } },
    { t:'36h 上网率', n:1, f:function(r){ return r.onlineRate == null ? '—' : barMini(r.onlineRate, r.onlineRate >= .93 ? 'ok' : 'warn') + ' ' + pct(r.onlineRate, 0); } },
    { t:'派送时效', n:1, f:function(r){ return r.deliverAvg == null ? '—' : (r.deliverAvg / 24).toFixed(1) + '天'; } }
  ], s.channels, { empty:'暂无渠道数据' }), { flush:true, tip:'结构数据来自统一抓取层的字段映射' }) + '</div>';
  return h;
}
