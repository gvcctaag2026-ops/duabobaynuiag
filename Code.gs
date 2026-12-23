/* MÁY CHỦ GAME ĐUA BÒ TIẾNG ANH
   Dán toàn bộ file này vào Apps Script mở từ Google Sheet của thầy.
   Trước khi triển khai, đổi mật khẩu ở dòng ngay dưới đây (ít nhất 8 kí tự). */
var ADMIN_PASSWORD = 'DOI-MAT-KHAU-NAY';

var Q_SHEET = 'CauHoi', Q_OLD = 'CauHoi_ban_truoc', R_SHEET = 'KetQua';
var Q_HEAD = ['Lớp', 'Vòng', 'Câu hỏi', 'A', 'B', 'C', 'D', 'Đáp án', 'Giải thích'];
var R_HEAD = ['Thời gian', 'Họ tên', 'Lớp', 'Khối', 'Cặp bò', 'Vòng', 'Số câu đúng', 'Tổng số câu', 'Hạng', 'Kết quả', 'Số giây', 'Mã lượt'];

// Chạy hàm này một lần để tạo các trang tính và cấp quyền.
function caiDat() { sheet_(Q_SHEET, Q_HEAD); sheet_(R_SHEET, R_HEAD); }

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
    return out_({ ok: true, msg: 'Máy chủ game đua bò đang chạy.' });
  } catch (err) { return out_({ ok: false, error: String(err.message || err) }); }
}

function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    if (d.a === 'submit') return out_(submit_(d.items));
    checkPassword_(d.pw);
    if (d.a === 'login') return out_({ ok: true });
    if (d.a === 'save') return out_(save_(d.rows));
    if (d.a === 'results') return out_({ ok: true, rows: rows_(sheet_(R_SHEET, R_HEAD), 11) });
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
