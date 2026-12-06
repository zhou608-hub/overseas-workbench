/* ---------- 异常跟进 ---------- */
function renderIssue(){
  var r = calcIssues();
  var h = '';
  var stF = ST.issSt || 'open';
  var tpF = ST.issType || '';

  h += '<div class="sec"><div class="kpis five">';
  h += kpi({ label:'涉及对象', icon:'alert', val: num(r.objects), unit:'个', foot: '共 ' + num(r.total) + ' 条异常（一单可命中多类）' });
  h += kpi({ label:'P0 紧急', val: num(r.byLevel['P0 紧急']), unit:'条', cls: r.byLevel['P0 紧急'] ? 'k-bad' : 'k-ok', foot: 'P1 ' + num(r.byLevel['P1 高']) + ' · P2 ' + num(r.byLevel['P2 常规']) });
  h += kpi({ label:'待处理', val: r.pending, unit:'条', cls: r.pending ? 'k-warn' : 'k-ok', foot: '已列出的 ' + r.shown + ' 条中的待办' });
  h += kpi({ label:'处理中', val: r.doing, unit:'项', cls: '', foot: '已认领、未闭环' });
  h += kpi({ label:'已解决', val: r.done, unit:'项', cls: 'k-ok', foot: '闭环率 ' + (r.shown ? pct(r.done / r.shown, 0) : '—') });
  h += kpi({ label:'已忽略', val: r.ignored, unit:'项', foot: '判定无需处理后归档' });
  h += '</div></div>';

  var typeItems = Object.keys(r.counts).map(function(k){
    var c = ['超时未出库','超时未上网','轨迹停滞','订单异常'].indexOf(k) >= 0 ? PAL[5] :
            ['未上架','缺单号'].indexOf(k) >= 0 ? PAL[3] : PAL[4];
    return { k: k, n: r.counts[k], v: r.counts[k], c: c };
  }).sort(function(a, b){ return b.n - a.n; });

  h += '<div class="sec"><div class="grid23">' +
    card('异常构成', '<div class="chart">' + svgHBars(typeItems, { labW: 92, rowH: 27 }) + '</div>',
      { tip:'按类型统计，含未列出的部分' }) +
    card('处理进度', (function(){
      var items = [
        { k:'待处理', n:r.pending, c:PAL[5] }, { k:'处理中', n:r.doing, c:PAL[3] },
        { k:'已解决', n:r.done, c:PAL[6] }, { k:'已忽略', n:r.ignored, c:PAL[7] }
      ].filter(function(x){ return x.n > 0; });
      var body = '<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">' +
        '<div class="chart">' + svgDonut(items, { w: 148, unit:'项' }) + '</div>' +
        '<div style="flex:1;min-width:120px">' + legend(items, { pct:false }) + '</div></div>';
      var whTop = Object.keys(r.byWh).map(function(k){
        return { k: k || '未分配', n: r.byWh[k] };
      }).sort(function(a, b){ return b.n - a.n; }).slice(0, 6);
      body += '<div style="margin-top:8px;border-top:1px solid #eef1f6;padding-top:9px">' +
        '<div style="font-size:11.5px;color:#8b98ab;margin-bottom:6px">异常最多的仓库</div>' +
        '<div class="chart">' + svgHBars(whTop, { labW: 62, rowH: 22 }) + '</div></div>';
      return body;
    })(), { tip:'状态需人工推进，点表格改' }) +
    '</div></div>';

  var stHost = '<div class="seg" style="margin-right:8px">';
  [{ k:'open', t:'未闭环' }, { k:'all', t:'全部' }, { k:'待处理', t:'待处理' }, { k:'处理中', t:'处理中' }, { k:'已解决', t:'已解决' }]
    .forEach(function(o){
      stHost += '<button class="' + (stF === o.k ? 'on' : '') + '" data-act="issst" data-v="' + o.k + '">' + o.t + '</button>';
    });
  stHost += '</div>';
  var tpHost = '<div class="seg">';
  [{ k:'', t:'全部类型' }].concat(Object.keys(r.counts).map(function(k){ return { k: k, t: k }; }))
    .forEach(function(o){
      tpHost += '<button class="' + (tpF === o.k ? 'on' : '') + '" data-act="isstype" data-v="' + esc(o.k) + '">' + esc(o.t) + '</button>';
    });
  tpHost += '</div>';

  var rows = r.list.filter(function(it){
    if (tpF && it.type !== tpF) return false;
    if (stF === 'open') return it.status === '待处理' || it.status === '处理中';
    if (stF !== 'all') return it.status === stF;
    return true;
  });

  var pageSize = 20;
  var page = Math.min(ST.page.iss || 1, Math.max(1, Math.ceil(rows.length / pageSize)));
  ST.page.iss = page;
  var pageRows = rows.slice((page - 1) * pageSize, page * pageSize);

  var body = tblWrap([
    { t:'等级', f:function(x){
      var c = x.level.indexOf('P0') === 0 ? 'bad' : x.level.indexOf('P1') === 0 ? 'warn' : 'gray';
      return tag(x.level, c);
    } },
    { t:'类型', f:function(x){ return esc(x.type); } },
    { t:'对象', f:function(x){ return '<span class="mono" style="font-size:12px">' + esc(x.obj) + '</span>'; } },
    { t:'仓库', f:function(x){ return esc(x.wh); } },
    { t:'客户', f:function(x){ return '<span style="font-size:12px">' + esc(x.cust) + '</span>'; } },
    { t:'详情', f:function(x){ return '<span style="font-size:12px;color:#54637a">' + esc(x.detail) + '</span>'; } },
    { t:'发现', f:function(x){ return fmtMD(x.foundAt); } },
    { t:'已挂', n:1, f:function(x){
      var d = (Date.now() - x.foundAt) / 86400000;
      return '<b style="color:' + (d > 3 ? '#d93025' : d > 1 ? '#e8710a' : '#54637a') + '">' +
        (d >= 1 ? d.toFixed(0) + '天' : Math.round((Date.now() - x.foundAt) / 3600000) + 'h') + '</b>';
    } },
    { t:'状态', f:function(x){
      var opts = ['待处理','处理中','已解决','已忽略'].map(function(s){
        return '<option' + (x.status === s ? ' selected' : '') + '>' + s + '</option>';
      }).join('');
      return '<select data-act="issstset" data-id="' + esc(x.id) + '" style="height:27px;border:1px solid #e3e8f0;' +
        'border-radius:6px;font-size:12px;padding:0 4px;background:#fff">' + opts + '</select>';
    } },
    { t:'责任人', f:function(x){ return x.owner ? esc(x.owner) : '<span style="color:#8b98ab">未认领</span>'; } },
    { t:'', f:function(x){
      return '<button class="btn sm ghost" data-act="issedit" data-id="' + esc(x.id) + '">跟进</button>';
    } }
  ], pageRows, { empty: '当前筛选下没有异常项' });

  var pager = '';
  if (rows.length > pageSize) {
    var pages = Math.ceil(rows.length / pageSize);
    pager = '<div class="pager"><span class="info">共 ' + rows.length + ' 项，第 ' + page + ' / ' + pages + ' 页</span>' +
      '<div class="right">' +
      '<button data-act="isspage" data-v="' + (page - 1) + '"' + (page <= 1 ? ' disabled' : '') + '>上一页</button>' +
      '<button data-act="isspage" data-v="' + (page + 1) + '"' + (page >= pages ? ' disabled' : '') + '>下一页</button>' +
      '</div></div>';
  }

  h += '<div class="sec"><div class="sec-hd">' + stHost + tpHost +
    '<button class="btn sm" data-act="issexport" style="margin-left:auto">导出 CSV</button>' +
    '</div>' +
    card('异常跟进清单', body + pager, { flush: true,
      tip: '状态改完自动保存；同一异常的跟进记录在重新抓数后仍保留' }) +
    '</div>';

  h += '<div class="sec">' + card('跟进机制说明', '<div class="note" style="font-size:12.5px;line-height:1.85">' +
    '<b>异常不是手工录入的，是从真实数据里跑出来的</b>：每次抓数后，按 8 类规则重新识别，编号用「类型 + 单号」生成，' +
    '所以你把某单标成「已解决」之后，只要它还是异常，状态会跟着这单继续保留，不会因为重新抓数被冲掉。<br>' +
    '· <b>P0 紧急</b>：未出库超 48h、未上网超 96h、轨迹停 5 个工作日以上、有异常件的订单；<br>' +
    '· <b>P1 高</b>：超 24h 未出库、超 36h 未上网、到仓超 72h 未上架、可用库存低于安全线；<br>' +
    '· <b>P2 常规</b>：出库超 24h 已发出的、缺跟踪号、库龄超 180 天且零出库。<br>' +
    '<span style="color:#8b98ab">状态四档：待处理 → 处理中 → 已解决 / 已忽略。「已忽略」用于判定无需处理（如客户自提、系统口径差异），' +
    '归档后不再出现在未闭环列表里。</span></div>') + '</div>';
  return h;
}
