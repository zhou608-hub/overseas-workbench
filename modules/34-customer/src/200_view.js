/* ---------- 客户健康档案 ---------- */
function renderCustomer(){
  var rows = calcCustomers();
  var h = '';
  var grades = { A:0, B:0, C:0, D:0 };
  rows.forEach(function(c){ grades[c.grade]++; });
  var avg = rows.length ? rows.reduce(function(a, c){ return a + c.score; }, 0) / rows.length : 0;
  var bad = rows.filter(function(c){ return c.grade === 'C' || c.grade === 'D'; });

  // 分类统计
  var clsCount = {};
  rows.forEach(function(c){ clsCount[c.cls.name] = (clsCount[c.cls.name] || 0) + 1; });

  // 资金统计
  var withBal = rows.filter(function(c){ return c.balVal != null; });
  // 币种不同不能直接相加，按币种分组
  var byCur = {};
  withBal.forEach(function(c){
    var k = c.balCur || 'USD';
    if (!byCur[k]) byCur[k] = { sum:0, n:0, neg:0 };
    byCur[k].sum += c.balVal; byCur[k].n++;
    if (c.balVal < 0) byCur[k].neg++;
  });
  var mainCur = byCur['USD'] ? 'USD' : (Object.keys(byCur)[0] || 'USD');
  var balSum = byCur[mainCur] ? byCur[mainCur].sum : 0;
  var curNote = Object.keys(byCur).filter(function(k){ return k !== mainCur; })
    .map(function(k){ return k + ' ' + money(byCur[k].sum, k); }).join(' / ');
  var negBal = rows.filter(function(c){ return c.balVal != null && c.balVal < 0; }).length;
  var lowBal = rows.filter(function(c){ return c.balVal != null && c.balVal >= 0 && c.balVal < 100; }).length;
  var recN = rows.reduce(function(a, c){ return a + c.rechargeN; }, 0);

  h += '<div class="sec"><div class="kpis">';
  h += kpi({ label:'在管客户', icon:'users', val: rows.length, unit:'家', foot: '按上架/出库/库存/订单四类数据综合' });
  h += kpi({ label:'A 级客户', val: grades.A, unit:'家', cls: 'k-ok', foot: '评分 ≥90，可优先给资源' });
  h += kpi({ label:'异常客户（C/D）', val: bad.length, unit:'家', cls: bad.length ? 'k-bad' : 'k-ok', foot: '需客服跟进' });
  h += kpi({ label:'平均健康分', val: avg.toFixed(0), unit:'分', cls: avg >= 80 ? 'k-ok' : 'k-warn', foot: '评分模型见页面底部口径' });
  h += kpi({ label:'账户余额合计', icon:'wallet', val: withBal.length ? money(balSum, mainCur) : '—',
    cls: negBal ? 'k-bad' : lowBal ? 'k-warn' : 'k-ok',
    foot: withBal.length ? ('仅 ' + mainCur + ' 合计 · 欠费 ' + negBal + ' 家' + (curNote ? '；另有 ' + curNote : '')) : '未获取到余额，可导入或连接口' });
  h += kpi({ label:'充值流水', val: recN, unit:'条', foot: recN ? '近 90 天充值 ' + money(rows.reduce(function(a, c){ return a + c.recharge90; }, 0), 'USD') : '未导入充值记录' });
  h += '</div></div>';

  // 工具条
  var clsHost = '<div class="seg" style="flex-wrap:wrap">';
  var curCls = ST.cusCls || '';
  clsHost += '<button class="' + (curCls === '' ? 'on' : '') + '" data-act="cuscls" data-v="">全部 ' + rows.length + '</button>';
  Object.keys(clsCount).forEach(function(k){
    clsHost += '<button class="' + (curCls === k ? 'on' : '') + '" data-act="cuscls" data-v="' + esc(k) + '">' + esc(k) + ' ' + clsCount[k] + '</button>';
  });
  clsHost += '</div>';

  h += '<div class="sec"><div class="sec-hd">' + clsHost +
    '<div style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap">' +
    '<button class="btn sm" data-act="opimport" data-v="relation">客服/业务</button>' +
    '<button class="btn sm" data-act="opimport" data-v="balance">余额</button>' +
    '<button class="btn sm" data-act="opimport" data-v="recharge">充值记录</button>' +
    '<button class="btn sm pri" data-act="clsedit">分类规则</button>' +
    '</div></div>' +
    card('客户健康评分表（低分在前）', tblWrap([
      { t:'客户', f:function(c){
        return '<div style="display:flex;align-items:center;gap:9px"><div class="score ' + c.grade + '">' + c.score + '</div>' +
          '<div><div style="font-weight:600">' + esc(c.name) + '</div>' +
          '<div style="font-size:11px;color:#8b98ab">' + esc(c.c) + '</div></div></div>';
      } },
      { t:'分类', f:function(c){ return clsTag(c.cls); } },
      { t:'单量', n:1, f:function(c){ return '<b>' + num(c.nOrder) + '</b><div style="font-size:11px;color:#8b98ab">入库 ' + c.nInb + '</div>'; } },
      { t:'出库 24h', n:1, f:function(c){ return c.rateOut == null ? '<span style="color:#8b98ab">—</span>' : barMini(c.rateOut, c.rateOut >= .95 ? 'ok' : c.rateOut >= .85 ? 'warn' : 'bad') + ' ' + pct(c.rateOut, 0); } },
      { t:'账户余额', n:1, f:function(c){
        if (c.balVal == null) return '<span style="color:#8b98ab">—</span>';
        var col = c.balVal < 0 ? '#d93025' : c.balVal < 100 ? '#e8710a' : '#131c2b';
        return '<b style="color:' + col + '">' + money(c.balVal, c.balCur) + '</b>' +
          '<div style="font-size:11px;color:#8b98ab">信 ' + money(c.balCredit || 0, c.balCur) + '</div>';
      } },
      { t:'客服 / 业务', f:function(c){
        if (!c.kf && !c.sales) return '<span style="color:#8b98ab">未分配</span>';
        return '<div style="font-size:12px">' + esc(c.kf || '—') + '</div>' +
          '<div style="font-size:11px;color:#8b98ab">' + esc(c.sales || '业务未分配') + '</div>';
      } },
      { t:'异常标记', f:function(c){
        if (!c.flags.length) return '<span style="color:#0f9d58;font-size:12px">正常</span>';
        return c.flags.slice(0, 2).map(function(f){ return tag(f, 'warn'); }).join(' ') +
          (c.flags.length > 2 ? ' <span style="font-size:11px;color:#8b98ab">+' + (c.flags.length - 2) + '</span>' : '');
      } },
      { t:'', f:function(c){ return '<button class="btn sm ghost" data-act="cust" data-c="' + esc(c.c) + '">档案 →</button>'; } }
    ].map(function(x){ return x; }), rows.filter(function(c){ return !curCls || c.cls.name === curCls; }), { empty:'该分类下暂无客户' }),
      { flush:true, tip:'入库单 <5 单的客户，上架指标波动大，仅供参考',
        right: '<span class="tag gray">A ' + grades.A + '</span><span class="tag gray">B ' + grades.B + '</span><span class="tag warn">C ' + grades.C + '</span><span class="tag bad">D ' + grades.D + '</span>' }) + '</div>';

  h += '<div class="sec"><div class="grid23">' +
    card('客户分类分布', (function(){
      var items = Object.keys(clsCount).map(function(k, i){
        var r = DATA.custClass.rules.filter(function(x){ return x.name === k; })[0];
        var col = (r && CLS_COLORS[r.color]) || CLS_COLORS.gray;
        return { k:k, n:clsCount[k], c:col };
      });
      if (!items.length) return empty('还没有客户分类结果');
      return '<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">' +
        '<div class="chart">' + svgDonut(items, { w:150, unit:'家' }) + '</div>' +
        '<div style="flex:1;min-width:120px">' + legend(items, { pct:false }) + '</div></div>';
    })(), { tip:'按当前分类规则实时计算，规则可改' }) +
    card('资金健康', (function(){
      if (!withBal.length) return '<div class="note" style="font-size:12.5px;line-height:1.8">' +
        '<b>还没有账户余额数据</b>：目前 26 个客户账号的余额可以通过 OMS 的 <code>getBalance</code> 接口取到，' +
        '但当前这份页面数据里尚未写入。可以点上方「余额」导入一份快照，或让我重新抓一次带余额的数据。</div>';
      var bands = [
        { k:'欠费 (<0)', n: rows.filter(function(c){ return c.balVal != null && c.balVal < 0; }).length, c:CLS_COLORS.red },
        { k:'0–100', n: rows.filter(function(c){ return c.balVal != null && c.balVal >= 0 && c.balVal < 100; }).length, c:'#e8710a' },
        { k:'100–1000', n: rows.filter(function(c){ return c.balVal != null && c.balVal >= 100 && c.balVal < 1000; }).length, c:CLS_COLORS.blue },
        { k:'≥1000', n: rows.filter(function(c){ return c.balVal != null && c.balVal >= 1000; }).length, c:CLS_COLORS.green }
      ].filter(function(x){ return x.n > 0; });
      var body = '<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">' +
        '<div class="chart">' + svgDonut(bands, { w:150, unit:'家' }) + '</div>' +
        '<div style="flex:1;min-width:120px">' + legend(bands, { pct:false }) + '</div></div>';
      body += '<div style="margin-top:10px;font-size:12px;color:#54637a;line-height:1.7">' +
        '合计余额 <b>' + money(balSum, mainCur) + '</b>' + (curNote ? '（另有 ' + curNote + '）' : '') + '　·　数据更新 ' +
        (withBal[0].balAt ? fmtMDH(withBal[0].balAt) : '—') +
        '　·　来源 ' + esc(withBal[0].balSrc || '系统接口') + '</div>';
      var negList = rows.filter(function(c){ return c.balVal != null && c.balVal < 0; })
        .sort(function(a, b){ return a.balVal - b.balVal; }).slice(0, 8);
      if (negList.length) {
        body += '<div style="margin-top:10px;border-top:1px solid #eef1f6;padding-top:9px">' +
          '<div style="font-size:11.5px;color:#8b98ab;margin-bottom:6px">欠费最多的客户（共 ' + negBal + ' 家）</div>' +
          negList.map(function(c){
            return '<div style="display:flex;justify-content:space-between;font-size:12px;padding:3px 0">' +
              '<span>' + esc(c.name) + '</span>' +
              '<b style="color:#d93025">' + money(c.balVal, c.balCur) + '</b></div>';
          }).join('') + '</div>';
      }
      return body;
    })(), { tip:'余额按币种分列，不跨币种相加' }) +
    '</div></div>';

  h += '<div class="sec">' + card('评分模型与数据来源', '<div class="note" style="font-size:12.5px;line-height:1.8">' +
    '<b>健康分 = 上架达成 25 + 出库达成 30 + 上网及时 20 + 库存健康 15 + 异常控制 10</b><br>' +
    '· 上架达成：该客户入库单 24h 完全上架率（分母含超时未完成）<br>' +
    '· 出库达成：该客户订单 24h 出库率<br>' +
    '· 上网及时：出库后 36h 内首次上网率（需导入轨迹数据，未导入时该项按中性 85 分计入）<br>' +
    '· 库存健康：该客户在库 SKU 的库龄/周转/滞销加权分<br>' +
    '· 异常控制：订单异常率，超 5% 开始明显扣分<br>' +
    '<b>客户分类</b>是独立于健康分的标签体系，规则在「分类规则」里配置，按顺序匹配第一条满足的规则；' +
    '健康分只用于发现问题，分类只用于识别客户等级与资源优先级，两者互不影响。<br>' +
    '<b>余额与充值</b>：余额来自 OMS <code>getBalance</code> 接口或手工导入；充值流水系统接口未开放，' +
    '只能由财务/运营导出后导入。没有数据时显示「—」，不做任何估算。<br>' +
    '<span style="color:#8b98ab">分级：A ≥90 / B 78–89 / C 66–77 / D &lt;66。</span></div>') + '</div>';
  return h;
}

/* ---------- 客户档案抽屉 ---------- */
function openCustomer(code){
  var rows = calcCustomers();
  var c = rows.filter(function(x){ return x.c === code; })[0];
  if (!c) return;
  document.getElementById('drawerTitle').textContent = c.name + ' · ' + c.c;
  var whAgg = {};
  c.orders.forEach(function(o){ whAgg[o.wh] = (whAgg[o.wh] || 0) + 1; });
  var whItems = Object.keys(whAgg).map(function(k){ return { k:k, n:whAgg[k] }; }).sort(function(a, b){ return b.n - a.n; });
  var excRows = c.orders.filter(function(o){ return o.exc; }).slice(0, 8);
  var b = '';
  b += '<div style="display:flex;align-items:center;gap:14px;margin-bottom:16px;flex-wrap:wrap">' +
    '<div class="score ' + c.grade + '" style="width:62px;height:62px;font-size:20px">' + c.score + '</div>' +
    '<div style="min-width:0"><div style="font-size:13px;color:#8b98ab">健康等级 ' + c.grade + (c.team ? ' · ' + esc(c.team) : '') + '</div>' +
    '<div style="margin-top:6px;display:flex;gap:6px;align-items:center;flex-wrap:wrap">' + clsTag(c.cls) +
    (c.flags.length ? c.flags.map(function(f){ return tag(f, 'warn'); }).join(' ') : tag('各项正常', 'ok')) + '</div></div></div>';

  // 归属与等级（客服 / 业务 / 分组，分类可手工指定）
  var ruleOpts = '<option value="">按规则自动判定</option>' + DATA.custClass.rules.map(function(r){
    return '<option value="' + esc(r.id) + '"' + (DATA.custClass.override[c.c] === r.id ? ' selected' : '') + '>' + esc(r.name) + '</option>';
  }).join('');
  b += '<div class="card" style="margin-bottom:14px"><div class="card-hd"><h3>归属与等级</h3>' +
    '<span class="tip">关联关系来自导入，可随时覆盖</span></div><div class="card-bd">' +
    '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(116px,1fr));gap:8px">' +
    [['客服', c.kf], ['业务负责人', c.sales], ['客服组 / 团队', c.team]].map(function(p){
      return '<div style="background:#fafbfd;border:1px solid #eef1f6;border-radius:8px;padding:8px 10px">' +
        '<div style="font-size:11.5px;color:#8b98ab">' + p[0] + '</div>' +
        '<div style="margin-top:3px;font-size:13px;font-weight:600' + (p[1] ? '' : ';color:#b6bfcc') + '">' +
        (p[1] ? esc(p[1]) : '未分配') + '</div></div>';
    }).join('') +
    '</div>' +
    (c.kf || c.sales ? '' : '<div style="margin-top:10px;font-size:12px;color:#8b98ab;line-height:1.7">' +
      '这家客户还没有客服/业务归属。可在「客户档案」页点「客服/业务」批量导入对应关系表。' +
      '<button class="btn sm" data-act="opimport" data-v="relation" style="margin-left:6px">去导入</button></div>') +
    '<div style="display:flex;gap:10px;align-items:flex-end;margin-top:12px;flex-wrap:wrap">' +
    '<div class="fld" style="min-width:170px;flex:1"><label>客户分类</label>' +
    '<select id="cus-cls" data-c="' + esc(c.c) + '" style="height:34px;border:1px solid #e3e8f0;border-radius:8px;padding:0 8px;width:100%">' + ruleOpts + '</select></div>' +
    '<button class="btn pri" data-act="clsov" data-c="' + esc(c.c) + '">保存分类</button>' +
    '<button class="btn" data-act="clsedit">规则配置</button>' +
    '</div></div></div>';

  // 账户与资金
  var recs = rechargeList(c.c).slice(0, 10);
  var recAll = rechargeList(c.c);
  b += '<div class="card" style="margin-bottom:14px"><div class="card-hd"><h3>账户与资金</h3>' +
    '<span class="tip">' + (c.balAt ? '更新 ' + fmtMDH(c.balAt) : '未获取') + ' · ' + esc(c.balSrc === '文件导入' ? '手工导入' : '系统接口') + '</span></div><div class="card-bd">';
  if (c.balVal == null) {
    b += '<div class="note" style="font-size:12.5px;line-height:1.8">' +
      '<b>这家客户还没有余额数据</b>。可以用 OMS 的 <code>getBalance</code> 接口取，也可以直接导入一份余额快照。' +
      '没有数据时这里保持为空，不做估算。</div>';
  } else {
    b += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(112px,1fr));gap:8px">' +
      [['账户余额', money(c.balVal, c.balCur), c.balVal < 0 ? '#d93025' : c.balVal < 100 ? '#e8710a' : '#131c2b'],
       ['信用额度', money(c.balCredit || 0, c.balCur), '#131c2b'],
       ['冻结金额', money(c.balHold || 0, c.balCur), '#131c2b'],
       ['近 90 天充值', money(c.recharge90, c.balCur), c.recharge90 > 0 ? '#0f9d58' : '#8b98ab']
      ].map(function(p){
        return '<div style="background:#fafbfd;border:1px solid #eef1f6;border-radius:8px;padding:8px 10px">' +
          '<div style="font-size:11.5px;color:#8b98ab">' + p[0] + '</div>' +
          '<div style="margin-top:3px"><b style="font-size:14.5px;color:' + p[2] + '">' + p[1] + '</b></div></div>';
      }).join('') + '</div>';
  }
  b += '<div style="display:flex;gap:8px;margin-top:11px;flex-wrap:wrap">' +
    '<button class="btn sm" data-act="opimport" data-v="balance">导入余额</button>' +
    '<button class="btn sm" data-act="opimport" data-v="recharge">导入充值记录</button>' +
    (recAll.length ? '<span style="font-size:11.5px;color:#8b98ab;align-self:center">共 ' + recAll.length + ' 条流水</span>' : '') +
    '</div>';
  if (recs.length) {
    b += '<div style="margin-top:12px" class="flush">' + tblWrap([
      { t:'时间', f:function(x){ return fmtMD(x.at); } },
      { t:'类型', f:function(x){ return tag(x.kind, x.amt < 0 ? 'gray' : 'ok'); } },
      { t:'金额', n:1, f:function(x){ return '<b style="color:' + (x.amt < 0 ? '#8b98ab' : '#0f9d58') + '">' +
        (x.amt > 0 ? '+' : '') + money(x.amt, x.cur) + '</b>'; } },
      { t:'备注', f:function(x){ return '<span style="font-size:11.5px;color:#54637a">' + esc(x.memo || '—') + '</span>'; } }
    ], recs) + '</div>';
  } else {
    b += '<div style="margin-top:10px;font-size:12px;color:#8b98ab">还没有充值/扣费流水记录。</div>';
  }
  b += '</div></div>';


  b += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:8px;margin-bottom:16px">' +
    scoreCell('上架 24h', 25, c.rateSh == null ? 85 : Math.round(c.rateSh * 100)) +
    scoreCell('出库 24h', 30, c.rateOut == null ? 85 : Math.round(c.rateOut * 100)) +
    scoreCell('上网及时', 20, c.rateOnline == null ? 85 : Math.round(c.rateOnline * 100)) +
    scoreCell('库存健康', 15, c.invScore == null ? 85 : c.invScore) +
    '</div>';

  b += '<div class="card" style="margin-bottom:14px"><div class="card-hd"><h3>业务概览</h3></div><div class="card-bd">' +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:12.5px;color:#54637a">' +
    '<div>出库单量：<b style="color:#131c2b">' + num(c.nOrder) + '</b> 单</div>' +
    '<div>入库单量：<b style="color:#131c2b">' + c.nInb + '</b> 单</div>' +
    '<div>在库 SKU：<b style="color:#131c2b">' + c.nSku + '</b> 个</div>' +
    '<div>出库件数：<b style="color:#131c2b">' + num(c.pieces) + '</b> 件</div>' +
    '<div>平均出库：<b style="color:#131c2b">' + (c.avgOut == null ? '—' : c.avgOut.toFixed(1) + 'h') + '</b></div>' +
    '<div>平均上架：<b style="color:#131c2b">' + (c.avgSh == null ? '—' : c.avgSh.toFixed(1) + 'h') + '</b></div>' +
    '</div></div></div>';

  if (whItems.length) {
    b += '<div class="card" style="margin-bottom:14px"><div class="card-hd"><h3>仓库分布</h3></div><div class="card-bd">' +
      '<div class="chart">' + svgHBars(whItems, { labW:92, rowH:26 }) + '</div></div></div>';
  }

  b += '<div class="card" style="margin-bottom:14px"><div class="card-hd"><h3>库存风险</h3>' +
    '<span class="tip">滞销 ' + c.invDead + ' / 缺货 ' + c.invRisk + '</span></div><div class="card-bd flush">' +
    (c.inv.filter(function(x){ return x.age > 90 && x.out30 === 0; }).slice(0, 6).length
      ? tblWrap([
        { t:'SKU', f:function(x){ return '<span class="mono">' + esc(x.sku) + '</span>'; } },
        { t:'库存', n:1, f:function(x){ return num(x.qty); } },
        { t:'库龄', n:1, f:function(x){ return '<b style="color:#d93025">' + x.age + '天</b>'; } },
        { t:'30天出库', n:1, f:function(x){ return num(x.out30); } }
      ], c.inv.filter(function(x){ return x.age > 90 && x.out30 === 0; }).slice(0, 6))
      : empty('该客户暂无滞销 SKU')) +
    '</div></div>';

  if (excRows.length) {
    b += '<div class="card"><div class="card-hd"><h3>近期异常单</h3></div><div class="card-bd flush">' +
      tblWrap([
        { t:'订单号', f:function(x){ return '<span class="mono">' + esc(x.no) + '</span>'; } },
        { t:'异常', f:function(x){ return tag(x.exc, 'bad'); } },
        { t:'下单', f:function(x){ return fmtMD(x.created); } }
      ], excRows) + '</div></div>';
  }
  document.getElementById('drawerBody').innerHTML = b;
  document.getElementById('mask').classList.add('on');
  document.getElementById('drawer').classList.add('on');
}

function shortHost(u){
  if (!u) return '—';
  var m = String(u).match(/^(?:https?:\/\/)?([^/?#]+)/i);
  return m ? m[1] : u;
}
