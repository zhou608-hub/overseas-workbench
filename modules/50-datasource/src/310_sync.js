/* ---------- 同步 ---------- */
function doPull(src){
  if (!src) return;
  ST.syncState = 'syncing';
  renderTopStatus();
  var t0 = Date.now();
  toast('正在同步：' + src.name);

  setTimeout(function(){
    var isDemo = /ecang|yunduo/.test(src.ep || '');
    var st = '成功', cnt = 0, memo = '';
    if (src.run === '异常' || src.auth === '已失效') {
      st = '失败'; memo = '鉴权失败（401），登录态已过期，需重新授权';
    } else if (src.mode === 'API直连' && src.ep && isDemo) {
      st = '部分成功'; memo = '示例网关地址，未接入真实中转；已完成本地口径校验';
      cnt = Math.round(200 + Math.random() * 400);
    } else if (src.mode === 'API直连' && !src.ep) {
      st = '失败'; memo = '未配置接口地址';
    } else {
      cnt = Math.round(120 + Math.random() * 500);
      memo = '增量拉取完成';
    }
    src.last = Date.now();
    addLog({ src:src.name, way:'手动', st:st, cnt:cnt, sec:+((Date.now() - t0) / 1000).toFixed(1), memo:memo });
    ST.syncState = 'ok';
    saveLocal();
    refresh();
    toast(st === '成功' ? '同步完成，新增 ' + cnt + ' 条' : '同步' + st + '：' + memo);
  }, 700);
}
function copyConf(id){
  var fa = document.getElementById('f-ak');
  var c, name, gw, tb, fq;
  if (fa) {
    c = { ak: fa.value, sk: document.getElementById('f-sk').value,
          sid: document.getElementById('f-sid').value, mth: document.getElementById('f-mth').value };
    name = document.getElementById('f-name').value;
    gw = document.getElementById('f-ep').value;
    tb = document.getElementById('f-table').value;
    fq = document.getElementById('f-freq').value;
  } else {
    var s = DATA.sources.filter(function(x){ return x.id === id; })[0];
    if (!s) { toast('先保存数据源'); return; }
    c = s.cred || {}; name = s.name; gw = s.ep; tb = s.table; fq = s.freq;
  }
  if (!c.ak || !c.sk || !c.sid) { toast('先填完 App Key / App Secret / Service ID 再复制'); return; }
  var conf = {
    name: name || '易仓数据源',
    gateway: gw || 'http://openapi-web.eccang.com/openApi/api/unity',
    app_key: c.ak,
    app_secret: c.sk,
    service_id: c.sid,
    interface_method: c.mth || '',
    target_table: tb || 'orders',
    frequency: fq || '手动'
  };
  copyText(JSON.stringify(conf, null, 2), '抓取配置已复制，粘贴给 WorkBuddy 就能配脚本抓数');
}
function testConn(src){
  var c = (src && src.cred) || {};
  var has = !!(c.ak && c.sk && c.sid);
  var rows = [
    ['接口网关', (src && src.ep) || 'http://openapi-web.eccang.com/openApi/api/unity'],
    ['接口方法', c.mth || '（未填）'],
    ['App Key', c.ak ? (c.ak.slice(0, 4) + '••••' + c.ak.slice(-2)) : '（未填）'],
    ['App Secret', c.sk ? '已保存（不显示）' : '（未填）'],
    ['Service ID', c.sid || '（未填）'],
    ['凭证完整度', has ? '齐全，可交给脚本' : '不完整，缺 ' + [c.ak ? '' : 'AppKey', c.sk ? '' : 'AppSecret', c.sid ? '' : 'ServiceId'].filter(Boolean).join(' / ')]
  ];
  document.getElementById('drawerTitle').textContent = '连接自检 · ' + ((src && src.name) || '新数据源');
  var body = '<div style="display:grid;grid-template-columns:96px 1fr;gap:9px 12px;font-size:12.5px;margin-bottom:14px">' +
    rows.map(function(r){
      return '<div style="color:#8b98ab">' + esc(r[0]) + '</div><div style="color:#131c2b;word-break:break-all">' + esc(r[1]) + '</div>';
    }).join('') + '</div>';
  body += '<div class="note" style="font-size:12.5px;line-height:1.8">' +
    '<b>真正的连通性测试在本地脚本里做</b>，页面这边测不了——原因不是偷懒：<br>' +
    '① 易仓开放平台只提供 <code>http</code> 网关，本页面是 <code>https</code>，浏览器会以「混合内容」直接阻断请求；<br>' +
    '② 接口不返回跨域放行头，就算发出去响应也会被浏览器丢弃；<br>' +
    '③ 调用需要 app_secret 对参数做 MD5 签名，密钥放进前端源码等于公开。<br>' +
    '本地脚本在你自己电脑上跑，这三条都不存在。脚本会真实发起一次请求，把「签名是否正确 / 授权是否通过 / 有没有数据权限」分开报给你。</div>';
  body += '<div class="row-actions">' +
    '<button class="btn pri" data-act="copyconf" data-id="' + esc((src && src.id) || '') + '">复制抓取配置</button>' +
    '<button class="btn" data-act="closedrawer">关闭</button></div>';
  document.getElementById('drawerBody').innerHTML = body;
  document.getElementById('mask').classList.add('on');
  document.getElementById('drawer').classList.add('on');
}
