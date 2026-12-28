(function () {
  'use strict';
  var B = window.Bank, $ = function (s) { return document.querySelector(s); }, API = window.API_URL, pw = '', bank = [], practice = [], accs = [], results = [], HEAD = ['Lớp', 'Vòng', 'Câu hỏi', 'A', 'B', 'C', 'D', 'Đáp án', 'Giải thích'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function post(o) { o.pw = pw; return fetch(API, { method: 'POST', body: JSON.stringify(o) }).then(function (r) { return r.json(); }, function () { throw new Error('Không kết nối được với Google Sheet. Kiểm tra mạng hoặc link /exec trong config.js.'); }).then(function (d) { if (!d.ok) throw new Error(d.error || 'Có lỗi ở máy chủ.'); return d; }); }
  function dl(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); }
  // Vị trí đáp án đúng trải đều A-D, cố định theo nội dung câu
  function toRow(x) { return row(x, B.ROUND); }
  function toRowP(x) { return row(x, B.LEVEL); }
  function row(x, names) { var i = parseInt(B.id(x), 36) % 4, o = x.o.slice(1); o.splice(i, 0, x.o[0]); return [String(x.g), names[x.r], x.q].concat(o, ['ABCD'[i], x.e]); }
  function sorted(l) { return l.map(function (x, i) { return [x, i]; }).sort(function (a, b) { return a[0].g - b[0].g || a[0].r - b[0].r || a[1] - b[1]; }).map(function (a) { return a[0]; }); }

  function table(list, names) {
    var c = B.count(list), h = '<table><tr><th>Lớp</th>' + [1, 2, 3].map(function (r) { return '<th>' + names[r] + '</th>'; }).join('') + '<th>Tổng</th></tr>';
    B.GRADES.forEach(function (g) { var a = [1, 2, 3].map(function (r) { return c[g + '-' + r] || 0; }); h += '<tr><td>' + g + '</td>' + a.map(function (n) { return '<td>' + n + '</td>'; }).join('') + '<td>' + (a[0] + a[1] + a[2]) + '</td></tr>'; });
    return h + '</table>';
  }
  function counts() { $('#cnt').innerHTML = table(bank, B.ROUND); $('#cntp').innerHTML = table(practice, B.LEVEL); }
  function getRows(a) { return fetch(API + '?a=' + a).then(function (r) { return r.json(); }).then(function (d) { if (!d.ok) throw new Error(d.error); return d.rows || []; }); }
  var canDel = false, canAcc = false, fresh = false; // máy chủ đã có phần tài khoản và ngân hàng ôn tập
  function loadBank() {
    if (!API) { bank = B.builtin(); practice = B.builtin('p'); counts(); return Promise.resolve(); }
    return Promise.all([getRows('questions'), fresh ? getRows('practice') : []]).then(function (l) { bank = B.merge(B.parseRows(l[0])); practice = B.merge(B.parseRows(l[1], 'p'), 'p'); counts(); });
  }
  function open() {
    $('#slog').hidden = true; $('#app').hidden = false;
    (API ? fetch(API + '?a=ver').then(function (r) { return r.json(); }).then(function (d) { fresh = d.ver >= 2; canDel = d.ver >= 3; canAcc = d.ver >= 7; }) : Promise.resolve()).then(function () {
      if (API && !fresh) { $('#conn').hidden = false; $('#conn').innerHTML = '<strong>Google Sheet đang chạy Code.gs cũ.</strong> Tài khoản và tiền của học sinh đang lưu tạm trên từng máy. Thầy dán Code.gs mới vào Apps Script, rồi vào Triển khai, Quản lý các tùy chọn triển khai, bấm bút chì, chọn Phiên bản mới.'; }
      loadAcc(); return loadBank();
    }).catch(function (e) { $('#cnt').innerHTML = '<p class="bad">Chưa tải được câu hỏi. ' + esc(e.message) + '</p>'; }); resumeCup(); if (API) loadResults(); else { drawRank(); $('#res').innerHTML = '<p>' + OFF + '</p>'; }
  }

  $('#lf').onsubmit = function (ev) { ev.preventDefault(); pw = $('#pw').value; $('#le').textContent = 'Đang kiểm tra…'; post({ a: 'login' }).then(function () { $('#le').textContent = ''; open(); }).catch(function (e) { $('#le').textContent = e.message; }); };
  $('#expp').onclick = function () { dl(Xlsx.write('OnTap', [HEAD.map(function (h, i) { return i === 1 ? 'Mức' : h; })].concat(sorted(practice).map(toRowP)), [7, 12, 60, 22, 22, 22, 22, 9, 50]), 'ngan-hang-on-tap.xlsx'); };
  $('#exp').onclick = function () { dl(Xlsx.write('CauHoi', [HEAD].concat(sorted(bank).map(toRow)), [7, 12, 60, 22, 22, 22, 22, 9, 50]), 'cau-hoi-dua-bo.xlsx'); };

  $('#file').onchange = async function () {
    var f = this.files[0], P = $('#prev'); if (!f) return; P.innerHTML = '<p>Đang đọc file…</p>';
    try {
      var sh = await Xlsx.read(await f.arrayBuffer()), s = null, hi = -1;
      sh.some(function (x) { hi = x.rows.findIndex(function (r) { return r && /^\s*lớp\s*$/i.test(r[0] || '') && /vòng|mức/i.test(r[1] || ''); }); if (hi >= 0) s = x; return hi >= 0; });
      if (!s) throw new Error('Không thấy dòng tiêu đề (Lớp, Vòng hoặc Mức, Câu hỏi, A, B, C, D, Đáp án, Giải thích). Thầy dùng đúng file mẫu nhé.');
      var good = [], bad = [], seen = {}, src = /mức/i.test(s.rows[hi][1]) ? 'p' : ''; // cột Mức là ngân hàng ôn tập, cột Vòng là câu trong cuộc đua
      for (var i = hi + 1; i < s.rows.length; i++) {
        var r = s.rows[i]; if (!r || !r.some(function (c) { return String(c || '').trim(); })) continue;
        var p = B.parseRow(r, src); if (p.q) { var k = B.id(p.q); if (seen[k]) p = { err: 'trùng với dòng ' + seen[k] }; else seen[k] = i + 1; }
        if (p.err) bad.push([i + 1, p.err, r[2]]); else good.push(p.q);
      }
      preview(good, bad, src);
    } catch (e) { P.innerHTML = '<p class="bad">' + esc(e.message) + '</p>'; }
    this.value = '';
  };
  function preview(good, bad, src) {
    var names = src ? B.LEVEL : B.ROUND, h = '<div class="note">' + (src ? 'Ngân hàng ôn tập: ' : 'Câu hỏi trong cuộc đua: ') + '<strong>' + good.length + ' câu hợp lệ</strong>' + (bad.length ? ', <strong class="bad">' + bad.length + ' dòng bị lỗi sẽ không được lưu</strong>' : '') + '.</div>';
    if (bad.length) h += '<div class="scroll"><table><tr><th>Dòng</th><th>Lỗi</th><th>Câu hỏi</th></tr>' + bad.map(function (b) { return '<tr><td>' + b[0] + '</td><td class="bad">' + esc(b[1]) + '</td><td>' + esc(b[2]) + '</td></tr>'; }).join('') + '</table></div>';
    if (good.length) {
      h += '<div class="scroll"><table><tr><th>Lớp</th><th>' + (src ? 'Mức' : 'Vòng') + '</th><th>Câu hỏi</th><th>Đáp án đúng</th><th>Phương án khác</th></tr>' + good.slice(0, 200).map(function (x) { return '<tr><td>' + x.g + '</td><td>' + names[x.r] + '</td><td>' + esc(x.q) + '</td><td class="good">' + esc(x.o[0]) + '</td><td>' + esc(x.o.slice(1).join(' / ')) + '</td></tr>'; }).join('') + '</table></div>' + (good.length > 200 ? '<p>Bảng chỉ hiện 200 câu đầu.</p>' : '');
      h += '<div style="margin-top:14px"><label class="mode"><input type="radio" name="m" value="add" checked><span><strong>Thêm vào</strong> câu hỏi đang có</span></label><label class="mode"><input type="radio" name="m" value="rep"><span><strong>Thay thế</strong> câu hỏi cũ của những lớp và ' + (src ? 'mức' : 'vòng') + ' có trong file</span></label></div><div class="row"><button class="btn" id="sv">Lưu câu hỏi</button></div><p class="err" id="se" role="status"></p>';
    }
    $('#prev').innerHTML = h; if (good.length) $('#sv').onclick = function () { saveQ(good, src); };
  }
  function saveQ(good, src) {
    var need = src ? B.NEED_P : B.NEED, names = src ? B.LEVEL : B.ROUND, rep = $('input[name=m]:checked').value === 'rep', c = B.count(good), se = $('#se'), b = $('#sv');
    if (rep) { var few = Object.keys(c).filter(function (k) { return c[k] < need[k.split('-')[1]]; }); if (few.length) { se.textContent = 'Chưa thay được vì thiếu câu: ' + few.map(function (k) { var a = k.split('-'); return 'lớp ' + a[0] + ' ' + names[a[1]].toLowerCase() + ' có ' + c[k] + ', cần ít nhất ' + need[a[1]]; }).join('; ') + '. Thầy bổ sung hoặc chọn Thêm vào.'; return; } }
    if (!API) { se.textContent = 'Chưa lưu được vì game chưa kết nối Google Sheet.'; return; }
    if (src && !fresh) { se.textContent = 'Cần dán Code.gs mới vào Google Sheet trước khi lưu ngân hàng ôn tập.'; return; }
    b.disabled = true; se.textContent = 'Đang lưu…';
    // Đọc lại bản mới nhất trước khi ghi
    loadBank().then(function () {
      var ids = {}; good.forEach(function (x) { ids[B.id(x)] = 1; });
      var next = (src ? practice : bank).filter(function (x) { return !ids[B.id(x)] && !(rep && c[x.g + '-' + x.r]); }).concat(good);
      return post({ a: 'save', bank: src, rows: sorted(next).map(src ? toRowP : toRow) }).then(function (d) { if (src) practice = next; else bank = next; counts(); $('#prev').innerHTML = '<div class="note good">Đã lưu. Kho hiện có ' + d.saved + ' câu. Máy học sinh nhận câu mới khi mở lại game có mạng.</div>'; });
    }).catch(function (e) { b.disabled = false; se.textContent = 'Chưa lưu được. ' + e.message; });
  }

  var OFF = 'Kết quả sẽ hiện ở đây sau khi nối Google Sheet.';
  /* ---- bảng xếp hạng theo khối và theo lớp ---- */
  var grade = 0, klass = '', STAGE = ['Chưa qua sơ loại', 'Vào bán kết', 'Vào chung kết', 'Vô địch'], RN = { 'Sơ loại': 1, 'Bán kết': 2, 'Chung kết': 3 };
  var PTS = { 1: 10, 2: 20, 3: 50 };
  // Kết quả của bản game trước chưa có cột Điểm nên quy đổi theo tỉ lệ câu đúng
  function points(r) { var rd = RN[r[5]]; return +r[12] || Math.round((+r[6] || 0) / (+r[7] || 10) * 10) * PTS[rd]; }
  // c để trống là cả khối, có tên lớp thì hạng tính riêng trong lớp đó
  function board(g, c) {
    var P = {};
    results.forEach(function (r) {
      var rd = RN[r[5]]; if (+r[3] !== g || !rd || (c && r[2] !== c)) return;
      var k = r[1].normalize('NFC').trim().toLowerCase() + '|' + r[2], p = P[k] || (P[k] = { key: k, name: r[1], cls: r[2], best: {}, stage: 0 });
      var right = points(r), sec = +r[10] || 0, b = p.best[rd];
      if (r[9] === 'Đạt' && rd > p.stage) { p.stage = rd; }
      if (!b || right > b.right || (right === b.right && sec < b.sec)) p.best[rd] = { right: right, sec: sec, team: r[4] };
    });
    var l = Object.keys(P).map(function (k) {
      var p = P[k]; p.right = 0; p.sec = 0; [1, 2, 3].forEach(function (i) { var b = p.best[i]; if (b) { p.right += b.right; p.sec += b.sec; p.team = b.team; } }); return p;
    }).sort(function (a, b) { return b.stage - a.stage || b.right - a.right || a.sec - b.sec || a.name.localeCompare(b.name, 'vi'); });
    l.forEach(function (p, i) { var q = l[i - 1]; p.no = q && q.stage === p.stage && q.right === p.right && q.sec === p.sec ? q.no : i + 1; });
    return l;
  }
  function classes(g) { var o = {}; board(g).forEach(function (p) { o[p.cls] = (o[p.cls] || 0) + 1; }); return Object.keys(o).sort(function (a, b) { return a.localeCompare(b, 'vi', { numeric: true }); }).map(function (c) { return { c: c, n: o[c] }; }); }
  // So sánh các lớp bằng điểm trung bình để lớp đông và lớp ít bạn chơi ngang nhau
  function versus(g) {
    var l = classes(g).map(function (x) { var b = board(g, x.c); return { c: x.c, n: x.n, avg: Math.round(b.reduce(function (s, p) { return s + p.right; }, 0) / x.n), win: b.filter(function (p) { return p.stage === 3; }).length, top: b[0].name }; }).sort(function (a, b) { return b.avg - a.avg || b.win - a.win || a.c.localeCompare(b.c, 'vi', { numeric: true }); });
    l.forEach(function (x, i) { var q = l[i - 1]; x.no = q && q.avg === x.avg && q.win === x.win ? q.no : i + 1; }); return l;
  }
  function time(s) { return Math.floor(s / 60) + ' phút ' + s % 60 + ' giây'; }
  /* Đánh dấu học sinh trên bảng để đưa vào siêu cúp hoặc xóa khỏi bảng */
  var sel = {}, cupSel = null, undo = null, asking = '';
  function where() { return klass ? 'lớp ' + esc(klass) : 'khối ' + grade; }
  function chosen() { return board(grade).filter(function (p) { return sel[p.key]; }); }
  function drawPick(msg, bad) {
    var E = $('#pick'), l = chosen(), n = l.length, all = asking === 'all'; if (!E) return;
    var h = '<p class="cnt"><strong>' + (n ? 'Đã chọn ' + n + ' bạn' : 'Chưa chọn bạn nào') + '.</strong> ' + (n === 4 ? 'Đủ 4 bạn để tranh siêu cúp.' : 'Đánh dấu đúng 4 bạn để tranh siêu cúp, hoặc các bạn cần xóa khỏi bảng.') + '</p>';
    if (asking) {
      var names = (all ? board(grade, klass) : l).map(function (p) { return esc(p.name) + ' (' + esc(p.cls) + ')'; });
      h += '<div class="ask" role="alertdialog" aria-label="Xác nhận xóa"><p><strong>Xóa ' + (all ? 'cả bảng ' + where() + ', ' + names.length + ' bạn' : names.length + ' bạn khỏi bảng khối ' + grade) + '?</strong> ' + names.slice(0, 8).join(', ') + (names.length > 8 ? ' và ' + (names.length - 8) + ' bạn khác' : '') + '. Kết quả các chặng của những bạn này sẽ bị xóa. Tài khoản, tiền và bò vẫn còn.</p><div class="row"><button class="btn" id="dy">Xóa</button><button class="btn alt" id="dn">Không xóa</button></div></div>';
    } else h += '<div class="row"><button class="btn" id="tc"' + (n === 4 ? '' : ' disabled') + '>Đưa 4 bạn vào siêu cúp</button><button class="btn alt" id="td"' + (n ? '' : ' disabled') + '>Xóa bạn đã chọn</button><button class="btn alt" id="ta">Xóa cả bảng ' + where() + '</button>' + (n ? '<button class="btn alt" id="tn">Bỏ chọn</button>' : '') + '</div>';
    E.innerHTML = h + '<p class="' + (bad ? 'err' : 'good') + '" id="pm" role="status">' + (msg || '') + (undo && !asking ? ' ' + UNDO : '') + '</p>';
    var on = function (i, f) { var b = $(i); if (b) b.onclick = f; }, ask = function (k) { return function () { if (!canDel) return drawPick('Muốn xóa, thầy cần dán Code.gs mới vào Apps Script rồi triển khai Phiên bản mới.', true); asking = k; drawPick(); $('#dn').focus(); }; };
    on('#td', ask('some')); on('#ta', ask('all')); on('#dn', function () { asking = ''; drawPick(); });
    on('#tn', function () { sel = {}; drawRank(); });
    on('#tc', function () {
      if (cup) return drawPick('Đang có một trận siêu cúp. Thầy kết thúc trận đó rồi chọn lại.', true);
      cupSel = l.map(function (p) { return p.key; }); drawCup(); $('#scup').scrollIntoView({ behavior: 'smooth' });
    });
    on('#dy', function () {
      this.disabled = true; $('#dn').disabled = true; $('#pm').textContent = 'Đang xóa…';
      var full = all && !klass, gone = all ? board(grade, klass) : l;
      post({ a: 'resDel', grade: grade, all: full, people: full ? [] : gone.map(function (p) { return { name: p.name, cls: p.cls }; }) }).then(function (d) {
        asking = ''; sel = {}; cupSel = null; undo = d.n ? d.id : null; said = 'Đã xóa ' + (all ? 'cả bảng ' + where() : l.length + ' bạn khỏi bảng') + '.'; return loadResults();
      }).catch(function (e) { asking = ''; drawPick(esc(e.message), true); });
    });
    on('#un', giveBack);
  }
  var said = '', UNDO = '<button class="btn alt mini" id="un">Khôi phục lần xóa vừa rồi</button>';
  function giveBack() { this.disabled = true; post({ a: 'resBack', id: undo }).then(function () { undo = null; said = 'Đã khôi phục.'; return loadResults(); }).catch(function (e) { $('#pm').textContent = e.message; }); }
  function drawRank() {
    if (!grade) { grade = B.GRADES.filter(function (g) { return board(g).length; })[0] || 6; }
    $('#gr').innerHTML = B.GRADES.map(function (g) { return '<button data-g="' + g + '" aria-pressed="' + (g === grade) + '">Khối ' + g + '</button>'; }).join('');
    document.querySelectorAll('#gr button').forEach(function (b) { b.onclick = function () { grade = +b.dataset.g; klass = ''; sel = {}; cupSel = null; undo = null; drawRank(); $('#gr [aria-pressed=true]').focus({ preventScroll: true }); }; });
    var cs = classes(grade); if (!cs.some(function (x) { return x.c === klass; })) klass = '';
    $('#gc').innerHTML = cs.length ? [{ c: '', n: 0 }].concat(cs).map(function (x) { return '<button data-c="' + esc(x.c) + '" aria-pressed="' + (x.c === klass) + '">' + (x.c ? esc(x.c) + ' <small>' + x.n + ' bạn</small>' : 'Cả khối') + '</button>'; }).join('') : '';
    var go = function (c) { klass = c; undo = null; asking = ''; drawRank(); };
    document.querySelectorAll('#gc button').forEach(function (b) { b.onclick = function () { go(b.dataset.c); $('#gc [aria-pressed=true]').focus({ preventScroll: true }); }; });
    drawCup(); var l = board(grade, klass), all = {}, E = $('#rank'); if (klass) board(grade).forEach(function (p) { all[p.key] = p.no; }); $('#rx').disabled = !l.length; $('#rx').style.opacity = l.length ? 1 : .5;
    if (!l.length) { E.innerHTML = '<div class="note">' + (API ? 'Khối ' + grade + ' chưa có học sinh nào thi đấu.' : OFF) + '</div>' + (undo ? '<div id="pick" class="pick"><p class="good" id="pm">' + said + ' ' + UNDO + '</p></div>' : ''); said = ''; if (undo) $('#un').onclick = giveBack; return; }
    E.innerHTML = '<div class="top">' + [1, 0, 2].map(function (i) { var p = l[i]; return p ? '<div class="p' + (i + 1) + '"><canvas width="600" height="' + (i ? 380 : 400) + '" data-t="' + esc(p.team) + '" data-n="' + esc(Art.shortName(p.name)) + '" data-w="' + (i === 0 ? 1 : '') + '"></canvas><div class="step"><b>' + p.no + '</b><strong>' + esc(p.name) + '</strong><span>Lớp ' + esc(p.cls) + '</span><span>' + STAGE[p.stage] + ', ' + p.right + '/800 điểm</span></div></div>' : '<div></div>'; }).join('') + '</div>' +
      '<div id="pick" class="pick"></div><div class="scroll"><table><tr><th>Chọn</th><th>Hạng</th><th>Họ tên</th><th>' + (klass ? 'Hạng khối' : 'Lớp') + '</th><th>Thành tích</th><th>Điểm</th><th>Thời gian</th></tr>' + l.slice(0, 200).map(function (p) { return '<tr><td><label class="ck"><input type="checkbox" data-k="' + esc(p.key) + '"' + (sel[p.key] ? ' checked' : '') + ' aria-label="Chọn ' + esc(p.name) + '"></label></td><td>' + p.no + '</td><td><strong>' + esc(p.name) + '</strong></td><td>' + (klass ? all[p.key] : esc(p.cls)) + '</td><td><span class="tag s' + p.stage + '">' + STAGE[p.stage] + '</span></td><td>' + p.right + '/800</td><td>' + time(p.sec) + '</td></tr>'; }).join('') + '</table></div>' +
      (!klass && cs.length > 1 ? '<h3>Xếp hạng giữa các lớp khối ' + grade + '</h3><p>Tính theo điểm trung bình của các bạn đã thi. Bấm tên lớp để xem bảng của lớp đó.</p><div class="scroll"><table id="vs"><tr><th>Hạng</th><th>Lớp</th><th>Số bạn</th><th>Điểm trung bình</th><th>Vô địch</th><th>Dẫn đầu lớp</th></tr>' + versus(grade).map(function (x) { return '<tr><td>' + x.no + '</td><td><button class="btn alt mini" data-go="' + esc(x.c) + '">' + esc(x.c) + '</button></td><td>' + x.n + '</td><td>' + x.avg + '/800</td><td>' + x.win + ' bạn</td><td>' + esc(x.top) + '</td></tr>'; }).join('') + '</table></div>' : '');
    E.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { go(b.dataset.go); $('#srank').scrollIntoView({ behavior: 'smooth' }); }; });
    E.querySelectorAll('[data-k]').forEach(function (b) { b.onchange = function () { if (b.checked) sel[b.dataset.k] = 1; else delete sel[b.dataset.k]; asking = ''; drawPick(); }; });
    drawPick(said); said = '';
    E.querySelectorAll('canvas').forEach(function (cv) {
      var t = Art.TEAMS.findIndex(function (x) { return x.name === cv.dataset.t; }), c = cv.getContext('2d'); if (t < 0) t = 0;
      c.translate(342, cv.height - 18); c.scale(1.36, 1.36); Art.team(c, t, 1, { still: true, name: cv.dataset.n, mine: !!cv.dataset.w, wreath: !!cv.dataset.w });
    });
  }
  $('#rr').onclick = function () { if (API) loadResults(); };
  $('#rx').onclick = function () { dl(Xlsx.write(klass ? 'Lop ' + klass : 'Khoi ' + grade, [['Hạng', 'Họ tên', 'Lớp', 'Thành tích', 'Điểm', 'Thời gian (giây)']].concat(board(grade, klass).map(function (p) { return [p.no, p.name, p.cls, STAGE[p.stage], p.right, p.sec]; })), [8, 28, 10, 20, 15, 17]), 'xep-hang-' + (klass ? 'lop-' + klass : 'khoi-' + grade) + '.xlsx'); };

  /* ---- siêu cúp ---- */
  var cup = null, cupT = 0;
  function drawCup(msg) {
    if (cup) return; var E = $('#cup'), l = board(grade); $('#cg').textContent = grade;
    if (!API) { E.innerHTML = '<div class="note">Siêu cúp dùng được sau khi nối Google Sheet.</div>'; return; }
    if (l.length < 4) { E.innerHTML = '<div class="note">Khối ' + grade + ' mới có ' + l.length + ' bạn trên bảng xếp hạng, cần ít nhất 4 bạn.</div>'; return; }
    var pre = (cupSel || []).map(function (k) { return l.findIndex(function (p) { return p.key === k; }); }).filter(function (i) { return i >= 0; }), mine = pre.length === 4; if (!mine) pre = [0, 1, 2, 3];
    E.innerHTML = '<div class="four">' + [0, 1, 2, 3].map(function (i) { return '<div><canvas width="600" height="380"></canvas><label for="cp' + i + '" class="sr">Bạn thứ ' + (i + 1) + '</label><select id="cp' + i + '">' + l.slice(0, 200).map(function (p, k) { return '<option value="' + k + '"' + (k === pre[i] ? ' selected' : '') + '>' + p.no + '. ' + esc(p.name) + ', ' + esc(p.cls) + '</option>'; }).join('') + '</select><small></small></div>'; }).join('') + '</div><p>' + (mine ? 'Đây là 4 bạn thầy đã chọn trên bảng xếp hạng.' : 'Game chọn sẵn 4 bạn đầu bảng. Thầy đổi bạn khác ở từng ô, hoặc đánh dấu 4 bạn trên bảng xếp hạng.') + '</p><div class="row"><button class="btn" id="cm">Mở trận siêu cúp</button></div><p class="err" id="ce" role="alert"></p>';
    function picks() { return [0, 1, 2, 3].map(function (i) { return l[+$('#cp' + i).value]; }); }
    function teams(ps) { var used = {}, out = ps.map(function (p) { var t = Art.TEAMS.findIndex(function (x) { return x.name === p.team; }); if (t < 0 || used[t]) return -1; used[t] = 1; return t; }); return out.map(function (t) { if (t >= 0) return t; for (var k = 0; k < Art.TEAMS.length; k++) if (!used[k]) { used[k] = 1; return k; } }); }
    function paint() { var ps = picks(), ts = teams(ps), ns = Art.shortNames(ps); E.querySelectorAll('.four>div').forEach(function (d, i) { var cv = d.querySelector('canvas'), c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 600, 380); c.translate(342, 362); c.scale(1.36, 1.36); Art.team(c, ts[i], 1, { still: true, name: ns[i] }); d.querySelector('small').textContent = STAGE[ps[i].stage] + ', ' + ps[i].right + '/800 điểm'; }); }
    E.querySelectorAll('select').forEach(function (x) { x.onchange = paint; }); paint(); if (msg) $('#ce').textContent = msg;
    $('#cm').onclick = function () {
      var ps = picks(), ts = teams(ps); if (new Set(ps).size < 4) { $('#ce').textContent = 'Có bạn được chọn hai lần. Thầy chọn 4 bạn khác nhau.'; return; }
      var pool = bank.filter(function (x) { return x.g === grade && x.r === 3; }); if (pool.length < 15) { $('#ce').textContent = 'Chưa tải xong câu hỏi, thầy thử lại sau vài giây.'; return; }
      for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
      this.disabled = true; $('#ce').textContent = 'Đang mở trận…';
      post({ a: 'cupCreate', grade: grade, players: ps.map(function (p, i) { return { name: p.name, cls: p.cls, team: ts[i] }; }), qs: pool.slice(0, 15) }).then(function (d) { cup = d.cup; try { localStorage.setItem('duabo.adcup', cup.code); } catch (e) { } liveCup(); }).catch(function (e) { $('#cm').disabled = false; $('#ce').textContent = e.message; });
    };
  }
  function cupUrl(w) { var u = new URL('index.html', location.href); u.search = '?cup=' + cup.code + (w ? '&xem=1' : ''); return u.href; }
  function liveCup() {
    $('#cg').textContent = cup.grade;
    $('#cup').innerHTML = '<div class="stage" id="st"><div class="bar"><p id="ct"></p><div class="row"><button class="btn" id="cs">Xuất phát</button><button class="btn" id="cx">Kết thúc trận</button><button class="btn alt" id="fs">Chiếu toàn màn hình</button><a class="btn alt" target="_blank" rel="noopener" href="' + esc(cupUrl(1)) + '">Mở ở cửa sổ riêng</a></div><div id="ca" role="alertdialog" aria-label="Xác nhận kết thúc trận" hidden><p><strong>Kết thúc trận ngay bây giờ?</strong> Game xếp hạng theo số câu đúng đến lúc này, lưu kết quả và trao cúp. Các bạn không làm tiếp được nữa.</p><div class="row"><button class="btn" id="cy">Kết thúc ngay</button><button class="btn alt" id="cn">Thi tiếp</button></div></div><p class="err" id="ce" role="alert"></p></div><iframe class="tv" id="tv" title="Trực tiếp trận siêu cúp" allow="autoplay" src="' + esc(cupUrl(1)) + '"></iframe></div><div class="live"><div class="qr" id="cq"><b>Mã trận ' + cup.code + '</b><small>Điện thoại quét mã. Laptop mở game, bấm <strong>Vào trận siêu cúp</strong> rồi gõ ' + cup.code + ', hoặc mở link:</small><small>' + esc(cupUrl()) + '</small></div><ul id="cl"></ul></div>';
    $('#cq').insertBefore(qrCanvas(cupUrl()), $('#cq').children[1]);
    var act = function (o) { $('#ce').textContent = ''; o.code = cup.code; return post(o).then(function (d) { cup = d.cup; paintCup(); }).catch(function (e) { $('#ce').textContent = e.message; }); };
    $('#cs').onclick = function () { $('#st').scrollIntoView({ behavior: 'smooth' }); act({ a: 'cupStart' }); };
    $('#fs').onclick = function () {
      var f = $('#st'), q = f.requestFullscreen || f.webkitRequestFullscreen, x = document.exitFullscreen || document.webkitExitFullscreen;
      if (document.fullscreenElement || document.webkitFullscreenElement) x.call(document); else if (q) q.call(f); else window.open(cupUrl(1), '_blank');
    };
    document.onfullscreenchange = document.onwebkitfullscreenchange = function () { if ($('#fs')) $('#fs').textContent = document.fullscreenElement || document.webkitFullscreenElement ? 'Thu nhỏ lại' : 'Chiếu toàn màn hình'; };
    $('#cn').onclick = function () { $('#ca').hidden = true; $('#cx').focus(); };
    $('#cy').onclick = function () { $('#ca').hidden = true; act({ a: 'cupEnd' }); };
    $('#cx').onclick = function () {
      if (cup.status === 'run') { $('#ca').hidden = false; $('#cn').focus(); }
      else { cup = null; clearTimeout(cupT); try { localStorage.removeItem('duabo.adcup'); } catch (e) { } drawCup(); }
    };
    $('#cl').onclick = function (e) { var i = e.target.dataset.f; if (i) act({ a: 'cupFree', i: +i }); };
    paintCup(); tick();
  }
  // Lỡ tải lại trang admin giữa trận thì mở tiếp trận đang dở
  function resumeCup() {
    var code = ''; try { code = localStorage.getItem('duabo.adcup') || ''; } catch (e) { } if (!API || !code || cup) return;
    fetch(API + '?a=cup&code=' + code + '&t=' + Date.now()).then(function (r) { return r.json(); }).then(function (d) { if (d.ok && d.cup.status !== 'end' && !cup) { cup = d.cup; liveCup(); } }).catch(function () { });
  }
  function paintCup() {
    var run = cup.status === 'run', end = cup.status === 'end', l = cup.players.map(function (p, i) { return { p: p, i: i }; }); if (end) l.sort(function (a, b) { return a.p.rank - b.p.rank; });
    $('#cl').innerHTML = l.map(function (o) { var p = o.p; return '<li><span>' + (end ? '<strong>' + p.rank + '.</strong> ' : '') + '<strong>' + esc(p.name) + '</strong>, ' + esc(p.cls) + '</span><span>' + (end || run ? 'đúng ' + p.right + ', làm ' + p.n + '/15 câu, ' + (p.ms / 1000).toFixed(1).replace('.', ',') + ' giây' : p.joined ? '<span class="good">Đã vào</span>' : 'Chưa vào') + (p.joined && !end ? ' <button data-f="' + o.i + '">Đổi máy</button>' : '') + '</span></li>'; }).join('');
    var n = cup.players.filter(function (p) { return p.joined; }).length; $('#cs').hidden = run || end; $('#cs').disabled = n < 4; $('#cs').style.opacity = n < 4 ? .5 : 1; $('#cs').style.display = run || end ? 'none' : '';
    $('#ct').textContent = end ? 'Trận đã xong. Kết quả được lưu ở trang tính SieuCup.' : run ? 'Đang thi đấu.' : n < 4 ? 'Đã vào ' + n + '/4 bạn. Đủ 4 bạn thì bấm được Xuất phát.' : 'Đủ 4 bạn, sẵn sàng xuất phát.'; if (!run) $('#ca').hidden = true; $('#cx').className = run ? 'btn' : 'btn alt'; $('#cx').textContent = run ? 'Kết thúc trận' : end ? 'Mở trận khác' : 'Hủy trận';
  }
  function tick() { clearTimeout(cupT); cupT = setTimeout(function () { if (!cup || cup.status === 'end') return; var code = cup.code; fetch(API + '?a=cup&code=' + code + '&t=' + Date.now()).then(function (r) { return r.json(); }).then(function (d) { if (cup && cup.code === code && d.ok) { cup = d.cup; paintCup(); } }).catch(function () { }).then(tick); }, 2500); }

  var RH = ['Thời gian', 'Họ tên', 'Lớp', 'Khối', 'Cặp bò', 'Vòng', 'Số câu đúng', 'Tổng số câu', 'Hạng', 'Kết quả', 'Số giây', 'Điểm'];
  function shown() { var f = $('#fc').value; return results.filter(function (r) { return !f || r[2] === f; }).slice().reverse(); }
  function cells(r) { return r.slice(0, 11).concat(r[12] || ''); }
  function drawR() { var l = shown(); $('#res').innerHTML = l.length ? '<table><tr>' + RH.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr>' + l.slice(0, 500).map(function (r) { return '<tr>' + cells(r).map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>' : '<p>Chưa có lượt chơi nào.</p>'; }
  function loadResults() { $('#res').innerHTML = '<p>Đang tải…</p>'; post({ a: 'results' }).then(function (d) { results = d.rows; var v = $('#fc').value; $('#fc').innerHTML = '<option value="">Tất cả các lớp</option>' + Array.from(new Set(results.map(function (r) { return r[2]; }))).sort().map(function (c) { return '<option>' + esc(c) + '</option>'; }).join(''); $('#fc').value = v; listCls(); drawR(); drawRank(); }).catch(function (e) { $('#res').innerHTML = $('#rank').innerHTML = '<p class="bad">' + esc(e.message) + '</p>'; }); }
  $('#lr').onclick = loadResults; $('#fc').onchange = drawR;
  $('#xr').onclick = function () { dl(Xlsx.write('KetQua', [RH].concat(shown().map(cells)), [18, 26, 9, 8, 14, 12, 13, 13, 8, 12, 10, 8]), 'ket-qua-dua-bo.xlsx'); };

  /* ---- tài khoản học sinh ---- */
  function shownAcc() { var f = $('#ac').value; return accs.filter(function (r) { return !f || r[2] === f; }).sort(function (a, b) { return a[2].localeCompare(b[2], 'vi', { numeric: true }) || a[1].localeCompare(b[1], 'vi'); }); }
  var AH = ['Họ tên', 'Lớp', 'Tiền', 'Tổng đã kiếm', 'Bò đã mua', 'Câu đã đúng', 'Mã PIN'];
  function accCells(r) { return [r[1], r[2], r[5] + '$', r[6] + '$', r[7] || 'Chưa có', r[8], r[4]]; }
  function drawAcc() {
    var l = shownAcc(), E = $('#acc');
    E.innerHTML = l.length ? '<table><tr>' + AH.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '<th></th></tr>' + l.slice(0, 500).map(function (r) { return '<tr>' + accCells(r).map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '<td><button class="btn alt mini" data-k="' + esc(r[0]) + '">Đặt lại PIN</button> <button class="btn alt mini del" data-x="' + esc(r[0]) + '" aria-label="Xóa tài khoản ' + esc(r[1]) + ' ' + esc(r[2]) + '">Xóa</button></td></tr>'; }).join('') + '</table>' : '<p>Chưa có tài khoản nào.</p>';
    var sure = null; E.onclick = function (e) {
      var b = e.target, k = b.dataset.k; if (b.dataset.x) return askAcc(b.dataset.x); if (!k) return;
      if (sure !== b) { if (sure) sure.textContent = 'Đặt lại PIN'; sure = b; b.textContent = 'Bấm lần nữa'; return; }
      b.disabled = true; post({ a: 'accReset', key: k }).then(function () { accs.forEach(function (r) { if (r[0] === k) r[4] = 'Chưa đặt'; }); drawAcc(); $('#ae').textContent = 'Đã đặt lại. Lần đăng nhập tới, học sinh tự đặt mã PIN mới.'; }).catch(function (x) { b.disabled = false; $('#ae').textContent = x.message; });
    };
  }
  // Xóa tài khoản: hỏi lại một lần, xóa xong vẫn khôi phục được
  function tellAcc(t, bad) { var E = $('#ae'); E.className = bad ? 'bad' : ''; E.textContent = t; return E; }
  function askAcc(k) {
    if (!canAcc) return tellAcc('Muốn xóa tài khoản, thầy cần dán Code.gs mới vào Apps Script rồi triển khai Phiên bản mới.', true).scrollIntoView({ block: 'center', behavior: 'smooth' });
    var r = accs.filter(function (x) { return x[0] === k; })[0], E = tellAcc('');
    E.innerHTML = '<span class="ask" role="alertdialog" aria-label="Xác nhận xóa tài khoản"><strong>Xóa tài khoản của ' + esc(r[1]) + ' (' + esc(r[2]) + ')?</strong> Em này đang có ' + esc(r[5]) + '$ và ' + (r[7] ? 'bò ' + esc(r[7]) : 'chưa mua bò') + '. Xóa rồi thì em phải tạo tài khoản mới từ đầu.<label class="also"><input type="checkbox" id="zr"> Xóa luôn kết quả của em trên bảng xếp hạng</label><span class="row"><button class="btn" id="zy">Xóa tài khoản</button><button class="btn alt" id="zn">Không xóa</button></span></span>';
    E.scrollIntoView({ block: 'center', behavior: 'smooth' }); $('#zn').focus({ preventScroll: true }); $('#zn').onclick = function () { tellAcc(''); };
    $('#zy').onclick = function () {
      var rank = $('#zr').checked, who = r[1] + ' (' + r[2] + ')', res = null; this.disabled = true; this.textContent = 'Đang xóa…'; $('#zn').disabled = $('#zr').disabled = true;
      post({ a: 'accDel', key: k }).then(function (d) {
        accs = accs.filter(function (x) { return x[0] !== k; }); drawAcc();
        return (rank ? post({ a: 'resDel', grade: r[3], people: [{ name: r[1], cls: r[2] }] }).then(function (z) { res = z.n ? z.id : null; loadResults(); return ' và kết quả trên bảng xếp hạng'; }, function (e) { return ', nhưng chưa xóa được kết quả trên bảng xếp hạng: ' + e.message; }) : Promise.resolve('')).then(function (more) {
          tellAcc('Đã xóa tài khoản của ' + who + more + '. ').insertAdjacentHTML('beforeend', '<button class="btn alt mini" id="zb">Khôi phục</button>');
          $('#zb').onclick = function () {
            this.disabled = true; post({ a: 'accBack', id: d.id }).then(function () { return res && post({ a: 'resBack', id: res }).then(loadResults); }).then(function () { loadAcc(); tellAcc('Đã khôi phục tài khoản của ' + who + '.'); }).catch(function (e) { tellAcc(e.message, true); });
          };
        });
      }).catch(function (e) { tellAcc(e.message, true); });
    };
  }
  // Danh sách lớp gồm cả lớp chỉ có kết quả mà không còn tài khoản
  function listCls() { var v = $('#ac').value; $('#ac').innerHTML = '<option value="">Tất cả các lớp</option>' + Array.from(new Set(accs.concat(results).map(function (r) { return r[2]; }))).filter(Boolean).sort(function (a, b) { return a.localeCompare(b, 'vi', { numeric: true }); }).map(function (c) { return '<option>' + esc(c) + '</option>'; }).join(''); $('#ac').value = v; if ($('#ac').selectedIndex < 0) { $('#ac').value = ''; drawAcc(); } clsBtn(); }
  function clsBtn() { var c = $('#ac').value; $('#ad').textContent = c ? 'Xóa cả lớp ' + c : 'Xóa cả lớp'; }
  // Làm lần lượt cho từng mục, ba mục cùng lúc. Mục nào lỗi thì thử lại một lần rồi ghi vào bad.
  function each(l, f, tick) {
    var i = 0, done = 0, bad = [];
    function next() { if (i >= l.length) return Promise.resolve(); var x = l[i++]; return f(x).catch(function () { return new Promise(function (ok) { setTimeout(ok, 1500); }).then(function () { return f(x); }); }).catch(function (e) { bad.push(e); }).then(function () { tick(++done); return next(); }); }
    return Promise.all([next(), next(), next()]).then(function () { return bad; });
  }
  function askCls() {
    var c = $('#ac').value; if (!c) { tellAcc('Thầy chọn lớp cần xóa ở ô Tất cả các lớp trước, rồi bấm lại nút này.', true); return $('#ac').focus(); }
    if (!canAcc) return tellAcc('Muốn xóa tài khoản, thầy cần dán Code.gs mới vào Apps Script rồi triển khai Phiên bản mới.', true);
    var l = accs.filter(function (r) { return r[2] === c; }), k = results.filter(function (r) { return r[2] === c; }), P = {}; k.forEach(function (r) { P[r[1]] = 1; }); P = Object.keys(P);
    tellAcc('').innerHTML = '<span class="ask" role="alertdialog" aria-label="Xác nhận xóa cả lớp"><strong>Xóa cả lớp ' + esc(c) + '?</strong> ' + l.length + ' tài khoản cùng tiền và bò, ' + k.length + ' lượt kết quả của ' + P.length + ' bạn sẽ bị xóa. Các em phải tạo tài khoản mới từ đầu. Lớp khác không bị ảnh hưởng.<span class="row"><button class="btn" id="zy">Xóa cả lớp ' + esc(c) + '</button><button class="btn alt" id="zn">Không xóa</button></span></span>';
    $('#zn').focus({ preventScroll: true }); $('#zn').onclick = function () { tellAcc(''); };
    $('#zy').onclick = function () {
      var ids = [], res = null; lockAcc(true); tellAcc('Đang xóa lớp ' + c + '. Thầy giữ nguyên trang này…');
      (k.length ? post({ a: 'resDel', grade: k[0][3], people: P.map(function (n) { return { name: n, cls: c }; }) }) : Promise.resolve({})).then(function (d) {
        res = d.n ? d.id : null;
        return each(l, function (r) { return post({ a: 'accDel', key: r[0] }).then(function (d) { ids.push(d.id); accs = accs.filter(function (x) { return x[0] !== r[0]; }); }); }, function (n) { tellAcc('Đang xóa lớp ' + c + ': ' + n + ' trong ' + l.length + ' tài khoản. Thầy giữ nguyên trang này…'); });
      }).then(function (bad) {
        lockAcc(false); drawAcc(); loadResults();
        tellAcc('Đã xóa ' + ids.length + ' tài khoản và ' + k.length + ' lượt kết quả của lớp ' + c + '. ' + (bad.length ? 'Còn ' + bad.length + ' tài khoản chưa xóa được (' + bad[0].message + '), thầy bấm Xóa cả lớp lần nữa. ' : ''), bad.length > 0).insertAdjacentHTML('beforeend', '<button class="btn alt mini" id="zb">Khôi phục cả lớp</button>');
        $('#zb').onclick = function () {
          lockAcc(true); tellAcc('Đang khôi phục lớp ' + c + '…');
          (res ? post({ a: 'resBack', id: res }) : Promise.resolve()).then(function () { return each(ids, function (id) { return post({ a: 'accBack', id: id }); }, function (n) { tellAcc('Đang khôi phục lớp ' + c + ': ' + n + ' trong ' + ids.length + ' tài khoản…'); }); }).then(function (bad) {
            lockAcc(false); loadResults(); loadAcc(); tellAcc(bad.length ? 'Đã khôi phục lớp ' + c + ', trừ ' + bad.length + ' tài khoản. ' + bad[0].message : 'Đã khôi phục cả lớp ' + c + '.', bad.length > 0);
          }).catch(function (e) { lockAcc(false); tellAcc(e.message, true); });
        };
      }).catch(function (e) { lockAcc(false); tellAcc(e.message, true); });
    };
  }
  function lockAcc(on) { document.querySelectorAll('#sacc button, #sacc select').forEach(function (b) { b.disabled = on; }); }
  function loadAcc() {
    if (!API || !fresh) { $('#acc').innerHTML = '<p>Tài khoản sẽ hiện ở đây sau khi Google Sheet chạy Code.gs mới.</p>'; return; }
    $('#acc').innerHTML = '<p>Đang tải…</p>'; $('#ae').textContent = '';
    post({ a: 'accList' }).then(function (d) { accs = d.rows; listCls(); drawAcc(); }).catch(function (e) { $('#acc').innerHTML = '<p class="bad">' + esc(e.message) + '</p>'; });
  }
  $('#ar').onclick = loadAcc; $('#ac').onchange = function () { clsBtn(); tellAcc(''); drawAcc(); }; $('#ad').onclick = askCls;
  $('#ax').onclick = function () { dl(Xlsx.write('TaiKhoan', [AH].concat(shownAcc().map(accCells)), [26, 9, 9, 13, 40, 12, 10]), 'tai-khoan-dua-bo.xlsx'); };

  $('#base').value = location.href.replace(/admin\.html.*$/, '');
  $('#mk').onclick = function () {
    var u; try { u = new URL($('#base').value.trim()); if (u.protocol !== 'https:' && u.hostname !== 'localhost') throw 0; } catch (e) { $('#qe').textContent = 'Địa chỉ game phải bắt đầu bằng https://. Thầy đưa game lên mạng trước rồi tạo mã.'; return; }
    var cl = $('#cls').value.split(/[,;\n]+/).map(function (s) { return s.replace(/\s+/g, '').toUpperCase(); }).filter(Boolean), bad = cl.filter(function (c) { return !B.gradeOf(c); });
    var list = Object.keys(qg).filter(function (g) { return qg[g]; }).map(function (g) { return ['khoi', g, 'Khối ' + g]; }).concat(bad.length ? [] : Array.from(new Set(cl)).map(function (c) { return ['lop', c, 'Lớp ' + c]; }));
    $('#qrs').innerHTML = ''; $('#qe').textContent = bad.length ? 'Tên lớp chưa đúng: ' + bad.join(', ') + '. Tên lớp bắt đầu bằng 3, 5 hoặc số từ 6 đến 12.' : list.length ? '' : 'Thầy chọn ít nhất một khối.'; if (bad.length) return;
    list.forEach(function (o) {
      var x = new URL(u), e = document.createElement('div'); x.searchParams.set(o[0], o[1]); var cv = qrCanvas(x.href);
      e.className = 'qr'; e.innerHTML = '<b>' + esc(o[2]) + '</b><small>' + esc(x.href) + '</small><button class="btn alt">Tải ảnh PNG</button>'; e.insertBefore(cv, e.children[1]);
      e.querySelector('button').onclick = function () { cv.toBlob(function (b) { dl(b, 'qr-' + o[0] + '-' + o[1] + '.png'); }); }; $('#qrs').appendChild(e);
    });
  };
  function qrCanvas(text) {
    var q = qrcode(0, 'M'); q.addData(text); q.make(); var n = q.getModuleCount(), s = 12, m = 4, cv = document.createElement('canvas'), k = cv.getContext('2d'); cv.width = cv.height = (n + 2 * m) * s; k.fillStyle = '#fff'; k.fillRect(0, 0, cv.width, cv.width); k.fillStyle = '#000';
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) if (q.isDark(i, j)) k.fillRect((j + m) * s, (i + m) * s, s, s); return cv;
  }
  var qg = {};
  function drawQG() { $('#qg').innerHTML = B.GRADES.map(function (g) { return '<button data-g="' + g + '" aria-pressed="' + !!qg[g] + '">Khối ' + g + '</button>'; }).join(''); }
  $('#qg').onclick = function (e) { var g = e.target.dataset.g; if (!g) return; qg[g] = !qg[g]; e.target.setAttribute('aria-pressed', qg[g]); if (Object.keys(qg).some(function (x) { return qg[x]; }) || $('#cls').value.trim()) $('#mk').click(); else $('#qrs').innerHTML = ''; };
  drawQG();
  $('#pr').onclick = function () { if (!$('#qrs').children.length) $('#mk').click(); if ($('#qrs').children.length) window.print(); };

  if (API) { $('#conn').hidden = true; $('#slog').hidden = false; } else { $('#conn').innerHTML = '<strong>Chưa kết nối Google Sheet.</strong> Thầy có thể xem câu hỏi, kiểm tra file và tạo mã QR. Lưu câu hỏi, xem kết quả và bảng xếp hạng sẽ dùng được sau khi nối.'; open(); }
})();
