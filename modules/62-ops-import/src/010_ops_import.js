
/* ============================================================
   运营数据导入器（追加型）：轨迹 / 客户关联 / 充值记录 / 账户余额
   —— 支持 xlsx（OOXML）、xls（BIFF8）、csv、Excel 直接粘贴
   ============================================================ */

var OP = { kind:'tracks', step:1, headers:[], rows:[], map:{}, sheetNames:[], result:'', stats:null, fileName:'' };

var OP_TPL = {
  tracks: {
    t:'轨迹数据', sub:'运单扫描轨迹，用于补齐上网与签收时间',
    table:'track', fields:[
      { k:'trk',   t:'跟踪号 / 运单号', req:true, al:['跟踪号','运单号','物流单号','trackingno','trackingnumber','tracking','waybill','单号'] },
      { k:'at',    t:'轨迹时间', req:true, al:['轨迹时间','发生时间','扫描时间','时间','datetime','date','time'] },
      { k:'st',    t:'轨迹状态', al:['轨迹状态','当前状态','状态','事件描述','节点','status','event','activity'] },
      { k:'city',  t:'城市', al:['城市','city','地点','location','所在城市'] },
      { k:'state', t:'州 / 省', al:['州','省','state','province','目的地','region'] },
      { k:'memo',  t:'备注', al:['备注','说明','remark','memo','note'] }
    ]
  },
  relation: {
    t:'客户关联关系', sub:'客户 ↔ 客服 ↔ 业务负责人的对应关系',
    table:'relation', fields:[
      { k:'cust', t:'客户代码', req:true, al:['客户代码','客户编码','客户编号','客户','customercode','companycode','company'] },
      { k:'custName', t:'客户名称', al:['客户名称','客户全称','名称','customername','companyname'] },
      { k:'kf',    t:'客服', al:['客服','客服姓名','客服负责人','kf','service','cs'] },
      { k:'sales', t:'业务负责人', al:['业务','业务负责人','销售','业务员','sales','owner','bd'] },
      { k:'team',  t:'客服组 / 团队', al:['客服组','团队','小组','team','group','组别'] },
      { k:'note',  t:'备注', al:['备注','说明','remark','memo','note'] }
    ]
  },
  recharge: {
    t:'充值记录', sub:'充值 / 扣费流水，用于判断客户资金健康',
    table:'recharge', fields:[
      { k:'cust', t:'客户代码', req:true, al:['客户代码','客户编码','客户','customercode','companycode','company'] },
      { k:'at',   t:'发生时间', req:true, al:['发生时间','时间','日期','充值时间','datetime','date','time'] },
      { k:'amt',  t:'金额', req:true, al:['金额','充值金额','发生金额','amount','amt','value'] },
      { k:'cur',  t:'币种', al:['币种','货币','currency','cur'] },
      { k:'kind', t:'类型', al:['类型','交易类型','收支类型','type','kind'] },
      { k:'memo', t:'备注', al:['备注','说明','remark','memo','note'] }
    ]
  },
  balance: {
    t:'账户余额', sub:'客户当前余额与信用额度快照',
    table:'balance', fields:[
      { k:'cust',   t:'客户代码', req:true, al:['客户代码','客户编码','客户','customercode','companycode','company'] },
      { k:'val',    t:'账户余额', al:['账户余额','余额','可用余额','balance','value','amount'] },
      { k:'credit', t:'信用额度', al:['信用额度','额度','creditline','credit'] },
      { k:'hold',   t:'冻结金额', al:['冻结金额','冻结','hold','holdamount'] },
      { k:'cur',    t:'币种', al:['币种','货币','currency','cur'] }
    ]
  }
};

function openOpsImport(kind){
  OP = { kind: kind || 'tracks', step:1, headers:[], rows:[], map:{}, sheetNames:[], result:'', stats:null, useHeader:true };
  document.getElementById('drawerTitle').textContent = '数据导入 · ' + OP_TPL[OP.kind].t;
  drawOps();
  document.getElementById('mask').classList.add('on');
  document.getElementById('drawer').classList.add('on');
}

function drawOps(){
  var tpl = OP_TPL[OP.kind];
  var b = '';
  if (OP.step === 1) {
    var kindBtns = Object.keys(OP_TPL).map(function(k){
      return '<button class="' + (OP.kind === k ? 'on' : '') + '" data-act="opkind" data-v="' + k + '">' + OP_TPL[k].t + '</button>';
    }).join('');
    b += '<div class="seg" style="margin-bottom:14px;flex-wrap:wrap">' + kindBtns + '</div>';
    b += '<div class="note" style="margin-bottom:12px;font-size:12.5px;line-height:1.75">' +
      esc(tpl.sub) + '<br>支持 <b>.xlsx</b> / <b>.xls</b> / <b>.csv</b> 文件，也可以直接从 Excel 选中区域复制粘贴。' +
      '解析在你的浏览器里完成，文件不会上传到任何服务器。</div>';

    b += '<div class="fld full" style="margin-bottom:10px"><label>① 选择文件</label>' +
      '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
      '<button class="btn pri" data-act="opfile">' + ic('file') + ' 选择 Excel / CSV 文件</button>' +
      '<input type="file" id="op-file" accept=".xlsx,.xls,.csv,.txt" hidden>' +
      '<button class="btn" data-act="optpl" data-v="' + OP.kind + '">下载导入模板</button>' +
      '<span style="font-size:11.5px;color:#8b98ab">' + (OP.fileName ? '已选：' + esc(OP.fileName) : '未选文件') + '</span>' +
      '</div></div>';

    b += '<div class="fld full" style="margin-bottom:10px"><label>② 或直接粘贴表格（含表头）</label>' +
      '<textarea id="op-text" placeholder="' + tpl.fields.map(function(f){ return f.t; }).join('\t') + '\n' +
      '（从 Excel 复制整块区域后粘贴到这里）" style="min-height:140px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px"></textarea></div>';

    b += '<div class="row-actions"><button class="btn" data-act="opclose">取消</button>' +
      '<button class="btn pri" data-act="opparse" style="margin-left:auto">解析并映射 →</button></div>';
  } else if (OP.step === 2) {
    b += '<div class="note" style="margin-bottom:12px;font-size:12.5px;line-height:1.7">' +
      '已识别 <b>' + num(OP.rows.length) + '</b> 行 × <b>' + OP.headers.length + '</b> 列' +
      (OP.sheetNames.length > 1 ? '（文件含 ' + OP.sheetNames.length + ' 个工作表，取第一个「' + esc(OP.sheetNames[0]) + '」）' : '') +
      '。请确认字段对应关系，带 <span style="color:#d93025">*</span> 为必填。</div>';

    b += '<div style="display:grid;gap:10px">';
    tpl.fields.forEach(function(f){
      var opts = '<option value="">— 不导入 —</option>' + OP.headers.map(function(h, i){
        return '<option value="' + i + '"' + (OP.map[f.k] === i ? ' selected' : '') + '>' + esc(h || ('第 ' + (i + 1) + ' 列')) + '</option>';
      }).join('');
      b += '<div style="display:grid;grid-template-columns:144px 1fr;gap:10px;align-items:center">' +
        '<label style="font-size:12.5px;color:#54637a">' + esc(f.t) + (f.req ? '<span style="color:#d93025"> *</span>' : '') + '</label>' +
        '<select class="op-sel" data-k="' + f.k + '" style="height:34px;border:1px solid #e3e8f0;border-radius:8px;padding:0 8px">' + opts + '</select></div>';
    });
    b += '</div>';

    var pre = OPPreview();
    b += '<div class="note" style="margin-top:12px;font-size:12px;line-height:1.7">' +
      '<b>解析自检</b>：' + pre.msg + '</div>';

    b += '<div class="row-actions"><button class="btn" data-act="opback">← 上一步</button>' +
      '<button class="btn pri" data-act="opapply" style="margin-left:auto"' + (pre.block ? ' disabled' : '') + '>确认导入</button></div>';
  } else {
    b += '<div style="text-align:center;padding:22px 0 16px">' +
      '<div style="width:52px;height:52px;border-radius:50%;background:#e7f6ee;display:flex;align-items:center;justify-content:center;margin:0 auto 12px">' +
      '<svg viewBox="0 0 24 24" style="width:26px;height:26px;fill:none;stroke:#0f9d58;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round"><path d="M20 6L9 17l-5-5"/></svg></div>' +
      '<div style="font-size:15px;font-weight:650">导入完成</div></div>';
    (OP.stats ? OP.stats.rows : []).forEach(function(r){
      b += '<div style="display:flex;justify-content:space-between;gap:12px;padding:8px 12px;border-bottom:1px solid #eef1f6;font-size:12.5px">' +
        '<span style="color:#8b98ab">' + esc(r[0]) + '</span><b style="text-align:right">' + r[1] + '</b></div>';
    });
    if (OP.stats && OP.stats.warn) {
      b += '<div class="note warn" style="margin-top:12px;font-size:12px;line-height:1.75">' + OP.stats.warn + '</div>';
    }
    b += '<div class="row-actions"><button class="btn" data-act="opagain">再导一份</button>' +
      '<button class="btn pri" data-act="opclose" style="margin-left:auto">完成</button></div>';
  }
  document.getElementById('drawerBody').innerHTML = b;
}

function OPPreview(){
  var tpl = OP_TPL[OP.kind];
  var miss = tpl.fields.filter(function(f){ return f.req && (OP.map[f.k] == null || OP.map[f.k] === ''); });
  if (miss.length) return { block:true, msg:'还缺必填字段：<b>' + miss.map(function(f){ return f.t; }).join('、') + '</b>' };
  var idx = OP.map.trk != null ? +OP.map.trk : (OP.map.cust != null ? +OP.map.cust : null);
  var keys = {};
  var n = 0, bad = 0;
  OP.rows.forEach(function(r){
    var k = idx != null ? String(r[idx] || '').trim() : '';
    if (!k) { bad++; return; }
    keys[k] = 1; n++;
  });
  var uniq = Object.keys(keys).length;
  var label = OP.kind === 'tracks' ? '跟踪号' : '客户代码';
  var msg = '有效行 <b>' + n + '</b> / 共 ' + OP.rows.length + ' 行';
  if (bad) msg += '，空' + label + ' <b style="color:#e8710a">' + bad + '</b> 行将被跳过';
  if (OP.kind === 'tracks') msg += '；涉及 <b>' + uniq + '</b> 个跟踪号';
  else msg += '；涉及 <b>' + uniq + '</b> 个客户';
  // 客户代码是否在现有客户里
  if (OP.kind !== 'tracks') {
    var known = {}, unknown = 0;
    CUSTS.forEach(function(c){ known[c.c] = 1; });
    DATA.orders.forEach(function(o){ known[o.cust] = 1; });
    Object.keys(keys).forEach(function(k){ if (!known[k]) unknown++; });
    if (unknown) msg += '；其中 <b style="color:#e8710a">' + unknown + '</b> 个代码在当前客户列表中不存在（会照常导入，可在客户档案里核对）';
  }
  return { block:false, msg: msg };
}

function parsePasted(text){
  var lines = text.replace(/\r\n/g, '\n').split('\n').filter(function(l){ return l.trim() !== ''; });
  if (!lines.length) return { headers:[], rows:[] };
  var delim = text.indexOf('\t') > -1 ? '\t' : ',';
  function split(line){
    if (delim === '\t') return line.split('\t');
    var out = [], cur = '', q = false;
    for (var i = 0; i < line.length; i++) {
      var c = line[i];
      if (c === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
      else if (c === ',' && !q) { out.push(cur); cur = ''; }
      else cur += c;
    }
    out.push(cur);
    return out;
  }
  var headers = split(lines[0]).map(function(h){ return h.trim().replace(/^"|"$/g, ''); });
  var rows = lines.slice(1).map(function(l){ return split(l).map(function(x){ return x.replace(/^"|"$/g, '').trim(); }); })
    .filter(function(r){ return r.some(function(v){ return v !== ''; }); });
  return { headers: headers, rows: rows };
}

function autoMapOps(kind, headers){
  var map = {};
  OP_TPL[kind].fields.forEach(function(f){
    for (var i = 0; i < headers.length; i++) {
      var h = String(headers[i] || '').toLowerCase().replace(/[\s　_\-\/]/g, '');
      if (!h) continue;
      for (var j = 0; j < f.al.length; j++) {
        var a = f.al[j].toLowerCase().replace(/[\s　_\-\/]/g, '');
        if (h === a || h.indexOf(a) > -1) { map[f.k] = i; return; }
      }
    }
  });
  return map;
}

function applyOpsImport(){
  var kind = OP.kind, map = OP.map, rows = OP.rows;
  function g(r, k){
    var i = map[k];
    if (i == null || i === '') return '';
    var v = r[+i];
    return v == null ? '' : String(v).trim();
  }
  var statsRows = [], warn = '', ok = 0, skip = 0;

  if (kind === 'tracks') {
    var evs = [], bad = 0;
    rows.forEach(function(r){
      var trk = g(r, 'trk'), at = parseDT(g(r, 'at'));
      if (!trk) { skip++; return; }
      if (at == null) { bad++; return; }
      evs.push({ trk: trk, at: at, st: g(r, 'st'), city: g(r, 'city'), state: g(r, 'state'), memo: g(r, 'memo'), src: '文件导入' });
      ok++;
    });
    if (bad) skip += bad;
    var agg = aggregateTracks(evs);
    // 合并：同跟踪号以新导入为准
    var exist = {};
    DATA.tracks.forEach(function(t){ exist[normTrk(t.trk)] = 1; });
    var added = 0, upd = 0;
    agg.forEach(function(t){
      var k = normTrk(t.trk);
      if (exist[k]) {
        for (var i = 0; i < DATA.tracks.length; i++) {
          if (normTrk(DATA.tracks[i].trk) === k) { DATA.tracks[i] = t; upd++; break; }
        }
      } else { DATA.tracks.push(t); added++; }
    });
    var r = applyTracks();
    var withTrk = DATA.orders.filter(function(o){ return normTrk(o.trk); }).length;
    var after = DATA.orders.filter(function(o){ return o.delivered != null; }).length;
    statsRows = [
      ['文件行数', num(rows.length) + ' 行'],
      ['有效轨迹事件', num(ok) + ' 条'],
      ['聚合跟踪号', num(agg.length) + ' 个（新增 ' + added + ' / 更新 ' + upd + '）'],
      ['匹配到订单', num(r.hit) + ' 单（订单中有跟踪号的共 ' + num(withTrk) + ' 单）'],
      ['匹配率', withTrk ? pct(r.hit / withTrk, 1) : '—'],
      ['已签收订单（全量）', num(after) + ' 单']
    ];
    if (skip) warn = '有 <b>' + skip + '</b> 行被跳过：' + (bad ? '轨迹时间无法解析 ' + bad + ' 行，' : '') +
      (skip - bad > 0 ? '跟踪号为空 ' + (skip - bad) + ' 行，' : '') + '这些行没有计入统计。';
    if (withTrk && r.hit / withTrk < 0.6) {
      warn += (warn ? '<br>' : '') + '匹配率只有 ' + pct(r.hit / withTrk, 1) +
        '，请核对跟踪号格式是否与订单一致（大小写、空格、连字符会被自动忽略，但前缀不同会对不上）。';
    }
  } else if (kind === 'relation') {
    var custs = 0;
    CUSTS.forEach(function(c){ DATA.__nameMap = DATA.__nameMap || {}; DATA.__nameMap[c.c] = c.n; });
    rows.forEach(function(r){
      var cust = g(r, 'cust').toUpperCase();
      if (!cust) { skip++; return; }
      DATA.relations[cust] = {
        kf: g(r, 'kf'), sales: g(r, 'sales'), team: g(r, 'team'),
        name: g(r, 'custName'), note: g(r, 'note'), at: Date.now()
      };
      // 同步到客户主数据，供筛选与展示
      var m = CUSTS.filter(function(c){ return c.c === cust; })[0];
      if (m) {
        if (g(r, 'custName')) m.n = g(r, 'custName');
        if (g(r, 'kf')) m.cs = g(r, 'kf');
      }
      custs++; ok++;
    });
    var withKf = Object.keys(DATA.relations).filter(function(k){ return DATA.relations[k].kf; }).length;
    var withSales = Object.keys(DATA.relations).filter(function(k){ return DATA.relations[k].sales; }).length;
    statsRows = [
      ['导入行数', num(rows.length) + ' 行'],
      ['成功建立关联', num(custs) + ' 家客户'],
      ['有客服归属', withKf + ' 家'],
      ['有业务归属', withSales + ' 家'],
      ['跳过', num(skip) + ' 行（客户代码为空）']
    ];
    if (skip) warn = '有 ' + skip + ' 行客户代码为空，未导入。';
  } else if (kind === 'recharge') {
    var added = 0, dup = 0;
    var seen = {};
    DATA.recharges.forEach(function(x){ seen[x.cust + '|' + x.at + '|' + x.amt] = 1; });
    rows.forEach(function(r){
      var cust = g(r, 'cust').toUpperCase();
      var at = parseDT(g(r, 'at'));
      var amtRaw = g(r, 'amt').replace(/[^0-9\.\-]/g, '');
      var amt = parseFloat(amtRaw);
      if (!cust || at == null || isNaN(amt)) { skip++; return; }
      var key = cust + '|' + at + '|' + amt;
      if (seen[key]) { dup++; return; }
      seen[key] = 1;
      DATA.recharges.push({
        cust: cust, at: at, amt: amt, cur: (g(r, 'cur') || 'USD').toUpperCase(),
        kind: g(r, 'kind') || (amt >= 0 ? '充值' : '扣费'), memo: g(r, 'memo'), src: '文件导入'
      });
      added++; ok++;
    });
    DATA.recharges.sort(function(a, b){ return b.at - a.at; });
    var total = DATA.recharges.filter(function(x){ return x.amt > 0; }).reduce(function(a, x){ return a + x.amt; }, 0);
    var ncust = Object.keys(DATA.recharges.reduce(function(m, x){ m[x.cust] = 1; return m; }, {})).length;
    statsRows = [
      ['导入行数', num(rows.length) + ' 行'],
      ['新增流水', num(added) + ' 条'],
      ['重复跳过', num(dup) + ' 条（同客户+同时间+同金额）'],
      ['异常跳过', num(skip) + ' 条（缺客户/时间/金额）'],
      ['累计充值', money(total, 'USD') + '（覆盖 ' + ncust + ' 家客户）']
    ];
    if (dup) warn = '检测到 ' + dup + ' 条与已有记录完全相同的流水，已自动跳过，不会重复计算。';
  } else if (kind === 'balance') {
    var n = 0, noCust = 0;
    rows.forEach(function(r){
      var cust = g(r, 'cust').toUpperCase();
      if (!cust) { skip++; return; }
      var val = parseFloat(g(r, 'val').replace(/[^0-9\.\-]/g, ''));
      DATA.balances[cust] = {
        val: isNaN(val) ? null : val,
        credit: parseFloat(g(r, 'credit').replace(/[^0-9\.\-]/g, '')) || 0,
        hold: parseFloat(g(r, 'hold').replace(/[^0-9\.\-]/g, '')) || 0,
        cur: (g(r, 'cur') || 'USD').toUpperCase(),
        at: Date.now(), src: '文件导入'
      };
      n++; ok++;
    });
    var neg = Object.keys(DATA.balances).filter(function(k){ return DATA.balances[k].val != null && DATA.balances[k].val < 0; }).length;
    var low = Object.keys(DATA.balances).filter(function(k){ return DATA.balances[k].val != null && DATA.balances[k].val >= 0 && DATA.balances[k].val < 100; }).length;
    statsRows = [
      ['导入行数', num(rows.length) + ' 行'],
      ['更新余额', n + ' 家客户'],
      ['余额为负', neg + ' 家'],
      ['余额低于 100', low + ' 家'],
      ['跳过', num(skip) + ' 行（客户代码为空）']
    ];
    if (neg) warn = '有 <b>' + neg + '</b> 家客户余额为负数（欠费状态），已计入客户档案的风险判定。';
  }

  saveOpsLocal();
  var names = { tracks:'轨迹数据', relation:'客户关联关系', recharge:'充值记录', balance:'账户余额' };
  addLog({
    src: '文件导入 · ' + names[kind], way: '导入',
    st: (ok ? (skip ? '部分成功' : '成功') : '失败'),
    cnt: ok, sec: 1, memo: names[kind] + ' 导入 ' + ok + ' 条'
  });
  OP.stats = { rows: statsRows, warn: warn };
  OP.step = 3;
  drawOps();
  refresh();
}

/* 文件解析统一入口 */
function handleOpsFile(file){
  if (!file) return;
  OP.fileName = file.name;
  var ext = (file.name.split('.').pop() || '').toLowerCase();
  if (!window.XLREAD) { toast('解析器未加载'); return; }
  window.XLREAD.openFile(file).then(function(res){
    var sheet = (res.sheets || [])[0];
    if (!sheet || !sheet.rows || !sheet.rows.length) { toast('文件里没有读到数据'); return; }
    var raw = sheet.rows.filter(function(r){ return r.some(function(v){ return String(v == null ? '' : v).trim() !== ''; }); });
    OP.sheetNames = (res.sheets || []).map(function(s){ return s.name; });
    // 第一行是否表头：非空文本占多数则视为表头
    var first = raw[0] || [];
    var textN = first.filter(function(v){ return v != null && String(v).trim() !== '' && isNaN(Number(v)); }).length;
    var useHead = textN >= Math.max(1, Math.ceil(first.length * 0.4));
    var headers = useHead
      ? first.map(function(v){ return String(v == null ? '' : v).trim(); })
      : first.map(function(v, i){ return '第 ' + (i + 1) + ' 列'; });
    OP.headers = headers;
    OP.rows = (useHead ? raw.slice(1) : raw).map(function(r){ return r.map(function(v){ return v == null ? '' : String(v); }); });
    OP.map = autoMapOps(OP.kind, headers);
    OP.useHeader = useHead;
    OP.step = 2;
    drawOps();
  }).catch(function(e){
    toast('文件解析失败：' + (e && e.message ? e.message : '格式不支持'));
  });
}

/* ============================================================
   客户分类规则配置（可增删改 / 调顺序 / 多条件 / 手工覆盖）
   ============================================================ */
var CLS_EDIT = null;

function openClassRules(){
  CLS_EDIT = JSON.parse(JSON.stringify(DATA.custClass.rules || defaultClassRules()));
  document.getElementById('drawerTitle').textContent = '客户分类规则配置';
  drawClassRules();
  document.getElementById('mask').classList.add('on');
  document.getElementById('drawer').classList.add('on');
}

function collectClassDom(){
  var list = [];
  Array.prototype.forEach.call(document.querySelectorAll('#clsList .cls-card'), function(card){
    var r = { id: card.getAttribute('data-id'), name: '', color: 'gray', en: true, conds: [] };
    var nm = card.querySelector('.cls-name');
    var col = card.querySelector('.cls-color');
    var en = card.querySelector('.cls-en');
    r.name = nm ? nm.value.trim() : '';
    r.color = col ? col.value : 'gray';
    r.en = en ? en.checked : true;
    Array.prototype.forEach.call(card.querySelectorAll('.cls-cond'), function(row){
      var f = row.querySelector('.c-f').value;
      var op = row.querySelector('.c-op').value;
      var v = row.querySelector('.c-v').value.trim();
      if (v !== '') r.conds.push({ f: f, op: op, v: isNaN(+v) ? v : +v });
    });
    if (r.name) list.push(r);
  });
  CLS_EDIT = list;
  return list;
}

function drawClassRules(){
  var rules = CLS_EDIT || [];
  var b = '';
  b += '<div class="note" style="font-size:12.5px;line-height:1.8;margin-bottom:12px">' +
    '<b>匹配顺序 = 从上到下，命中第一条即生效</b>。所以把 SVIP 放在 VIP 上面，否则大客户会先被 VIP 截走。<br>' +
    '反过来，<b>如果想让「欠费」优先于等级</b>（大客户欠费也标红提醒），就把「风险」规则拖到第一位；' +
    '想同时保留等级和欠费标记，可以再加一条「SVIP 欠费」规则放在最前。<br>' +
    '一条规则里多个条件是「同时满足」（AND）。某条规则不写条件时，它就是兜底分类，建议永远留在最后一条。<br>' +
    '规则改完保存后立即重算全部客户，不需要重新抓数据。</div>';

  b += '<div id="clsList" style="display:grid;gap:10px">';
  rules.forEach(function(r, i){
    var conds = r.conds && r.conds.length ? r.conds : [];
    b += '<div class="cls-card" data-id="' + esc(r.id) + '" style="border:1px solid #e3e8f0;border-radius:10px;padding:11px 12px;background:#fff">' +
      '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:9px">' +
      '<span style="font-size:11px;color:#8b98ab;font-weight:600">第 ' + (i + 1) + ' 条</span>' +
      '<input class="cls-name" value="' + esc(r.name) + '" placeholder="分类名称，如 SVIP" style="height:30px;border:1px solid #e3e8f0;border-radius:7px;padding:0 8px;font-size:12.5px;width:120px">' +
      '<select class="cls-color" style="height:30px;border:1px solid #e3e8f0;border-radius:7px;padding:0 6px;font-size:12px">' +
      Object.keys(CLS_COLORS).map(function(k){
        return '<option value="' + k + '"' + (r.color === k ? ' selected' : '') + '>' +
          ({ gold:'金色', blue:'蓝色', gray:'灰色', red:'红色', green:'绿色', purple:'紫色' })[k] + '</option>';
      }).join('') + '</select>' +
      '<label style="display:flex;align-items:center;gap:4px;font-size:12px;color:#54637a">' +
      '<input type="checkbox" class="cls-en"' + (r.en !== false ? ' checked' : '') + '> 启用</label>' +
      '<div style="margin-left:auto;display:flex;gap:4px">' +
      '<button class="btn sm ghost" data-act="clsruleup" data-i="' + i + '" title="上移"' + (i === 0 ? ' disabled' : '') +
      ' style="min-width:28px;font-size:14px;line-height:1">↑</button>' +
      '<button class="btn sm ghost" data-act="clsruledown" data-i="' + i + '" title="下移"' + (i === rules.length - 1 ? ' disabled' : '') +
      ' style="min-width:28px;font-size:14px;line-height:1">↓</button>' +
      '<button class="btn sm ghost" data-act="clsruledel" data-i="' + i + '" style="color:#d9251b">删除</button>' +
      '</div></div>';

    b += '<div style="display:grid;gap:7px">';
    if (!conds.length) {
      b += '<div style="font-size:12px;color:#8b98ab">无任何条件 → 只要上面的规则都没命中，就归到「' + esc(r.name || '未命名') + '」</div>';
    }
    conds.forEach(function(c, j){
      var isGrade = c.f === 'grade';
      b += '<div class="cls-cond" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">' +
        '<select class="c-f" style="height:30px;border:1px solid #e3e8f0;border-radius:7px;padding:0 6px;font-size:12px">' +
        CLS_FIELDS.map(function(f){
          return '<option value="' + f.k + '"' + (c.f === f.k ? ' selected' : '') + '>' + f.t + '</option>';
        }).join('') + '</select>' +
        '<select class="c-op" style="height:30px;border:1px solid #e3e8f0;border-radius:7px;padding:0 6px;font-size:12px">' +
        [['>=', '≥'], ['>', '>'], ['<=', '≤'], ['<', '<'], ['=', '=']].map(function(o){
          return '<option value="' + o[0] + '"' + (c.op === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('') + '</select>' +
        '<input class="c-v" value="' + esc(c.v) + '" placeholder="' + (isGrade ? 'A / B / C / D' : '数值') +
        '" style="height:30px;border:1px solid #e3e8f0;border-radius:7px;padding:0 8px;font-size:12px;width:92px">' +
        '<button class="btn sm ghost" data-act="clscondel" data-i="' + i + '" data-j="' + j + '" style="color:#8b98ab">×</button>' +
        '</div>';
    });
    b += '</div>';
    b += '<button class="btn sm ghost" data-act="clscondadd" data-i="' + i + '" style="margin-top:8px">+ 添加条件</button>';
    b += '</div>';
  });
  b += '</div>';

  // 预览
  var custs = (function(){
    try { return calcCustomers(); } catch (e) { return []; }
  })();
  if (custs.length) {
    var cnt = {};
    custs.forEach(function(c){
      var hit = null;
      for (var i = 0; i < rules.length; i++) {
        if (rules[i].en === false) continue;
        if (ruleMatch(c, rules[i])) { hit = rules[i].name; break; }
      }
      var k = hit || (DATA.custClass.def || '未分类');
      cnt[k] = (cnt[k] || 0) + 1;
    });
    b += '<div style="margin-top:14px;padding:11px 13px;background:#f7fbff;border:1px solid #dce8f7;border-radius:10px">' +
      '<div style="font-size:12px;color:#14539a;font-weight:600;margin-bottom:7px">按当前规则重算（' + custs.length + ' 家客户）</div>' +
      '<div style="display:flex;gap:14px;flex-wrap:wrap;font-size:12.5px">' +
      Object.keys(cnt).map(function(k){ return '<span>' + esc(k) + ' <b>' + cnt[k] + '</b> 家</span>'; }).join('') +
      '</div></div>';
  }

  b += '<div class="row-actions" style="margin-top:14px">' +
    '<button class="btn" data-act="clsadd">+ 新增分类</button>' +
    '<button class="btn ghost" data-act="clsreset">恢复默认</button>' +
    '<button class="btn pri" data-act="clssave" style="margin-left:auto">保存并应用</button>' +
    '</div>';
  document.getElementById('drawerBody').innerHTML = b;
}

function saveClassRules(){
  var rules = collectClassDom();
  if (!rules.length) { toast('至少要保留一条分类规则'); return; }
  var names = {};
  for (var i = 0; i < rules.length; i++) {
    if (names[rules[i].name]) { toast('分类名称重复：' + rules[i].name); return; }
    names[rules[i].name] = 1;
    rules[i].id = rules[i].id || uid('cls');
  }
  // 兜底规则（无条件）必须存在，否则会出现"未分类"
  var hasFallback = rules.some(function(r){ return !r.conds || !r.conds.length; });
  if (!hasFallback) {
    rules.push({ id: uid('cls'), name: '其他', color: 'gray', en: true, conds: [] });
  }
  DATA.custClass.rules = rules;
  // 清理指向已删规则的覆盖
  var ids = rules.map(function(r){ return r.id; });
  Object.keys(DATA.custClass.override).forEach(function(k){
    if (ids.indexOf(DATA.custClass.override[k]) < 0) delete DATA.custClass.override[k];
  });
  saveOpsLocal();
  CLS_EDIT = null;
  closeDrawer();
  refresh();
  toast('分类规则已保存，' + calcCustomers().length + ' 家客户已按新规则重算');
}
