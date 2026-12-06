/* ---------- 备份 ---------- */
function doBackup(){
  var pack = {
    app:'overseas-warehouse-workbench', v:1, exportedAt: new Date().toISOString(),
    demo: ST.demo, logs: DATA.logs,
    sources: DATA.sources.map(function(s){
      var c = Object.assign({}, s);
      if (c.cred) c.cred = { ak: c.cred.ak, sk: c.cred.sk ? '***已隐藏***' : '', sid: c.cred.sid, mth: c.cred.mth };
      return c;
    }),
    data: ST.demo ? null : { orders: DATA.orders, inbound: DATA.inbound, inventory: DATA.inventory }
  };
  var blob = new Blob(['\ufeff' + JSON.stringify(pack, null, 2)], { type:'application/json;charset=utf-8' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = '海外仓工作台备份_' + dayKey(Date.now()) + '.json';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function(){ URL.revokeObjectURL(a.href); }, 2000);
  toast('已导出备份（含数据源、日志' + (ST.demo ? '' : '与业务数据') + '）');
}
function doRestore(file){
  var fr = new FileReader();
  fr.onload = function(){
    try {
      var o = JSON.parse(fr.result);
      if (!o || !o.sources) throw new Error('格式不符');
      DATA.sources = o.sources || DATA.sources;
      DATA.logs = o.logs || DATA.logs;
      if (o.data && o.data.orders) {
        DATA.orders = o.data.orders;
        DATA.inbound = o.data.inbound || [];
        DATA.inventory = o.data.inventory || [];
        ST.demo = false;
      }
      saveLocal(); refresh();
      toast('已恢复备份：' + (o.sources.length) + ' 个数据源、' + (o.logs || []).length + ' 条日志');
    } catch (e) { toast('备份文件解析失败，请确认是本工作台导出的 JSON'); }
  };
  fr.readAsText(file, 'utf-8');
}
