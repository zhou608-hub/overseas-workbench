/* ---------- 数据源 / API 中心 ---------- */
function renderDatasource(){
  var srcs = DATA.sources;
  var okN = srcs.filter(function(s){ return s.run === '正常'; }).length;
  var badN = srcs.filter(function(s){ return s.run === '异常'; }).length;
  var h = '';

  h += '<div class="sec"><div class="kpis four">';
  h += kpi({ label:'已接入数据源', icon:'plug', val: srcs.length, unit:'个', foot: 'API ' + srcs.filter(function(s){ return s.mode === 'API直连'; }).length + ' · 文件 ' + srcs.filter(function(s){ return s.mode === '文件导入'; }).length });
  h += kpi({ label:'运行正常', val: okN, unit:'个', cls: 'k-ok', foot: '异常 ' + badN + ' 个' });
  h += kpi({ label:'最近同步', icon:'clock', val: ST.lastSync ? fmtMDH(ST.lastSync) : '—', foot: ST.cloud ? '云端数据表已连接' : '本地存储模式' });
  h += kpi({ label:'同步日志', val: DATA.logs.length, unit:'条', foot: '失败 ' + DATA.logs.filter(function(l){ return l.st === '失败'; }).length + ' 条' });
  h += '</div></div>';

  h += '<div class="sec">' + card('接入架构', '<div class="arch">' +
    '<div class="n"><div class="t">① 抓取层</div><div class="d">按数据源配置拉取原始数据：易仓 WMS / 运多轨迹 / V5 头程 / 第三方系统，各自独立失败，不互相拖垮</div></div>' +
    '<div class="n"><div class="t">② 映射层</div><div class="d">原始列名 → 标准字段（订单号/运单号/仓库/渠道/各段时间戳），新增系统只加映射，不动分析逻辑</div></div>' +
    '<div class="n"><div class="t">③ 落地层</div><div class="d">统一落到 orders / inbound / inventory 三张标准表，全部模块从这里取数</div></div>' +
    '<div class="n"><div class="t">④ 计算层</div><div class="d">口径只实现一次，各模块独立配置时间范围与筛选，结果互不影响</div></div>' +
    '</div>' +
    '<div class="note warn" style="font-size:12.5px;line-height:1.78;margin-top:10px">' +
    '<b>易仓接口是服务端接口，页面直连不了</b>。开放平台只有一个固定入口 <code>openapi-web.eccang.com/openApi/api/unity</code>，' +
    '用 app_key + app_secret 对参数做 MD5 签名后 POST，还要带 service_id。浏览器里调会遇到三件过不去的事：<br>' +
    '① 它只跑 http，本页面是 https，会被「混合内容」策略直接阻断；<br>' +
    '② 没有跨域放行头，响应会被浏览器丢弃；<br>' +
    '③ app_secret 写进页面源码等于公开。<br>' +
    '<b>所以真实抓取交给本地脚本</b>：凭证存在你自己电脑的配置里，脚本在本机发起请求、做签名、拉分页、映射字段，抓完写进工作台。页面负责配置、触发和看结果。' +
    '在脚本配好之前，用「导入数据」直接吃易仓导出的 CSV / Excel 粘贴，口径和功能完全一样。' +
    '</div>',
    { tip:'四层解耦，后续接新系统只动①②' }) + '</div>';

  /* 数据源卡片 */
  var cards = srcs.map(function(s){
    var dot = s.run === '正常' ? 'ok' : s.run === '异常' ? 'bad' : 'off';
    var stTag = s.run === '正常' ? tag('正常', 'ok') : s.run === '异常' ? tag('异常', 'bad') : tag('未启用', 'gray');
    return '<div class="src-card">' +
      '<div class="h"><span class="dotst ' + dot + '"></span><span class="nm">' + esc(s.name) + '</span>' +
      '<span class="st">' + stTag + '</span></div>' +
      '<div class="meta">' +
      '<span>系统</span><b>' + esc(s.sys) + ' · ' + esc(s.mode) + '</b>' +
      '<span>网关</span><b style="font-size:11px;word-break:break-all" title="' + esc(s.ep || '') + '">' + (s.ep ? esc(shortHost(s.ep)) : '—（文件导入）') + '</b>' +
      '<span>鉴权</span><b>' + (s.auth === '已配置' ? '<span style="color:#0f9d58">已配置</span>' : '<span style="color:#d93025">' + esc(s.auth) + '</span>') + '</b>' +
      '<span>频率</span><b>' + esc(s.freq) + '</b>' +
      '<span>上次</span><b>' + (s.last ? fmtMDH(s.last) : '—') + '</b>' +
      '<span>落表</span><b style="font-size:11px">' + esc(s.table) + '</b>' +
      '</div>' +
      (s.memo ? '<div style="font-size:11.5px;color:#8b98ab;margin-top:8px;line-height:1.5">' + esc(s.memo) + '</div>' : '') +
      '<div class="ft">' +
      '<button class="btn sm" data-act="testconn" data-id="' + esc(s.id) + '">测试连接</button>' +
      '<button class="btn sm" data-act="pull" data-id="' + esc(s.id) + '">立即同步</button>' +
      '<button class="btn sm ghost" data-act="editsrc" data-id="' + esc(s.id) + '">编辑</button>' +
      '</div></div>';
  }).join('');
  h += '<div class="sec">' + card('数据源管理', '<div class="grid3" style="gap:12px" data-sp-bindable="database" data-sp-database-id="RZTWtxq1KSXIgR2HYsFrbx">' + cards +
    '<div class="src-card" style="border-style:dashed;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:180px;background:#fcfdff">' +
    '<button class="btn pri" data-act="newsrc">' + ic('plus') + ' 接入新数据源</button>' +
    '<div style="font-size:11.5px;color:#8b98ab;margin-top:9px;text-align:center;line-height:1.5">支持易仓 / 运多 / V5 / 领星<br>以及任何提供 HTTP 接口的系统</div></div>' +
    '</div>', { right: '<button class="btn sm" data-act="import">' + ic('file') + ' 导入数据</button>' }) + '</div>';

  /* 同步日志 */
  var logs = DATA.logs.slice(0, 30);
  h += '<div class="sec">' + card('同步日志', '<div data-sp-bindable="database" data-sp-database-id="fOqZ0u0aJt2iFqqvvFNzgb">' + tblWrap([
    { t:'时间', f:function(l){ return l.at ? fmtMDH(l.at) : '—'; } },
    { t:'数据源', f:function(l){ return esc(l.src); } },
    { t:'触发', f:function(l){ return tag(l.way, l.way === '定时' ? 'blue' : l.way === '导入' ? 'pur' : 'gray'); } },
    { t:'状态', f:function(l){ return tag(l.st, l.st === '成功' ? 'ok' : l.st === '部分成功' ? 'warn' : 'bad'); } },
    { t:'记录数', n:1, f:function(l){ return num(l.cnt); } },
    { t:'耗时', n:1, f:function(l){ return l.sec ? l.sec + 's' : '—'; } },
    { t:'说明', f:function(l){ return '<span style="font-size:12px;color:' + (l.st === '失败' ? '#b3241b' : '#54637a') + '">' + esc(l.memo || '—') + '</span>'; } }
  ], logs, { empty:'暂无同步记录' }) + '</div>', { flush:true, tip:'保留最近 30 条' }) + '</div>';

  /* 定时同步 */
  h += '<div class="sec">' + card('定时同步建议', '<div class="note" style="font-size:12.5px;line-height:1.8">' +
    '数据不必秒级，按「决策价值」定频：<br>' +
    '· 库存快照：每天 1 次，07:30（库存非秒级变化）<br>' +
    '· 订单 T-1 全量：每天 1 次，07:00（前一天已定局，早上看有决策价值）<br>' +
    '· 当天在途：每 2 小时，9–17 点（只盯三条关注项，数据量小）<br>' +
    '· 轨迹回传：每 4 小时，08/12/16/20（承运商回传本身有延迟）<br>' +
    '<span style="color:#8b98ab">别一上来就 10 分钟一次：频率翻倍，出错机会也翻倍，而人一天最多看两次。' +
    '定时执行在当前平台可由自动化任务触发，页面只负责展示状态与日志。</span></div>') + '</div>';
  return h;
}
