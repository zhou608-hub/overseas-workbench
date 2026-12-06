/* ---------- 异常跟进：抽屉 / 导出 / 云端同步 ---------- */
var ISS_CLOUD = {};
try { ISS_CLOUD = JSON.parse(localStorage.getItem('wb_owh_isscloud') || '{}') || {}; } catch (e) { ISS_CLOUD = {}; }
function saveIssCloud(){
  try { localStorage.setItem('wb_owh_isscloud', JSON.stringify(ISS_CLOUD)); } catch (e) {}
}

function openIssue(id){
  var r = calcIssues();
  var it = r.list.filter(function(x){ return x.id === id; })[0];
  if (!it) { toast('这条异常已不在当前筛选范围内'); return; }
  document.getElementById('drawerTitle').textContent = '异常跟进 · ' + it.type;
  var lvlCls = it.level.indexOf('P0') === 0 ? 'bad' : it.level.indexOf('P1') === 0 ? 'warn' : 'gray';
  var b = '';
  b += '<div style="display:flex;gap:8px;align-items:center;margin-bottom:14px;flex-wrap:wrap">' +
    tag(it.level, lvlCls) + tag(it.type, 'blue') + tag(it.status, it.status === '已解决' ? 'ok' : it.status === '处理中' ? 'warn' : 'gray') + '</div>';
  b += '<div style="display:grid;grid-template-columns:88px 1fr;gap:9px 12px;font-size:12.5px;margin-bottom:16px">' +
    '<div style="color:#8b98ab">对象</div><div class="mono">' + esc(it.obj) + '</div>' +
    '<div style="color:#8b98ab">仓库</div><div>' + esc(it.wh) + '</div>' +
    '<div style="color:#8b98ab">客户</div><div>' + esc(it.cust) + '</div>' +
    '<div style="color:#8b98ab">情况</div><div style="color:#54637a">' + esc(it.detail) + '</div>' +
    '<div style="color:#8b98ab">发现时间</div><div>' + fmtMDH(it.foundAt) + '</div>' +
    '<div style="color:#8b98ab">已挂时长</div><div>' + Math.round((Date.now() - it.foundAt) / 3600000) + ' 小时</div>' +
    '</div>';
  b += '<div class="form-grid">' +
    '<div class="fld"><label>处理状态</label><select id="is-st">' +
    ['待处理', '处理中', '已解决', '已忽略'].map(function(s){
      return '<option' + (it.status === s ? ' selected' : '') + '>' + s + '</option>';
    }).join('') + '</select></div>' +
    '<div class="fld"><label>责任人</label><input id="is-owner" value="' + esc(it.owner) + '" placeholder="填客服或仓管姓名"></div>' +
    '<div class="fld full"><label>处理记录</label><textarea id="is-note" placeholder="例：已联系仓库加急下架 / 客户确认自提，无需上网 / 承运商开查中，单号 XXX">' + esc(it.note) + '</textarea></div>' +
    '</div>';
  b += '<div class="row-actions">' +
    '<button class="btn pri" data-act="isssave" data-id="' + esc(it.id) + '">保存</button>' +
    '<button class="btn" data-act="issquick" data-id="' + esc(it.id) + '" data-st="处理中">标为处理中</button>' +
    '<button class="btn" data-act="issquick" data-id="' + esc(it.id) + '" data-st="已解决">标为已解决</button>' +
    '<button class="btn ghost" data-act="issquick" data-id="' + esc(it.id) + '" data-st="已忽略">忽略</button>' +
    '</div>';
  b += '<div class="note" style="margin-top:14px;font-size:12px;line-height:1.7">跟进记录按「类型 + 单号」绑定，' +
    '下次抓数后同一异常仍会带你填的状态和记录。如果这条异常已经消失（比如已出库），它会自然从列表消失，记录留在本地。</div>';
  document.getElementById('drawerBody').innerHTML = b;
  document.getElementById('mask').classList.add('on');
  document.getElementById('drawer').classList.add('on');
}

function saveIssueForm(id){
  var st = document.getElementById('is-st').value;
  var owner = document.getElementById('is-owner').value.trim();
  var note = document.getElementById('is-note').value.trim();
  setIssue(id, { st: st, owner: owner, note: note });
  pushIssueCloud(id);
  closeDrawer();
  refresh();
  toast('已保存：' + st + (owner ? ' · ' + owner : ''));
}

function pushIssueCloud(id){
  var db = sdb();
  if (!db) return;
  var s = ISS[id];
  if (!s) return;
  var parts = String(id).split('|');
  var type = parts[0];
  var obj = parts.slice(1).join('|');
  var props = {
    '异常编号': { text: id },
    '类型': { select: type },
    '对象单号': { text: obj },
    '状态': { select: s.st || '待处理' },
    '责任人': { text: s.owner || '' },
    '处理记录': { text: s.note || '' },
    '发现时间': { date: new Date(s.at || Date.now()).toISOString() }
  };
  var rec = ISS_CLOUD[id];
  if (rec) {
    db.updateRecord({ databaseId: 'Oa5XDsdQqaD6svNvdQpAzH', recordId: rec, properties: props })
      .catch(function(){});
  } else {
    db.addRecord({ databaseId: 'Oa5XDsdQqaD6svNvdQpAzH', properties: props })
      .then(function(res){
        if (res && res.id) { ISS_CLOUD[id] = res.id; saveIssCloud(); }
      }).catch(function(){});
  }
}

function exportIssues(){
  var r = calcIssues();
  var stF = ST.issSt || 'open';
  var tpF = ST.issType || '';
  var rows = r.list.filter(function(it){
    if (tpF && it.type !== tpF) return false;
    if (stF === 'open') return it.status === '待处理' || it.status === '处理中';
    if (stF !== 'all') return it.status === stF;
    return true;
  });
  if (!rows.length) { toast('当前筛选下没有可导出的异常'); return; }
  var head = ['等级', '类型', '对象', '仓库', '客户', '情况', '发现时间', '状态', '责任人', '处理记录'];
  var lines = [head.join(',')];
  rows.forEach(function(x){
    lines.push([
      x.level, x.type, x.obj, x.wh, x.cust, x.detail,
      fmtMDH(x.foundAt), x.status, x.owner || '', x.note || ''
    ].map(function(v){ return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(','));
  });
  var blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = '异常跟进_' + dayKey(Date.now()) + '.csv';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function(){ URL.revokeObjectURL(a.href); }, 2000);
  toast('已导出 ' + rows.length + ' 条异常');
}
