/* ---------- Tab ---------- */
var TABS = [
  { k:'overview',  t:'总览',        i:'grid' },
  { k:'inbound',   t:'上架分析',    i:'inb' },
  { k:'outbound',  t:'出库分析',    i:'out' },
  { k:'structure', t:'订单结构·派送', i:'map' },
  { k:'inventory', t:'库存健康',    i:'layer' },
  { k:'customer',  t:'客户档案',    i:'users' },
  { k:'issue',     t:'异常跟进',    i:'alert' },
  { k:'datasource',t:'数据源',      i:'plug' }
];
var TAB_BADGE = {};
function renderTabs(){
  var host = document.getElementById('tabs');
  var h = '';
  TABS.forEach(function(t){
    var b = TAB_BADGE[t.k];
    h += '<button class="tab' + (ST.tab === t.k ? ' on' : '') + '" data-act="tab" data-k="' + t.k + '">' +
      ic(t.i) + esc(t.t) + (b ? '<i class="dot"></i>' : '') + '</button>';
  });
  host.innerHTML = h;
}
function emptyState(){
  return '<div class="sec"><div class="card" style="padding:44px 24px;text-align:center">' +
    '<div style="font-size:44px;line-height:1;margin-bottom:14px;color:#c6cfdc">' + ic('db', 44) + '</div>' +
    '<h2 style="font-size:16px;margin:0 0 8px">当前没有数据</h2>' +
    '<p style="font-size:13px;color:#8b98ab;max-width:520px;margin:0 auto 18px;line-height:1.7">' +
    '这个工作台只展示从 WMS 实际抓到的记录，不会用任何占位或模拟数据填充。<br>' +
    '请先运行抓取脚本，或用「数据源 → 导入数据」导入真实 CSV。</p>' +
    '<div style="display:inline-flex;gap:8px;flex-wrap:wrap;justify-content:center">' +
    '<code style="font-size:12px;padding:5px 9px">python wms_pull.py --all --days 30</code>' +
    '<button class="btn pri" data-act="tab" data-k="datasource">去数据源页导入</button></div></div></div>';
}
function covBanner(){
  if (!ST.covBad) return '';
  var list = (ST.covDetail || []).slice(0, 3).join('；');
  return '<div class="sec" style="margin-bottom:14px"><div style="display:flex;align-items:center;gap:10px;' +
    'background:#fdf3f2;border:1px solid #f6d3d0;border-left:3px solid #d93025;border-radius:10px;padding:11px 14px">' +
    '<div style="flex:0 0 auto;width:22px;height:22px;border-radius:6px;background:#fceceb;display:flex;align-items:center;justify-content:center">' +
    ic('alert', 13) + '</div>' +
    '<div style="flex:1;min-width:0"><div style="font-size:13px;font-weight:600;color:#b3241b">' +
    ST.covBad + ' 个数据源抓取失败，对应数据缺失</div>' +
    '<div style="font-size:11.5px;color:#8b98ab;margin-top:2px">' + esc(list) +
    '　指标只基于成功抓取的 ' + (ST.covTotal - ST.covBad) + '/' + ST.covTotal + ' 个来源，缺的部分不会体现在任何数字里</div></div></div></div></div>';
}
function renderTopStatus(){
  var el = document.getElementById('asof');
  if (el) el.textContent = fmtYMD(DATA.asOf);
  var dm = document.getElementById('dataMode');
  if (dm) dm.textContent = ST.demo ? '示例数据' : '自有数据';
  var pill = document.getElementById('syncPill');
  if (pill) {
    if (ST.syncState === 'syncing') { pill.className = 'sync warn'; pill.innerHTML = '<i></i><span>同步中…</span>'; }
    else if (ST.syncState === 'offline') { pill.className = 'sync off'; pill.innerHTML = '<i></i><span>本地模式</span>'; }
    else { pill.className = 'sync'; pill.innerHTML = '<i></i><span>' + (ST.cloud ? '云端已同步' : '本地已保存') + '</span>'; }
  }
  renderTabs();
}

/* ============================================================
   模块渲染
   ============================================================ */
