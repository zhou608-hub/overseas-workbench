/* ---------- 6. 资料库数据表读写 ---------- */
function sdb(){
  return (window.__SMART_PAGE__ && window.__SMART_PAGE__.database) ? window.__SMART_PAGE__.database : null;
}
function withTimeout(p, ms){
  return new Promise(function(res, rej){
    var done = false;
    var tm = setTimeout(function(){ if (!done) { done = true; rej(new Error('timeout')); } }, ms);
    p.then(function(v){ if (!done) { done = true; clearTimeout(tm); res(v); } },
           function(e){ if (!done) { done = true; clearTimeout(tm); rej(e); } });
  });
}
function cloudLoadSources(){
  var db = sdb();
  if (!db) return Promise.reject(new Error('no sdk'));
  return withTimeout(db.query({ databaseId: 'RZTWtxq1KSXIgR2HYsFrbx', pageSize: 100 }), 6000).then(function(r){
    var rows = (r && r.results) || [];
    if (!rows.length) return null;
    return rows.map(function(x){
      return {
        id: x._id, name: x['数据源名称'] || '未命名', sys: x['系统类型'] || '',
        mode: x['接入方式'] || '', ep: (x['接口地址'] && x['接口地址'].link) || '',
        auth: x['鉴权状态'] || '未配置', run: x['运行状态'] || '未启用',
        freq: x['同步频率'] || '手动',
        last: x['上次同步'] ? new Date(x['上次同步']).getTime() : null,
        table: x['目标标准表'] || '', memo: x['备注'] || ''
      };
    });
  });
}
function cloudLoadLogs(){
  var db = sdb();
  if (!db) return Promise.reject(new Error('no sdk'));
  return withTimeout(db.query({ databaseId: 'fOqZ0u0aJt2iFqqvvFNzgb', pageSize: 60 }), 6000).then(function(r){
    var rows = (r && r.results) || [];
    return rows.map(function(x){
      return {
        id: x._id, at: x['同步时间'] ? new Date(x['同步时间']).getTime() : null,
        src: x['数据源'] || '', way: x['触发方式'] || '手动', st: x['状态'] || '',
        cnt: x['记录数'] || 0, sec: x['耗时秒'] || 0, memo: x['说明'] || ''
      };
    }).sort(function(a, b){ return (b.at || 0) - (a.at || 0); });
  });
}
function cloudPushSource(src){
  var db = sdb();
  if (!db) return Promise.resolve(false);
  var props = {
    '数据源名称': { text: src.name },
    '系统类型': { select: src.sys },
    '接入方式': { select: src.mode },
    '接口地址': { url: { text: 'gateway', link: src.ep || 'https://' } },
    '鉴权状态': { select: src.auth },
    '运行状态': { select: src.run },
    '同步频率': { select: src.freq },
    '上次同步': { date: src.last ? new Date(src.last).toISOString() : null },
    '目标标准表': { text: src.table || '' },
    '备注': { text: src.memo || '' }
  };
  return withTimeout(db.addRecord({ databaseId: 'RZTWtxq1KSXIgR2HYsFrbx', properties: props }), 6000)
    .then(function(){ return true; }).catch(function(){ return false; });
}
function cloudPushLog(log){
  var db = sdb();
  if (!db) return Promise.resolve(false);
  var props = {
    '同步时间': { date: new Date(log.at).toISOString() },
    '数据源': { text: log.src },
    '触发方式': { select: log.way },
    '状态': { select: log.st },
    '记录数': { number: log.cnt || 0 },
    '耗时秒': { number: log.sec || 0 },
    '说明': { text: log.memo || '' }
  };
  return withTimeout(db.addRecord({ databaseId: 'fOqZ0u0aJt2iFqqvvFNzgb', properties: props }), 6000)
    .then(function(){ return true; }).catch(function(){ return false; });
}
function cloudPushSnapshot(){
  var db = sdb();
  if (!db) return Promise.resolve(0);
  var rows = WHS.map(function(w){
    var roi = calcOutbound(DATA.orders.filter(function(o){ return o.wh === w.c; }));
    var rii = calcInbound(DATA.inbound.filter(function(i){ return i.wh === w.c; }));
    var riv = calcInventory(DATA.inventory.filter(function(i){ return i.wh === w.c; }));
    return {
      '日期': { date: new Date(today0()).toISOString() },
      '仓库': { text: w.c },
      '入库单量': { number: rii.n },
      '24h上架达成率': { number: +(rii.rate * 100).toFixed(2) },
      '出库单量': { number: roi.n },
      '24h出库达成率': { number: +(roi.rate * 100).toFixed(2) },
      '上网及时率': { number: +((roi.onlineRate || 0) * 100).toFixed(2) },
      '库存SKU数': { number: riv.skus },
      '滞销SKU数': { number: riv.dead },
      '健康分': { number: riv.score }
    };
  });
  return withTimeout(db.addRecord({ databaseId: 'uwlcJ06T4gV1Fas0IpTN3D', properties: rows[0] }), 5000)
    .then(function(){
      var rest = rows.slice(1);
      if (!rest.length) return 1;
      return withTimeout(db.addRecord({ databaseId: 'uwlcJ06T4gV1Fas0IpTN3D', properties: rest[0] }), 5000)
        .then(function(){ return 2; }).catch(function(){ return 1; });
    }).catch(function(){ return 0; });
}
