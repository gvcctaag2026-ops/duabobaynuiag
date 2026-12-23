/* Đọc và ghi .xlsx tối giản, không cần thư viện ngoài. */
(function () {
  'use strict';
  function inflate(b) { return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer().then(function (x) { return new Uint8Array(x); }); }
  async function unzip(buf) {
    var u = new Uint8Array(buf), v = new DataView(buf), e = u.length - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('File này không phải .xlsx. Thầy mở bằng Excel rồi chọn Lưu thành, kiểu Excel Workbook (.xlsx).');
    var n = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true), out = {}, td = new TextDecoder();
    for (var i = 0; i < n; i++) {
      var m = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
      var name = td.decode(u.subarray(p + 46, p + 46 + nl)), st = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true), raw = u.slice(st, st + cs);
      if (/\.(xml|rels)$/.test(name)) out[name] = td.decode(m === 8 ? await inflate(raw) : raw);
      p += 46 + nl + xl + cl;
    }
    return out;
  }
  var xml = function (s) { return new DOMParser().parseFromString(s, 'application/xml'); };
  var tags = function (n, t) { return Array.from(n.getElementsByTagNameNS('*', t)); };
  function runs(n) { return tags(n, 't').filter(function (t) { return t.parentNode.localName !== 'rPh'; }).map(function (t) { return t.textContent; }).join(''); }
  // Trả về [{name, rows:[[...]]}]
  async function read(buf) {
    var z = await unzip(buf); if (!z['xl/workbook.xml']) throw new Error('Không đọc được file Excel này.');
    var ss = z['xl/sharedStrings.xml'] ? tags(xml(z['xl/sharedStrings.xml']), 'si').map(runs) : [], rel = {};
    tags(xml(z['xl/_rels/workbook.xml.rels']), 'Relationship').forEach(function (r) { var t = r.getAttribute('Target'); rel[r.getAttribute('Id')] = t[0] === '/' ? t.slice(1) : 'xl/' + t; });
    return tags(xml(z['xl/workbook.xml']), 'sheet').map(function (s) {
      var id = s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || s.getAttribute('r:id'), x = z[rel[id]], rows = [];
      if (x) tags(xml(x), 'row').forEach(function (r, ri) {
        var a = [], no = +(r.getAttribute('r') || ri + 1);
        tags(r, 'c').forEach(function (c, ci) {
          var ref = (c.getAttribute('r') || '').replace(/\d/g, ''), k = 0; for (var i = 0; i < ref.length; i++) k = k * 26 + ref.charCodeAt(i) - 64; k = ref ? k - 1 : ci;
          var t = c.getAttribute('t'), v = tags(c, 'v')[0]; a[k] = t === 's' ? ss[+v.textContent] : t === 'inlineStr' ? runs(c) : v ? v.textContent : '';
        });
        rows[no - 1] = a;
      });
      return { name: s.getAttribute('name'), rows: rows };
    });
  }
  var CRC = (function () { var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc(b) { var c = 0xffffffff; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function zip(files) {
    var te = new TextEncoder(), parts = [], cen = [], off = 0;
    Object.keys(files).forEach(function (n) {
      var nb = te.encode(n), d = te.encode(files[n]), c = crc(d), h = new DataView(new ArrayBuffer(30)), k = new DataView(new ArrayBuffer(46));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 33, true); h.setUint32(14, c, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, nb.length, true);
      k.setUint32(0, 0x02014b50, true); k.setUint16(4, 20, true); k.setUint16(6, 20, true); k.setUint16(8, 0x800, true); k.setUint16(14, 33, true); k.setUint32(16, c, true); k.setUint32(20, d.length, true); k.setUint32(24, d.length, true); k.setUint16(28, nb.length, true); k.setUint32(42, off, true);
      parts.push(h.buffer, nb, d); cen.push(k.buffer, nb); off += 30 + nb.length + d.length;
    });
    var cs = cen.reduce(function (s, x) { return s + x.byteLength; }, 0), e = new DataView(new ArrayBuffer(22)), n = Object.keys(files).length;
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, n, true); e.setUint16(10, n, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
    return new Blob(parts.concat(cen, [e.buffer]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function es(s) { return String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function col(i) { return String.fromCharCode(65 + i); }
  function write(name, rows, widths) {
    var H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', O = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006/';
    return zip({
      '[Content_Types].xml': H + '<Types xmlns="' + P + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
      '_rels/.rels': H + '<Relationships xmlns="' + P + 'relationships"><Relationship Id="rId1" Type="' + O + '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      'xl/workbook.xml': H + '<workbook xmlns="' + M + '" xmlns:r="' + O + '"><sheets><sheet name="' + es(name) + '" sheetId="1" r:id="rId1"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels': H + '<Relationships xmlns="' + P + 'relationships"><Relationship Id="rId1" Type="' + O + '/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="' + O + '/styles" Target="styles.xml"/></Relationships>',
      'xl/styles.xml': H + '<styleSheet xmlns="' + M + '"><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf xfId="0" fontId="1" applyFont="1"/></cellXfs></styleSheet>',
      'xl/worksheets/sheet1.xml': H + '<worksheet xmlns="' + M + '"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' + widths.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>' +
        rows.map(function (r, i) { return '<row r="' + (i + 1) + '">' + r.map(function (c, j) { return '<c r="' + col(j) + (i + 1) + '" t="inlineStr" s="' + (i ? 0 : 1) + '"><is><t xml:space="preserve">' + es(c) + '</t></is></c>'; }).join('') + '</row>'; }).join('') + '</sheetData></worksheet>'
    });
  }
  window.Xlsx = { read: read, write: write };
})();
