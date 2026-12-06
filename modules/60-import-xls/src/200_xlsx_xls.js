/* ============================================================
   XLSX / XLS 纯前端解析（不依赖任何外部库 / CDN）
   - XLSX：ZIP(central directory) + raw inflate + OOXML
   - XLS ：CFB(OLE2 复合文档) + BIFF8
   对外：window.XLREAD.openFile(file) -> {fmt, sheets:[{name, rows}]}
   ============================================================ */
(function(){
'use strict';

/* ---------- 1. raw inflate（RFC1951） ---------- */
var LBASE=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
var LEXT =[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
var DBASE=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
var DEXT =[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];

function inflateRaw(src, start, len){
  var pos = start, end = start + len;
  var bitbuf = 0, bitcnt = 0;
  var out = new Uint8Array(Math.max(1024, len * 4)), outLen = 0;

  function grow(n){
    if (outLen + n <= out.length) return;
    var cap = out.length;
    while (cap < outLen + n) cap *= 2;
    var nx = new Uint8Array(cap); nx.set(out.subarray(0, outLen)); out = nx;
  }
  function need(n){
    while (bitcnt < n){
      if (pos >= end) throw new Error('压缩数据不完整');
      bitbuf |= src[pos++] << bitcnt;
      bitcnt += 8;
    }
  }
  function bits(n){
    if (!n) return 0;
    need(n);
    var v = bitbuf & ((1 << n) - 1);
    bitbuf >>>= n; bitcnt -= n;
    return v;
  }
  function align(){
    pos -= (bitcnt >> 3);
    bitbuf = 0; bitcnt = 0;
  }
  function build(lengths, n){
    var counts = new Uint16Array(16), syms = new Uint16Array(n), offs = new Uint16Array(16), i;
    for (i = 0; i < n; i++) counts[lengths[i]]++;
    counts[0] = 0;
    for (i = 1; i < 16; i++) offs[i] = offs[i-1] + counts[i-1];
    for (i = 0; i < n; i++) if (lengths[i]) syms[offs[lengths[i]]++] = i;
    return { counts:counts, syms:syms };
  }
  function decode(h){
    var code = 0, first = 0, index = 0;
    for (var l = 1; l <= 15; l++){
      code |= bits(1);
      var c = h.counts[l];
      if (code - first < c) return h.syms[index + (code - first)];
      index += c;
      first = (first + c) << 1;
      code <<= 1;
    }
    throw new Error('Huffman 编码非法');
  }

  // 固定 Huffman 表
  var flit = new Uint8Array(288), fdist = new Uint8Array(30), i;
  for (i = 0; i < 144; i++) flit[i] = 8;
  for (; i < 256; i++) flit[i] = 9;
  for (; i < 280; i++) flit[i] = 7;
  for (; i < 288; i++) flit[i] = 8;
  for (i = 0; i < 30; i++) fdist[i] = 5;
  var FIXLIT = build(flit, 288), FIXDIST = build(fdist, 30);
  var CLORDER = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];

  var last = 0;
  while (!last){
    last = bits(1);
    var type = bits(2);
    if (type === 0){
      align();
      if (pos + 4 > end) throw new Error('压缩块不完整');
      var n = src[pos] | (src[pos+1] << 8); pos += 4;
      if (pos + n > end) throw new Error('压缩块长度越界');
      grow(n);
      out.set(src.subarray(pos, pos + n), outLen);
      outLen += n; pos += n;
      continue;
    }
    var lit, dist, nlit, ndist;
    if (type === 1){ lit = FIXLIT; dist = FIXDIST; }
    else if (type === 2){
      nlit = bits(5) + 257; ndist = bits(5) + 1;
      var nclen = bits(4) + 4;
      var clen = new Uint8Array(19), k;
      for (k = 0; k < nclen; k++) clen[CLORDER[k]] = bits(3);
      var ch = build(clen, 19);
      var lens = new Uint8Array(nlit + ndist);
      for (k = 0; k < nlit + ndist; ){
        var sym = decode(ch);
        if (sym < 16) lens[k++] = sym;
        else if (sym === 16){
          if (!k) throw new Error('重复码无前置长度');
          var r = 3 + bits(2), prev = lens[k-1];
          while (r-- && k < lens.length) lens[k++] = prev;
        } else if (sym === 17){
          var r2 = 3 + bits(3);
          while (r2-- && k < lens.length) lens[k++] = 0;
        } else {
          var r3 = 11 + bits(7);
          while (r3-- && k < lens.length) lens[k++] = 0;
        }
      }
      lit = build(lens.subarray(0, nlit), nlit);
      dist = build(lens.subarray(nlit), ndist);
    } else throw new Error('压缩块类型非法');

    for (;;){
      var s = decode(lit);
      if (s < 256){ grow(1); out[outLen++] = s; continue; }
      if (s === 256) break;
      s -= 257;
      if (s >= 29) throw new Error('长度码非法');
      var length = LBASE[s] + bits(LEXT[s]);
      var ds = decode(dist);
      if (ds >= 30) throw new Error('距离码非法');
      var d = DBASE[ds] + bits(DEXT[ds]);
      if (d > outLen) throw new Error('距离越界');
      grow(length);
      for (var j = 0; j < length; j++, outLen++) out[outLen] = out[outLen - d];
    }
  }
  return out.subarray(0, outLen);
}

/* ---------- 2. ZIP ---------- */
function utf8(u8){
  try { return new TextDecoder('utf-8').decode(u8); }
  catch (e) { var s = ''; for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return s; }
}
function unzip(buf){
  var dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  var eocd = -1, min = Math.max(0, buf.length - 65558);
  for (var i = buf.length - 22; i >= min; i--){
    if (buf[i] === 0x50 && buf[i+1] === 0x4b && buf[i+2] === 0x05 && buf[i+3] === 0x06){ eocd = i; break; }
  }
  if (eocd < 0) throw new Error('不是有效的 xlsx（ZIP 结构未找到）');
  var count = dv.getUint16(eocd + 10, true);
  var p = dv.getUint32(eocd + 16, true);
  var files = {};
  for (var k = 0; k < count; k++){
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    var method = dv.getUint16(p + 10, true);
    var csize = dv.getUint32(p + 20, true);
    var nameLen = dv.getUint16(p + 28, true);
    var extraLen = dv.getUint16(p + 30, true);
    var commLen = dv.getUint16(p + 32, true);
    var lho = dv.getUint32(p + 42, true);
    var name = utf8(buf.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commLen;
    var ln = dv.getUint16(lho + 26, true), le = dv.getUint16(lho + 28, true);
    var dataOff = lho + 30 + ln + le;
    if (method === 0) files[name] = buf.subarray(dataOff, dataOff + csize);
    else if (method === 8) files[name] = inflateRaw(buf, dataOff, csize);
    else throw new Error('不支持的压缩方式：' + method);
  }
  return files;
}

/* ---------- 3. XML 小工具 ---------- */
function xml(text){
  var doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('XML 解析失败');
  return doc;
}
function tags(root, name){
  var a = root.getElementsByTagName(name);
  if (a.length) return a;
  return root.getElementsByTagNameNS('*', name);
}
function attr(el, name){
  var v = el.getAttribute(name);
  if (v != null) return v;
  var ps = el.attributes || [];
  for (var i = 0; i < ps.length; i++){
    if (ps[i].localName === name || ps[i].name.split(':').pop() === name) return ps[i].value;
  }
  return null;
}
function dec(u8){ return utf8(u8); }

/* ---------- 4. 日期序列 ---------- */
function serialToStr(v, base){
  if (!isFinite(v)) return String(v);
  var days = v - (base ? 24107 : 25569);
  if (days < 0 || days > 2958465) return String(v);
  var ms = Math.round(days * 86400000);
  var d = new Date(ms);
  var y = d.getUTCFullYear(), mo = d.getUTCMonth() + 1, dd = d.getUTCDate();
  var h = d.getUTCHours(), mi = d.getUTCMinutes(), se = d.getUTCSeconds();
  function z(n){ return n < 10 ? '0' + n : '' + n; }
  var date = y + '-' + z(mo) + '-' + z(dd);
  if (!h && !mi && !se) return date;
  return date + ' ' + z(h) + ':' + z(mi) + ':' + z(se);
}
var BUILTIN_DATE = {14:1,15:1,16:1,17:1,18:1,19:1,20:1,21:1,22:1,27:1,28:1,29:1,30:1,31:1,32:1,33:1,34:1,35:1,36:1,45:1,46:1,47:1,50:1,51:1,52:1,53:1,54:1,55:1,56:1,57:1,58:1};
function isDateFmt(id, custom){
  if (BUILTIN_DATE[id]) return true;
  var f = custom && custom[id];
  if (!f) return false;
  var t = String(f).replace(/\[[^\]]*\]/g, '').replace(/"[^"]*"/g, '').replace(/\\./g, '');
  if (!/[ymdhs]/i.test(t)) return false;
  if (/^[#0.,%\s]+$/.test(t)) return false;
  return true;
}

/* ---------- 5. XLSX ---------- */
function readXlsx(buf){
  var files = unzip(buf);
  function get(name){
    var f = files[name];
    if (f) return f;
    var keys = Object.keys(files), low = name.toLowerCase();
    for (var i = 0; i < keys.length; i++) if (keys[i].toLowerCase() === low) return files[keys[i]];
    return null;
  }
  var wbFile = get('xl/workbook.xml');
  if (!wbFile) throw new Error('缺少 xl/workbook.xml');
  var wb = xml(dec(wbFile));
  var date1904 = false;
  var pr = tags(wb, 'workbookPr');
  if (pr.length) date1904 = attr(pr[0], 'date1904') === '1' || attr(pr[0], 'date1904') === 'true';

  var rels = {};
  var relFile = get('xl/_rels/workbook.xml.rels');
  if (relFile){
    var rd = xml(dec(relFile));
    Array.prototype.forEach.call(tags(rd, 'Relationship'), function(r){
      rels[attr(r, 'Id')] = attr(r, 'Target') || '';
    });
  }
  function resolve(target){
    var t = String(target || '').replace(/^\//, '');
    if (!t) return '';
    if (t.indexOf('xl/') === 0) return t;
    return 'xl/' + t;
  }

  // 共享字符串
  var sst = [];
  var ssFile = get('xl/sharedStrings.xml');
  if (ssFile){
    var sd = xml(dec(ssFile));
    Array.prototype.forEach.call(tags(sd, 'si'), function(si){
      var ts = tags(si, 't'), s = '';
      for (var i = 0; i < ts.length; i++) s += ts[i].textContent || '';
      sst.push(s);
    });
  }

  // 样式 → 是否日期
  var xfFmt = [], custom = {}, sheetFmt = null;
  var stFile = get('xl/styles.xml');
  if (stFile){
    var st = xml(dec(stFile));
    Array.prototype.forEach.call(tags(st, 'numFmt'), function(nf){
      custom[Number(attr(nf, 'numFmtId'))] = attr(nf, 'formatCode') || '';
    });
    var cx = tags(st, 'cellXfs');
    if (cx.length){
      Array.prototype.forEach.call(tags(cx[0], 'xf'), function(x){
        xfFmt.push(Number(attr(x, 'numFmtId') || 0));
      });
    }
  }

  var sheets = [], seen = {};
  Array.prototype.forEach.call(tags(wb, 'sheet'), function(sh){
    var nm = attr(sh, 'name') || ('Sheet' + (sheets.length + 1));
    var rid = attr(sh, 'id');
    var path = resolve(rels[rid] || '');
    if (nm in seen) nm = nm + '(' + (++seen[nm]) + ')'; else seen[nm] = 1;
    if (!path || !get(path)) return;
    sheets.push({ name:nm, path:path, rows:[] });
  });
  if (!sheets.length){
    // 兜底：按文件名顺序找 worksheet
    Object.keys(files).filter(function(n){ return /^xl\/worksheets\/sheet\d+\.xml$/i.test(n); })
      .sort().forEach(function(n, i){ sheets.push({ name:'Sheet' + (i + 1), path:n, rows:[] }); });
  }

  function colOf(ref){
    var m = /^([A-Z]+)/i.exec(ref || '');
    if (!m) return -1;
    var s = m[1].toUpperCase(), n = 0;
    for (var i = 0; i < s.length; i++) n = n * 26 + (s.charCodeAt(i) - 64);
    return n - 1;
  }

  sheets.forEach(function(sh){
    var doc = xml(dec(get(sh.path)));
    var rowsEl = tags(doc, 'row');
    var out = [], maxCol = 0;
    for (var r = 0; r < rowsEl.length; r++){
      var rowEl = rowsEl[r];
      var cells = tags(rowEl, 'c');
      var arr = [];
      var any = false;
      for (var c = 0; c < cells.length; c++){
        var cell = cells[c];
        var ref = attr(cell, 'r') || '';
        var ci = colOf(ref);
        if (ci < 0) ci = arr.length;
        var t = attr(cell, 't') || 'n';
        var sidx = Number(attr(cell, 's') || -1);
        var vEls = tags(cell, 'v');
        var raw = vEls.length ? (vEls[0].textContent || '') : '';
        var val = null;
        if (t === 's'){ val = sst[Number(raw)]; if (val === undefined) val = ''; }
        else if (t === 'inlineStr'){
          var isEls = tags(cell, 'is');
          if (isEls.length){
            var ts = tags(isEls[0], 't'), s = '';
            for (var q = 0; q < ts.length; q++) s += ts[q].textContent || '';
            val = s;
          } else val = '';
        }
        else if (t === 'str'){ val = raw; }
        else if (t === 'b'){ val = raw === '1'; }
        else if (t === 'e'){ val = null; }
        else if (t === 'd'){ val = raw; }
        else if (raw !== ''){
          var n = Number(raw);
          if (!isNaN(n) && sidx >= 0 && isDateFmt(xfFmt[sidx], custom)) val = serialToStr(n, date1904);
          else if (!isNaN(n)) val = n;
          else val = raw;
        }
        if (val !== null && val !== '') any = true;
        while (arr.length < ci) arr.push(null);
        arr[ci] = val;
      }
      if (arr.length > maxCol) maxCol = arr.length;
      out.push(any ? arr : null);
    }
    // 去掉纯空行（保留索引，避免错位）→ 只保留非空
    sh.rows = out.filter(function(x){ return x && x.some(function(v){ return v !== null && v !== ''; }); })
      .map(function(x){ while (x.length < maxCol) x.push(null); return x; });
  });
  return { fmt:'xlsx', sheets: sheets.map(function(s){ return { name:s.name, rows:s.rows }; }) };
}

/* ---------- 6. XLS (CFB + BIFF8) ---------- */
function readXls(buf){
  var dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (dv.getUint32(0, true) !== 0xE011CFD0 || dv.getUint32(4, true) !== 0xE11AB1A1)
    throw new Error('不是有效的 xls（OLE2 头未找到）');

  var ssz = 1 << dv.getUint16(30, true);
  var mssz = 1 << dv.getUint16(32, true);
  var dirStart = dv.getUint32(48, true);
  var cutoff = dv.getUint32(56, true);
  var miniFatStart = dv.getUint32(60, true);
  var difatStart = dv.getUint32(68, true);

  function off(s){ return (s + 1) * ssz; }
  var fat = [], i, j;
  var fatSecs = [];
  for (i = 0; i < 109; i++){
    var s0 = dv.getUint32(76 + i * 4, true);
    if (s0 < 0xFFFFFFFA) fatSecs.push(s0);
  }
  var s = difatStart, guard = 0;
  while (s < 0xFFFFFFFA && guard++ < 100000){
    var base = off(s), slots = (ssz / 4) - 1;
    for (j = 0; j < slots; j++){
      var v = dv.getUint32(base + j * 4, true);
      if (v < 0xFFFFFFFA) fatSecs.push(v);
    }
    s = dv.getUint32(base + slots * 4, true);
  }
  fatSecs.forEach(function(fs){
    var b = off(fs);
    for (var k = 0; k < ssz / 4; k++) fat.push(dv.getUint32(b + k * 4, true));
  });
  function chain(start){
    var out = [], s2 = start, g = 0;
    while (s2 < 0xFFFFFFFA && g++ < 300000){ out.push(s2); s2 = fat[s2]; }
    return out;
  }
  function readChain(start, size){
    var secs = chain(start), parts = [], total = 0;
    for (var k = 0; k < secs.length; k++){
      parts.push(buf.subarray(off(secs[k]), off(secs[k]) + ssz));
      total += ssz;
      if (size && total >= size) break;
    }
    var out = new Uint8Array(total), p = 0;
    parts.forEach(function(x){ out.set(x, p); p += x.length; });
    return size ? out.subarray(0, Math.min(size, out.length)) : out;
  }

  var dir = readChain(dirStart, 0);
  var entries = {};
  var rootStart = 0, rootSize = 0;
  for (var d = 0; d + 128 <= dir.length; d += 128){
    var nameLen = dv.getUint16(dir.byteOffset ? 0 : 0, true); // placeholder
    nameLen = dir[d + 64] | (dir[d + 65] << 8);
    if (!nameLen) continue;
    var type = dir[d + 66];
    var name = '';
    for (var c = 0; c < nameLen - 2; c += 2){
      var code = dir[d + c] | (dir[d + c + 1] << 8);
      if (!code) break;
      name += String.fromCharCode(code);
    }
    var start = dir[d + 116] | (dir[d + 117] << 8) | (dir[d + 118] << 16) | (dir[d + 119] << 24);
    var size = (dir[d + 120] | (dir[d + 121] << 8) | (dir[d + 122] << 16) | (dir[d + 123] << 24)) >>> 0;
    if (type === 5){ rootStart = start; rootSize = size; }
    else if (type === 2 && name) entries[name] = { start:start, size:size };
  }
  if (!entries.Workbook && !entries.Book) throw new Error('xls 中未找到 Workbook 流');
  var target = entries.Workbook || entries.Book;
  var stream;
  if (target.size >= cutoff){
    stream = readChain(target.start, target.size);
  } else {
    var rootData = readChain(rootStart, rootSize);
    var miniFat = [];
    (function(){
      var secs = chain(miniFatStart);
      secs.forEach(function(sc){
        var b = off(sc);
        for (var k = 0; k < ssz / 4; k++) miniFat.push(dv.getUint32(b + k * 4, true));
      });
    })();
    var ms = [], s3 = target.start, g2 = 0;
    while (s3 < 0xFFFFFFFA && g2++ < 400000){
      ms.push(rootData.subarray(s3 * mssz, s3 * mssz + mssz));
      s3 = miniFat[s3];
    }
    var buf2 = new Uint8Array(ms.length * mssz), pp = 0;
    ms.forEach(function(x){ buf2.set(x, pp); pp += x.length; });
    stream = buf2.subarray(0, Math.min(target.size, buf2.length));
  }

  /* --- BIFF --- */
  function b16(p){ return stream[p] | (stream[p + 1] << 8); }
  function b32(p){ return (stream[p] | (stream[p+1] << 8) | (stream[p+2] << 16) | (stream[p+3] << 24)) >>> 0; }
  function f64(p){
    var dv2 = new DataView(stream.buffer, stream.byteOffset + p, 8);
    return dv2.getFloat64(0, true);
  }
  function rkVal(rk){
    var cents = rk & 1, isInt = rk & 2, d2;
    if (isInt) d2 = rk >> 2;
    else {
      var ab = new ArrayBuffer(8), dv3 = new DataView(ab);
      dv3.setUint32(4, rk & 0xFFFFFFFC, true);
      d2 = dv3.getFloat64(0, true);
    }
    return cents ? d2 / 100 : d2;
  }

  var xfFmt = [], fmts = {}, sheetsMeta = [], sstSegs = null, sst = [];
  var p = 0, guard2 = 0;
  while (p + 4 <= stream.length && guard2++ < 1e6){
    var type = b16(p), size = b16(p + 2), d0 = p + 4, next = d0 + size;
    if (type === 0x0085){ // BOUNDSHEET
      var bpos = b32(d0);
      var cch = stream[d0 + 6], flags = stream[d0 + 7];
      var nm = '';
      if (flags & 0x01){
        for (var k = 0; k < cch; k++) nm += String.fromCharCode(b16(d0 + 8 + k * 2));
      } else {
        for (var k2 = 0; k2 < cch; k2++) nm += String.fromCharCode(stream[d0 + 8 + k2]);
      }
      sheetsMeta.push({ name:nm || ('Sheet' + (sheetsMeta.length + 1)), pos:bpos });
    } else if (type === 0x00FC){ // SST
      sstSegs = [stream.subarray(d0, next)];
      var q = next;
      while (q + 4 <= stream.length && b16(q) === 0x003C){
        var ssz2 = b16(q + 2);
        sstSegs.push(stream.subarray(q + 4, q + 4 + ssz2));
        q = q + 4 + ssz2;
      }
      p = q; continue;
    } else if (type === 0x00E0){ // XF
      xfFmt.push(b16(d0 + 2));
    } else if (type === 0x041E){ // FORMAT
      var ifmt = b16(d0);
      var fcch = stream[d0 + 2], ffl = stream[d0 + 3], fs = '';
      if (ffl & 0x01){ for (var m = 0; m < fcch; m++) fs += String.fromCharCode(b16(d0 + 4 + m * 2)); }
      else { for (var m2 = 0; m2 < fcch; m2++) fs += String.fromCharCode(stream[d0 + 4 + m2]); }
      fmts[ifmt] = fs;
    } else if (type === 0x000A){ // EOF of globals
      // 全局区结束
      p = next; break;
    }
    p = next;
  }

  // SST 解析（支持跨 CONTINUE）
  if (sstSegs){
    var segs = sstSegs, si = 0, soff = 0;
    function seg(){ return segs[si]; }
    function ensure(){
      while (si < segs.length && soff >= segs[si].length){ si++; soff = 0; }
    }
    function r8(){ ensure(); return segs[si][soff++]; }
    function r16(){ var a = r8(), b = r8(); return a | (b << 8); }
    function r32(){ var a = r16(), b = r16(); return (a | (b << 16)) >>> 0; }
    function skip(n){
      while (n > 0){
        ensure();
        if (si >= segs.length) return;
        var avail = segs[si].length - soff;
        var take = Math.min(avail, n);
        soff += take; n -= take;
      }
    }
    var total = r32(), unique = r32();
    for (var n2 = 0; n2 < unique; n2++){
      if (si >= segs.length) break;
      var cch2 = r16();
      var fl = r8();
      var utf16 = fl & 0x01, rich = fl & 0x08, fe = fl & 0x04;
      var cRun = rich ? r16() : 0;
      var cbExt = fe ? r32() : 0;
      var str = '', left = cch2;
      while (left > 0){
        if (si >= segs.length) break;
        // 字符数据跨到下一个 CONTINUE 时，该记录首字节是新的编码标志
        if (soff >= segs[si].length){
          si++; soff = 0;
          if (si >= segs.length) break;
          utf16 = segs[si][soff] & 0x01;
          soff += 1;
        }
        var bpc = utf16 ? 2 : 1;
        var avail2 = Math.floor((segs[si].length - soff) / bpc);
        if (avail2 <= 0){ si++; soff = 0; if (si < segs.length) { utf16 = segs[si][soff] & 0x01; soff += 1; } continue; }
        var take2 = Math.min(avail2, left), codes = [];
        for (var z = 0; z < take2; z++){
          codes.push(utf16 ? (segs[si][soff] | (segs[si][soff + 1] << 8)) : segs[si][soff]);
          soff += bpc;
        }
        str += String.fromCharCode.apply(null, codes);
        left -= take2;
      }
      skip(cRun * 4 + cbExt);
      sst.push(str);
    }
  }

  // 逐 sheet 解析单元格
  var sheets = [];
  sheetsMeta.forEach(function(meta){
    var cells = [], maxRow = -1, maxCol = -1;
    var p2 = meta.pos, g3 = 0, pending = null;
    while (p2 + 4 <= stream.length && g3++ < 400000){
      var t2 = b16(p2), sz = b16(p2 + 2), dd = p2 + 4, nx = dd + sz;
      if (t2 === 0x000A) break;
      if (t2 === 0x00FD){ // LABELSST
        var row = b16(dd), col = b16(dd + 2), isst = b32(dd + 6);
        var sv = sst[isst]; if (sv === undefined) sv = '';
        cells.push({ r:row, c:col, v:sv });
        if (row > maxRow) maxRow = row; if (col > maxCol) maxCol = col;
      } else if (t2 === 0x0203){ // NUMBER
        var row3 = b16(dd), col3 = b16(dd + 2), xf3 = b16(dd + 4), v3 = f64(dd + 6);
        var val3 = (xf3 < xfFmt.length && isDateFmt(xfFmt[xf3], fmts)) ? serialToStr(v3, false) : v3;
        cells.push({ r:row3, c:col3, v:val3 });
        if (row3 > maxRow) maxRow = row3; if (col3 > maxCol) maxCol = col3;
      } else if (t2 === 0x027E){ // RK
        var row4 = b16(dd), col4 = b16(dd + 2), xf4 = b16(dd + 4), v4 = rkVal(b32(dd + 6));
        var val4 = (xf4 < xfFmt.length && isDateFmt(xfFmt[xf4], fmts)) ? serialToStr(v4, false) : v4;
        cells.push({ r:row4, c:col4, v:val4 });
        if (row4 > maxRow) maxRow = row4; if (col4 > maxCol) maxCol = col4;
      } else if (t2 === 0x00BD){ // MULRK
        var rowM = b16(dd), colFirst = b16(dd + 2), n = (sz - 6) / 6;
        for (var e = 0; e < n; e++){
          var xfM = b16(dd + 4 + e * 6), vM = rkVal(b32(dd + 6 + e * 6));
          var valM = (xfM < xfFmt.length && isDateFmt(xfFmt[xfM], fmts)) ? serialToStr(vM, false) : vM;
          cells.push({ r:rowM, c:colFirst + e, v:valM });
          if (colFirst + e > maxCol) maxCol = colFirst + e;
        }
        if (rowM > maxRow) maxRow = rowM;
      } else if (t2 === 0x0204){ // LABEL
        var rowL = b16(dd), colL = b16(dd + 2);
        var cchL = b16(dd + 6), flL = stream[dd + 8], sL = '';
        if (flL & 0x01){ for (var u = 0; u < cchL; u++) sL += String.fromCharCode(b16(dd + 9 + u * 2)); }
        else { for (var u2 = 0; u2 < cchL; u2++) sL += String.fromCharCode(stream[dd + 9 + u2]); }
        cells.push({ r:rowL, c:colL, v:sL });
        if (rowL > maxRow) maxRow = rowL; if (colL > maxCol) maxCol = colL;
      } else if (t2 === 0x0205){ // BOOLERR
        var rowB = b16(dd), colB = b16(dd + 2);
        cells.push({ r:rowB, c:colB, v: stream[dd + 7] ? true : false });
        if (rowB > maxRow) maxRow = rowB; if (colB > maxCol) maxCol = colB;
      } else if (t2 === 0x0006){ // FORMULA
        var rowF = b16(dd), colF = b16(dd + 2), xfF = b16(dd + 4);
        if (b16(dd + 12) === 0xFFFF){
          var code2 = stream[dd + 6];
          if (code2 === 0) pending = { r:rowF, c:colF, v:'' };
          else if (code2 === 1) pending = { r:rowF, c:colF, v: stream[dd + 8] ? true : false };
          else pending = { r:rowF, c:colF, v:null };
          if (pending.v !== null) cells.push(pending);
        } else {
          var vF = f64(dd + 6);
          var valF = (xfF < xfFmt.length && isDateFmt(xfFmt[xfF], fmts)) ? serialToStr(vF, false) : vF;
          cells.push({ r:rowF, c:colF, v:valF });
        }
        if (rowF > maxRow) maxRow = rowF; if (colF > maxCol) maxCol = colF;
      } else if (t2 === 0x0207 && pending){ // STRING
        var cchS = b16(dd), flS = stream[dd + 2], sS = '';
        if (flS & 0x01){ for (var w = 0; w < cchS; w++) sS += String.fromCharCode(b16(dd + 3 + w * 2)); }
        else { for (var w2 = 0; w2 < cchS; w2++) sS += String.fromCharCode(stream[dd + 3 + w2]); }
        pending.v = sS; cells.push(pending); pending = null;
      }
      p2 = nx;
    }
    if (maxRow < 0){ sheets.push({ name:meta.name, rows:[] }); return; }
    var grid = [];
    for (var rr = 0; rr <= maxRow; rr++){
      var arr = new Array(maxCol + 1);
      for (var cc = 0; cc <= maxCol; cc++) arr[cc] = null;
      grid.push(arr);
    }
    cells.forEach(function(x){ if (x.r <= maxRow && x.c <= maxCol) grid[x.r][x.c] = x.v; });
    sheets.push({ name:meta.name, rows: grid.filter(function(x){
      return x.some(function(v){ return v !== null && v !== ''; });
    }) });
  });
  return { fmt:'xls', sheets: sheets };
}

/* ---------- 7. 对外开放 ---------- */
function readArrayBuffer(ab){
  var u8 = new Uint8Array(ab);
  // 魔数判断：ZIP / OLE2
  if (u8[0] === 0x50 && u8[1] === 0x4b) return readXlsx(u8);
  if (u8[0] === 0xD0 && u8[1] === 0xCF && u8[2] === 0x11 && u8[3] === 0xE0) return readXls(u8);
  // 纯文本兜底（csv / tsv）
  var txt = utf8(u8).replace(/^\ufeff/, '');
  var delim = (txt.indexOf('\t') > -1 && txt.indexOf('\t') < txt.indexOf('\n')) ? '\t' : ',';
  var lines = txt.split(/\r\n|\n|\r/).filter(function(l){ return l.replace(/\s/g, '') !== ''; });
  var rows = lines.map(function(l){ return l.split(delim).map(function(x){ return x.replace(/^"|"$/g, ''); }); });
  return { fmt:'txt', sheets:[{ name:'数据', rows:rows }] };
}

function openFile(file){
  return new Promise(function(res, rej){
    if (!file) { rej(new Error('未选择文件')); return; }
    if (file.size > 60 * 1024 * 1024){ rej(new Error('文件超过 60MB，请拆分后再导入')); return; }
    var fr = new FileReader();
    fr.onerror = function(){ rej(new Error('读取文件失败')); };
    fr.onload = function(){
      try { res(readArrayBuffer(fr.result)); }
      catch (e) { rej(e); }
    };
    fr.readAsArrayBuffer(file);
  });
}

window.XLREAD = { openFile:openFile, fromBuffer:readArrayBuffer, inflateRaw:inflateRaw, unzip:unzip };
})();
