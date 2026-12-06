/* ============================================================
   交互层
   ============================================================ */
function toast(msg){
  var t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toast._tm);
  toast._tm = setTimeout(function(){ t.classList.remove('on'); }, 2600);
}
