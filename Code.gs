/* MÁY CHỦ GAME ĐUA BÒ TIẾNG ANH
   Dán toàn bộ file này vào Apps Script mở từ Google Sheet của thầy.
   Trước khi triển khai, đổi mật khẩu ở dòng ngay dưới đây (ít nhất 8 kí tự). */
var ADMIN_PASSWORD = 'DOI-MAT-KHAU-NAY';

var Q_SHEET = 'CauHoi', Q_OLD = 'CauHoi_ban_truoc', R_SHEET = 'KetQua', X_SHEET = 'KetQua_da_xoa';
var Q_HEAD = ['Lớp', 'Vòng', 'Câu hỏi', 'A', 'B', 'C', 'D', 'Đáp án', 'Giải thích'];
var C_SHEET = 'SieuCup', C_HEAD = ['Thời gian', 'Khối', 'Hạng', 'Họ tên', 'Lớp', 'Số câu đúng', 'Tổng số câu', 'Số giây làm bài', 'Mã trận'];
var R_HEAD = ['Thời gian', 'Họ tên', 'Lớp', 'Khối', 'Cặp bò', 'Vòng', 'Số câu đúng', 'Tổng số câu', 'Hạng', 'Kết quả', 'Số giây', 'Mã lượt', 'Điểm'];
var X_HEAD = R_HEAD.concat(['Mã lần xóa']);

var P_SHEET = 'OnTap', P_OLD = 'OnTap_ban_truoc', P_HEAD = ['Lớp', 'Mức', 'Câu hỏi', 'A', 'B', 'C', 'D', 'Đáp án', 'Giải thích'];
var A_SHEET = 'TaiKhoan', A_HEAD = ['Mã', 'Họ tên', 'Lớp', 'Khối', 'PIN đã mã hóa', 'Tiền', 'Tổng đã kiếm', 'Bò đã mua', 'Câu đã thưởng', 'Cập nhật'];
var AX_SHEET = 'TaiKhoan_da_xoa', AX_HEAD = A_HEAD.concat(['Mã lần xóa']);
// Giá bò phải khớp với docs/art.js
var GIA_BO = { 'Bạch Ngưu': 100, 'Hỏa Ngưu': 150, 'Ngân Ngưu': 200, 'Song Ngưu': 250, 'Thanh Ngưu': 300, 'Hoa Ngưu': 350, 'Hắc Ngưu': 400, 'Kim Ngưu': 500 };
var TIEN = { 1: 10, 2: 20, 3: 50 };

// Chạy hàm này một lần để tạo các trang tính và cấp quyền.
function caiDat() { sheet_(Q_SHEET, Q_HEAD); sheet_(R_SHEET, R_HEAD); sheet_(C_SHEET, C_HEAD); sheet_(P_SHEET, P_HEAD); sheet_(A_SHEET, A_HEAD); }

function sheet_(name, head) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), s = ss.getSheetByName(name);
  if (!s) {
    s = ss.insertSheet(name);
    s.getRange(1, 1, s.getMaxRows(), head.length).setNumberFormat('@');
    s.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    s.setFrozenRows(1);
  } else if (name === R_SHEET && s.getRange(1, head.length, 1, 1).getDisplayValues()[0][0] !== head[head.length - 1]) {
    // Trang kết quả tạo từ bản trước chưa có cột Điểm
    s.getRange(1, head.length, 1, 1).setNumberFormat('@').setValues([[head[head.length - 1]]]).setFontWeight('bold');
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
    if (e && e.parameter && e.parameter.a === 'practice') return out_({ ok: true, rows: rows_(sheet_(P_SHEET, P_HEAD), 9) });
    if (e && e.parameter && e.parameter.a === 'ver') return out_({ ok: true, ver: 7 });
    if (e && e.parameter && e.parameter.a === 'cup') return out_({ ok: true, cup: cupView_(e.parameter.code) });
    return out_({ ok: true, msg: 'Máy chủ game đua bò đang chạy.' });
  } catch (err) { return fail_(err); }
}

function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    if (d.a === 'submit') return out_(submit_(d.items));
    if (d.a === 'cupJoin') return out_(cupJoin_(d));
    if (d.a === 'cupPush') return out_(cupPush_(d));
    if (d.a === 'accFind') return out_(accFind_(d));
    if (d.a === 'accOpen') return out_(accOpen_(d));
    if (d.a === 'accEarn') return out_(accEarn_(d));
    if (d.a === 'accBuy') return out_(accBuy_(d));
    checkPassword_(d.pw);
    if (d.a === 'login') return out_({ ok: true });
    if (d.a === 'save') return out_(save_(d.rows, d.bank === 'p'));
    if (d.a === 'accList') return out_({ ok: true, rows: rows_(sheet_(A_SHEET, A_HEAD), 10).filter(function (r) { return r[0]; }).map(function (r) { r[4] = r[4] ? 'Có' : 'Chưa đặt'; r[8] = String(r[8].split(' ').filter(function (x) { return x && !/^bo\d{7}$/.test(x); }).length); return r; }) });
    if (d.a === 'accReset') return out_(accReset_(d));
    if (d.a === 'accDel') return out_(accDel_(d));
    if (d.a === 'accBack') return out_(accBack_(d));
    if (d.a === 'results') return out_({ ok: true, rows: rows_(sheet_(R_SHEET, R_HEAD), 13) });
    if (d.a === 'resDel') return out_(resDel_(d));
    if (d.a === 'resBack') return out_(resBack_(d));
    if (d.a === 'cupCreate') return out_(cupCreate_(d));
    if (d.a === 'cupStart') return out_(cupStart_(d.code));
    if (d.a === 'cupFree') return out_(cupFree_(d));
    if (d.a === 'cupEnd') return out_(locked_('cup' + d.code, function () { return cupEnd_(d.code); }));
    return out_({ ok: false, error: 'Yêu cầu không hợp lệ.' });
  } catch (err) { return fail_(err); }
}

function checkPassword_(pw) {
  if (ADMIN_PASSWORD === 'DOI-MAT-KHAU-NAY' || ADMIN_PASSWORD.length < 8) throw new Error('Thầy chưa đổi ADMIN_PASSWORD trong Code.gs (ít nhất 8 kí tự).');
  var c = CacheService.getScriptCache(), n = Number(c.get('sai') || 0);
  if (n >= 10) throw new Error('Nhập sai quá nhiều lần. Hãy thử lại sau 10 phút.');
  if (pw !== ADMIN_PASSWORD) { c.put('sai', String(n + 1), 600); throw new Error('Sai mật khẩu.'); }
}

// Mỗi tài khoản, mỗi trận, mỗi trang có khóa riêng, nên cả lớp cùng chơi không phải chờ nhau.
// Khóa chung của Apps Script chỉ giữ trong chốc lát để ghi tên khóa riêng.
function locked_(name, f) {
  var c = CacheService.getScriptCache(), l = LockService.getScriptLock(), k = 'khoa' + hash_(name).slice(0, 30), me = Utilities.getUuid(), end = Date.now() + 15000;
  for (;;) {
    if (l.tryLock(5000)) { var free = false; try { free = !c.get(k); if (free) c.put(k, me, 60); } finally { l.releaseLock(); } if (free) break; }
    if (Date.now() > end) { var e = new Error('Máy chủ đang bận. Bạn thử lại sau ít giây nhé.'); e.busy = true; throw e; }
    Utilities.sleep(150 + Math.floor(Math.random() * 250));
  }
  try { return f(); } finally { try { SpreadsheetApp.flush(); } finally { if (c.get(k) === me) c.remove(k); } }
}
function fail_(err) { return out_({ ok: false, busy: !!err.busy, error: String(err.message || err) }); }

function save_(rows, practice) {
  var name = practice ? P_SHEET : Q_SHEET, head = practice ? P_HEAD : Q_HEAD, oldName = practice ? P_OLD : Q_OLD;
  if (!Array.isArray(rows) || !rows.length) throw new Error('Không có câu hỏi nào để lưu.');
  if (rows.length > 10000) throw new Error('Tối đa 10.000 câu mỗi lần lưu.');
  var data = rows.map(function (r) { var a = []; for (var i = 0; i < 9; i++) a.push(safe_(r[i], 2000)); return a; });
  return locked_(name, function () {
    var ss = SpreadsheetApp.getActiveSpreadsheet(), s = sheet_(name, head);
    // Giữ lại bản trước để thầy khôi phục khi cần
    var old = ss.getSheetByName(oldName), copy = s.copyTo(ss);
    if (old) ss.deleteSheet(old);
    copy.setName(oldName);
    if (s.getLastRow() > 1) s.getRange(2, 1, s.getLastRow() - 1, 9).clearContent();
    if (s.getMaxRows() < data.length + 1) s.insertRowsAfter(s.getMaxRows(), data.length + 1 - s.getMaxRows());
    s.getRange(2, 1, data.length, 9).setNumberFormat('@').setValues(data);
    return { ok: true, saved: data.length };
  });
}

function submit_(items) {
  if (!Array.isArray(items) || !items.length || items.length > 50) throw new Error('Dữ liệu kết quả không hợp lệ.');
  var names = { 1: 'Sơ loại', 2: 'Bán kết', 3: 'Chung kết' };
  return locked_(R_SHEET, function () {
    var s = sheet_(R_SHEET, R_HEAD), n = s.getLastRow() - 1, seen = {};
    if (n > 0) { var k = Math.min(n, 3000); s.getRange(n + 2 - k, 12, k, 1).getDisplayValues().forEach(function (r) { seen[r[0]] = 1; }); }
    var tz = 'Asia/Ho_Chi_Minh', add = [];
    items.forEach(function (x) {
      var id = text_(x && x.id, 40); if (!id || seen[id] || !names[x.round]) return; seen[id] = 1;
      var at = new Date(x.at); if (isNaN(at)) at = new Date();
      add.push([Utilities.formatDate(at, tz, 'dd/MM/yyyy HH:mm'), safe_(x.name, 60), safe_(x.cls, 12), String(Number(x.grade) || ''), safe_(x.team, 30), names[x.round],
        String(Number(x.right) || 0), String(Number(x.total) || 0), String(Number(x.rank) || ''), x.pass ? 'Đạt' : 'Chưa đạt', String(Number(x.sec) || 0), safe_(id, 40), String(Number(x.score) || 0)]);
    });
    if (add.length) { var at0 = s.getLastRow() + 1; if (s.getMaxRows() < at0 + add.length) s.insertRowsAfter(s.getMaxRows(), 500); s.getRange(at0, 1, add.length, 13).setNumberFormat('@').setValues(add); }
    return { ok: true };
  });
}

/* ---- XÓA KHỎI BẢNG XẾP HẠNG ----
   Kết quả bị xóa được chuyển sang trang KetQua_da_xoa nên khôi phục được. Tài khoản, tiền và bò không bị đụng tới. */
function add_(s, w, rows) {
  if (!rows.length) return; var at = s.getLastRow() + 1; if (s.getMaxRows() < at + rows.length) s.insertRowsAfter(s.getMaxRows(), rows.length + 100);
  s.getRange(at, 1, rows.length, w).setNumberFormat('@').setValues(rows.map(function (r) { return r.map(function (v) { return safe_(v, 200); }); }));
}
function refill_(s, w, rows) { var n = s.getLastRow() - 1; if (n > 0) s.getRange(2, 1, n, w).clearContent(); add_(s, w, rows); }
function who_(name, cls) { return String(name).normalize('NFC').trim().toLowerCase() + '|' + cls; }
function resDel_(d) {
  var g = String(Number(d.grade) || ''), want = {}; if (!g || (!d.all && (!Array.isArray(d.people) || !d.people.length))) throw new Error('Chưa chọn học sinh nào để xóa.');
  (d.people || []).forEach(function (p) { want[who_(p.name, p.cls)] = 1; });
  return locked_(R_SHEET, function () {
    var s = sheet_(R_SHEET, R_HEAD), x = sheet_(X_SHEET, X_HEAD), id = 'x' + Date.now(), keep = [], drop = [];
    rows_(s, 13).forEach(function (r) { if (r[3] === g && (d.all || want[who_(r[1], r[2])])) drop.push(r.concat([id])); else keep.push(r); });
    if (drop.length) { add_(x, 14, drop); refill_(s, 13, keep); }
    return { ok: true, n: drop.length, id: id };
  });
}
function resBack_(d) {
  return locked_(R_SHEET, function () {
    var s = sheet_(R_SHEET, R_HEAD), x = sheet_(X_SHEET, X_HEAD), keep = [], back = [];
    rows_(x, 14).forEach(function (r) { if (d.id && r[13] === d.id) back.push(r.slice(0, 13)); else keep.push(r); });
    if (back.length) { add_(s, 13, back); refill_(x, 14, keep); }
    return { ok: true, n: back.length };
  });
}

/* ---- TÀI KHOẢN: kiếm tiền bằng câu ôn tập, mua bò ----
   Mỗi câu chỉ trả tiền một lần cho mỗi học sinh. PIN chỉ lưu dạng mã hóa. */
function accKey_(d) {
  var n = text_(d.name, 60).normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase(), c = text_(d.cls, 12).replace(/\s+/g, '').toUpperCase(), g = Number((/^(1[0-2]|[3-9])(?!\d)/.exec(c) || [])[1]);
  if (n.length < 2 || !g) throw new Error('Tên hoặc lớp chưa đúng.');
  return { key: n + '|' + c, grade: g, cls: c };
}
function hash_(s) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8).map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join(''); }
function pinHash_(key, pin) { return hash_('duabo|' + key + '|' + pin); }
function accToken_(h) { return hash_('phien|' + h); }
function accRow_(s, key) {
  var n = s.getLastRow() - 1; if (n < 1) return 0;
  var v = s.getRange(2, 1, n, 1).getDisplayValues(); for (var i = 0; i < n; i++) if (v[i][0] === key) return i + 2;
  return 0;
}
function accRead_(s, at) {
  var r = s.getRange(at, 1, 1, 10).getDisplayValues()[0];
  return { r: r, pin: r[4], money: Number(r[5]) || 0, earned: Number(r[6]) || 0, owned: r[7] ? r[7].split(', ') : [], paid: r[8] ? r[8].split(' ') : [] };
}
function accSave_(s, at, a) {
  s.getRange(at, 5, 1, 6).setNumberFormat('@').setValues([[a.pin, String(a.money), String(a.earned), a.owned.join(', '), a.paid.join(' '), Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm')]]);
}
function accView_(a) { return { ok: true, money: a.money, earned: a.earned, owned: a.owned, paid: a.paid, token: accToken_(a.pin) }; }
function accFind_(d) {
  var s = sheet_(A_SHEET, A_HEAD), at = accRow_(s, accKey_(d).key);
  return { ok: true, exists: !!at, pin: !!at && !!accRead_(s, at).pin };
}
function accOpen_(d) {
  var k = accKey_(d), pin = String(d.pin); if (!/^\d{4}$/.test(pin)) throw new Error('Mã PIN gồm đúng 4 chữ số.');
  var c = CacheService.getScriptCache(), ck = 'pin' + hash_(k.key).slice(0, 30), n = Number(c.get(ck) || 0);
  if (n >= 5) throw new Error('Nhập sai PIN quá nhiều lần. Em thử lại sau 10 phút hoặc nhờ thầy cô đặt lại PIN.');
  var s = sheet_(A_SHEET, A_HEAD), h = pinHash_(k.key, pin);
  function check(a) {
    if (a.pin !== h) { c.put(ck, String(n + 1), 600); throw new Error('Mã PIN chưa đúng. Nếu quên, em nhờ thầy cô đặt lại PIN.'); }
    return accView_(a);
  }
  // Tài khoản đã có PIN thì chỉ đọc, không cần khóa
  var at = accRow_(s, k.key), a = at ? accRead_(s, at) : null; if (a && a.pin) return check(a);
  return locked_('tk' + k.key, function () {
    var at = accRow_(s, k.key), a = at ? accRead_(s, at) : null; if (a && a.pin) return check(a);
    if (a) { a.pin = h; accSave_(s, at, a); return accView_(a); }
    a = { pin: h, money: 0, earned: 0, owned: [], paid: [] };
    // appendRow tự giành một dòng trống, hai em tạo tài khoản cùng lúc không đè lên nhau
    s.appendRow([safe_(k.key, 80), safe_(text_(d.name, 60).replace(/\s+/g, ' ').trim(), 60), k.cls, String(k.grade), h, '0', '0', '', '', Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm')]);
    return accView_(a);
  });
}
function accAuth_(d, f) {
  var k = accKey_(d);
  return locked_('tk' + k.key, function () {
    var s = sheet_(A_SHEET, A_HEAD), at = accRow_(s, k.key), a = at ? accRead_(s, at) : null;
    if (!a || !a.pin || accToken_(a.pin) !== d.token) return { ok: false, relog: true, error: 'Em cần đăng nhập lại bằng mã PIN.' };
    if (f(a) !== false) accSave_(s, at, a);
    return accView_(a);
  });
}
function accEarn_(d) {
  if (!Array.isArray(d.items) || d.items.length > 200) throw new Error('Dữ liệu không hợp lệ.');
  return accAuth_(d, function (a) {
    var has = {}, add = 0; a.paid.forEach(function (x) { has[x] = 1; });
    d.items.forEach(function (x) { var id = text_(x && x.id, 12); if (!/^[a-z0-9]+$/.test(id) || has[id] || !TIEN[x.lv]) return; has[id] = 1; a.paid.push(id); add += TIEN[x.lv]; });
    a.money += add; a.earned += add; return add > 0;
  });
}
function accBuy_(d) {
  var name = String(d.team), gia = Object.prototype.hasOwnProperty.call(GIA_BO, name) ? GIA_BO[name] : 0; if (!gia) throw new Error('Không có cặp bò này.');
  return accAuth_(d, function (a) {
    if (a.owned.indexOf(name) >= 0) return false;
    if (a.money < gia) throw new Error('Em còn thiếu ' + (gia - a.money) + '$ để mua cặp bò này.');
    a.money -= gia; a.owned.push(name);
  });
}
function accReset_(d) {
  return locked_('tk' + d.key, function () {
    var s = sheet_(A_SHEET, A_HEAD), at = accRow_(s, String(d.key)); if (!at) throw new Error('Không tìm thấy tài khoản.');
    var a = accRead_(s, at); a.pin = ''; accSave_(s, at, a); CacheService.getScriptCache().remove('pin' + hash_(String(d.key)).slice(0, 30));
    return { ok: true };
  });
}
// Xóa tài khoản: chép sang trang TaiKhoan_da_xoa rồi để trống dòng cũ.
// Không rút dòng đó khỏi trang, vì các dòng bên dưới sẽ dồn lên trong lúc em khác đang ghi tiền.
function accDel_(d) {
  var key = String(d.key || ''); if (!key) throw new Error('Chưa chọn tài khoản để xóa.');
  return locked_('tk' + key, function () {
    var s = sheet_(A_SHEET, A_HEAD), at = accRow_(s, key), id = 'x' + Date.now() + Math.floor(Math.random() * 1000); if (!at) throw new Error('Không tìm thấy tài khoản.');
    var r = accRead_(s, at).r; r[0] = safe_(r[0], 80); r[1] = safe_(r[1], 60);
    locked_(AX_SHEET, function () {
      var x = sheet_(AX_SHEET, AX_HEAD), to = x.getLastRow() + 1; if (x.getMaxRows() < to) x.insertRowsAfter(x.getMaxRows(), 100);
      x.getRange(to, 1, 1, 11).setNumberFormat('@').setValues([r.concat([id])]);
    });
    s.getRange(at, 1, 1, 10).clearContent(); CacheService.getScriptCache().remove('pin' + hash_(key).slice(0, 30));
    return { ok: true, id: id };
  });
}
function accBack_(d) {
  var x = sheet_(AX_SHEET, AX_HEAD), r = rows_(x, 11).filter(function (v) { return d.id && v[10] === d.id; })[0]; if (!r) throw new Error('Không tìm thấy tài khoản đã xóa.');
  return locked_('tk' + r[0], function () {
    var s = sheet_(A_SHEET, A_HEAD); if (accRow_(s, r[0])) throw new Error('Em này đã tạo tài khoản mới cùng tên và lớp, nên không khôi phục được tài khoản cũ.');
    s.appendRow([safe_(r[0], 80), safe_(r[1], 60), r[2], r[3], '', '0', '0', '', '', '']);
    accSave_(s, accRow_(s, r[0]), { pin: r[4], money: Number(r[5]) || 0, earned: Number(r[6]) || 0, owned: r[7] ? r[7].split(', ') : [], paid: r[8] ? r[8].split(' ') : [] });
    // Bỏ mã lần xóa để không khôi phục hai lần
    locked_(AX_SHEET, function () { rows_(x, 11).forEach(function (v, i) { if (v[10] === d.id) x.getRange(i + 2, 11, 1, 1).setValues([['Đã khôi phục']]); }); });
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
  return locked_('cupMoi', function () {
    var code; do { code = String(1000 + Math.floor(Math.random() * 9000)); } while (cGet_('cup' + code));
    cPut_('cup' + code, { code: code, grade: Number(d.grade), status: 'wait', qs: d.qs, players: d.players.map(function (p) { return { name: text_(p.name, 60), cls: text_(p.cls, 12), team: Number(p.team) || 0 }; }) });
    for (var i = 0; i < 4; i++) cPut_('cup' + code + 'p' + i, { key: '', n: 0, right: 0, ms: 0 });
    return { ok: true, cup: cupView_(code) };
  });
}
function cupJoin_(d) {
  return locked_('cup' + d.code, function () {
    var c = cup_(d.code), i = Number(d.i), key = text_(d.key, 40); if (!c.players[i] || !key) throw new Error('Yêu cầu không hợp lệ.');
    var x = cupP_(c.code, i); if (x.key && x.key !== key) throw new Error('Tên này đã có người vào trên máy khác. Em báo thầy cô nhé.');
    x.key = key; cPut_('cup' + c.code + 'p' + i, x);
    return { ok: true, qs: c.qs, cup: cupView_(c.code) };
  });
}
function cupStart_(code) {
  return locked_('cup' + code, function () { var c = cup_(code); if (c.status === 'wait') { c.status = 'run'; cPut_('cup' + c.code, c); } return { ok: true, cup: cupView_(c.code) }; });
}
// Cho một học sinh vào lại bằng máy khác, giữ nguyên điểm đã có
function cupFree_(d) {
  return locked_('cup' + d.code, function () { var c = cup_(d.code), i = Number(d.i), x = cupP_(c.code, i); x.key = ''; cPut_('cup' + c.code + 'p' + i, x); return { ok: true, cup: cupView_(c.code) }; });
}
function cupPush_(d) {
  var c = cup_(d.code), i = Number(d.i), x = cupP_(c.code, i);
  if (!x.key || x.key !== d.key) throw new Error('Máy này không còn giữ chỗ trong trận.');
  var n = Math.floor(Number(d.n)), r = Math.floor(Number(d.right)), ms = Math.round(Number(d.ms));
  if (c.status === 'run' && n > x.n && n <= c.qs.length && r >= x.right && r <= n && ms >= x.ms) { x.n = n; x.right = r; x.ms = ms; cPut_('cup' + c.code + 'p' + i, x); }
  if (c.status === 'run' && x.n === c.qs.length && c.players.every(function (_, k) { return cupP_(c.code, k).n === c.qs.length; })) locked_('cup' + c.code, function () { return cupEnd_(c.code); });
  return { ok: true, cup: cupView_(c.code) };
}
// Hạng: nhiều câu đúng hơn, bằng nhau thì tốn ít thời gian trả lời hơn. Bạn chưa làm câu nào xếp sau. Chỉ ghi vào Sheet một lần.
function cupEnd_(code) {
  var c = cup_(code); if (c.status !== 'run') return { ok: true, cup: cupView_(c.code) };
  var l = c.players.map(function (p, i) { var x = cupP_(c.code, i); return { i: i, p: p, x: x }; }).sort(function (a, b) { return b.x.right - a.x.right || (a.x.n ? 0 : 1) - (b.x.n ? 0 : 1) || a.x.ms - b.x.ms || a.i - b.i; });
  c.ranks = []; l.forEach(function (o, k) { c.ranks[o.i] = k + 1; }); c.status = 'end'; cPut_('cup' + c.code, c);
  var s = sheet_(C_SHEET, C_HEAD), at = s.getLastRow() + 1, t = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm');
  s.getRange(at, 1, 4, 9).setNumberFormat('@').setValues(l.map(function (o, k) { return [t, String(c.grade), String(k + 1), safe_(o.p.name, 60), safe_(o.p.cls, 12), String(o.x.right), String(c.qs.length), String(Math.round(o.x.ms / 1000)), c.code]; }));
  return { ok: true, cup: cupView_(c.code) };
}
