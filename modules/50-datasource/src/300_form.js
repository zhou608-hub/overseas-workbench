/* ---------- 数据源表单抽屉 ---------- */
function openSourceForm(id){
  var src = id ? DATA.sources.filter(function(s){ return s.id === id; })[0] : null;
  var isNew = !src;
  src = src || { id: uid('src'), name:'', sys:'易仓WMS', mode:'API直连', ep:'http://openapi-web.eccang.com/openApi/api/unity', auth:'未配置', run:'未启用', freq:'手动', table:'orders', memo:'' };
  document.getElementById('drawerTitle').textContent = isNew ? '接入新数据源' : '编辑数据源';
  var sysOpts = ['易仓WMS', '运多轨迹', 'V5头程', '领星ERP', '其他系统'].map(function(x){
    return '<option' + (src.sys === x ? ' selected' : '') + '>' + x + '</option>';
  }).join('');
  var modeOpts = ['API直连', '文件导入', '手工录入'].map(function(x){
    return '<option' + (src.mode === x ? ' selected' : '') + '>' + x + '</option>';
  }).join('');
  var freqOpts = ['每2小时', '每日07:00', '每日12:00', '手动'].map(function(x){
    return '<option' + (src.freq === x ? ' selected' : '') + '>' + x + '</option>';
  }).join('');
  var tblOpts = ['orders', 'inbound', 'inventory', 'tracking', 'orders / inbound / inventory'].map(function(x){
    return '<option' + (src.table === x ? ' selected' : '') + '>' + x + '</option>';
  }).join('');

  var cred = src.cred || {};
  var apiBlock = '<div style="border:1px solid #dce8f7;background:#f7fbff;border-radius:10px;padding:12px 13px;margin:12px 0">' +
    '<div style="font-size:12.5px;font-weight:650;color:#14539a;margin-bottom:9px">易仓开放平台凭证</div>' +
    '<div class="form-grid">' +
    '<div class="fld"><label>App Key</label><input id="f-ak" value="' + esc(cred.ak || '') + '" placeholder="应用管理 → APP Key"></div>' +
    '<div class="fld"><label>App Secret</label><input id="f-sk" type="password" value="' + esc(cred.sk || '') + '" placeholder="应用管理 → Secret Key"></div>' +
    '<div class="fld"><label>Service ID</label><input id="f-sid" value="' + esc(cred.sid || '') + '" placeholder="服务ID">' +
    '<span class="hint">应用管理 → 授权状态 → 已授权 → 服务ID。少这一个必报鉴权失败。</span></div>' +
    '<div class="fld"><label>接口方法</label><input id="f-mth" value="' + esc(cred.mth || '') + '" placeholder="如 getOrderList">' +
    '<span class="hint">开放平台文档里的「请求方法」，一个数据源对应一个接口。</span></div>' +
    '</div></div>';

  var b = '<div class="form-grid">' +
    '<div class="fld full"><label>数据源名称</label><input id="f-name" value="' + esc(src.name) + '" placeholder="如：易仓 WMS · 订单明细"></div>' +
    '<div class="fld"><label>系统类型</label><select id="f-sys">' + sysOpts + '</select></div>' +
    '<div class="fld"><label>接入方式</label><select id="f-mode">' + modeOpts + '</select></div>' +
    '<div class="fld full"><label>接口网关</label><input id="f-ep" value="' + esc(src.ep) + '" placeholder="http://openapi-web.eccang.com/openApi/api/unity">' +
    '<span class="hint">这是<b>易仓开放平台的固定统一入口</b>，不是你平时登录易仓/领星的网页地址，也不是你们自己服务器的地址。易仓所有查询接口都 POST 到这一个地址，靠「接口方法」区分要拉什么。</span></div>' +
    '</div>' +
    apiBlock +
    '<div class="form-grid">' +
    '<div class="fld"><label>同步频率</label><select id="f-freq">' + freqOpts + '</select></div>' +
    '<div class="fld"><label>目标标准表</label><select id="f-table">' + tblOpts + '</select></div>' +
    '<div class="fld full"><label>字段映射备注</label><textarea id="f-memo" placeholder="记录该系统的列名差异，如：仓库代码→仓库、运输方式→渠道、出货时间→出库时间">' + esc(src.memo) + '</textarea>' +
    '<span class="hint">原始列名与标准字段的差异写在这里，后续新增系统只加映射表，不改分析逻辑。</span></div>' +
    '</div>' +
    '<div class="row-actions">' +
    '<button class="btn pri" data-act="savesrc" data-id="' + esc(src.id) + '" data-new="' + (isNew ? 1 : 0) + '">' +
    (isNew ? '保存并启用' : '保存修改') + '</button>' +
    '<button class="btn" data-act="copyconf" data-id="' + esc(src.id) + '">复制抓取配置</button>' +
    '<button class="btn" data-act="testconn" data-id="' + esc(src.id) + '">测试连接</button>' +
    (isNew ? '' : '<button class="btn" data-act="delsrc" data-id="' + esc(src.id) + '" style="margin-left:auto;color:#d9251b">删除</button>') +
    '</div>' +
    '<div class="note warn" style="margin-top:14px;font-size:12px;line-height:1.75">' +
    '<b>凭证会去哪</b>：App Secret 只存在你这台电脑的浏览器里，不会写进资料库数据表、不会随页面分享出去。' +
    '真实的接口调用由本地抓取脚本执行——把面板里的凭证点「复制抓取配置」发给我，我配好脚本就能直接拉数（手动或定时）。<br>' +
    '<b>为什么页面自己调不了</b>：易仓接口只跑 http 且不返回跨域放行头，页面是 https，浏览器会直接拦掉；再加上 app_secret 写在源码里等于公开。这不是绕不过的坑，是不该绕。</div>';
  document.getElementById('drawerBody').innerHTML = b;
  document.getElementById('mask').classList.add('on');
  document.getElementById('drawer').classList.add('on');
}
