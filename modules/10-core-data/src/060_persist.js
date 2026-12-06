/* ---------- 5. 持久化 ---------- */
function saveLocal(){
  var patch = {
    v: 1, demo: ST.demo, tab: ST.tab, range: ST.range, dFrom: ST.dFrom, dTo: ST.dTo,
    wh: ST.wh, cust: ST.cust, ch: ST.ch, subtab: ST.subtab,
    sources: DATA.sources, logs: DATA.logs, lastSync: ST.lastSync
  };
  try { localStorage.setItem(LS_KEY, JSON.stringify(patch)); }
  catch (e) {
    try {
      delete patch.sources; delete patch.logs;
      localStorage.setItem(LS_KEY, JSON.stringify(patch));
    } catch (e2) { /* 空间不足，静默降级 */ }
  }
}
function loadLocal(){
  try {
    var raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    var o = JSON.parse(raw);
    return o && o.v === 1 ? o : null;
  } catch (e) { return null; }
}
