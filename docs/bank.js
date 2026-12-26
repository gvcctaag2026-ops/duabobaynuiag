/* Kho câu hỏi dùng chung cho game và trang admin.
   Một câu: {g: lớp 3, 5, 6-12, r: vòng 1-3, q, o: [đáp án đúng, sai, sai, sai], e: giải thích} */
(function () {
  'use strict';
  var GRADES = [3, 5, 6, 7, 8, 9, 10, 11, 12]; // các khối có câu hỏi
  function gradeOf(c) { var m = /^\s*(?:lớp|lop)?\s*(\d+)/i.exec(c), g = m ? +m[1] : 0; return GRADES.indexOf(g) >= 0 ? g : 0; }
  var NEED = { 1: 10, 2: 10, 3: 15 };
  var ROUND = { 1: 'Sơ loại', 2: 'Bán kết', 3: 'Chung kết' };

  // Ngân hàng ôn tập để kiếm tiền: r = mức 1-3
  var LEVEL = { 1: 'Nhận biết', 2: 'Hiểu', 3: 'Vận dụng' }, PAY = { 1: 10, 2: 20, 3: 50 }, NEED_P = { 1: 10, 2: 5, 3: 5 };

  function builtin(src) {
    var out = [], D = (src === 'p' ? window.PRACTICE : window.BUILTIN) || {};
    Object.keys(D).forEach(function (k) {
      var a = k.split('-');
      D[k].trim().split('\n').forEach(function (l) {
        var p = l.split('|');
        out.push({ g: +a[0], r: +a[1], q: p[0], o: p.slice(1, 5), e: p[5] || '' });
      });
    });
    return out;
  }
  function norm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim(); }
  function txt(s) { return String(s == null ? '' : s).replace(/^'(?=[=+\-@])/, '').replace(/\s+/g, ' ').trim(); }
  function roundOf(v) {
    var s = norm(v);
    if (/^(1|vong 1|so loai|vong so loai)$/.test(s)) return 1;
    if (/^(2|vong 2|ban ket|vong ban ket)$/.test(s)) return 2;
    if (/^(3|vong 3|chung ket|vong chung ket)$/.test(s)) return 3;
    return 0;
  }
  function levelOf(v) {
    var s = norm(v);
    if (/^(1|nhan biet)$/.test(s)) return 1;
    if (/^(2|hieu|thong hieu)$/.test(s)) return 2;
    if (/^(3|van dung)$/.test(s)) return 3;
    return 0;
  }
  // src = 'p' là ngân hàng ôn tập, cột thứ hai ghi mức thay cho vòng
  // row = [Lớp, Vòng, Câu hỏi, A, B, C, D, Đáp án, Giải thích]. Trả về {q} hoặc {err}
  function parseRow(row, src) {
    var g = parseInt(norm(row[0]).replace(/^(lop|khoi)\s*/, ''), 10), r = src === 'p' ? levelOf(row[1]) : roundOf(row[1]), errs = [];
    var q = txt(row[2]), o = [row[3], row[4], row[5], row[6]].map(txt), k = txt(row[7]).toUpperCase().replace(/[^A-Z]/g, '');
    if (GRADES.indexOf(g) < 0) errs.push('Lớp phải là 3, 5 hoặc từ 6 đến 12');
    if (!r) errs.push(src === 'p' ? 'Mức phải là Nhận biết, Hiểu hoặc Vận dụng' : 'Vòng phải là Sơ loại, Bán kết hoặc Chung kết');
    if (!q) errs.push('thiếu câu hỏi');
    if (o.some(function (x) { return !x; })) errs.push('thiếu phương án A, B, C hoặc D');
    else if (new Set(o.map(function (x) { return x.toLowerCase(); })).size < 4 && new Set(o).size < 4) errs.push('có hai phương án giống nhau');
    var i = 'ABCD'.indexOf(k); if (k.length !== 1 || i < 0) errs.push('Đáp án phải là A, B, C hoặc D');
    if (errs.length) return { err: errs.join('; ') };
    return { q: { g: g, r: r, q: q, o: [o[i]].concat(o.filter(function (_, j) { return j !== i; })), e: txt(row[8]) } };
  }
  function parseRows(rows, src) { return rows.map(function (r) { return parseRow(r, src).q; }).filter(Boolean); }
  function count(list) { var c = {}; list.forEach(function (x) { var k = x.g + '-' + x.r; c[k] = (c[k] || 0) + 1; }); return c; }
  // Lớp–vòng nào trên Sheet chưa đủ câu thì dùng bộ có sẵn cho riêng phần đó.
  function merge(remote, src) {
    var NEED = src === 'p' ? NEED_P : window.Bank.NEED, c = count(remote), out = remote.filter(function (x) { return c[x.g + '-' + x.r] >= NEED[x.r]; });
    builtin(src).forEach(function (x) { if (!(c[x.g + '-' + x.r] >= NEED[x.r])) out.push(x); });
    return out;
  }
  function id(x) { var h = 5381, s = x.g + '|' + x.r + '|' + x.q + '|' + x.o[0]; for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); }
  window.Bank = { GRADES: GRADES, gradeOf: gradeOf, NEED: NEED, NEED_P: NEED_P, LEVEL: LEVEL, PAY: PAY, ROUND: ROUND, builtin: builtin, parseRow: parseRow, parseRows: parseRows, count: count, merge: merge, id: id };
})();
