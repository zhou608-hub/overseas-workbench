function calcInventory(rows){
  var skus = rows.length;
  var qty = rows.reduce(function(a, i){ return a + i.qty; }, 0);
  var avgAge = skus ? rows.reduce(function(a, i){ return a + i.age; }, 0) / skus : 0;
  var outSum = rows.reduce(function(a, i){ return a + i.out30; }, 0);
  var turn = qty > 0 ? outSum / qty : 0;
  var dead = rows.filter(function(i){ return i.age > 90 && i.out30 === 0; });
  var slow = rows.filter(function(i){ return i.age > 60 && i.out30 > 0 && i.out30 < i.qty * 0.05; });
  var risk = rows.filter(function(i){ return i.avail < i.safety; });
  var diffSku = rows.filter(function(i){ return i.diff !== 0; });
  var diffQty = rows.reduce(function(a, i){ return a + Math.abs(i.diff); }, 0);
  var acc = skus ? 1 - diffSku.length / skus : null;
  var ageBuckets = [
    { k:'0-30天', n:0, q:0 }, { k:'31-60天', n:0, q:0 }, { k:'61-90天', n:0, q:0 },
    { k:'91-180天', n:0, q:0 }, { k:'>180天', n:0, q:0 }
  ];
  rows.forEach(function(i){
    var idx = i.age <= 30 ? 0 : i.age <= 60 ? 1 : i.age <= 90 ? 2 : i.age <= 180 ? 3 : 4;
    ageBuckets[idx].n++; ageBuckets[idx].q += i.qty;
  });
  var deadRate = skus ? dead.length / skus : 0;
  var riskRate = skus ? risk.length / skus : 0;
  var ageScore = Math.max(0, 100 - Math.max(0, avgAge - 45) * 0.42);
  var turnScore = Math.min(100, turn * 62);
  var score = Math.round(ageScore * 0.30 + turnScore * 0.28 + (1 - deadRate) * 100 * 0.24 +
    (1 - riskRate) * 100 * 0.10 + (acc == null ? 0.9 : acc) * 100 * 0.08);
  var verdict = score >= 85 ? { t:'健康', c:'ok' } :
                score >= 72 ? { t:'基本健康', c:'blue' } :
                score >= 60 ? { t:'需关注', c:'warn' } : { t:'风险', c:'bad' };
  return {
    skus: skus, qty: qty, avgAge: avgAge, turn: turn,
    dead: dead.length, deadRate: deadRate, deadList: dead,
    slow: slow.length, risk: risk.length, riskRate: riskRate, riskList: risk,
    acc: acc, diffSku: diffSku.length, diffQty: diffQty,
    ageBuckets: ageBuckets, score: score, verdict: verdict,
    outSum: outSum
  };
}
