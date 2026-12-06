/* ---------- 多选筛选 ---------- */
var MS_OPTS = { wh: [], cust: [], ch: [] };
function buildMS(){
  MS_OPTS.wh = WHS.map(function(w){ return { v:w.c, t:w.n }; });
  MS_OPTS.cust = CUSTS.map(function(c){ return { v:c.c, t:c.n + ' (' + c.c + ')' }; });
  MS_OPTS.ch = CHS.map(function(c){ return { v:c.c, t:c.n }; });
  ['wh', 'cust', 'ch'].forEach(function(k){
    var host = document.getElementById('ms-' + k);
    if (!host) return;
    var label = k === 'wh' ? '仓库' : k === 'cust' ? '客户' : '渠道';
    var sel = ST[k] || [];
    var h = '<button class="ms-btn" data-act="msopen" data-k="' + k + '">' + esc(label) +
      '<b>' + (sel.length ? sel.length : '全部') + '</b>' +
      '<svg class="car" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></button>' +
      '<div class="ms-pop"><div class="ms-list">';
    MS_OPTS[k].forEach(function(o){
      h += '<label class="ms-item"><input type="checkbox" value="' + esc(o.v) + '"' + (sel.indexOf(o.v) > -1 ? ' checked' : '') +
        ' data-act="mscheck" data-k="' + k + '"><span>' + esc(o.t) + '</span></label>';
    });
    h += '</div><div class="ms-foot"><button data-act="msall" data-k="' + k + '">全选</button>' +
      '<button data-act="msnone" data-k="' + k + '">清空</button></div></div>';
    host.innerHTML = h;
  });
}
function syncMS(){
  ['wh', 'cust', 'ch'].forEach(function(k){
    var host = document.getElementById('ms-' + k);
    if (!host) return;
    var sel = ST[k] || [];
    var btn = host.querySelector('.ms-btn b');
    if (btn) btn.textContent = sel.length ? sel.length : '全部';
    Array.prototype.forEach.call(host.querySelectorAll('input[type=checkbox]'), function(cb){
      cb.checked = sel.indexOf(cb.value) > -1;
    });
  });
}
function closeMS(){
  Array.prototype.forEach.call(document.querySelectorAll('.ms.open'), function(el){ el.classList.remove('open'); });
}
