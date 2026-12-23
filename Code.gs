/* MÁY CHỦ GAME ĐUA BÒ TIẾNG ANH
   Dán toàn bộ file này vào Apps Script mở từ Google Sheet của thầy.
   Trước khi triển khai, đổi mật khẩu ở dòng ngay dưới đây (ít nhất 8 kí tự). */
var ADMIN_PASSWORD = 'DOI-MAT-KHAU-NAY';

var Q_SHEET = 'CauHoi', Q_OLD = 'CauHoi_ban_truoc', R_SHEET = 'KetQua';
var Q_HEAD = ['Lớp', 'Vòng', 'Câu hỏi', 'A', 'B', 'C', 'D', 'Đáp án', 'Giải thích'];
var C_SHEET = 'SieuCup', C_HEAD = ['Thời gian', 'Khối', 'Hạng', 'Họ tên', 'Lớp', 'Số câu đúng', 'Tổng số câu', 'Số giây làm bài', 'Mã trận'];
var R_HEAD = ['Thời gian', 'Họ tên', 'Lớp', 'Khối', 'Cặp bò', 'Vòng', 'Số câu đúng', 'Tổng số câu', 'Hạng', 'Kết quả', 'Số giây', 'Mã lượt'];

// Chạy hàm này một lần để tạo các trang tính và cấp quyền.
function caiDat() { sheet_(Q_SHEET, Q_HEAD); sheet_(R_SHEET, R_HEAD); sheet_(C_SHEET, C_HEAD); }

function sheet_(name, head) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), s = ss.getSheetByName(name);
  if (!s) {
    s = ss.insertSheet(name);
    s.getRange(1, 1, s.getMaxRows(), head.length).setNumberFormat('@');
    s.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    s.setFrozenRows(1);
  }
  return s;
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function text_(v, n) { return String(v == null ? '' : v).slice(0, n || 200); }
// Không để tên học sinh bắt đầu bằng = + - @ bị hiểu thành công thức
function safe_(v, n) { var s = text_(v, n); return /^[=+\-@]/.test(s) ? "'" + s : s; }
function rows_(s, w) { var n = s.getLastRow() - 1; return n > 0 ? s.getRange(2, 1, n, w).getDisplayValues() : []; }

function doGet(e) {
  try {
    if (e && e.parameter && e.parameter.a === 'questions') return out_({ ok: true, rows: rows_(sheet_(Q_SHEET, Q_HEAD), 9) });
    if (e && e.parameter && e.parameter.a === 'cup') return out_({ ok: true, cup: cupView_(e.parameter.code) });
    return out_({ ok: true, msg: 'Máy chủ game đua bò đang chạy.' });
  } catch (err) { return out_({ ok: false, error: String(err.message || err) }); }
}

function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    if (d.a === 'submit') return out_(submit_(d.items));
    if (d.a === 'cupJoin') return out_(cupJoin_(d));
    if (d.a === 'cupPush') return out_(cupPush_(d));
    checkPassword_(d.pw);
    if (d.a === 'login') return out_({ ok: true });
    if (d.a === 'save') return out_(save_(d.rows));
    if (d.a === 'results') return out_({ ok: true, rows: rows_(sheet_(R_SHEET, R_HEAD), 11) });
    if (d.a === 'cupCreate') return out_(cupCreate_(d));
    if (d.a === 'cupStart') return out_(cupStart_(d.code));
    if (d.a === 'cupFree') return out_(cupFree_(d));
    if (d.a === 'cupEnd') return out_(locked_(function () { return cupEnd_(d.code); }));
    return out_({ ok: false, error: 'Yêu cầu không hợp lệ.' });
  } catch (err) { return out_({ ok: false, error: String(err.message || err) }); }
}

function checkPassword_(pw) {
  if (ADMIN_PASSWORD === 'DOI-MAT-KHAU-NAY' || ADMIN_PASSWORD.length < 8) throw new Error('Thầy chưa đổi ADMIN_PASSWORD trong Code.gs (ít nhất 8 kí tự).');
  var c = CacheService.getScriptCache(), n = Number(c.get('sai') || 0);
  if (n >= 10) throw new Error('Nhập sai quá nhiều lần. Hãy thử lại sau 10 phút.');
  if (pw !== ADMIN_PASSWORD) { c.put('sai', String(n + 1), 600); throw new Error('Sai mật khẩu.'); }
}

function locked_(f) { var l = LockService.getScriptLock(); l.waitLock(20000); try { return f(); } finally { l.releaseLock(); } }

function save_(rows) {
  if (!Array.isArray(rows) || !rows.length) throw new Error('Không có câu hỏi nào để lưu.');
  if (rows.length > 10000) throw new Error('Tối đa 10.000 câu mỗi lần lưu.');
  var data = rows.map(function (r) { var a = []; for (var i = 0; i < 9; i++) a.push(safe_(r[i], 2000)); return a; });
  return locked_(function () {
    var ss = SpreadsheetApp.getActiveSpreadsheet(), s = sheet_(Q_SHEET, Q_HEAD);
    // Giữ lại bản trước để thầy khôi phục khi cần
    var old = ss.getSheetByName(Q_OLD), copy = s.copyTo(ss);
    if (old) ss.deleteSheet(old);
    copy.setName(Q_OLD);
    if (s.getLastRow() > 1) s.getRange(2, 1, s.getLastRow() - 1, 9).clearContent();
    if (s.getMaxRows() < data.length + 1) s.insertRowsAfter(s.getMaxRows(), data.length + 1 - s.getMaxRows());
    s.getRange(2, 1, data.length, 9).setNumberFormat('@').setValues(data);
    return { ok: true, saved: data.length };
  });
}

function submit_(items) {
  if (!Array.isArray(items) || !items.length || items.length > 50) throw new Error('Dữ liệu kết quả không hợp lệ.');
  var names = { 1: 'Sơ loại', 2: 'Bán kết', 3: 'Chung kết' };
  return locked_(function () {
    var s = sheet_(R_SHEET, R_HEAD), n = s.getLastRow() - 1, seen = {};
    if (n > 0) { var k = Math.min(n, 3000); s.getRange(n + 2 - k, 12, k, 1).getDisplayValues().forEach(function (r) { seen[r[0]] = 1; }); }
    var tz = 'Asia/Ho_Chi_Minh', add = [];
    items.forEach(function (x) {
      var id = text_(x && x.id, 40); if (!id || seen[id] || !names[x.round]) return; seen[id] = 1;
      var at = new Date(x.at); if (isNaN(at)) at = new Date();
      add.push([Utilities.formatDate(at, tz, 'dd/MM/yyyy HH:mm'), safe_(x.name, 60), safe_(x.cls, 12), String(Number(x.grade) || ''), safe_(x.team, 30), names[x.round],
        String(Number(x.right) || 0), String(Number(x.total) || 0), String(Number(x.rank) || ''), x.pass ? 'Đạt' : 'Chưa đạt', String(Number(x.sec) || 0), safe_(id, 40)]);
    });
    if (add.length) { var at0 = s.getLastRow() + 1; if (s.getMaxRows() < at0 + add.length) s.insertRowsAfter(s.getMaxRows(), 500); s.getRange(at0, 1, add.length, 12).setNumberFormat('@').setValues(add); }
    return { ok: true };
  });
}

/* ---- SIÊU CÚP: bốn học sinh cùng khối, mỗi em một máy, cùng 15 câu hỏi ----
   Trận đang diễn ra nằm trong bộ nhớ tạm 6 giờ, kết quả cuối ghi vào trang SieuCup. */
function cGet_(k) { var v = CacheService.getScriptCache().get(k); return v ? JSON.parse(v) : null; }
function cPut_(k, o) { CacheService.getScriptCache().put(k, JSON.stringify(o), 21600); }
function cup_(code) { var c = /^\d{4}$/.test(String(code)) ? cGet_('cup' + code) : null; if (!c) throw new Error('Không tìm thấy trận này. Trận chỉ được giữ trong 6 giờ.'); return c; }
function cupP_(code, i) { return cGet_('cup' + code + 'p' + i) || { key: '', n: 0, right: 0, ms: 0 }; }
function cupView_(code) {
  var c = cup_(code);
  return { code: c.code, grade: c.grade, status: c.status, total: c.qs.length, players: c.players.map(function (p, i) {
    var x = cupP_(c.code, i); return { name: p.name, cls: p.cls, team: p.team, joined: !!x.key, n: x.n, right: x.right, ms: x.ms, rank: c.ranks ? c.ranks[i] : 0 };
  }) };
}
function cupCreate_(d) {
  if (!Array.isArray(d.players) || d.players.length !== 4 || !Array.isArray(d.qs) || d.qs.length !== 15) throw new Error('Trận siêu cúp cần đúng 4 học sinh và 15 câu hỏi.');
  return locked_(function () {
    var code; do { code = String(1000 + Math.floor(Math.random() * 9000)); } while (cGet_('cup' + code));
    cPut_('cup' + code, { code: code, grade: Number(d.grade), status: 'wait', qs: d.qs, players: d.players.map(function (p) { return { name: text_(p.name, 60), cls: text_(p.cls, 12), team: Number(p.team) || 0 }; }) });
    for (var i = 0; i < 4; i++) cPut_('cup' + code + 'p' + i, { key: '', n: 0, right: 0, ms: 0 });
    return { ok: true, cup: cupView_(code) };
  });
}
function cupJoin_(d) {
  return locked_(function () {
    var c = cup_(d.code), i = Number(d.i), key = text_(d.key, 40); if (!c.players[i] || !key) throw new Error('Yêu cầu không hợp lệ.');
    var x = cupP_(c.code, i); if (x.key && x.key !== key) throw new Error('Tên này đã có người vào trên máy khác. Em báo thầy cô nhé.');
    x.key = key; cPut_('cup' + c.code + 'p' + i, x);
    return { ok: true, qs: c.qs, cup: cupView_(c.code) };
  });
}
function cupStart_(code) {
  return locked_(function () { var c = cup_(code); if (c.status === 'wait') { c.status = 'run'; cPut_('cup' + c.code, c); } return { ok: true, cup: cupView_(c.code) }; });
}
// Cho một học sinh vào lại bằng máy khác, giữ nguyên điểm đã có
function cupFree_(d) {
  return locked_(function () { var c = cup_(d.code), i = Number(d.i), x = cupP_(c.code, i); x.key = ''; cPut_('cup' + c.code + 'p' + i, x); return { ok: true, cup: cupView_(c.code) }; });
}
function cupPush_(d) {
  var c = cup_(d.code), i = Number(d.i), x = cupP_(c.code, i);
  if (!x.key || x.key !== d.key) throw new Error('Máy này không còn giữ chỗ trong trận.');
  var n = Math.floor(Number(d.n)), r = Math.floor(Number(d.right)), ms = Math.round(Number(d.ms));
  if (c.status === 'run' && n > x.n && n <= c.qs.length && r >= x.right && r <= n && ms >= x.ms) { x.n = n; x.right = r; x.ms = ms; cPut_('cup' + c.code + 'p' + i, x); }
  if (c.status === 'run' && x.n === c.qs.length && c.players.every(function (_, k) { return cupP_(c.code, k).n === c.qs.length; })) locked_(function () { return cupEnd_(c.code); });
  return { ok: true, cup: cupView_(c.code) };
}
// Hạng: nhiều câu đúng hơn, rồi làm nhiều câu hơn, rồi nhanh hơn. Chỉ ghi vào Sheet một lần.
function cupEnd_(code) {
  var c = cup_(code); if (c.status !== 'run') return { ok: true, cup: cupView_(c.code) };
  var l = c.players.map(function (p, i) { var x = cupP_(c.code, i); return { i: i, p: p, x: x }; }).sort(function (a, b) { return b.x.right - a.x.right || b.x.n - a.x.n || a.x.ms - b.x.ms || a.i - b.i; });
  c.ranks = []; l.forEach(function (o, k) { c.ranks[o.i] = k + 1; }); c.status = 'end'; cPut_('cup' + c.code, c);
  var s = sheet_(C_SHEET, C_HEAD), at = s.getLastRow() + 1, t = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm');
  s.getRange(at, 1, 4, 9).setNumberFormat('@').setValues(l.map(function (o, k) { return [t, String(c.grade), String(k + 1), safe_(o.p.name, 60), safe_(o.p.cls, 12), String(o.x.right), String(c.qs.length), String(Math.round(o.x.ms / 1000)), c.code]; }));
  return { ok: true, cup: cupView_(c.code) };
}
