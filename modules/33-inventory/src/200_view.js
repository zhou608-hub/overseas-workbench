/* ---------- 库存健康 ---------- */
function renderInventory(){
  var rows = fInventory();
  var r = calcInventory(rows);
  var h = '';

  h += '<div class="sec"><div class="kpis">';
  h += kpi({ label:'库存 SKU', icon:'layer', val: num(r.skus), unit:'个', foot: '总件数 ' + num(r.qty) });
  h += kpi({ label:'平均库龄', icon:'clock', val: r.avgAge.toFixed(0), unit:'天', cls: r.avgAge > 90 ? 'k-bad' : r.avgAge > 60 ? 'k-warn' : 'k-ok', foot: '按入库批次加权' });
  h += kpi({ label:'周转次数', val: r.turn.toFixed(2), unit:'次/月', cls: r.turn < 0.5 ? 'k-bad' : r.turn < 1 ? 'k-warn' : 'k-ok', foot: '近30天出库 / 当前库存' });
  h += kpi({ label:'滞销 SKU', val: r.dead, unit:'个', cls: r.dead ? 'k-bad' : 'k-ok', foot: '库龄>90天且30天零出库（' + pct(r.deadRate, 1) + '）' });
  h += kpi({ label:'缺货风险', val: r.risk, unit:'个', cls: r.risk ? 'k-warn' : 'k-ok', foot: '可用量低于安全库存（' + pct(r.riskRate, 1) + '）' });
  h += kpi({ label:'库存准确率', val: r.acc == null ? '—' : pct(r.acc, 2), cls: r.acc >= .98 ? 'k-ok' : 'k-warn', foot: '差异 ' + r.diffSku + ' SKU / ' + num(r.diffQty) + ' 件' });
  h += '</div></div>';

  /* 健康度判定 */
  var v = r.verdict;
  var advice = [];
  if (r.deadRate > 0.2) advice.push('滞销占比 ' + pct(r.deadRate, 1) + ' 偏高，建议对超 180 天 SKU 启动清货或退运评估');
  if (r.risk > 0) advice.push('有 ' + r.risk + ' 个 SKU 可用量跌破安全线，需提醒客户补货或调整安全库存');
  if (r.turn < 0.6) advice.push('周转 ' + r.turn.toFixed(2) + ' 次/月偏低，库存占用资金偏重');
  if (r.acc != null && r.acc < 0.98) advice.push('盘点准确率 ' + pct(r.acc, 2) + '，建议核查差异 SKU 的收发记录');
  if (!advice.length) advice.push('各项指标处于合理区间，维持当前补货与清库节奏');

  h += '<div class="sec">' + card('库存健康度判定', '<div style="display:flex;gap:18px;align-items:flex-start;flex-wrap:wrap">' +
    '<div style="text-align:center;flex:0 0 auto">' +
    '<div class="score ' + (r.score >= 85 ? 'A' : r.score >= 72 ? 'B' : r.score >= 60 ? 'C' : 'D') + '" style="width:74px;height:74px;font-size:24px">' + r.score + '</div>' +
    '<div style="font-size:12px;color:#8b98ab;margin-top:6px">综合健康分</div>' +
    '<div style="margin-top:5px">' + tag(v.t, v.c) + '</div></div>' +
    '<div style="flex:1;min-width:240px">' +
    '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-bottom:10px">' +
    scoreCell('库龄结构', 30, Math.round(Math.max(0, 100 - Math.max(0, r.avgAge - 45) * 0.42))) +
    scoreCell('周转效率', 28, Math.round(Math.min(100, r.turn * 62))) +
    scoreCell('滞销控制', 24, Math.round((1 - r.deadRate) * 100)) +
    scoreCell('缺货风险', 10, Math.round((1 - r.riskRate) * 100)) +
    scoreCell('账实准确', 8, Math.round((r.acc == null ? .9 : r.acc) * 100)) +
    '</div>' +
    '<div class="note" style="font-size:12.5px;line-height:1.75">' + advice.map(function(a){ return '· ' + esc(a); }).join('<br>') + '</div>' +
    '</div></div>', { tip:'加权：库龄30 / 周转28 / 滞销24 / 缺货10 / 准确8' }) + '</div>';

  h += '<div class="sec"><div class="grid23">' +
    card('库龄分布（按件数）', '<div class="chart">' + svgBars(r.ageBuckets.map(function(b, i){
      return { k:b.k, n:b.q, c: i >= 3 ? PAL[5] : i === 2 ? PAL[3] : PAL[6] };
    }), { h:200, unit:' 件' }) + '</div>', { tip:'柱高=库存件数，不是 SKU 数' }) +
    card('结构性风险构成', (function(){
      var items = [
        { k:'滞销', n:r.dead, c:PAL[5] },
        { k:'慢动', n:r.slow, c:PAL[3] },
        { k:'缺货风险', n:r.risk, c:PAL[4] },
        { k:'账实差异', n:r.diffSku, c:PAL[7] }
      ].filter(function(x){ return x.n > 0; });
      return '<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">' +
        '<div class="chart">' + svgDonut(items, { w:150, unit:'SKU' }) + '</div>' +
        '<div style="flex:1;min-width:120px">' + legend(items, { pct:false }) + '</div></div>';
    })(), { tip:'四类风险 SKU 数' }) +
    '</div></div>';

  var sub = ST.subtab.inv || 'age';
  var subHost = '<div class="seg" style="margin-right:auto">';
  [{ k:'dead', t:'滞销 Top' }, { k:'risk', t:'缺货风险 Top' }, { k:'diff', t:'账实差异' }].forEach(function(d){
    subHost += '<button class="' + (sub === d.k ? 'on' : '') + '" data-act="subtab" data-sec="inv" data-v="' + d.k + '">' + d.t + '</button>';
  });
  subHost += '</div>';

  var listRows;
  if (sub === 'risk') listRows = r.riskList.slice().sort(function(a, b){ return (a.avail / (a.safety || 1)) - (b.avail / (b.safety || 1)); });
  else if (sub === 'diff') listRows = rows.filter(function(x){ return x.diff !== 0; }).sort(function(a, b){ return Math.abs(b.diff) - Math.abs(a.diff); });
  else listRows = r.deadList.slice().sort(function(a, b){ return b.age - a.age; });

  var listTable = sub === 'diff' ? tblWrap([
    { t:'仓库', f:function(x){ return esc(x.wh); } },
    { t:'客户', f:function(x){ return esc(x.custN); } },
    { t:'SKU', f:function(x){ return '<span class="mono">' + esc(x.sku) + '</span>'; } },
    { t:'账面库存', n:1, f:function(x){ return num(x.qty); } },
    { t:'盘点差异', n:1, f:function(x){ return '<b style="color:' + (x.diff < 0 ? '#d93025' : '#e8710a') + '">' + (x.diff > 0 ? '+' : '') + x.diff + '</b>'; } },
    { t:'差异率', n:1, f:function(x){ return pct(Math.abs(x.diff) / Math.max(1, x.qty), 2); } }
  ], listRows.slice(0, 26), { empty:'没有账实差异 SKU' }) : tblWrap([
    { t:'仓库', f:function(x){ return esc(x.wh); } },
    { t:'客户', f:function(x){ return esc(x.custN); } },
    { t:'SKU', f:function(x){ return '<span class="mono">' + esc(x.sku) + '</span>'; } },
    { t:'库存', n:1, f:function(x){ return num(x.qty); } },
    { t: sub === 'risk' ? '可用/安全' : '库龄', n:1, f:function(x){
      return sub === 'risk'
        ? '<b style="color:#e8710a">' + num(x.avail) + '</b> / ' + num(x.safety)
        : '<b style="color:' + (x.age > 180 ? '#d93025' : '#e8710a') + '">' + x.age + '天</b>';
    } },
    { t:'30天出库', n:1, f:function(x){ return num(x.out30); } },
    { t:'建议', f:function(x){
      if (sub === 'risk') return tag('补货 / 调仓', 'warn');
      return tag(x.age > 180 ? '清货 / 退运' : '促销消化', x.age > 180 ? 'bad' : 'warn');
    } }
  ], listRows.slice(0, 26), { empty: sub === 'risk' ? '没有缺货风险 SKU' : '没有滞销 SKU' });

  h += '<div class="sec"><div class="sec-hd">' + subHost + '</div>' + card(null, listTable, { flush:true, tip:'展示前 26 条，全量可导出' }) + '</div>';
  h += '<div class="sec"><div class="note" style="font-size:12.5px;line-height:1.8">' +
    '<b>库存数据的口径说明</b>：库存数量 = 良品(sellable) + 占用(reserved) + 不良品(unsellable)，可用量取 sellable，均为系统原值。' +
    '库龄按批次先进先出时间（batch_info.ib_fifo_time）推算，无批次的 SKU 库龄记为 0。<br>' +
    '「30天出库」列取的是系统 inventory.shipped 字段（该 SKU 累计已发货数量），<b>它不是严格的近 30 天出库量</b>，' +
    '所以周转率只能当参考；滞销判定改用「库龄 > 180 天」这一硬条件，不依赖该字段。<br>' +
    '<b>库存没有客户归属</b>：库存接口不返回 company_code，所以客户列显示「未标注」，不做推测归属。</div></div>';
  return h;
}
function scoreCell(label, weight, val){
  var col = val >= 85 ? '#0f9d58' : val >= 70 ? '#14539a' : val >= 55 ? '#e8710a' : '#d93025';
  return '<div style="background:#fafbfd;border:1px solid #eef1f6;border-radius:8px;padding:8px 10px">' +
    '<div style="font-size:11.5px;color:#8b98ab;display:flex">' + label + '<span style="margin-left:auto">权 ' + weight + '</span></div>' +
    '<div style="display:flex;align-items:baseline;gap:6px;margin-top:3px"><b style="font-size:16px;color:' + col + '">' + val + '</b>' +
    '<span style="font-size:10.5px;color:#8b98ab">分</span></div></div>';
}
