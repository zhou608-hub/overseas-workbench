/* ---------- 3. 示例数据生成 ---------- */
function applySeed(seed){
  if (seed.warehouses && seed.warehouses.length) {
    WHS.length = 0; Array.prototype.push.apply(WHS, seed.warehouses);
  }
  if (seed.customers && seed.customers.length) {
    CUSTS.length = 0; Array.prototype.push.apply(CUSTS, seed.customers);
  }
  if (seed.channels && seed.channels.length) {
    CHS.length = 0; Array.prototype.push.apply(CHS, seed.channels);
  }
  DATA.orders = seed.orders || [];
  DATA.inbound = seed.inbound || [];
  DATA.inventory = seed.inventory || [];
  DATA.asOf = seed.asOf || today0();
  if (seed.range_default) {
    ST.range = seed.range_default.r || '7d';
    if (seed.range_default.from) ST.dFrom = seed.range_default.from;
    if (seed.range_default.to) ST.dTo = seed.range_default.to;
  }
  ST.demo = false;
  if (seed.coverage && seed.coverage.length) {
    ST.covTotal = seed.coverage.length;
    ST.covBad = seed.coverage.filter(function(c){ return !c.ok; }).length;
    ST.covDetail = seed.coverage.filter(function(c){ return !c.ok; })
      .map(function(c){ return c.account + '：' + (c.error || '失败'); });
  } else { ST.covTotal = 0; ST.covBad = 0; ST.covDetail = []; }
  if (seed.sources && seed.sources.length) DATA.sources = seed.sources;
  // 运营扩展数据：系统抓到的优先，本地导入的保留补充
  if (seed.balances && Object.keys(seed.balances).length) {
    for (var bc in seed.balances) DATA.balances[bc] = seed.balances[bc];
  }
  if (seed.recharges && seed.recharges.length) {
    var seenR = {};
    DATA.recharges.forEach(function(x){ seenR[x.cust + '|' + x.at + '|' + x.amt] = 1; });
    seed.recharges.forEach(function(x){
      var k = x.cust + '|' + x.at + '|' + x.amt;
      if (!seenR[k]) { DATA.recharges.push(x); seenR[k] = 1; }
    });
  }
  if (seed.relations) {
    for (var rc in seed.relations) DATA.relations[rc] = seed.relations[rc];
  }
  if (seed.tracks && seed.tracks.length) {
    DATA.tracks = seed.tracks;
  }
}
function genDemo(){
  if (window.__SEED__ && window.__SEED__.orders) { applySeed(window.__SEED__); return; }
  // 没有真实数据时保持空，绝不生成占位记录
  DATA.orders = [];
  DATA.inbound = [];
  DATA.inventory = [];
  DATA.asOf = today0();
  ST.demo = false;
}
