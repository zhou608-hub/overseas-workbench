/* ---------- sticky 高度 ---------- */
function syncSticky(){
  var t = document.getElementById('top'), b = document.getElementById('tabs');
  var st = document.documentElement.style;
  if (t) st.setProperty('--h-top', t.offsetHeight + 'px');
  if (b) st.setProperty('--h-tabs', b.offsetHeight + 'px');
}
