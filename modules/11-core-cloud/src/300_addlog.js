function addLog(o){
  var log = { id: uid('log'), at: Date.now(), src:o.src, way:o.way, st:o.st, cnt:o.cnt, sec:o.sec, memo:o.memo };
  DATA.logs.unshift(log);
  if (DATA.logs.length > 60) DATA.logs.pop();
  ST.lastSync = Date.now();
  cloudPushLog(log);
}
