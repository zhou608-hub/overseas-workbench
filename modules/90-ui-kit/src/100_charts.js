/* ============================================================
   图表（纯函数，返回 SVG 字符串）
   ============================================================ */
var GIDN = 0;
var PAL = ['#14539a', '#1a6ac4', '#0d9488', '#e8710a', '#6b4bd6', '#d93025', '#0f9d58', '#8b98ab', '#c2410c', '#0891b2'];

function svgAxis(W, H, P, maxV, ticks){
  var s = '';
  for (var i = 0; i <= ticks; i++) {
    var y = P.t + (H - P.t - P.b) * (1 - i / ticks);
    var v = maxV * i / ticks;
    s += '<line x1="' + P.l + '" y1="' + y + '" x2="' + (W - P.r) + '" y2="' + y + '" stroke="#eef1f6" stroke-width="1"/>';
    s += '<text x="' + (P.l - 6) + '" y="' + (y + 3.5) + '" text-anchor="end" font-size="10" fill="#8b98ab">' +
      (v >= 1000 ? (v / 1000).toFixed(1) + 'k' : Math.round(v)) + '</text>';
  }
  return s;
}

/* 折线趋势：series=[{name, data:[{x,v}], color}] */
function svgLine(series, opt){
  opt = opt || {};
  var W = 640, H = opt.h || 176;
  var P = { l: 40, r: 14, t: 16, b: 26 };
  var iw = W - P.l - P.r, ih = H - P.t - P.b;
  var maxV = 0, n = 1;
  series.forEach(function(s){
    n = Math.max(n, s.data.length);
    s.data.forEach(function(d){ if (d.v > maxV) maxV = d.v; });
  });
  if (maxV <= 0) maxV = 10;
  maxV = Math.ceil(maxV / 10) * 10;
  var gid = 'lg' + (++GIDN);
  var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" style="height:' + H + 'px">';
  s += svgAxis(W, H, P, maxV, 4);
  series.forEach(function(sr, si){
    var col = sr.color || PAL[si];
    var pts = sr.data.map(function(d, i){
      var x = P.l + iw / n * (i + 0.5);
      var y = P.t + ih * (1 - d.v / maxV);
      return [x, y];
    });
    if (sr.area !== false && series.length === 1) {
      s += '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0%" stop-color="' + col + '" stop-opacity=".16"/>' +
        '<stop offset="100%" stop-color="' + col + '" stop-opacity="0"/></linearGradient></defs>';
      s += '<path d="M' + pts.map(function(p){ return p[0] + ',' + p[1]; }).join(' L') +
        ' L' + pts[pts.length - 1][0] + ',' + (P.t + ih) + ' L' + pts[0][0] + ',' + (P.t + ih) + ' Z" fill="url(#' + gid + ')"/>';
    }
    s += '<path d="M' + pts.map(function(p){ return p[0] + ',' + p[1]; }).join(' L') +
      '" fill="none" stroke="' + col + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
    pts.forEach(function(p, i){
      var d = sr.data[i];
      s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="2.8" fill="#fff" stroke="' + col + '" stroke-width="1.8"><title>' +
        d.x + '：' + d.v + (opt.unit || '') + '</title></circle>';
    });
  });
  var step = Math.ceil(n / 8);
  series[0].data.forEach(function(d, i){
    if (i % step === 0 || i === n - 1) {
      var x = P.l + iw / n * (i + 0.5);
      var anc = 'middle';
      if (i === 0) { x = P.l + 1; anc = 'start'; }
      else if (i >= n - 1) { x = P.l + iw - 1; anc = 'end'; }
      s += '<text x="' + x + '" y="' + (H - 6) + '" text-anchor="' + anc + '" font-size="10" fill="#8b98ab">' + esc(d.x) + '</text>';
    }
  });
  return s + '</svg>';
}

/* 柱状：items=[{k,n,c?}] */
function svgBars(items, opt){
  opt = opt || {};
  var W = 640, H = opt.h || 176;
  var P = { l: 36, r: 12, t: 14, b: 30 };
  var iw = W - P.l - P.r, ih = H - P.t - P.b;
  var maxV = 0;
  items.forEach(function(d){ if (d.n > maxV) maxV = d.n; });
  if (maxV <= 0) maxV = 10;
  maxV = Math.ceil(maxV / 5) * 5;
  var n = items.length || 1;
  var bw = Math.min(42, iw / n * 0.56);
  var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" style="height:' + H + 'px">';
  s += svgAxis(W, H, P, maxV, 4);
  items.forEach(function(d, i){
    var cx = P.l + iw / n * (i + 0.5);
    var h = ih * (d.n / maxV);
    var y = P.t + ih - h;
    var col = d.c || PAL[0];
    s += '<rect x="' + (cx - bw / 2) + '" y="' + y + '" width="' + bw + '" height="' + Math.max(1, h) +
      '" rx="3" fill="' + col + '" opacity=".92"><title>' + esc(d.k) + '：' + d.n + (opt.unit || '') + '</title></rect>';
    s += '<text x="' + cx + '" y="' + (y - 4) + '" text-anchor="middle" font-size="10" font-weight="600" fill="#54637a">' +
      (d.n >= 1000 ? (d.n / 1000).toFixed(1) + 'k' : d.n) + '</text>';
    s += '<text x="' + cx + '" y="' + (H - 8) + '" text-anchor="middle" font-size="10" fill="#8b98ab">' + esc(d.k) + '</text>';
  });
  return s + '</svg>';
}

/* 水平条：items=[{k,n,v?,c?}] */
function svgHBars(items, opt){
  opt = opt || {};
  var labW = opt.labW || 92, rowH = opt.rowH || 26, W = 640;
  var H = items.length * rowH + 8;
  var barW = W - labW - 78;
  var maxV = 0;
  items.forEach(function(d){ if (d.n > maxV) maxV = d.n; });
  if (maxV <= 0) maxV = 1;
  var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" style="height:' + H + 'px">';
  items.forEach(function(d, i){
    var y = i * rowH + 4;
    var w = Math.max(2, barW * d.n / maxV);
    var col = d.c || PAL[i % PAL.length];
    s += '<text x="' + (labW - 8) + '" y="' + (y + 14) + '" text-anchor="end" font-size="11" fill="#54637a">' + esc(d.k) + '</text>';
    s += '<rect x="' + labW + '" y="' + (y + 4) + '" width="' + barW + '" height="13" rx="3" fill="#f1f4f9"/>';
    s += '<rect x="' + labW + '" y="' + (y + 4) + '" width="' + w + '" height="13" rx="3" fill="' + col + '" opacity=".9"><title>' +
      esc(d.k) + '：' + d.n + '</title></rect>';
    s += '<text x="' + (labW + barW + 8) + '" y="' + (y + 14) + '" font-size="11" font-weight="600" fill="#54637a">' +
      (d.v != null ? d.v : d.n) + '</text>';
  });
  return s + '</svg>';
}

/* 环形：items=[{k,n,c?}] */
function svgDonut(items, opt){
  opt = opt || {};
  var S = 168, cx = S / 2, cy = S / 2, R = 62, r = 42;
  var tot = 0;
  items.forEach(function(d){ tot += d.n; });
  var s = '<svg viewBox="0 0 ' + S + ' ' + S + '" style="width:' + (opt.w || 168) + 'px;height:' + (opt.w || 168) + 'px;max-width:100%">';
  if (tot <= 0) {
    s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + ((R + r) / 2) + '" fill="none" stroke="#eef1f6" stroke-width="' + (R - r) + '"/>';
    return s + '<text x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle" font-size="12" fill="#8b98ab">无数据</text></svg>';
  }
  var a0 = -Math.PI / 2;
  items.forEach(function(d, i){
    var a1 = a0 + Math.PI * 2 * (d.n / tot);
    var large = (a1 - a0) > Math.PI ? 1 : 0;
    var x0 = cx + R * Math.cos(a0), y0 = cy + R * Math.sin(a0);
    var x1 = cx + R * Math.cos(a1), y1 = cy + R * Math.sin(a1);
    var x2 = cx + r * Math.cos(a1), y2 = cy + r * Math.sin(a1);
    var x3 = cx + r * Math.cos(a0), y3 = cy + r * Math.sin(a0);
    var col = d.c || PAL[i % PAL.length];
    s += '<path d="M' + x0 + ',' + y0 + ' A' + R + ',' + R + ' 0 ' + large + ' 1 ' + x1 + ',' + y1 +
      ' L' + x2 + ',' + y2 + ' A' + r + ',' + r + ' 0 ' + large + ' 0 ' + x3 + ',' + y3 + ' Z" fill="' + col +
      '" opacity=".92" stroke="#fff" stroke-width="1.5"><title>' + esc(d.k) + '：' + d.n + ' (' + (d.n / tot * 100).toFixed(1) + '%)</title></path>';
    a0 = a1;
  });
  s += '<text x="' + cx + '" y="' + (cy - 2) + '" text-anchor="middle" font-size="19" font-weight="700" fill="#131c2b">' + tot + '</text>';
  s += '<text x="' + cx + '" y="' + (cy + 15) + '" text-anchor="middle" font-size="10" fill="#8b98ab">' + (opt.unit || '单') + '</text>';
  return s + '</svg>';
}

function legend(items, opt){
  opt = opt || {};
  var tot = 0; items.forEach(function(d){ tot += d.n; });
  var h = '<div style="display:flex;flex-wrap:wrap;gap:6px 13px;margin-top:8px;font-size:12px">';
  items.forEach(function(d, i){
    var col = d.c || PAL[i % PAL.length];
    h += '<span style="display:inline-flex;align-items:center;gap:5px;color:#54637a">' +
      '<i style="width:8px;height:8px;border-radius:2px;background:' + col + ';display:inline-block"></i>' +
      esc(d.k) + (opt.pct !== false && tot ? ' <b style="font-weight:600;color:#131c2b">' + (d.n / tot * 100).toFixed(1) + '%</b>' : '') + '</span>';
  });
  return h + '</div>';
}

/* ============================================================
   通用渲染工具
   ============================================================ */
var ICONS = {
  grid:  '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',
  inb:   '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M12 13v8"/><path d="M3 8l9 5 9-5"/>',
  out:   '<path d="M1 3h15v13H1z"/><path d="M16 8h4l3 4v4h-7"/><circle cx="5.5" cy="18.5" r="2"/><circle cx="18.5" cy="18.5" r="2"/>',
  map:   '<path d="M12 21s-7-6.3-7-11a7 7 0 0 1 14 0c0 4.7-7 11-7 11z"/><circle cx="12" cy="10" r="2.6"/>',
  layer: '<path d="M12 2l9 5-9 5-9-5z"/><path d="M3 12l9 5 9-5"/><path d="M3 17l9 5 9-5"/>',
  users: '<circle cx="9" cy="8" r="3.4"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M17 8.2a3 3 0 0 1 0 5.6"/><path d="M18.5 20a6 6 0 0 0-3-5.2"/>',
  plug:  '<path d="M9 2v6M15 2v6"/><path d="M6 8h12v4a6 6 0 0 1-12 0z"/><path d="M12 18v4"/>',
  alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L2.4 18a1.6 1.6 0 0 0 1.4 2.4h16.4a1.6 1.6 0 0 0 1.4-2.4L13.7 3.9a1.6 1.6 0 0 0-2.8 0z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.2l3.4 2"/>',
  box:   '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15l3-4 3 3 4-6"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  down:  '<path d="M12 4v13"/><path d="M7 12l5 5 5-5"/>',
  plus:  '<path d="M12 5v14M5 12h14"/>',
  play:  '<path d="M7 4l12 8-12 8z"/>',
  db:    '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/>',
  file:  '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="M16 16l5 5"/>'
};
function ic(n, sz){
  var p = ICONS[n] || ICONS.grid;
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"' +
    (sz ? ' style="width:' + sz + 'px;height:' + sz + 'px"' : '') + '>' + p + '</svg>';
}

function kpi(o){
  var cls = o.cls ? ' ' + o.cls : '';
  var h = '<div class="kpi' + cls + '">';
  h += '<div class="lb">' + (o.icon ? ic(o.icon) : '') + esc(o.label) + '</div>';
  h += '<div class="vl">' + o.val + (o.unit ? '<small>' + esc(o.unit) + '</small>' : '') + '</div>';
  if (o.foot) h += '<div class="ft">' + o.foot + '</div>';
  return h + '</div>';
}
function trend(cur, prev, invert){
  if (cur == null || prev == null || prev === 0) return '';
  var d = (cur - prev) / prev;
  if (Math.abs(d) < 0.005) return '<span style="color:#8b98ab">持平</span>';
  var up = d > 0;
  var good = invert ? !up : up;
  return '<span class="' + (good ? 'down' : 'up') + '">' + (up ? '↑' : '↓') + ' ' + Math.abs(d * 100).toFixed(1) + '%</span>';
}
function tag(t, cls){ return '<span class="tag ' + (cls || 'gray') + '">' + esc(t) + '</span>'; }
function barMini(v, cls){
  var w = Math.max(0, Math.min(100, (v || 0) * 100));
  return '<span class="bar-mini"><i class="' + (cls || '') + '" style="width:' + w + '%"></i></span>';
}
function tblWrap(cols, rows, opt){
  opt = opt || {};
  if (!rows.length) return empty(opt.empty || '当前筛选条件下没有数据');
  var h = '<div class="tbl-box"><table><thead><tr>';
  cols.forEach(function(c){
    h += '<th' + (c.n ? ' class="n"' : '') + (c.w ? ' style="width:' + c.w + '"' : '') + '>' + esc(c.t) + '</th>';
  });
  h += '</tr></thead><tbody>';
  rows.forEach(function(r, i){
    h += '<tr' + (r._cls ? ' class="' + r._cls + '"' : '') + '>';
    cols.forEach(function(c){
      h += '<td' + (c.n ? ' class="n"' : '') + '>' + (c.f ? c.f(r, i) : esc(r[c.k])) + '</td>';
    });
    h += '</tr>';
  });
  return h + '</tbody></table></div>';
}
function empty(msg){
  return '<div class="empty">' + ic('box', 38) + '<div>' + esc(msg) + '</div></div>';
}
function card(title, body, opt){
  opt = opt || {};
  var h = '<div class="card' + (opt.cls ? ' ' + opt.cls : '') + '">';
  if (title) {
    h += '<div class="card-hd"><h3' + (opt.tab ? ' class="lk" data-act="goto" data-tab="' + opt.tab + '"' : '') + '>' + esc(title) + '</h3>';
    if (opt.tip) h += '<span class="tip">' + esc(opt.tip) + '</span>';
    if (opt.right) h += '<div class="right">' + opt.right + '</div>';
    h += '</div>';
  }
  h += '<div class="card-bd' + (opt.flush ? ' flush' : '') + '">' + body + '</div></div>';
  return h;
}
function sec(title, desc, body, right){
  var h = '<div class="sec"><div class="sec-hd"><h2>' + esc(title) + '</h2>';
  if (desc) h += '<span class="desc">' + esc(desc) + '</span>';
  if (right) h += '<div class="right">' + right + '</div>';
  return h + '</div>' + body + '</div>';
}
