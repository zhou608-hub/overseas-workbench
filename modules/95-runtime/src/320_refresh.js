/* ---------- 刷新入口（唯一） ---------- */
var RENDERERS = {
  overview: renderOverview,
  inbound: renderInbound,
  outbound: renderOutbound,
  structure: renderStructure,
  inventory: renderInventory,
  customer: renderCustomer,
  issue: renderIssue,
  datasource: renderDatasource
};
function refresh(){
  var p = calcPendingTasks();
  TAB_BADGE = {};
  if (p.sums.lateOut) TAB_BADGE.outbound = 1;
  if (p.sums.lateInb) TAB_BADGE.inbound = 1;
  if (p.sums.badCust) TAB_BADGE.customer = 1;
  if (DATA.sources.filter(function(s){ return s.run === '异常'; }).length) TAB_BADGE.datasource = 1;

  renderTopStatus();
  var sum = document.getElementById('fltSum');
  if (sum) {
    var n = fOrders().length, ni = fInbound().length, nv = fInventory().length;
    sum.innerHTML = '当前筛选：出库 <b>' + n + '</b> 单 · 入库 <b>' + ni + '</b> 单 · 库存 <b>' + nv + '</b> SKU';
  }
  var host = document.getElementById('view');
  var fn = RENDERERS[ST.tab] || renderOverview;
  var hasData = DATA.orders.length || DATA.inbound.length || DATA.inventory.length;
  host.innerHTML = covBanner() + (hasData ? fn() : emptyState());
}
