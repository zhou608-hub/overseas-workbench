/* ---------- 事件 ---------- */
function bindEvents(){
  document.addEventListener('click', function(e){
    var el = e.target.closest('[data-act]');
    var msHost = e.target.closest('.ms');
    if (!el) {
      if (msHost) return;
      closeMS();
      return;
    }
    var act = el.getAttribute('data-act');
    var k = el.getAttribute('data-k');

    if (act === 'tab' || act === 'goto') {
      var t = act === 'tab' ? k : el.getAttribute('data-tab');
      if (ST.tab !== t) {
        ST.tab = t;
        saveLocal();
        renderTabs();
        refresh();
        window.scrollTo({ top:0, behavior:'smooth' });
      }
      if (act === 'goto') {
        var f = el.getAttribute('data-focus');
        toast(f ? '已跳转到对应模块，可在表格中定位「' + f + '」' : '已跳转');
      }
      return;
    }
    if (act === 'subtab') {
      ST.subtab[el.getAttribute('data-sec')] = el.getAttribute('data-v');
      saveLocal(); refresh(); return;
    }
    if (act === 'msopen') {
      var host = document.getElementById('ms-' + k);
      var wasOpen = host.classList.contains('open');
      closeMS();
      if (!wasOpen) host.classList.add('open');
      e.stopPropagation();
      return;
    }
    if (act === 'mscheck') {
      e.stopPropagation();
      var v = el.value;
      var arr = ST[k].slice();
      var idx = arr.indexOf(v);
      if (idx > -1) arr.splice(idx, 1); else arr.push(v);
      ST[k] = arr;
      syncMS(); saveLocal(); refresh();
      document.getElementById('ms-' + k).classList.add('open');
      return;
    }
    if (act === 'msall' || act === 'msnone') {
      e.stopPropagation();
      ST[k] = act === 'msall' ? MS_OPTS[k].map(function(o){ return o.v; }) : [];
      syncMS(); saveLocal(); refresh();
      document.getElementById('ms-' + k).classList.add('open');
      return;
    }
    if (act === 'cust') { openCustomer(el.getAttribute('data-c')); return; }
    if (act === 'opimport') { openOpsImport(el.getAttribute('data-v')); return; }
    if (act === 'opkind') { OP.kind = el.getAttribute('data-v'); OP.map = {}; OP.step = 1; OP.rows = []; OP.headers = []; drawOps(); return; }
    if (act === 'opfile') { var fEl = document.getElementById('op-file'); if (fEl) fEl.click(); return; }
    if (act === 'optpl') { downloadTemplate(el.getAttribute('data-v')); return; }
    if (act === 'opback') { OP.step = 1; drawOps(); return; }
    if (act === 'opapply') { applyOpsImport(); return; }
    if (act === 'opagain') { openOpsImport(OP.kind); return; }
    if (act === 'opclose') { closeDrawer(); return; }
    if (act === 'clsedit') { openClassRules(); return; }
    if (act === 'clssave') { saveClassRules(); return; }
    if (act === 'clsreset') { CLS_EDIT = defaultClassRules(); drawClassRules(); return; }
    if (act === 'clsadd') {
      collectClassDom();
      CLS_EDIT.push({ id: uid('cls'), name: '新分类', color: 'purple', en: true, conds: [{ f: 'nOrder', op: '>=', v: 1000 }] });
      drawClassRules(); return;
    }
    if (act === 'clsruleup' || act === 'clsruledown') {
      var ii = +el.getAttribute('data-i');
      collectClassDom();
      var jj = act === 'clsruleup' ? ii - 1 : ii + 1;
      if (jj >= 0 && jj < CLS_EDIT.length) {
        var tmp = CLS_EDIT[ii]; CLS_EDIT[ii] = CLS_EDIT[jj]; CLS_EDIT[jj] = tmp;
      }
      drawClassRules(); return;
    }
    if (act === 'clsruledel') {
      var di = +el.getAttribute('data-i');
      collectClassDom();
      CLS_EDIT.splice(di, 1);
      if (!CLS_EDIT.length) CLS_EDIT = defaultClassRules();
      drawClassRules(); return;
    }
    if (act === 'clscondadd') {
      var ai = +el.getAttribute('data-i');
      collectClassDom();
      CLS_EDIT[ai].conds = CLS_EDIT[ai].conds || [];
      CLS_EDIT[ai].conds.push({ f: 'nOrder', op: '>=', v: 0 });
      drawClassRules(); return;
    }
    if (act === 'clscondel') {
      var ci = +el.getAttribute('data-i'), cj = +el.getAttribute('data-j');
      collectClassDom();
      CLS_EDIT[ci].conds.splice(cj, 1);
      drawClassRules(); return;
    }
    if (act === 'clsov') {
      var cc = el.getAttribute('data-c');
      var sel = document.getElementById('cus-cls');
      var rid = sel ? sel.value : '';
      if (rid) DATA.custClass.override[cc] = rid;
      else delete DATA.custClass.override[cc];
      saveOpsLocal();
      var crows = calcCustomers().filter(function(x){ return x.c === cc; });
      toast('分类已更新：' + (crows[0] ? crows[0].cls.name : '—'));
      closeDrawer();
      refresh();
      return;
    }
    if (act === 'cuscls') { ST.cusCls = el.getAttribute('data-v') || ''; saveLocal(); refresh(); return; }
    if (act === 'issst') { ST.issSt = el.getAttribute('data-v'); ST.page.iss = 1; saveLocal(); refresh(); return; }
    if (act === 'isstype') { ST.issType = el.getAttribute('data-v'); ST.page.iss = 1; saveLocal(); refresh(); return; }
    if (act === 'isspage') { ST.page.iss = +el.getAttribute('data-v') || 1; refresh(); return; }
    if (act === 'issedit') { openIssue(el.getAttribute('data-id')); return; }
    if (act === 'issexport') { exportIssues(); return; }
    if (act === 'isssave') { saveIssueForm(el.getAttribute('data-id')); return; }
    if (act === 'issquick') { setIssue(el.getAttribute('data-id'), { st: el.getAttribute('data-st') }); pushIssueCloud(el.getAttribute('data-id')); closeDrawer(); refresh(); toast('已更新'); return; }
    if (act === 'closedrawer') { closeDrawer(); return; }
    if (act === 'newsrc') { openSourceForm(null); return; }
    if (act === 'editsrc') { openSourceForm(el.getAttribute('data-id')); return; }
    if (act === 'copyconf') { copyConf(el.getAttribute('data-id')); return; }
    if (act === 'testconn') { testConn(DATA.sources.filter(function(s){ return s.id === el.getAttribute('data-id'); })[0]); return; }
    if (act === 'pull') { doPull(DATA.sources.filter(function(s){ return s.id === el.getAttribute('data-id'); })[0]); return; }
    if (act === 'savesrc') { saveSource(el.getAttribute('data-id')); return; }
    if (act === 'delsrc') {
      var did = el.getAttribute('data-id');
      DATA.sources = DATA.sources.filter(function(s){ return s.id !== did; });
      addLog({ src:'数据源管理', way:'手动', st:'成功', cnt:1, sec:0, memo:'删除数据源配置' });
      saveLocal(); closeDrawer(); refresh(); toast('已删除该数据源');
      return;
    }
    if (act === 'import') { openImport(); return; }
    if (act === 'imptype') { IMP.type = el.getAttribute('data-v'); IMP.map = {}; drawImport(); return; }
    if (act === 'opparse') {
      var ta = document.getElementById('op-text');
      var text = ta ? ta.value : '';
      if (text.trim()) {
        var pp = parsePasted(text);
        if (!pp.rows.length) { toast('没有识别到数据行，检查是否包含表头'); return; }
        OP.headers = pp.headers; OP.rows = pp.rows;
        OP.map = autoMapOps(OP.kind, pp.headers);
      } else if (!OP.rows.length) {
        toast('请先选择文件，或粘贴表格数据');
        return;
      }
      OP.step = 2;
      drawOps();
      return;
    }
    if (act === 'impparse') {
      var ta = document.getElementById('imp-text');
      var txt = (ta && ta.value || '').trim();
      if (!txt) { toast('先粘贴数据或选择 CSV 文件'); return; }
      var p = parseTable(txt);
      if (p.rows.length === 0) { toast('没解析到数据行，请检查是否含表头'); return; }
      IMP.headers = p.headers; IMP.rows = p.rows;
      IMP.map = autoMap(IMP.type, p.headers);
      IMP.step = 2; drawImport();
      return;
    }
    if (act === 'impfile') {
      var ff = document.getElementById('imp-file');
      if (ff) ff.click();
      return;
    }
    if (act === 'impback') { IMP.step = 1; drawImport(); return; }
    if (act === 'impapply') {
      Array.prototype.forEach.call(document.querySelectorAll('.imp-sel'), function(sel){
        var kk = sel.getAttribute('data-k');
        IMP.map[kk] = sel.value === '' ? null : +sel.value;
      });
      applyImport();
      return;
    }
    if (act === 'restoredemo') {
      try { localStorage.removeItem(LS_KEY); } catch (e) { }
      genDemo(); ST.demo = true;
      DATA.sources = defaultSources(); DATA.logs = defaultLogs();
      saveLocal(); closeDrawer(); refresh(); toast('已恢复示例数据');
      return;
    }
    if (act === 'copy') {
      var nos = fInbound().filter(function(i){ return i.shelved == null; }).map(function(i){ return i.no; });
      copyText(nos.join('\n'), '已复制 ' + nos.length + ' 个入库单号');
      return;
    }
  });

  document.addEventListener('change', function(e){
    var el = e.target;
    if (el.id === 'op-file' && el.files && el.files[0]) {
      handleOpsFile(el.files[0]);
      return;
    }
    if (el.id === 'imp-file' && el.files && el.files[0]) {
      var fr = new FileReader();
      fr.onload = function(){
        var ta = document.getElementById('imp-text');
        if (ta) ta.value = fr.result;
        toast('文件已读取，点「解析并映射」继续');
      };
      fr.readAsText(el.files[0], 'utf-8');
    }
    if (el.getAttribute && el.getAttribute('data-act') === 'issstset') {
      setIssue(el.getAttribute('data-id'), { st: el.value });
      pushIssueCloud(el.getAttribute('data-id'));
      refresh();
      toast('状态已更新为「' + el.value + '」');
      return;
    }
    if (el.id === 'fileRestore' && el.files && el.files[0]) {
      doRestore(el.files[0]);
      el.value = '';
    }
  });

  var seg = document.getElementById('segRange');
  if (seg) {
    seg.addEventListener('click', function(e){
      var b = e.target.closest('button[data-r]');
      if (!b) return;
      ST.range = b.getAttribute('data-r');
      Array.prototype.forEach.call(seg.querySelectorAll('button'), function(x){ x.classList.remove('on'); });
      b.classList.add('on');
      var dr = document.getElementById('dateRange');
      if (dr) dr.classList.toggle('on', ST.range === 'custom');
      if (ST.range === 'custom' && !ST.dFrom) {
        var t0 = today0();
        ST.dFrom = dayKey(addDays(t0, -6));
        ST.dTo = dayKey(t0);
        document.getElementById('dFrom').value = ST.dFrom;
        document.getElementById('dTo').value = ST.dTo;
      }
      saveLocal(); refresh();
    });
  }
  ['dFrom', 'dTo'].forEach(function(id){
    var el = document.getElementById(id);
    if (el) el.addEventListener('change', function(){
      ST.dFrom = document.getElementById('dFrom').value;
      ST.dTo = document.getElementById('dTo').value;
      saveLocal(); refresh();
    });
  });

  document.getElementById('btnReset').addEventListener('click', function(){
    ST.range = '7d'; ST.wh = []; ST.cust = []; ST.ch = [];
    ST.dFrom = ''; ST.dTo = '';
    Array.prototype.forEach.call(document.querySelectorAll('#segRange button'), function(x){
      x.classList.toggle('on', x.getAttribute('data-r') === '7d');
    });
    document.getElementById('dateRange').classList.remove('on');
    syncMS(); saveLocal(); refresh(); toast('筛选已重置');
  });
  document.getElementById('btnSync').addEventListener('click', function(){
    var bad = DATA.sources.filter(function(s){ return s.run === '异常'; })[0];
    doPull(bad || DATA.sources[0]);
  });
  document.getElementById('btnBackup').addEventListener('click', doBackup);
  document.getElementById('btnRestore').addEventListener('click', function(){
    document.getElementById('fileRestore').click();
  });
  document.getElementById('mask').addEventListener('click', closeDrawer);
  document.getElementById('drawerClose').addEventListener('click', closeDrawer);
  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape') { closeDrawer(); closeMS(); }
  });
}
function closeDrawer(){
  document.getElementById('mask').classList.remove('on');
  document.getElementById('drawer').classList.remove('on');
}
function copyText(txt, okMsg){
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(function(){ toast(okMsg); },
      function(){ fallbackCopy(txt, okMsg); });
  } else fallbackCopy(txt, okMsg);
}
function fallbackCopy(txt, okMsg){
  var ta = document.createElement('textarea');
  ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); toast(okMsg); } catch (e) { toast('复制失败，请手动选择'); }
  document.body.removeChild(ta);
}
function saveSource(id){
  var name = (document.getElementById('f-name').value || '').trim();
  if (!name) { toast('请填写数据源名称'); return; }
  var ep = (document.getElementById('f-ep').value || '').trim();
  var ak = (document.getElementById('f-ak') || {}).value || '';
  var sk = (document.getElementById('f-sk') || {}).value || '';
  var sid = (document.getElementById('f-sid') || {}).value || '';
  var mth = (document.getElementById('f-mth') || {}).value || '';
  var obj = {
    id: id,
    name: name,
    sys: document.getElementById('f-sys').value,
    mode: document.getElementById('f-mode').value,
    ep: ep,
    auth: (ak && sk && sid) ? '已配置' : '未配置',
    run: (ak && sk && sid) ? '待验证' : '未启用',
    freq: document.getElementById('f-freq').value,
    table: document.getElementById('f-table').value,
    memo: (document.getElementById('f-memo').value || '').trim(),
    cred: { ak: ak, sk: sk, sid: sid, mth: mth },
    last: Date.now()
  };
  var idx = -1;
  DATA.sources.forEach(function(s, i){ if (s.id === id) idx = i; });
  if (idx > -1) DATA.sources[idx] = obj; else DATA.sources.push(obj);
  addLog({ src:name, way:'手动', st:'成功', cnt:1, sec:0, memo: idx > -1 ? '更新数据源配置' : '新增数据源配置' });
  cloudPushSource(obj);
  saveLocal(); closeDrawer(); refresh();
  toast(idx > -1 ? '数据源已更新' : '数据源已接入，可在卡片上点「立即同步」');
}
