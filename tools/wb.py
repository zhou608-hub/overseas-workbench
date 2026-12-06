#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
wb.py —— 海外仓运营分析工作台的统一工程入口

    python tools/wb.py doctor                      环境自检
    python tools/wb.py build                       构建模板产物
    python tools/wb.py build --check               只算指纹，不写文件
    python tools/wb.py verify                      与 baseline 比对，确认改动范围
    python tools/wb.py baseline --yes              确认当前产物为新基准
    python tools/wb.py status                      模块一览与待办
    python tools/wb.py check                       模块边界检查（重复定义 / 无 handler 按钮）
    python tools/wb.py new-module <id> --title ... --layer ... --order ...
    python tools/wb.py session list
    python tools/wb.py session open  <module> --by 姓名
    python tools/wb.py session close <module> --summary "..." --next "..."
    python tools/wb.py session resume <module>     打印接续上下文（跨设备交接用）
"""
import argparse
import hashlib
import io
import json
import os
import platform
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CFG_PATH = os.path.join(ROOT, "workbench.json")

try:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
except Exception:
    pass


# ---------------------------------------------------------------- 基础工具
def load_cfg():
    with io.open(CFG_PATH, encoding="utf-8") as f:
        return json.load(f)


def save_cfg(cfg):
    with io.open(CFG_PATH, "w", encoding="utf-8", newline="\n") as f:
        json.dump(cfg, f, ensure_ascii=False, indent=2)
        f.write("\n")


def read_text(path):
    with io.open(path, encoding="utf-8") as f:
        return f.read()


def write_text(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with io.open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)


def sha(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def module_dir(mid):
    return os.path.join(ROOT, "modules", mid)


def module_files(mid):
    d = os.path.join(module_dir(mid), "src")
    if not os.path.isdir(d):
        return []
    return [os.path.join(d, f) for f in sorted(os.listdir(d)) if os.path.isfile(os.path.join(d, f))]


def ordered_modules(cfg):
    return sorted(cfg["modules"], key=lambda m: (m["order"], m["id"]))


def git(*args):
    try:
        r = subprocess.run(["git"] + list(args), cwd=ROOT, capture_output=True, text=True, timeout=10)
        return r.stdout.strip() if r.returncode == 0 else ""
    except Exception:
        return ""


# ---------------------------------------------------------------- 构建
def build_text(cfg=None):
    cfg = cfg or load_cfg()
    chunks = []
    for m in ordered_modules(cfg):
        files = module_files(m["id"])
        if not files:
            raise SystemExit("模块 %s 没有可构建的文件（modules/%s/src 为空）" % (m["id"], m["id"]))
        for p in files:
            t = read_text(p)
            if not t.endswith("\n"):
                t += "\n"
            chunks.append(t)
    text = "".join(chunks) + cfg["build"]["footer"]
    return text


FUNC_HEAD = re.compile(r"^function\s+([A-Za-z_$][\w$]*)\s*\(")


def fingerprint(text):
    """函数名 + 函数体哈希、顶层 var、data-act 清单。用于判断"改了什么"。"""
    lines = text.split("\n")
    funcs = {}
    dups = []
    i = 0
    while i < len(lines):
        m = FUNC_HEAD.match(lines[i])
        if m:
            name = m.group(1)
            # 单行函数 function f(){ ... } 直接取本行，避免吞掉后续内容
            if "{" in lines[i] and lines[i].rstrip().endswith("}"):
                body = lines[i]
                funcs.setdefault(name, sha(body)[:16])
                i += 1
                continue
            j = i + 1
            while j < len(lines) and lines[j].strip() != "}":
                j += 1
            body = "\n".join(lines[i:j + 1])
            if name in funcs:
                dups.append(name)
            funcs[name] = sha(body)[:16]
            i = j + 1
            continue
        i += 1
    vars_ = re.findall(r"^var\s+([A-Za-z_$][\w$]*)", text, re.M)
    acts = sorted(set(re.findall(r"data-act=[\"']([\w\-]+)", text)))
    handled = sorted(set(
        re.findall(r"act\s*===\s*'([\w\-]+)'", text)
        + re.findall(r"data-act'\)\s*===\s*'([\w\-]+)'", text)
    ))
    return {
        "bytes": len(text.encode("utf-8")),
        "sha256": sha(text),
        "lines": len(lines),
        "functions": funcs,
        "dup_functions": sorted(set(dups)),
        "vars": sorted(vars_),
        "acts": acts,
        "handled_acts": handled,
        "unhandled_acts": sorted(set(acts) - set(handled)),
    }


def cmd_build(args):
    cfg = load_cfg()
    text = build_text(cfg)
    fp = fingerprint(text)
    out = os.path.join(ROOT, cfg["build"]["output"])
    if args.check:
        print("构建校验（未写文件）")
    else:
        write_text(out, text)
        print("已构建 ->", os.path.relpath(out, ROOT))
    print("  字节 %d · 行 %d · sha256 %s…" % (fp["bytes"], fp["lines"], fp["sha256"][:16]))
    print("  函数 %d 个 · 顶层 var %d 个 · 按钮动作 %d 个" % (len(fp["functions"]), len(fp["vars"]), len(fp["acts"])))
    if fp["dup_functions"]:
        print("  [警告] 函数重复定义（后者覆盖前者）:", ", ".join(fp["dup_functions"]))
    if fp["unhandled_acts"]:
        print("  [警告] 有按钮但没有事件处理:", ", ".join(fp["unhandled_acts"]))


def baseline_paths(cfg):
    d = os.path.join(ROOT, cfg["build"]["baselineDir"])
    return d, os.path.join(d, "fingerprint.json")


def cmd_baseline(args):
    cfg = load_cfg()
    text = build_text(cfg)
    fp = fingerprint(text)
    d, p = baseline_paths(cfg)
    if not args.yes:
        print("这会把当前构建结果设为一致性基准，供 verify 比对。")
        print("仅在确认当前产物正确后执行：python tools/wb.py baseline --yes")
        print("当前指纹：sha=%s… 函数=%d" % (fp["sha256"][:16], len(fp["functions"])))
        return
    write_text(p, json.dumps(fp, ensure_ascii=False, indent=1) + "\n")
    write_text(os.path.join(d, "template.sha256"), fp["sha256"] + "\n")
    print("基准已更新 ->", os.path.relpath(p, ROOT))
    print("  请把 baseline/ 一起提交，否则新设备无法校验一致性")


def cmd_verify(args):
    cfg = load_cfg()
    d, p = baseline_paths(cfg)
    if not os.path.exists(p):
        print("还没有基线文件，先执行： python tools/wb.py baseline --yes")
        return 2
    base = json.loads(read_text(p))
    cur = fingerprint(build_text(cfg))
    ok = True

    bf, cf = base["functions"], cur["functions"]
    added = sorted(set(cf) - set(bf))
    removed = sorted(set(bf) - set(cf))
    changed = sorted(k for k in (set(bf) & set(cf)) if bf[k] != cf[k])

    print("一致性校验")
    print("  基准 sha256 %s… / 当前 %s…" % (base["sha256"][:16], cur["sha256"][:16]))
    if not (added or removed or changed) and base["sha256"] == cur["sha256"]:
        print("  ✓ 与基准完全一致（字节级）")
        return 0
    if added:
        ok = False
        print("  + 新增函数 %d: %s" % (len(added), ", ".join(added[:12]) + (" …" if len(added) > 12 else "")))
    if removed:
        ok = False
        print("  - 删除函数 %d: %s" % (len(removed), ", ".join(removed[:12]) + (" …" if len(removed) > 12 else "")))
    if changed:
        ok = False
        print("  ~ 函数体变化 %d: %s" % (len(changed), ", ".join(changed[:12]) + (" …" if len(changed) > 12 else "")))
    if ok:
        print("  ✓ 函数集合与函数体一致（仅空白/顺序差异）")
    else:
        print("  以上差异如果都在本次模块改动范围内，属正常；跑 baseline --yes 建立新基准。")
    # 归属提示
    if changed or added or removed:
        owners = function_owners(cfg)
        touched = {}
        for n in set(added) | set(changed) | set(removed):
            for mid in owners.get(n, []):
                touched.setdefault(mid, set()).add(n)
        for mid, names in sorted(touched.items()):
            print("     影响模块 %-16s %s" % (mid, ", ".join(sorted(names)[:8])))
            if len(names) > 8:
                print("        …共 %d 个函数" % len(names))
    return 0 if ok or args.allow else 1


def function_owners(cfg):
    owners = {}
    for m in cfg["modules"]:
        for p in module_files(m["id"]):
            for line in read_text(p).split("\n"):
                mm = FUNC_HEAD.match(line)
                if mm:
                    owners.setdefault(mm.group(1), []).append(m["id"])
    return owners


# ---------------------------------------------------------------- 自检
def cmd_doctor(args):
    cfg = load_cfg()
    print("环境自检")
    print("  项目      %s（%s）" % (cfg["displayName"], cfg["project"]))
    print("  根目录    %s" % ROOT)
    print("  Python    %s" % platform.python_version())
    print("  系统      %s %s" % (platform.system(), platform.release()))

    ok = True
    # 编码与换行
    if cfg.get("encoding") != "utf-8":
        print("  [错误] workbench.json 的 encoding 必须是 utf-8")
        ok = False
    # 模块完整性
    total = 0
    for m in ordered_modules(cfg):
        files = module_files(m["id"])
        if not files:
            print("  [错误] 模块 %s 缺少 src 文件" % m["id"])
            ok = False
        for f in files:
            raw = io.open(f, "rb").read()
            if b"\r\n" in raw:
                print("  [错误] %s 含 CRLF 换行，会破坏跨设备一致性" % os.path.relpath(f, ROOT))
                ok = False
            if raw[:3] == b"\xef\xbb\xbf":
                print("  [错误] %s 含 BOM" % os.path.relpath(f, ROOT))
                ok = False
            try:
                raw.decode("utf-8")
            except UnicodeDecodeError:
                print("  [错误] %s 不是 UTF-8" % os.path.relpath(f, ROOT))
                ok = False
        total += len(files)
    print("  模块      %d 个 / 源文件 %d 个" % (len(cfg["modules"]), total))

    # 依赖闭包
    ids = {m["id"] for m in cfg["modules"]}
    for m in cfg["modules"]:
        for d in m.get("depends", []):
            if d != "*" and d not in ids:
                print("  [错误] %s 依赖了不存在的模块 %s" % (m["id"], d))
                ok = False

    # 数据源凭证
    cfgdata = cfg.get("dataPipeline", {}).get("config")
    if cfgdata and os.path.exists(os.path.join(ROOT, cfgdata)):
        print("  数据源    凭据文件存在（%s）" % cfgdata)
    else:
        print("  数据源    未配置凭据（只能在已有 seed 数据上工作）")

    if args.verbose:
        print("  基线      %s" % ("已存在" if os.path.exists(baseline_paths(cfg)[1]) else "缺失"))
        print("  git       %s" % (git("rev-parse", "--short", "HEAD") or "未初始化"))

    print("  结论      %s" % ("可以构建" if ok else "有问题，先按上面的错误修"))
    return 0 if ok else 1


# ---------------------------------------------------------------- 状态
def cmd_status(args):
    cfg = load_cfg()
    fp = fingerprint(build_text(cfg))
    owners = function_owners(cfg)
    sess_cfg = cfg["session"]
    print("%-20s %-8s %5s %7s %7s  %s" % ("模块", "层", "文件", "行数", "函数", "最近会话"))
    print("-" * 88)
    for m in ordered_modules(cfg):
        files = module_files(m["id"])
        lines = sum(read_text(f).count("\n") for f in files)
        nf = sum(1 for n, o in owners.items() if m["id"] in o)
        sdir = os.path.join(ROOT, sess_cfg["dir"], m["id"])
        last = ""
        if os.path.isdir(sdir):
            ss = sorted(os.listdir(sdir))
            if ss:
                last = ss[-1].replace(".md", "")
        print("%-20s %-8s %5d %7d %7d  %s" % (m["id"], m.get("layer", ""), len(files), lines, nf, last))
    print("-" * 88)
    print("合计 源文件 %d · 模板字节 %d · sha %s…" %
          (sum(len(module_files(m["id"])) for m in cfg["modules"]), fp["bytes"], fp["sha256"][:12]))
    if fp["dup_functions"]:
        print("[警告] 重复函数:", ", ".join(fp["dup_functions"]))
    if fp["unhandled_acts"]:
        print("[警告] 未接事件的按钮:", ", ".join(fp["unhandled_acts"]))


# ---------------------------------------------------------------- 边界检查
def cmd_check(args):
    cfg = load_cfg()
    owners = function_owners(cfg)
    problems = 0

    print("模块边界检查")
    dup = {n: o for n, o in owners.items() if len(o) > 1}
    if dup:
        problems += 1
        print("\n[错误] 同一函数在多个模块定义，构建时后者会静默覆盖前者：")
        for n, o in sorted(dup.items()):
            print("   %-28s %s" % (n, " / ".join(o)))

    fp = fingerprint(build_text(cfg))
    seen = {}
    for v in fp["vars"]:
        seen[v] = seen.get(v, 0) + 1
    vdup = [k for k, c in seen.items() if c > 1]
    if vdup:
        problems += 1
        print("\n[错误] 顶层 var 重复声明：", ", ".join(sorted(vdup)))

    if fp["unhandled_acts"]:
        problems += 1
        print("\n[警告] 这些按钮存在但没有绑定处理逻辑（点了会没反应）：")
        print("   ", ", ".join(fp["unhandled_acts"]))
        print("    处理位置：modules/95-runtime/src/*_events.js")

    # 跨模块直接引用（仅提示，依赖允许）
    if args.verbose:
        print("\n跨模块函数引用（信息，不是错误）：")
        for m in ordered_modules(cfg):
            calls = set()
            for p in module_files(m["id"]):
                calls |= set(re.findall(r"\b([a-zA-Z_$][\w$]*)\s*\(", read_text(p)))
            own = {n for n, o in owners.items() if m["id"] in o}
            ext = sorted(c for c in calls if c in owners and c not in own)
            if ext:
                print("   %-16s -> %s" % (m["id"], ", ".join(ext[:10]) + (" …" if len(ext) > 10 else "")))

    print("\n结论：%s" % ("未发现问题" if problems == 0 else "有 %d 类问题需处理" % problems))
    return 0 if problems == 0 else 1


# ---------------------------------------------------------------- 新模块
MODULE_TPL = """# {title}

- 模块 ID：`{mid}`
- 层：`{layer}`
- 负责人：{owner}
- 创建时间：{now}

## 边界

本模块只负责：{title}

**本模块拥有的文件**（改这里不影响其他模块）

```
{files}
```

**不从这里改**：别人模块的文件、`workbench.json` 的构建顺序、`95-runtime` 的事件路由。

## 依赖

{dep}

## 状态

- [ ] 功能确定
- [ ] 实现完成
- [ ] 自测通过
- [ ] 已更新 `DECISIONS.md`

## 下一步

1.
"""

DECISIONS_TPL = """# 设计决策 · {title}

> 只追加，不删改历史条目。每条写：背景 / 决定 / 代价 / 被否方案。

## D001 {now} 模块创建

- **背景**：新增模块 `{mid}`。
- **决定**：独立目录 + 独立会话记录，构建顺序由 `workbench.json` 的 `order` 控制。
- **代价**：多一个目录层级。
- **被否**：直接加进已有模块文件（会让两个模块的改动互相冲突）。
- **影响文件**：`modules/{mid}/src/`
"""


def cmd_new_module(args):
    cfg = load_cfg()
    mid = args.id
    if any(m["id"] == mid for m in cfg["modules"]):
        raise SystemExit("模块已存在：%s" % mid)
    layer = args.layer
    order = args.order
    if order is None:
        order = max(m["order"] for m in cfg["modules"]) if layer != "runtime" else 999

    d = module_dir(mid)
    os.makedirs(os.path.join(d, "src"), exist_ok=True)
    write_text(os.path.join(d, "src", "010_main.js"),
               "/* ---------- %s ---------- */\n" % args.title)
    files = "modules/%s/src/\n  └ 010_main.js" % mid
    now = today()
    write_text(os.path.join(d, cfg["session"]["currentFile"]),
               MODULE_TPL.format(title=args.title, mid=mid, layer=layer, owner=args.owner or "待定",
                                 now=now, files=files,
                                 dep="\n".join("- `%s`" % x for x in args.depends) or "- 无"))
    write_text(os.path.join(d, cfg["session"]["decisionsFile"]),
               DECISIONS_TPL.format(title=args.title, mid=mid, now=now))

    cfg["modules"].append({
        "id": mid, "order": order, "layer": layer, "title": args.title,
        "depends": args.depends or [],
    })
    cfg["modules"] = sorted(cfg["modules"], key=lambda m: (m["order"], m["id"]))
    save_cfg(cfg)

    print("已创建模块 %s（order=%d, layer=%s）" % (mid, order, layer))
    print("  源码   modules/%s/src/010_main.js" % mid)
    print("  会话   modules/%s/SESSION.md" % mid)
    print("  决策   modules/%s/DECISIONS.md" % mid)
    print("\n下一步：")
    print("  1) 在 src/ 里写代码（文件名前缀决定同模块内顺序）")
    print("  2) 如果是新页面，在 95-runtime 的 TABS 和 RENDERERS 里挂上入口")
    print("  3) python tools/wb.py build && python tools/wb.py check")
    print("  4) python tools/wb.py session open %s --by 你的名字" % mid)


# ---------------------------------------------------------------- 会话
def today():
    import datetime
    return datetime.datetime.now().strftime("%Y-%m-%d %H:%M")


def device_info():
    p = os.path.join(ROOT, "device.json")
    if os.path.exists(p):
        return json.loads(read_text(p))
    name = platform.node() or "unknown"
    import uuid
    info = {"id": uuid.uuid4().hex[:8], "name": name, "os": platform.system()}
    write_text(p, json.dumps(info, ensure_ascii=False, indent=1) + "\n")
    return info


def sess_dir(cfg, mid):
    return os.path.join(ROOT, cfg["session"]["dir"], mid)


def cmd_session(args):
    cfg = load_cfg()
    ids = {m["id"] for m in cfg["modules"]}
    if args.action == "list":
        base = os.path.join(ROOT, cfg["session"]["dir"])
        if not os.path.isdir(base):
            print("还没有任何会话记录")
            return 0
        print("%-20s %s" % ("模块", "会话文件（新→旧）"))
        for mid in sorted(os.listdir(base)):
            d = os.path.join(base, mid)
            if os.path.isdir(d):
                ss = sorted(os.listdir(d), reverse=True)
                print("%-20s %s" % (mid, ", ".join(ss[:3]) + (" …共%d" % len(ss) if len(ss) > 3 else "")))
        return 0

    mid = args.module
    if mid not in ids:
        raise SystemExit("没有这个模块：%s（用 wb.py status 看清单）" % mid)
    d = sess_dir(cfg, mid)
    dev = device_info()

    if args.action == "open":
        os.makedirs(d, exist_ok=True)
        import datetime
        ts = datetime.datetime.now().strftime("%Y%m%d-%H%M")
        p = os.path.join(d, "%s.md" % ts)
        n = 1
        while os.path.exists(p):
            n += 1
            p = os.path.join(d, "%s-%d.md" % (ts, n))
        text = (
            "# 会话 %s · %s\n\n"
            "- 模块：`%s`\n- 开始：%s\n- 操作人：%s\n- 设备：%s（%s）\n- 基线提交：%s\n\n"
            "## 本次目标\n\n1.\n\n## 改动范围（只允许本模块 src/ 与本文档）\n\n```\n\n```\n\n"
            "## 过程记录\n\n- \n\n## 结论与遗留\n\n- \n"
        ) % (ts, mid, mid, today(), args.by or dev.get("name"), dev.get("name"), dev.get("os"),
             git("rev-parse", "--short", "HEAD") or "未提交")
        write_text(p, text)
        print("已开启会话：", os.path.relpath(p, ROOT))
        print("  把这次要改的文件写进「改动范围」，收工前执行：")
        print("  python tools/wb.py session close %s --summary \"做了什么\" --next \"下次接着做什么\"" % mid)
        return 0

    if args.action == "close":
        ss = sorted(os.listdir(d)) if os.path.isdir(d) else []
        if not ss:
            raise SystemExit("还没有会话，先 session open %s" % mid)
        p = os.path.join(d, ss[-1])
        t = read_text(p)
        t += "\n## 收尾（%s）\n\n- 摘要：%s\n- 下一步：%s\n- 操作人：%s / %s\n- 提交：%s\n" % (
            today(), args.summary or "（未填）", args.next or "（未填）",
            args.by or dev.get("name"), dev.get("name"), git("rev-parse", "--short", "HEAD") or "未提交")
        write_text(p, t)

        # 同步 SESSION.md 的当前状态
        sp = os.path.join(module_dir(mid), cfg["session"]["currentFile"])
        if os.path.exists(sp):
            st = read_text(sp)
            block = "\n## 最近一次会话（%s）\n\n- 摘要：%s\n- 下一步：%s\n- 记录：`%s`\n" % (
                today(), args.summary or "（未填）", args.next or "（未填）",
                os.path.relpath(p, ROOT))
            if "## 最近一次会话" in st:
                st = st.split("## 最近一次会话")[0].rstrip("\n") + "\n" + block
            else:
                st = st.rstrip("\n") + "\n" + block
            write_text(sp, st)
        print("会话已收尾：", os.path.relpath(p, ROOT))
        print("  记得把 SESSION.md 一起提交，新设备靠它接续")
        return 0

    if args.action == "resume":
        # 打印接续上下文
        m = next(x for x in cfg["modules"] if x["id"] == mid)
        print("=" * 78)
        print("接续上下文 · %s（%s）" % (m["title"], mid))
        print("=" * 78)
        print("层 %s · 顺序 %s · 依赖 %s" % (m.get("layer"), m.get("order"), ", ".join(m.get("depends") or ["无"])))
        print("\n-- 本模块文件 --")
        for f in module_files(mid):
            print("  %-58s %6d B" % (os.path.relpath(f, ROOT), os.path.getsize(f)))
        for name in (cfg["session"]["currentFile"], cfg["session"]["decisionsFile"]):
            p = os.path.join(module_dir(mid), name)
            if os.path.exists(p):
                print("\n-- %s --" % name)
                print(read_text(p).strip())
        ss = sorted(os.listdir(d)) if os.path.isdir(d) else []
        if ss:
            print("\n-- 最近会话摘要（最多 3 条） --")
            for f in reversed(ss[-3:]):
                t = read_text(os.path.join(d, f))
                head = [l for l in t.split("\n") if l.startswith(("# 会话", "- 摘要", "- 下一步"))][:3]
                print("  %s" % os.path.join(cfg["session"]["dir"], mid, f))
                for h in head:
                    print("    " + h.lstrip("# ").strip())
        log = git("log", "--oneline", "-5", "--", "modules/%s" % mid)
        if log:
            print("\n-- 本模块最近提交 --")
            for l in log.split("\n"):
                print("  " + l)
        print("\n-- 接续做法 --")
        print("  1) python tools/wb.py doctor && python tools/wb.py build --check")
        print("  2) python tools/wb.py session open %s --by 你的名字" % mid)
        print("  3) 只改上面列出的文件；改完 build + check + verify")
        print("=" * 78)
        return 0

    raise SystemExit("未知 action")


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(prog="wb", description="海外仓运营分析工作台工程工具")
    sub = ap.add_subparsers(dest="cmd")

    p = sub.add_parser("doctor", help="环境与一致性自检")
    p.add_argument("--verbose", action="store_true")
    p.set_defaults(func=cmd_doctor)

    p = sub.add_parser("build", help="构建模板产物")
    p.add_argument("--check", action="store_true", help="只计算指纹，不写文件")
    p.set_defaults(func=cmd_build)

    p = sub.add_parser("baseline", help="建立/更新一致性基准")
    p.add_argument("--yes", action="store_true")
    p.set_defaults(func=cmd_baseline)

    p = sub.add_parser("verify", help="与基准比对改动范围")
    p.add_argument("--allow", action="store_true", help="有差异也返回 0（CI 用）")
    p.set_defaults(func=cmd_verify)

    p = sub.add_parser("status", help="模块一览")
    p.set_defaults(func=cmd_status)

    p = sub.add_parser("check", help="模块边界检查")
    p.add_argument("--verbose", action="store_true")
    p.set_defaults(func=cmd_check)

    p = sub.add_parser("new-module", help="新增模块")
    p.add_argument("id")
    p.add_argument("--title", required=True)
    p.add_argument("--layer", default="feature", choices=["shell", "core", "ui", "feature", "runtime"])
    p.add_argument("--order", type=int, default=None)
    p.add_argument("--owner", default="")
    p.add_argument("--depends", nargs="*", default=[])
    p.set_defaults(func=cmd_new_module)

    p = sub.add_parser("session", help="模块会话管理")
    p.add_argument("action", choices=["list", "open", "close", "resume"])
    p.add_argument("module", nargs="?")
    p.add_argument("--by", default="")
    p.add_argument("--summary", default="")
    p.add_argument("--next", default="")
    p.set_defaults(func=cmd_session)

    args = ap.parse_args()
    if not args.cmd:
        ap.print_help()
        return 0
    return args.func(args) or 0


if __name__ == "__main__":
    sys.exit(main())
