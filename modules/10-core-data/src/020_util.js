/* ---------- 1. 工具 ---------- */
function rngFactory(a){
  return function(){
    a |= 0; a = a + 0x6D2B79F5 | 0;
    var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function pad2(n){ return n < 10 ? '0' + n : '' + n; }
function dayKey(ts){
  var d = new Date(ts);
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}
function dayKeyToTs(k){
  var p = k.split('-');
  return new Date(+p[0], +p[1] - 1, +p[2]).getTime();
}
function today0(){
  var d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}
function addDays(ts, n){
  var d = new Date(ts);
  d.setDate(d.getDate() + n);
  return d.getTime();
}
function hoursBetween(a, b){
  if (a == null || b == null) return null;
  var h = (b - a) / 3600000;
  return h < 0 ? null : h;
}
function fmtMD(ts){
  if (ts == null) return '—';
  var d = new Date(ts);
  return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}
function fmtMDH(ts){
  if (ts == null) return '—';
  var d = new Date(ts);
  return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}
function fmtYMD(ts){
  if (ts == null) return '—';
  return dayKey(ts);
}
function num(v, dig){
  if (v == null || isNaN(v)) return '—';
  var d = dig == null ? 0 : dig;
  return Number(v).toLocaleString('zh-CN', { minimumFractionDigits: d, maximumFractionDigits: d });
}
function pct(v, dig){
  if (v == null || isNaN(v)) return '—';
  return (v * 100).toFixed(dig == null ? 1 : dig) + '%';
}
function hDist(arr){
  var a = arr.filter(function(v){ return v != null && !isNaN(v); }).sort(function(x, y){ return x - y; });
  if (!a.length) return { n:0, avg:null, p50:null, p90:null, min:null, max:null };
  var sum = 0; for (var i = 0; i < a.length; i++) sum += a[i];
  function q(p){ var idx = (a.length - 1) * p; var lo = Math.floor(idx), hi = Math.ceil(idx);
    return lo === hi ? a[lo] : a[lo] + (a[hi] - a[lo]) * (idx - lo); }
  return { n:a.length, avg:sum / a.length, p50:q(.5), p90:q(.9), min:a[0], max:a[a.length - 1] };
}
function esc(s){
  return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
    return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c];
  });
}
function busdaysBetween(from, to){
  if (from == null || to == null) return null;
  var d0 = new Date(from), d1 = new Date(to);
  d0.setHours(0,0,0,0); d1.setHours(0,0,0,0);
  if (d1 <= d0) return 0;
  var n = 0, cur = d0.getTime();
  while (cur < d1.getTime()) {
    cur = addDays(cur, 1);
    var wd = new Date(cur).getDay();
    if (wd !== 0 && wd !== 6) n++;
  }
  return n;
}
function uid(p){ return (p || 'id') + '_' + Math.random().toString(36).slice(2, 9); }
