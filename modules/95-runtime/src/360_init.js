/* ---------- 初始化 ---------- */
function init(){
  loadOpsLocal();      // 先读本地导入的轨迹/关联/余额/分类
  genDemo();           // seed 中的系统数据可覆盖
  if (!DATA.sources.length) DATA.sources = defaultSources();
  if (!DATA.logs.length) DATA.logs = defaultLogs();
  ST.lastSync = DATA.logs[0] ? DATA.logs[0].at : null;

  var saved = loadLocal();
  if (saved) {
    ST.demo = saved.demo !== false;
    ST.tab = saved.tab || 'overview';
    ST.range = saved.range || '7d';
    ST.dFrom = saved.dFrom || ''; ST.dTo = saved.dTo || '';
    ST.wh = saved.wh || []; ST.cust = saved.cust || []; ST.ch = saved.ch || [];
    if (saved.subtab) { for (var k in saved.subtab) ST.subtab[k] = saved.subtab[k]; }
    if (saved.sources && saved.sources.length) DATA.sources = saved.sources;
    if (saved.logs && saved.logs.length) DATA.logs = saved.logs;
    ST.lastSync = saved.lastSync || null;
  }

  if (ST.range !== '7d') {
    Array.prototype.forEach.call(document.querySelectorAll('#segRange button'), function(x){
      x.classList.toggle('on', x.getAttribute('data-r') === ST.range);
    });
  }
  if (ST.range === 'custom') {
    document.getElementById('dateRange').classList.add('on');
    if (ST.dFrom) document.getElementById('dFrom').value = ST.dFrom;
    if (ST.dTo) document.getElementById('dTo').value = ST.dTo;
  }

  loadIssLocal();
  applyTracks();       // 轨迹回填上网/签收时间
  buildMS();
  bindEvents();
  refresh();

  requestAnimationFrame(syncSticky);
  window.addEventListener('load', syncSticky);
  window.addEventListener('resize', syncSticky);
  setTimeout(syncSticky, 300);

  // 云端数据表：拉取配置与日志
  if (sdb()) {
    Promise.all([
      cloudLoadSources().catch(function(){ return null; }),
      cloudLoadLogs().catch(function(){ return []; })
    ]).then(function(r){
      var srcs = r[0], logs = r[1];
      if (srcs && srcs.length) { DATA.sources = srcs; ST.cloud = true; }
      else ST.cloud = !!sdb();
      if (logs && logs.length) DATA.logs = logs;
      if (ST.cloud) ST.syncState = 'ok';
      else ST.syncState = 'offline';
      saveLocal();
      renderTopStatus();
    }).catch(function(){
      ST.cloud = false; ST.syncState = 'offline'; renderTopStatus();
    });
  } else {
    ST.cloud = false;
    ST.syncState = 'offline';
    renderTopStatus();
  }

  // 首次进入的提示：有真实数据就报真实量，没有就引导抓数
  if (!saved) {
    setTimeout(function(){
      if (window.__SEED__) {
        toast('已载入 ' + DATA.orders.length + ' 单 / ' + DATA.inventory.length + ' SKU 真实数据，来源：' +
          (DATA.sources.length ? DATA.sources.length + ' 个客户账号' : '本机导入'));
      } else if (DATA.orders.length) {
        toast('已载入 ' + DATA.orders.length + ' 单，可点「数据源 → 导入数据」更新');
      }
    }, 900);
  }
}
function boot(){
  if (window.__SEED__) { init(); return; }
  try {
    fetch('./seed.json', { cache: 'no-store' })
      .then(function(r){ return r.ok ? r.json() : null; })
      .then(function(seed){
        if (seed && seed.orders) window.__SEED__ = seed;
        init();
      })
      .catch(function(){ init(); });
  } catch (e) { init(); }
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
