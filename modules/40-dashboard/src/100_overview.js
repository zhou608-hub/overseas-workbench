function renderOverview(){
  var A = calcAll();
  var p = A.pend, s = p.sums;
  var h = '';

  /* 今日要处理 */
  var itemList = [
    { n: s.lateOut, t: '超 ' + TH.out + 'h 未出库', d: '集中：' + (p.where.lateOut || '—'), c: 'red', tab: 'outbound', cl: '异常单' },
    { n: s.noOnline, t: '超 ' + TH.online + 'h 未上网', d: '集中：' + (p.where.noOnline || '—'), c: 'red', tab: 'outbound', cl: '异常单' },
    { n: s.stale, t: '轨迹 ' + TH.track + ' 个工作日未更新', d: '需向承运商开查', c: 'orange', tab: 'structure', cl: '' },
    { n: s.lateInb, t: '到仓超 24h 未上架', d: '集中：' + (p.where.lateInb || '—'), c: 'red', tab: 'inbound', cl: '未上架' },
    { n: s.invRisk, t: '缺货风险 SKU', d: '可用库存低于安全线', c: 'orange', tab: 'inventory', cl: '缺货' },
    { n: s.badCust, t: '健康度 C/D 级客户', d: p.where.badCust || '—', c: 'blue', tab: 'customer', cl: '' }
  ];
  var totalTodo = s.lateOut + s.noOnline + s.stale + s.lateInb + s.invRisk + s.badCust;
  h += '<div class="todo sec"><div class="todo-hd">' +
    '<div class="ic">' + ic('alert') + '</div>' +
    '<h3>今天要处理</h3><span class="cnt">' + totalTodo + ' 项</span>' +
    '<span class="tm">统计范围：' + rangeLabel() + ' · 每天 07:00 自动刷新</span></div>';
  h += '<div class="todo-list">';
  itemList.forEach(function(it){
    h += '<div class="todo-item"><div class="num ' + it.c + '">' + it.n + '</div>' +
      '<div class="info"><div class="t">' + esc(it.t) + '</div><div class="d">' + esc(it.d) + '</div></div>' +
      '<button class="go" data-act="goto" data-tab="' + it.tab + '" data-focus="' + esc(it.cl) + '">处理</button></div>';
  });
  h += '</div></div>';

  /* KPI */
  var prevO = DATA.orders.filter(function(o){
    var b = rangeBounds(); var span = b.to - b.from;
    return o.created >= b.from - span && o.created < b.from;
  });
  var prevOut = calcOutbound(prevO);
  h += '<div class="sec"><div class="kpis">';
  h += kpi({ label:'出库单量', icon:'box', val: num(A.out.n), unit:'单',
    foot: '已出库 ' + num(A.out.shippedN) + ' · ' + trend(A.out.n, prevOut.n) });
  h += kpi({ label:'24h 出库达成率', icon:'clock', val: A.out.rate == null ? '—' : pct(A.out.rate), cls: A.out.rate >= 0.95 ? 'k-ok' : A.out.rate >= 0.88 ? '' : 'k-bad',
    foot: '达标 ' + num(A.out.in24) + ' / ' + num(A.out.denom) + ' 单' });
  h += kpi({ label:'24h 上架达成率', icon:'inb', val: A.inb.rate == null ? '—' : pct(A.inb.rate), cls: A.inb.rate >= 0.9 ? 'k-ok' : A.inb.rate >= 0.75 ? 'k-warn' : 'k-bad',
    foot: '分母 ' + num(A.inb.dueN) + ' 单（含未完成）' });
  h += kpi({ label:'交运及时率', icon:'out', val: A.out.onlineRate == null ? '—' : pct(A.out.onlineRate), cls: A.out.onlineRate >= 0.93 ? 'k-ok' : 'k-warn',
    foot: '≤' + TH.online + 'h 交运 · 平均 ' + (A.out.onlineAvg == null ? '—' : A.out.onlineAvg.toFixed(1) + 'h') });
  h += kpi({ label:'库存健康分', icon:'layer', val: A.iv.score, unit:'分', cls: A.iv.score >= 85 ? 'k-ok' : A.iv.score >= 72 ? '' : 'k-bad',
    foot: A.iv.verdict.t + ' · 滞销 ' + A.iv.dead + ' SKU' });
  h += kpi({ label:'异常客户', icon:'users', val: s.badCust, unit:'家', cls: s.badCust > 0 ? 'k-warn' : 'k-ok',
    foot: '共 ' + A.cus.length + ' 家在管' });
  h += '</div></div>';

  /* 趋势 + 仓库表 */
  var days = {}, dayArr = [];
  A.orders.forEach(function(o){
    var k = fmtMD(o.created);
    days[k] = (days[k] || 0) + 1;
  });
  var keys = Object.keys(days).sort();
  var trendData = keys.map(function(k){ return { x: k, v: days[k] }; });
  var whRows = A.byWh.map(function(x){
    return { wh:x.w.c, whN:x.w.n, n:x.o.n, rate:x.o.rate, online:x.o.onlineRate,
      sh:x.i.n, shRate:x.i.rate, inv:x.iv.score, ivn:x.iv.skus };
  });
  var leftCard = card('出库单量趋势', '<div class="chart">' + svgLine([{ name:'出库单量', data:trendData, color:PAL[0] }], { h:190 }) + '</div>',
    { tip:'按订单创建日统计', right:'<span class="tag blue">' + keys.length + ' 天</span>' });
  var rightCard = card('仓库表现一览', tblWrap([
    { t:'仓库', f:function(r){ return '<b>' + esc(r.wh) + '</b>'; } },
    { t:'出库', n:1, f:function(r){ return num(r.n); } },
    { t:'24h 出库', n:1, f:function(r){ return r.rate == null ? '—' : barMini(r.rate, r.rate >= .95 ? 'ok' : r.rate >= .85 ? 'warn' : 'bad') + ' ' + pct(r.rate, 0); } },
    { t:'24h 上架', n:1, f:function(r){ return r.shRate == null ? '—' : pct(r.shRate, 0); } },
    { t:'健康分', n:1, f:function(r){ return r.inv == null ? '—' : '<b style="color:' + (r.inv >= 80 ? '#0f9d58' : r.inv >= 68 ? '#e8710a' : '#d93025') + '">' + r.inv + '</b>'; } }
  ], whRows), { flush:true });
  h += '<div class="sec"><div class="grid23">' + leftCard + rightCard + '</div></div>';

  /* 三块摘要 */
  var smOut = '<div style="display:flex;align-items:center;gap:14px;margin-bottom:10px">' +
    (function(){
      var pv = A.out.rate == null ? 0 : A.out.rate;
      return '<div style="position:relative;width:56px;height:56px;flex:0 0 auto">' +
        '<svg viewBox="0 0 56 56" style="width:56px;height:56px"><circle cx="28" cy="28" r="24" fill="none" stroke="#eef1f6" stroke-width="7"/>' +
        '<circle cx="28" cy="28" r="24" fill="none" stroke="' + (pv >= .95 ? '#0f9d58' : pv >= .88 ? '#14539a' : '#d93025') + '" stroke-width="7" stroke-linecap="round" ' +
        'stroke-dasharray="' + (2 * Math.PI * 24 * pv).toFixed(1) + ' 999" transform="rotate(-90 28 28)"/></svg>' +
        '<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:700">' + pct(pv, 0) + '</div></div>';
    })() +
    '<div style="font-size:12.5px;color:#54637a;line-height:1.6">平均出库 <b>' + (A.out.avg == null ? '—' : A.out.avg.toFixed(1) + 'h') + '</b>，P90 ' +
    (A.out.dist.p90 == null ? '—' : A.out.dist.p90.toFixed(1) + 'h') + '<br>单均打包 <b>' + (A.out.packAvg == null ? '—' : A.out.packAvg.toFixed(0) + ' min') + '</b>，异常 ' + A.out.excN + ' 单</div></div>';
  h += sec('模块摘要', '三块核心指标，点标题进入；订单结构与客户档案见上方导航', '<div class="grid3">' +
    card('出库分析', smOut + trendBlock('超 ' + TH.out + 'h 未出库', s.lateOut, 'bad', '超 ' + TH.online + 'h 未上网', s.noOnline, 'bad'), { tip:'出库时效 · 拣货效率', tab:'outbound' }) +
    card('上架分析', '<div style="display:flex;align-items:center;gap:14px;margin-bottom:10px">' +
      (function(){
        var pv = A.inb.rate == null ? 0 : A.inb.rate;
        return '<div style="position:relative;width:56px;height:56px;flex:0 0 auto">' +
          '<svg viewBox="0 0 56 56" style="width:56px;height:56px"><circle cx="28" cy="28" r="24" fill="none" stroke="#eef1f6" stroke-width="7"/>' +
          '<circle cx="28" cy="28" r="24" fill="none" stroke="' + (pv >= .9 ? '#0f9d58' : pv >= .75 ? '#e8710a' : '#d93025') + '" stroke-width="7" stroke-linecap="round" ' +
          'stroke-dasharray="' + (2 * Math.PI * 24 * pv).toFixed(1) + ' 999" transform="rotate(-90 28 28)"/></svg>' +
          '<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:700">' + pct(pv, 0) + '</div></div>';
      })() +
      '<div style="font-size:12.5px;color:#54637a;line-height:1.6">入库 <b>' + num(A.inb.n) + '</b> 单，平均上架 <b>' +
      (A.inb.avg == null ? '—' : A.inb.avg.toFixed(1) + 'h') + '</b><br>已到仓未上架 ' + A.inb.notShelved.length + ' 单，缺单号 ' + A.inb.noTrkN + ' 单</div></div>' +
      trendBlock('未上架超 24h', s.lateInb, 'bad', '缺跟踪号', A.inb.noTrkN, 'warn'), { tip:'入库上架时效', tab:'inbound' }) +
    card('库存健康', '<div style="display:flex;align-items:center;gap:14px;margin-bottom:10px">' +
      (function(){
        var pv = A.iv.score / 100;
        return '<div style="position:relative;width:56px;height:56px;flex:0 0 auto">' +
          '<svg viewBox="0 0 56 56" style="width:56px;height:56px"><circle cx="28" cy="28" r="24" fill="none" stroke="#eef1f6" stroke-width="7"/>' +
          '<circle cx="28" cy="28" r="24" fill="none" stroke="' + (pv >= .85 ? '#0f9d58' : pv >= .72 ? '#14539a' : '#d93025') + '" stroke-width="7" stroke-linecap="round" ' +
          'stroke-dasharray="' + (2 * Math.PI * 24 * pv).toFixed(1) + ' 999" transform="rotate(-90 28 28)"/></svg>' +
          '<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700">' + A.iv.score + '</div></div>';
      })() +
      '<div style="font-size:12.5px;color:#54637a;line-height:1.6">SKU <b>' + num(A.iv.skus) + '</b>，周转 <b>' + A.iv.turn.toFixed(2) + ' 次/月</b><br>平均库龄 ' + A.iv.avgAge.toFixed(0) + ' 天，滞销占比 ' + pct(A.iv.deadRate, 1) + '</div></div>' +
      trendBlock('滞销 SKU', A.iv.dead, 'warn', '缺货风险', A.iv.risk, 'bad'), { tip:'库龄 · 周转 · 准确率', tab:'inventory' }) +
    '</div>', '<button class="btn sm" data-act="tab" data-k="customer">客户健康档案 ' + A.cus.length + ' 家 →</button>');
  h += '</div>';
  return h;
}
function trendBlock(l1, v1, c1, l2, v2, c2){
  return '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">' +
    '<div style="background:#fafbfd;border:1px solid #eef1f6;border-radius:8px;padding:9px 11px"><div style="font-size:11.5px;color:#8b98ab">' + l1 + '</div>' +
    '<div style="font-size:19px;font-weight:700;color:' + (c1 === 'bad' ? '#d93025' : '#e8710a') + '">' + v1 + '</div></div>' +
    '<div style="background:#fafbfd;border:1px solid #eef1f6;border-radius:8px;padding:9px 11px"><div style="font-size:11.5px;color:#8b98ab">' + l2 + '</div>' +
    '<div style="font-size:19px;font-weight:700;color:' + (c2 === 'bad' ? '#d93025' : '#e8710a') + '">' + v2 + '</div></div></div>';
}
function rangeLabel(){
  if (ST.range === 'today') return '今日';
  if (ST.range === '7d') return '近 7 天';
  if (ST.range === '14d') return '近 14 天';
  if (ST.range === '30d') return '近 30 天';
  if (ST.range === 'month') return '本月';
  return (ST.dFrom || '—') + ' 至 ' + (ST.dTo || '—');
}
