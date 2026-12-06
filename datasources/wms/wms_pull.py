#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
DICANG 4PL WMS 抓取脚本 —— SOAP 接口，本机运行，凭证不出这台电脑。

接口事实（已实测）：
    端点  https://oms.wms.dicang4pl.com/default/svc/web-service   （SOAP，POST）
    操作  callService，namespace http://www.example.org/Ec/
    入参  paramsJson / appToken / appKey / service / language
    返回  {"ask":"Success|Failure","data":[...],"count":"..","nextPage":"true|false"}
    文档  https://oms.wms.dicang4pl.com/api-doc/index.php

用法：
    python wms_pull.py --check                验证凭证与连通性
    python wms_pull.py --all --days 30        抓订单+入库+库存，并生成工作台页面
    python wms_pull.py --orders --days 30     只抓订单
    python wms_pull.py --inventory            只抓库存
    python wms_pull.py --embed                用已有 seed.json 重新生成页面

产出：
    out/orders_*.csv / inbound_*.csv / inventory_*.csv   带 BOM，可拖进工作台导入
    out/seed.json                                        工作台数据包
    <上一级>/海外仓工作台_真实数据.html                    直接双击打开就是真实数据
"""
import argparse
import csv
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta
from xml.sax.saxutils import escape, unescape

BASE = os.path.dirname(os.path.abspath(__file__))          # datasources/wms
ROOT = os.path.dirname(os.path.dirname(BASE))              # 项目根
CONF = os.path.join(BASE, "config.local.json")             # 凭证，不入库
OUT = os.path.join(ROOT, "dist")                           # 产物目录（不入库，可重现）
TEMPLATE = os.path.join(OUT, "app.template.html")          # 由 tools/wb.py build 生成

STATUS = {"C": "待发货审核", "W": "待发货", "D": "已发货", "H": "暂存", "N": "异常订单", "P": "问题件", "X": "废弃"}

# 不同部署的 WMS 方法名不一样，可在 config.local.json 的 services 里覆盖
DEFAULT_SERVICES = {
    "warehouse": "getWarehouse",
    "orders": "getOrderList",
    "inbound": "getAsnList",
    "inventory": "getProductInventory",
    "tracking": "getOrderTracking",
}
PROBE_MAP = {
    "warehouse": ["getWarehouse", "getWarehouseList"],
    "orders": ["getOrderList", "getOrder", "listOrder", "orderList"],
    "inbound": ["getAsnList", "getAsn", "getInboundList", "getReceivingList"],
    "inventory": ["getProductInventory", "getInventory", "getStockList", "getInventoryList"],
    "tracking": ["getOrderTracking", "getTracking"],
}
RCV_STATUS = {"E": "收货中", "Z": "完全上架", "P": "部分上架", "S": "已上架"}


def load_conf():
    if not os.path.exists(CONF):
        sys.exit("缺少 config.local.json（复制 config.example.json 后填凭证）")
    with open(CONF, "r", encoding="utf-8") as f:
        c = json.load(f)
    need = ["endpoint"]
    if not c.get("accounts"):
        need += ["appToken", "appKey"]
    miss = [k for k in need if not c.get(k)]
    if miss:
        sys.exit("config.local.json 缺字段：" + ", ".join(miss))
    svc = dict(DEFAULT_SERVICES)
    svc.update(c.get("services") or {})
    c["services"] = svc
    return c


def load_accounts(conf):
    """支持多账号：config.accounts[] 每项可有自己的 endpoint / appToken / appKey / services。"""
    base = dict((k, conf.get(k)) for k in ("endpoint", "appToken", "appKey"))
    base_services = conf.get("services") or {}
    accs = conf.get("accounts") or []
    if not accs:
        if not base.get("appToken"):
            sys.exit("config.local.json 里既没有 accounts[]，也没有顶层 appToken")
        accs = [{"name": conf.get("name") or "默认账号"}]
    out = []
    for i, a in enumerate(accs):
        acc = dict(base)
        acc.update(a)
        acc["name"] = acc.get("name") or ("账号%d" % (i + 1))
        acc["services"] = dict(DEFAULT_SERVICES)
        acc["services"].update(base_services)
        acc["services"].update(a.get("services") or {})
        if not (acc.get("appToken") and acc.get("appKey")):
            print("  [跳过] %s：appToken/appKey 不完整" % acc["name"])
            continue
        out.append(acc)
    if not out:
        sys.exit("没有可用账号")
    return out


def call(conf, service, params):
    pj = json.dumps(params, ensure_ascii=False, separators=(",", ":"))
    env = (
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ns="http://www.example.org/Ec/">'
        '<soap:Body><ns:callService>'
        '<ns:paramsJson>%s</ns:paramsJson><ns:appToken>%s</ns:appToken>'
        '<ns:appKey>%s</ns:appKey><ns:service>%s</ns:service><ns:language>zh_CN</ns:language>'
        '</ns:callService></soap:Body></soap:Envelope>'
    ) % (escape(pj), conf["appToken"], conf["appKey"], service)
    req = urllib.request.Request(conf["endpoint"], data=env.encode("utf-8"), headers={
        "Content-Type": "text/xml; charset=utf-8",
        "SOAPAction": '"http://www.example.org/Ec/callService"',
        "User-Agent": "wms-pull/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            raw = r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", "replace")
        m = re.search(r"<faultstring>(.*?)</faultstring>", body, re.S)
        raise RuntimeError("HTTP %s：%s" % (e.code, (m.group(1) if m else body[:200])))
    except Exception as e:
        raise RuntimeError("网络失败：%s" % str(e)[:150])
    m = re.search(r"<response[^>]*>(.*)</response>", raw, re.S)
    s = unescape(m.group(1)) if m else raw
    try:
        return json.loads(s)
    except Exception:
        sys.exit("返回不是 JSON，前 500 字：\n" + s[:500])


def probe(conf, label=""):
    """探测目标环境支持哪些方法：返回 ask=Success 或非 not found 的即为存在。"""
    found = {}
    if label:
        print("  —— 账号：%s" % label)
    for key, cands in PROBE_MAP.items():
        for name in cands:
            r = call(conf, name, {"pageSize": 1, "page": 1})
            msg = str(r.get("message") or r.get("__raw") or r.get("__err") or "")
            if r.get("ask") == "Success":
                print("  %-10s %-24s 可用，count=%s" % (key, name, r.get("count")))
                found[key] = name
                break
            if "not found in any one modules" not in msg:
                print("  %-10s %-24s 方法存在，但鉴权失败：%s" % (key, name, msg[:60]))
                found[key] = name
                break
        else:
            print("  %-10s 未找到可用方法" % key)
    return found


def fetch(conf, service, params, max_pages=200, tag=""):
    rows, page = [], 1
    while page <= max_pages:
        p = dict(params)
        p["page"] = page
        obj = call(conf, service, p)
        if obj.get("ask") != "Success":
            msg = str(obj.get("message") or obj)[:120]
            low = msg.lower()
            if "没有数据" in msg or "暂无数据" in msg or "no data" in low:
                break
            raise RuntimeError("%s 失败：%s（已抓 %d 条）" % (service, msg, len(rows)))
        batch = obj.get("data") or []
        rows.extend(batch)
        more = str(obj.get("nextPage", "")).lower() == "true"
        if tag:
            print("  %s 第 %d 页 %d 条（累计 %d / 共 %s）" % (tag, page, len(batch), len(rows), obj.get("count")))
        if not batch or not more:
            break
        page += 1
        time.sleep(0.2)
    return rows


def ts(s):
    if not s:
        return None
    s = str(s).strip()
    if s.startswith("0000"):
        return None
    for fmt, n in (("%Y-%m-%d %H:%M:%S", 19), ("%Y-%m-%d", 10), ("%Y/%m/%d %H:%M:%S", 19)):
        try:
            return int(datetime.strptime(s[:n], fmt).timestamp() * 1000)
        except Exception:
            pass
    return None


def num(v, d=0.0):
    try:
        return float(str(v).strip() or 0)
    except Exception:
        return d


def mode_of(ch):
    c = (ch or "").upper()
    if "LTL" in c or "TRUCK" in c or "-PT" in c or c.endswith("PT"):
        return "卡车派送"
    if "FBA" in c or "AMZ" in c:
        return "送仓(FBA)"
    if "PICK" in c or "SELF" in c or "自提" in c:
        return "自提"
    return "尾程派送"


# ---------- 各接口映射到工作台结构 ----------
def norm_wh(code):
    c = (code or "").strip()
    return "未分配" if c in ("", "0", "null", "None") else c


def map_orders(rows, whname, chmeta):
    out, dropped = [], 0
    for i, o in enumerate(rows):
        if (o.get("order_status") or "").upper() == "X":
            dropped += 1
            continue
        items = o.get("items") or []
        qty = int(sum(num(it.get("quantity"), 0) for it in items)) or 1
        wh = norm_wh(o.get("warehouse_code"))
        ch = (o.get("shipping_method") or "").strip()
        st = (o.get("consignee_state") or o.get("consignee_country_code") or "").strip()
        code = o.get("order_status") or ""
        exc = (o.get("abnormal_reason") or "").strip() or None
        out.append({
            "id": "W" + str(o.get("order_id") or i),
            "no": o.get("order_code") or ("WO%d" % i),
            "trk": o.get("tracking_no") or "",
            "cust": o.get("company_code") or "未标注",
            "custN": o.get("company_code") or "未标注",
            "cs": "—",
            "wh": wh, "whN": whname.get(wh, wh),
            "ch": ch, "chN": ch,
            "mode": mode_of(ch),
            "state": st, "stateN": st or "未标注",
            "created": ts(o.get("date_create")),
            "printed": ts(o.get("date_release")),   # 审核时间，代理"已打印/已释放"
            "packed": ts(o.get("date_pack")),
            "shipped": ts(o.get("date_shipping")),
            "online": ts(o.get("dispatch_time")),
            "delivered": None,
            "status": STATUS.get(code, code or "未知"),
            "exc": exc,
            "qty": qty, "skus": len(items) or 1,
            "weight": num(o.get("order_weight")),
        })
    if dropped:
        print("  已剔除废弃订单 %d 单（order_status=X，不计入时效分母）" % dropped)
    return out


def map_inbound(rows, whname):
    out = []
    for i, r in enumerate(rows):
        items = r.get("items") or []
        total = sum(num(it.get("quantity"), 0) for it in items)
        putaway = sum(num(it.get("putaway_qty"), 0) for it in items)
        shelf = ts(r.get("warehouse_shelf_time"))
        if shelf and (total == 0 or putaway >= total):
            st = "完全上架"
        elif shelf:
            st = "部分上架"
        else:
            st = RCV_STATUS.get(r.get("receiving_status") or "", "收货中")
        arrived = ts(r.get("warehouse_receiving_time")) or ts(r.get("receiving_add_time"))
        wh = norm_wh(r.get("warehouse_code"))
        out.append({
            "id": "WI" + str(r.get("receiving_id") or i),
            "no": r.get("receiving_code") or ("RV%d" % i),
            "trk": r.get("tracking_number") or "",
            "head": r.get("sm_code") or "",
            "cust": "未标注",
            "custN": "未标注",
            "cs": "—",
            "wh": wh, "whN": whname.get(wh, wh),
            "sku": (items[0].get("product_sku") if items else "") or "—",
            "qty": int(total),
            "arrived": arrived,
            "shelved": shelf,
            "status": st,
            "exc": (r.get("receiving_desc") or "").strip() or None,
        })
    return out


def map_inventory(rows, whname):
    out = []
    nowms = int(time.time() * 1000)
    for r in rows:
        batches = r.get("batch_info") or []
        fifos = [ts(b.get("ib_fifo_time")) or ts(b.get("mfifotime")) for b in batches]
        fifos = [f for f in fifos if f]
        oldest = min(fifos) if fifos else None
        age = int((nowms - oldest) / 86400000) if oldest else 0
        sellable = int(num(r.get("sellable")))
        reserved = int(num(r.get("reserved")))
        unsellable = int(num(r.get("unsellable")))
        wh = norm_wh(r.get("warehouse_code"))
        out.append({
            "wh": wh, "whN": whname.get(wh, wh),
            "cust": "未标注",
            "custN": "未标注",
            "sku": r.get("product_sku") or "",
            "qty": sellable + reserved + unsellable,
            "avail": sellable,
            "safety": int(num(r.get("warning"))),
            "diff": 0,
            "age": age,
            "out30": int(num(r.get("shipped"))),
            "lastOut": nowms,
        })
    return out


def build_meta(orders_raw, inbound_raw, inv_raw, houses):
    whname, whs, seen = {}, [], set()
    for h in houses:
        code = (h.get("warehouse_code") or "").strip()
        if not code:
            continue
        nm = h.get("warehouse_desc") or h.get("warehouse_name") or code
        whname[code] = nm
        seen.add(code)
        whs.append({"c": code, "n": nm, "r": h.get("country_code") or h.get("state") or "", "f": 1.0})
    for r in list(orders_raw) + list(inbound_raw) + list(inv_raw):
        c = norm_wh(r.get("warehouse_code"))
        if c and c not in seen:
            seen.add(c)
            whs.append({"c": c, "n": c, "r": "", "f": 1.0})
            whname[c] = c

    cust_n = {}
    for o in orders_raw:
        k = (o.get("company_code") or "").strip() or "未标注"
        cust_n[k] = cust_n.get(k, 0) + 1
    total = max(1, len(orders_raw))
    custs = [{"c": k, "n": k, "w": max(0.3, round(v / total * 12, 2)), "cs": "—", "f": 1.0}
             for k, v in sorted(cust_n.items(), key=lambda kv: -kv[1])]

    ch_n = {}
    for o in orders_raw:
        k = (o.get("shipping_method") or "").strip()
        if k:
            ch_n[k] = ch_n.get(k, 0) + 1
    chs = [{"c": k, "n": k, "m": mode_of(k), "t": 1.0,
            "w": max(0.5, round(v / total * 100, 1))} for k, v in sorted(ch_n.items(), key=lambda kv: -kv[1])]
    return whs, custs, chs, whname


def write_csv(path, rows, drop=()):
    if not rows:
        return
    keys = [k for k in rows[0].keys() if k not in drop]
    with open(path, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=keys, extrasaction="ignore")
        w.writeheader()
        for r in rows:
            w.writerow({k: r.get(k, "") for k in keys})


def embed_html(seed, out_dir):
    # 必须用「不含 seed 的纯净模板」，否则会把上一版的数据再套一层
    src = TEMPLATE
    if not os.path.exists(src):
        sys.exit("缺少模板 %s\n  先执行：python tools/wb.py build" % src)
    html = open(src, encoding="utf-8").read()
    payload = json.dumps(seed, ensure_ascii=False, separators=(",", ":"))
    i = html.find("<script>")
    if i < 0:
        return None
    html = html[:i + 8] + "\nwindow.__SEED__=" + payload + ";\n" + html[i + 8:]
    dst = os.path.join(out_dir, "海外仓工作台_真实数据.html")
    open(dst, "w", encoding="utf-8").write(html)
    return dst


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--probe", action="store_true", help="探测目标环境支持的方法名")
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--orders", action="store_true")
    ap.add_argument("--inbound", action="store_true")
    ap.add_argument("--inventory", action="store_true")
    ap.add_argument("--embed", action="store_true")
    ap.add_argument("--days", type=int, default=30)
    ap.add_argument("--max-pages", type=int, default=200)
    args = ap.parse_args()

    conf = load_conf()
    os.makedirs(OUT, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d_%H%M")

    if args.embed:
        seed = json.load(open(os.path.join(OUT, "seed.json"), encoding="utf-8"))
        print("已生成：", embed_html(seed, OUT))
        return

    accounts = load_accounts(conf)

    if args.probe:
        for acc in accounts:
            print("端点：%s" % acc["endpoint"])
            found = probe(acc, acc["name"])
            if found:
                print("   可用方法：" + json.dumps(found, ensure_ascii=False))
        return

    now = datetime.now()
    f = (now - timedelta(days=args.days)).strftime("%Y-%m-%d 00:00:00")
    t = now.strftime("%Y-%m-%d 23:59:59")

    if args.check:
        for acc in accounts:
            print("—— %s ｜ %s" % (acc["name"], acc["endpoint"]))
            try:
                w = call(acc, acc["services"]["warehouse"], {"pageSize": 20, "page": 1})
                print("   仓库：ask=%s count=%s" % (w.get("ask"), w.get("count")))
                for h in (w.get("data") or [])[:8]:
                    print("      ", h.get("warehouse_code"), h.get("warehouse_desc") or h.get("warehouse_name"))
                o = call(acc, acc["services"]["orders"], {"pageSize": 1, "page": 1, "create_date_from": f, "create_date_to": t})
                a = call(acc, acc["services"]["inbound"], {"pageSize": 20, "page": 1, "create_date_from": f, "create_date_to": t})
                i2 = call(acc, acc["services"]["inventory"], {"pageSize": 1, "page": 1})
                print("   近 %d 天：订单 %s 单 / 入库 %s 单 / 库存 %s 个 SKU" % (args.days, o.get("count"), a.get("count"), i2.get("count")))
                if o.get("data"):
                    codes = {x.get("company_code") for x in (o.get("data") or []) if x.get("company_code")}
                    print("   可见客户代码：%s" % (", ".join(sorted(codes)) or "—"))
            except Exception as ex:
                print("   × 失败：%s" % str(ex)[:160])
            time.sleep(0.3)
        return

    print("账号数：%d" % len(accounts))
    houses, orders_raw, inbound_raw, inv_raw = [], [], [], []
    coverage = []
    for acc in accounts:
        nm = acc["name"]
        print("—— 账号：%s" % nm)
        stat = {"account": nm, "orders": 0, "inbound": 0, "inventory": 0,
                "ok": True, "partial": False, "errors": []}

        def grab(svc_key, params, bucket, label):
            try:
                got = fetch(acc, acc["services"][svc_key], params, args.max_pages, label)
                for o in got:
                    o["__account"] = nm
                stat[svc_key if svc_key in ("orders", "inbound", "inventory") else label] = len(got)
                return got
            except Exception as ex:
                stat["partial"] = True
                stat["errors"].append("%s：%s" % (label, str(ex)[:90]))
                print("  × %s 失败：%s" % (label, str(ex)[:110]))
                return []

        try:
            hs = fetch(acc, acc["services"]["warehouse"], {"pageSize": 50}, 3, "")
            for h in hs:
                if not any(x.get("warehouse_code") == h.get("warehouse_code") for x in houses):
                    houses.append(h)
        except Exception as ex:
            stat["partial"] = True
            stat["errors"].append("仓库：%s" % str(ex)[:80])

        if args.all or args.orders:
            got = grab("orders", {"pageSize": 500, "create_date_from": f, "create_date_to": t}, "orders", "订单")
            stat["orders"] = len(got)
            orders_raw += got
        if args.all or args.inbound:
            got = grab("inbound", {"pageSize": 20, "create_date_from": f, "create_date_to": t}, "inbound", "入库")
            stat["inbound"] = len(got)
            inbound_raw += got
        if args.all or args.inventory:
            got = grab("inventory", {"pageSize": 200}, "inventory", "库存")
            stat["inventory"] = len(got)
            inv_raw += got

        stat["ok"] = not stat["partial"]
        stat["error"] = "；".join(stat["errors"])
        coverage.append(stat)
        time.sleep(0.25)

    whs, custs, chs, whname = build_meta(orders_raw, inbound_raw, inv_raw, houses)
    orders = map_orders(orders_raw, whname, {})
    inbound = map_inbound(inbound_raw, whname)
    inventory = map_inventory(inv_raw, whname)

    if orders:
        write_csv(os.path.join(OUT, "orders_%s.csv" % stamp), orders, drop=("id", "cs"))
    if inbound:
        write_csv(os.path.join(OUT, "inbound_%s.csv" % stamp), inbound, drop=("id", "cs"))
    if inventory:
        write_csv(os.path.join(OUT, "inventory_%s.csv" % stamp), inventory)

    stamps = [o["created"] for o in orders if o.get("created")]
    rng = {"r": "7d"}
    if stamps:
        lo = datetime.fromtimestamp(min(stamps) / 1000)
        hi = datetime.fromtimestamp(max(stamps) / 1000)
        span = (hi - lo).days
        if span > 45 or (datetime.now() - hi).days > 10:
            rng = {"r": "custom", "from": lo.strftime("%Y-%m-%d"), "to": hi.strftime("%Y-%m-%d")}
        elif span > 10:
            rng = {"r": "30d"}

    seed = {
        "asOf": int(datetime.now().replace(hour=0, minute=0, second=0, microsecond=0).timestamp() * 1000),
        "generatedAt": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "range": "%s ~ %s" % (f[:10], t[:10]),
        "range_default": rng,
        "warehouses": whs, "customers": custs, "channels": chs,
        "orders": orders, "inbound": inbound, "inventory": inventory,
        "coverage": coverage,
    }
    json.dump(seed, open(os.path.join(OUT, "seed.json"), "w", encoding="utf-8"), ensure_ascii=False)

    okacc = [c for c in coverage if c["ok"]]
    badacc = [c for c in coverage if not c["ok"]]
    print("\n汇总：订单 %d / 入库 %d / 库存 %d / 仓库 %d / 客户 %d / 渠道 %d" %
          (len(orders), len(inbound), len(inventory), len(whs), len(custs), len(chs)))
    print("覆盖度：%d/%d 个账号成功" % (len(okacc), len(coverage)))
    for c in coverage:
        print("   %-18s 订单%-5d 入库%-4d 库存%-5d %s" %
              (c["account"], c["orders"], c["inbound"], c["inventory"],
               "OK" if c["ok"] else ("失败：" + c["error"])))
    if badacc:
        print("⚠ %d 个账号失败，这部分数据缺失且不会体现在指标里，必须补抓后再用" % len(badacc))
    print("seed.json 已写入 out/")
    p2 = embed_html(seed, OUT)
    if p2:
        print("真实数据版工作台：", p2)


if __name__ == "__main__":
    main()
