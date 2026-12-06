/* ---------- CSV / 粘贴导入 ---------- */
var STD_MAP = {
  orders: [
    { k:'no', t:'订单号', req:true, al:['订单号','参考单号','出库单号','业务单号','单号','order'] },
    { k:'trk', t:'运单号', al:['运单号','物流跟踪号','跟踪号','物流单号','tracking'] },
    { k:'cust', t:'客户代码', al:['客户代码','客户','客户名称','customer'] },
    { k:'wh', t:'仓库', req:true, al:['仓库代码','仓库','仓库名称','warehouse'] },
    { k:'ch', t:'渠道', al:['运输方式','物流渠道','渠道','物流方式','派送渠道','channel'] },
    { k:'state', t:'目的地州', al:['州','目的地','收货州','州省','state'] },
    { k:'created', t:'下单时间', req:true, al:['下单时间','创建时间','订单创建时间','建单时间','日期'] },
    { k:'shipped', t:'出库时间', al:['出货时间','出库时间','发货时间'] },
    { k:'online', t:'上网时间', al:['上网时间','首次上网时间','揽收时间','首扫时间'] },
    { k:'delivered', t:'签收时间', al:['签收时间','妥投时间','送达时间'] },
    { k:'qty', t:'件数', al:['出库数量','件数','数量','qty'] },
    { k:'status', t:'订单状态', al:['订单状态','状态','物流状态'] },
    { k:'exc', t:'异常情况', al:['异常情况','异常','备注'] }
  ],
  inbound: [
    { k:'no', t:'入库单号', req:true, al:['入库单号','单号'] },
    { k:'trk', t:'跟踪号', al:['跟踪号','运单号','物流跟踪号'] },
    { k:'cust', t:'客户代码', al:['客户代码','客户','客户名称'] },
    { k:'wh', t:'仓库', req:true, al:['仓库代码','仓库','仓库名称'] },
    { k:'sku', t:'SKU', al:['sku','商品编码','产品编码'] },
    { k:'qty', t:'数量', al:['数量','入库数量','件数'] },
    { k:'arrived', t:'到仓时间', req:true, al:['到仓时间','到仓日期','入库时间','收货时间'] },
    { k:'shelved', t:'上架时间', al:['上架时间','入库上架时间','完全上架时间'] },
    { k:'status', t:'上架状态', al:['上架状态','入库状态','状态'] },
    { k:'exc', t:'异常情况', al:['异常情况','异常','备注'] }
  ],
  inventory: [
    { k:'wh', t:'仓库', req:true, al:['仓库代码','仓库','仓库名称'] },
    { k:'cust', t:'客户代码', al:['客户代码','客户'] },
    { k:'sku', t:'SKU', req:true, al:['sku','商品编码'] },
    { k:'qty', t:'库存数量', req:true, al:['库存','库存数量','数量'] },
    { k:'age', t:'库龄(天)', al:['库龄','库龄天数','在库天数'] },
    { k:'out30', t:'30天出库', al:['30天出库','近30天出库','出库量'] },
    { k:'avail', t:'可用量', al:['可用','可用量','可用库存'] },
    { k:'safety', t:'安全库存', al:['安全库存','安全线'] }
  ]
};
var IMP = { type:'orders', headers:[], rows:[], map:{}, step:1 };

function openImport(){
  IMP = { type:'orders', headers:[], rows:[], map:{}, step:1 };
  document.getElementById('drawerTitle').textContent = '导入数据';
  drawImport();
  document.getElementById('mask').classList.add('on');
  document.getElementById('drawer').classList.add('on');
}
function drawImport(){
  var b = '';
  if (IMP.step === 1) {
    var tOpts = [{ k:'orders', t:'出库订单' }, { k:'inbound', t:'入库单' }, { k:'inventory', t:'库存快照' }].map(function(o){
      return '<button class="' + (IMP.type === o.k ? 'on' : '') + '" data-act="imptype" data-v="' + o.k + '">' + o.t + '</button>';
    }).join('');
    b += '<div class="seg" style="margin-bottom:14px">' + tOpts + '</div>';
    b += '<div class="note" style="margin-bottom:12px;font-size:12.5px;line-height:1.7">' +
      '两种方式任选：<b>① 选 CSV 文件</b>（Excel 里「另存为 CSV UTF-8」）；<b>② 直接从 Excel 选中区域复制粘贴</b>（带表头）。' +
      '下一步会做字段映射，把你们的列名对到标准字段。</div>';
    b += '<div class="fld full" style="margin-bottom:10px"><label>粘贴表格数据（含表头行）</label>' +
      '<textarea id="imp-text" placeholder="订单号&#9;仓库代码&#9;下单时间&#9;出货时间&#10;SO26120001&#9;LAX16&#9;2026-12-01 09:20&#9;2026-12-02 10:05" style="min-height:170px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px"></textarea></div>';
    b += '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
      '<button class="btn" data-act="impfile">' + ic('file') + ' 选择 CSV 文件</button>' +
      '<input type="file" id="imp-file" accept=".csv,.txt" hidden>' +
      '<button class="btn pri" data-act="impparse" style="margin-left:auto">解析并映射 →</button></div>';
  } else if (IMP.step === 2) {
    b += '<div class="note" style="margin-bottom:12px;font-size:12.5px">已识别 <b>' + IMP.rows.length + '</b> 行数据、<b>' + IMP.headers.length +
      '</b> 列。请为每个标准字段选择来源列（带 <span style="color:#d93025">*</span> 为必填）。</div>';
    b += '<div style="display:grid;gap:10px">';
    STD_MAP[IMP.type].forEach(function(f){
      var opts = '<option value="">— 不导入 —</option>' + IMP.headers.map(function(h, i){
        return '<option value="' + i + '"' + (IMP.map[f.k] === i ? ' selected' : '') + '>' + esc(h) + '</option>';
      }).join('');
      b += '<div style="display:grid;grid-template-columns:130px 1fr;gap:10px;align-items:center">' +
        '<label style="font-size:12.5px;color:#54637a">' + esc(f.t) + (f.req ? '<span style="color:#d93025"> *</span>' : '') + '</label>' +
        '<select class="imp-sel" data-k="' + f.k + '" style="height:34px;border:1px solid #e3e8f0;border-radius:8px;padding:0 8px">' + opts + '</select></div>';
    });
    b += '</div>';
    b += '<div class="row-actions"><button class="btn" data-act="impback">← 上一步</button>' +
      '<button class="btn pri" data-act="impapply" style="margin-left:auto">确认导入</button></div>';
  } else {
    b += '<div style="text-align:center;padding:24px 0 18px">' +
      '<div style="width:52px;height:52px;border-radius:50%;background:#e7f6ee;display:flex;align-items:center;justify-content:center;margin:0 auto 12px">' +
      '<svg viewBox="0 0 24 24" style="width:26px;height:26px;fill:none;stroke:#0f9d58;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round"><path d="M20 6L9 17l-5-5"/></svg></div>' +
      '<div style="font-size:15px;font-weight:650">导入完成</div>' +
      '<div style="font-size:12.5px;color:#54637a;margin-top:6px">' + esc(IMP.result || '') + '</div></div>' +
      '<div class="note" style="font-size:12px">数据已切换为自有数据，页面右上角显示「自有数据」。原示例数据已被替换，可点「恢复示例数据」找回。</div>' +
      '<div class="row-actions"><button class="btn" data-act="restoredemo">恢复示例数据</button>' +
      '<button class="btn pri" data-act="closedrawer" style="margin-left:auto">完成</button></div>';
  }
  document.getElementById('drawerBody').innerHTML = b;
}
function parseTable(text){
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
  var rows = lines.slice(1).map(function(l){
    var cells = split(l);
    var o = {};
    headers.forEach(function(h, i){ o[i] = (cells[i] || '').replace(/^"|"$/g, '').trim(); });
    return o;
  }).filter(function(o){ return Object.keys(o).some(function(k){ return o[k] !== ''; }); });
  return { headers:headers, rows:rows };
}
function autoMap(type, headers){
  var map = {};
  STD_MAP[type].forEach(function(f){
    for (var i = 0; i < headers.length; i++) {
      var h = headers[i].toLowerCase().replace(/\s|　/g, '');
      for (var j = 0; j < f.al.length; j++) {
        if (h === f.al[j].toLowerCase() || h.indexOf(f.al[j].toLowerCase()) > -1) { map[f.k] = i; return; }
      }
    }
  });
  return map;
}
function parseDT(v){
  if (v == null || v === '') return null;
  // Excel 日期序列号 -> 本地时间：serial 表示的是"墙钟时间"，
  // 先换算成 UTC epoch，再按本机时区偏移还原，才能在页面上显示成表里的时间
  function fromSerial(n){
    var tz = new Date().getTimezoneOffset() * 60000; // UTC+8 -> -28800000
    return Math.round((n - 25569) * 86400000 + tz);
  }
  if (typeof v === 'number') {
    if (v > 20000 && v < 90000) return fromSerial(v);   // 1954 ~ 2146，含小数（带时间）
    return null;
  }
  var s = String(v).trim();
  // 纯数字序列号（CSV 粘贴、xls 单元格未格式化都会出现），允许小数
  if (/^\d{5}(\.\d+)?$/.test(s)) return fromSerial(+s);
  s = s.replace(/年|月/g, '-').replace(/日/g, '').replace(/\//g, '-').replace(/\./g, '-');
  var m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
  var m2 = s.match(/^(\d{2})(\d{2})(\d{2})$/);
  if (m2) return new Date(2000 + +m2[1], +m2[2] - 1, +m2[3]).getTime();
  var d = new Date(s);
  return isNaN(d.getTime()) ? null : d.getTime();
}
function applyImport(){
  var t = IMP.type, map = IMP.map, rows = IMP.rows;
  var miss = STD_MAP[t].filter(function(f){ return f.req && map[f.k] == null; });
  if (miss.length) { toast('还有必填字段未映射：' + miss.map(function(f){ return f.t; }).join('、')); return; }
  function g(r, k){ return map[k] != null ? r[map[k]] : ''; }
  var ok = 0, fail = 0, out = [];

  if (t === 'orders') {
    rows.forEach(function(r, i){
      var created = parseDT(g(r, 'created'));
      if (!created) { fail++; return; }
      var whc = String(g(r, 'wh') || '').toUpperCase().trim();
      var cu = String(g(r, 'cust') || '').trim();
      var chn = String(g(r, 'ch') || '').trim();
      var cm = CUSTS.filter(function(c){ return c.c === cu || c.n === cu; })[0];
      var chm = CHS.filter(function(c){ return c.c === chn || c.n === chn; })[0];
      out.push({
        id:'IO' + i, no:String(g(r, 'no') || ('IMP' + i)),
        trk:String(g(r, 'trk') || ''),
        cust: cu || 'EXT', custN: cm ? cm.n : (cu || '未标注客户'), cs: cm ? cm.cs : '—',
        wh: whc || 'UNKN', whN: (WHS.filter(function(w){ return w.c === whc; })[0] || { n: whc || '未标注' }).n,
        ch: chn || 'UNKN', chN: chn || '未标注渠道',
        mode: chm ? chm.m : '尾程派送',
        state: String(g(r, 'state') || '—'), stateN: String(g(r, 'state') || '未标注'),
        created: created,
        printed: null, packed: null,
        shipped: parseDT(g(r, 'shipped')),
        online: parseDT(g(r, 'online')),
        delivered: parseDT(g(r, 'delivered')),
        status: String(g(r, 'status') || '未知'),
        exc: String(g(r, 'exc') || '') || null,
        qty: Math.max(1, parseInt(g(r, 'qty'), 10) || 1),
        skus: 1, weight: 0
      });
      ok++;
    });
    if (ok) DATA.orders = out;
  } else if (t === 'inbound') {
    rows.forEach(function(r, i){
      var arrived = parseDT(g(r, 'arrived'));
      if (!arrived) { fail++; return; }
      var whc = String(g(r, 'wh') || '').toUpperCase().trim();
      var cu = String(g(r, 'cust') || '').trim();
      var cm = CUSTS.filter(function(c){ return c.c === cu || c.n === cu; })[0];
      out.push({
        id:'II' + i, no:String(g(r, 'no') || ('IN' + i)),
        trk:String(g(r, 'trk') || ''), head:'',
        cust: cu || 'EXT', custN: cm ? cm.n : (cu || '未标注客户'), cs: cm ? cm.cs : '—',
        wh: whc || 'UNKN', whN: (WHS.filter(function(w){ return w.c === whc; })[0] || { n: whc || '未标注' }).n,
        sku:String(g(r, 'sku') || '—'),
        qty: parseInt(g(r, 'qty'), 10) || 0,
        arrived: arrived, shelved: parseDT(g(r, 'shelved')),
        status: String(g(r, 'status') || '收货中'),
        exc: String(g(r, 'exc') || '') || null
      });
      ok++;
    });
    if (ok) DATA.inbound = out;
  } else {
    rows.forEach(function(r, i){
      var whc = String(g(r, 'wh') || '').toUpperCase().trim();
      var sku = String(g(r, 'sku') || '').trim();
      if (!sku) { fail++; return; }
      var cu = String(g(r, 'cust') || '').trim();
      var cm = CUSTS.filter(function(c){ return c.c === cu || c.n === cu; })[0];
      var qty = parseInt(g(r, 'qty'), 10) || 0;
      out.push({
        wh: whc || 'UNKN', whN: (WHS.filter(function(w){ return w.c === whc; })[0] || { n: whc || '未标注' }).n,
        cust: cu || 'EXT', custN: cm ? cm.n : (cu || '未标注客户'),
        sku: sku, qty: qty,
        avail: parseInt(g(r, 'avail'), 10) || qty,
        safety: parseInt(g(r, 'safety'), 10) || Math.max(20, Math.round(qty * .2)),
        diff: 0,
        age: parseInt(g(r, 'age'), 10) || 0,
        out30: parseInt(g(r, 'out30'), 10) || 0,
        lastOut: Date.now()
      });
      ok++;
    });
    if (ok) DATA.inventory = out;
  }

  ST.demo = false;
  var tname = { orders:'出库订单', inbound:'入库单', inventory:'库存快照' }[t];
  IMP.result = tname + ' 成功导入 ' + ok + ' 行' + (fail ? '，跳过 ' + fail + ' 行（缺关键时间/字段）' : '');
  IMP.step = 3;
  addLog({ src:'手工文件导入', way:'导入', st: fail && !ok ? '失败' : (fail ? '部分成功' : '成功'), cnt: ok, sec: 1, memo: tname + ' 导入 ' + ok + ' 行' });
  saveLocal();
  drawImport();
  refresh();
}
