(function () {
  'use strict';
  var B = window.Bank, $ = function (s) { return document.querySelector(s); }, API = window.API_URL, pw = '', bank = [], results = [], HEAD = ['Lớp', 'Vòng', 'Câu hỏi', 'A', 'B', 'C', 'D', 'Đáp án', 'Giải thích'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function post(o) { o.pw = pw; return fetch(API, { method: 'POST', body: JSON.stringify(o) }).then(function (r) { return r.json(); }, function () { throw new Error('Không kết nối được với Google Sheet. Kiểm tra mạng hoặc link /exec trong config.js.'); }).then(function (d) { if (!d.ok) throw new Error(d.error || 'Có lỗi ở máy chủ.'); return d; }); }
  function dl(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); }
  // Vị trí đáp án đúng trải đều A-D, cố định theo nội dung câu
  function toRow(x) { var i = parseInt(B.id(x), 36) % 4, o = x.o.slice(1); o.splice(i, 0, x.o[0]); return [String(x.g), B.ROUND[x.r], x.q].concat(o, ['ABCD'[i], x.e]); }
  function sorted(l) { return l.map(function (x, i) { return [x, i]; }).sort(function (a, b) { return a[0].g - b[0].g || a[0].r - b[0].r || a[1] - b[1]; }).map(function (a) { return a[0]; }); }

  function counts() {
    var c = B.count(bank), h = '<table><tr><th>Lớp</th><th>Sơ loại</th><th>Bán kết</th><th>Chung kết</th><th>Tổng</th></tr>';
    for (var g = 6; g <= 12; g++) { var a = [1, 2, 3].map(function (r) { return c[g + '-' + r] || 0; }); h += '<tr><td>' + g + '</td>' + a.map(function (n) { return '<td>' + n + '</td>'; }).join('') + '<td>' + (a[0] + a[1] + a[2]) + '</td></tr>'; }
    $('#cnt').innerHTML = h + '</table>';
  }
  function loadBank() {
    if (!API) { bank = B.builtin(); counts(); return Promise.resolve(); }
    return fetch(API + '?a=questions').then(function (r) { return r.json(); }).then(function (d) { if (!d.ok) throw new Error(d.error); bank = B.merge(B.parseRows(d.rows)); counts(); });
  }
  function open() {
    $('#slog').hidden = true; $('#app').hidden = false; 
    loadBank().catch(function (e) { $('#cnt').innerHTML = '<p class="bad">Chưa tải được câu hỏi. ' + esc(e.message) + '</p>'; }); if (API) loadResults(); else { drawRank(); $('#res').innerHTML = '<p>' + OFF + '</p>'; }
  }

  $('#lf').onsubmit = function (ev) { ev.preventDefault(); pw = $('#pw').value; $('#le').textContent = 'Đang kiểm tra…'; post({ a: 'login' }).then(function () { $('#le').textContent = ''; open(); }).catch(function (e) { $('#le').textContent = e.message; }); };
  $('#exp').onclick = function () { dl(Xlsx.write('CauHoi', [HEAD].concat(sorted(bank).map(toRow)), [7, 12, 60, 22, 22, 22, 22, 9, 50]), 'cau-hoi-dua-bo.xlsx'); };

  $('#file').onchange = async function () {
    var f = this.files[0], P = $('#prev'); if (!f) return; P.innerHTML = '<p>Đang đọc file…</p>';
    try {
      var sh = await Xlsx.read(await f.arrayBuffer()), s = null, hi = -1;
      sh.some(function (x) { hi = x.rows.findIndex(function (r) { return r && /^\s*lớp\s*$/i.test(r[0] || '') && /vòng/i.test(r[1] || ''); }); if (hi >= 0) s = x; return hi >= 0; });
      if (!s) throw new Error('Không thấy dòng tiêu đề (Lớp, Vòng, Câu hỏi, A, B, C, D, Đáp án, Giải thích). Thầy dùng đúng file mẫu nhé.');
      var good = [], bad = [], seen = {};
      for (var i = hi + 1; i < s.rows.length; i++) {
        var r = s.rows[i]; if (!r || !r.some(function (c) { return String(c || '').trim(); })) continue;
        var p = B.parseRow(r); if (p.q) { var k = B.id(p.q); if (seen[k]) p = { err: 'trùng với dòng ' + seen[k] }; else seen[k] = i + 1; }
        if (p.err) bad.push([i + 1, p.err, r[2]]); else good.push(p.q);
      }
      preview(good, bad);
    } catch (e) { P.innerHTML = '<p class="bad">' + esc(e.message) + '</p>'; }
    this.value = '';
  };
  function preview(good, bad) {
    var h = '<div class="note"><strong>' + good.length + ' câu hợp lệ</strong>' + (bad.length ? ', <strong class="bad">' + bad.length + ' dòng bị lỗi sẽ không được lưu</strong>' : '') + '.</div>';
    if (bad.length) h += '<div class="scroll"><table><tr><th>Dòng</th><th>Lỗi</th><th>Câu hỏi</th></tr>' + bad.map(function (b) { return '<tr><td>' + b[0] + '</td><td class="bad">' + esc(b[1]) + '</td><td>' + esc(b[2]) + '</td></tr>'; }).join('') + '</table></div>';
    if (good.length) {
      h += '<div class="scroll"><table><tr><th>Lớp</th><th>Vòng</th><th>Câu hỏi</th><th>Đáp án đúng</th><th>Phương án khác</th></tr>' + good.slice(0, 200).map(function (x) { return '<tr><td>' + x.g + '</td><td>' + B.ROUND[x.r] + '</td><td>' + esc(x.q) + '</td><td class="good">' + esc(x.o[0]) + '</td><td>' + esc(x.o.slice(1).join(' / ')) + '</td></tr>'; }).join('') + '</table></div>' + (good.length > 200 ? '<p>Bảng chỉ hiện 200 câu đầu.</p>' : '');
      h += '<div style="margin-top:14px"><label class="mode"><input type="radio" name="m" value="add" checked><span><strong>Thêm vào</strong> câu hỏi đang có</span></label><label class="mode"><input type="radio" name="m" value="rep"><span><strong>Thay thế</strong> câu hỏi cũ của những lớp và vòng có trong file</span></label></div><div class="row"><button class="btn" id="sv">Lưu câu hỏi</button></div><p class="err" id="se" role="status"></p>';
    }
    $('#prev').innerHTML = h; if (good.length) $('#sv').onclick = function () { saveQ(good); };
  }
  function saveQ(good) {
    var rep = $('input[name=m]:checked').value === 'rep', c = B.count(good), se = $('#se'), b = $('#sv');
    if (rep) { var few = Object.keys(c).filter(function (k) { return c[k] < B.NEED[k.split('-')[1]]; }); if (few.length) { se.textContent = 'Chưa thay được vì thiếu câu: ' + few.map(function (k) { var a = k.split('-'); return 'lớp ' + a[0] + ' ' + B.ROUND[a[1]].toLowerCase() + ' có ' + c[k] + ', cần ít nhất ' + B.NEED[a[1]]; }).join('; ') + '. Thầy bổ sung hoặc chọn Thêm vào.'; return; } }
    if (!API) { se.textContent = 'Chưa lưu được vì game chưa kết nối Google Sheet.'; return; }
    b.disabled = true; se.textContent = 'Đang lưu…';
    // Đọc lại bản mới nhất trước khi ghi
    loadBank().then(function () {
      var ids = {}; good.forEach(function (x) { ids[B.id(x)] = 1; });
      var next = bank.filter(function (x) { return !ids[B.id(x)] && !(rep && c[x.g + '-' + x.r]); }).concat(good);
      return post({ a: 'save', rows: sorted(next).map(toRow) }).then(function (d) { bank = next; counts(); $('#prev').innerHTML = '<div class="note good">Đã lưu. Kho hiện có ' + d.saved + ' câu. Máy học sinh nhận câu mới khi mở lại game có mạng.</div>'; });
    }).catch(function (e) { b.disabled = false; se.textContent = 'Chưa lưu được. ' + e.message; });
  }

  var OFF = 'Kết quả sẽ hiện ở đây sau khi nối Google Sheet.';
  /* ---- bảng xếp hạng theo khối ---- */
  var grade = 0, STAGE = ['Chưa qua sơ loại', 'Vào bán kết', 'Vào chung kết', 'Vô địch'], RN = { 'Sơ loại': 1, 'Bán kết': 2, 'Chung kết': 3 };
  function board(g) {
    var P = {};
    results.forEach(function (r) {
      var rd = RN[r[5]]; if (+r[3] !== g || !rd) return;
      var k = r[1].normalize('NFC').trim().toLowerCase() + '|' + r[2], p = P[k] || (P[k] = { name: r[1], cls: r[2], best: {}, stage: 0 });
      var right = +r[6] || 0, sec = +r[10] || 0, b = p.best[rd];
      if (r[9] === 'Đạt' && rd > p.stage) { p.stage = rd; }
      if (!b || right > b.right || (right === b.right && sec < b.sec)) p.best[rd] = { right: right, sec: sec, team: r[4] };
    });
    var l = Object.keys(P).map(function (k) {
      var p = P[k]; p.right = 0; p.sec = 0; [1, 2, 3].forEach(function (i) { var b = p.best[i]; if (b) { p.right += b.right; p.sec += b.sec; p.team = b.team; } }); return p;
    }).sort(function (a, b) { return b.stage - a.stage || b.right - a.right || a.sec - b.sec || a.name.localeCompare(b.name, 'vi'); });
    l.forEach(function (p, i) { var q = l[i - 1]; p.no = q && q.stage === p.stage && q.right === p.right && q.sec === p.sec ? q.no : i + 1; });
    return l;
  }
  function time(s) { return Math.floor(s / 60) + ' phút ' + s % 60 + ' giây'; }
  function drawRank() {
    if (!grade) { grade = 6; for (var i = 6; i <= 12; i++) if (board(i).length) { grade = i; break; } }
    $('#gr').innerHTML = [6, 7, 8, 9, 10, 11, 12].map(function (g) { return '<button data-g="' + g + '" aria-pressed="' + (g === grade) + '">Khối ' + g + '</button>'; }).join('');
    document.querySelectorAll('#gr button').forEach(function (b) { b.onclick = function () { grade = +b.dataset.g; drawRank(); $('#gr [aria-pressed=true]').focus({ preventScroll: true }); }; });
    drawCup(); var l = board(grade), E = $('#rank'); $('#rx').disabled = !l.length; $('#rx').style.opacity = l.length ? 1 : .5;
    if (!l.length) { E.innerHTML = '<div class="note">' + (API ? 'Khối ' + grade + ' chưa có học sinh nào thi đấu.' : OFF) + '</div>'; return; }
    E.innerHTML = '<div class="top">' + [1, 0, 2].map(function (i) { var p = l[i]; return p ? '<div class="p' + (i + 1) + '"><canvas width="600" height="' + (i ? 380 : 400) + '" data-t="' + esc(p.team) + '" data-w="' + (i === 0 ? 1 : '') + '"></canvas><div class="step"><b>' + p.no + '</b><strong>' + esc(p.name) + '</strong><span>Lớp ' + esc(p.cls) + '</span><span>' + STAGE[p.stage] + ', đúng ' + p.right + '/35 câu</span></div></div>' : '<div></div>'; }).join('') + '</div>' +
      '<div class="scroll"><table><tr><th>Hạng</th><th>Họ tên</th><th>Lớp</th><th>Thành tích</th><th>Câu đúng</th><th>Thời gian</th></tr>' + l.slice(0, 200).map(function (p) { return '<tr><td>' + p.no + '</td><td><strong>' + esc(p.name) + '</strong></td><td>' + esc(p.cls) + '</td><td><span class="tag s' + p.stage + '">' + STAGE[p.stage] + '</span></td><td>' + p.right + '/35</td><td>' + time(p.sec) + '</td></tr>'; }).join('') + '</table></div>';
    E.querySelectorAll('canvas').forEach(function (cv) {
      var t = Art.TEAMS.findIndex(function (x) { return x.name === cv.dataset.t; }), c = cv.getContext('2d'); if (t < 0) t = 0;
      c.translate(342, cv.height - 18); c.scale(1.36, 1.36); Art.team(c, t, 1, { still: true, num: String(t + 1), wreath: !!cv.dataset.w });
    });
  }
  $('#rr').onclick = function () { if (API) loadResults(); };
  $('#rx').onclick = function () { dl(Xlsx.write('Khoi ' + grade, [['Hạng', 'Họ tên', 'Lớp', 'Thành tích', 'Tổng câu đúng', 'Thời gian (giây)']].concat(board(grade).map(function (p) { return [p.no, p.name, p.cls, STAGE[p.stage], p.right, p.sec]; })), [8, 28, 10, 20, 15, 17]), 'xep-hang-khoi-' + grade + '.xlsx'); };

  /* ---- siêu cúp ---- */
  var cup = null, cupT = 0;
  function drawCup(msg) {
    if (cup) return; var E = $('#cup'), l = board(grade); $('#cg').textContent = grade;
    if (!API) { E.innerHTML = '<div class="note">Siêu cúp dùng được sau khi nối Google Sheet.</div>'; return; }
    if (l.length < 4) { E.innerHTML = '<div class="note">Khối ' + grade + ' mới có ' + l.length + ' bạn trên bảng xếp hạng, cần ít nhất 4 bạn.</div>'; return; }
    E.innerHTML = '<div class="four">' + [0, 1, 2, 3].map(function (i) { return '<div><canvas width="600" height="380"></canvas><label for="cp' + i + '" class="sr">Bạn thứ ' + (i + 1) + '</label><select id="cp' + i + '">' + l.slice(0, 40).map(function (p, k) { return '<option value="' + k + '"' + (k === i ? ' selected' : '') + '>' + p.no + '. ' + esc(p.name) + ', ' + esc(p.cls) + '</option>'; }).join('') + '</select><small></small></div>'; }).join('') + '</div><p>Game chọn sẵn 4 bạn đầu bảng. Nếu có bạn vắng, thầy đổi sang bạn kế tiếp.</p><div class="row"><button class="btn" id="cm">Mở trận siêu cúp</button></div><p class="err" id="ce" role="alert"></p>';
    function picks() { return [0, 1, 2, 3].map(function (i) { return l[+$('#cp' + i).value]; }); }
    function teams(ps) { var used = {}, out = ps.map(function (p) { var t = Art.TEAMS.findIndex(function (x) { return x.name === p.team; }); if (t < 0 || used[t]) return -1; used[t] = 1; return t; }); return out.map(function (t) { if (t >= 0) return t; for (var k = 0; k < Art.TEAMS.length; k++) if (!used[k]) { used[k] = 1; return k; } }); }
    function paint() { var ps = picks(), ts = teams(ps); E.querySelectorAll('.four>div').forEach(function (d, i) { var cv = d.querySelector('canvas'), c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 600, 380); c.translate(342, 362); c.scale(1.36, 1.36); Art.team(c, ts[i], 1, { still: true, num: String(ts[i] + 1) }); d.querySelector('small').textContent = STAGE[ps[i].stage] + ', đúng ' + ps[i].right + '/35 câu'; }); }
    E.querySelectorAll('select').forEach(function (x) { x.onchange = paint; }); paint(); if (msg) $('#ce').textContent = msg;
    $('#cm').onclick = function () {
      var ps = picks(), ts = teams(ps); if (new Set(ps).size < 4) { $('#ce').textContent = 'Có bạn được chọn hai lần. Thầy chọn 4 bạn khác nhau.'; return; }
      var pool = bank.filter(function (x) { return x.g === grade && x.r === 3; }); if (pool.length < 15) { $('#ce').textContent = 'Chưa tải xong câu hỏi, thầy thử lại sau vài giây.'; return; }
      for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
      this.disabled = true; $('#ce').textContent = 'Đang mở trận…';
      post({ a: 'cupCreate', grade: grade, players: ps.map(function (p, i) { return { name: p.name, cls: p.cls, team: ts[i] }; }), qs: pool.slice(0, 15) }).then(function (d) { cup = d.cup; liveCup(); }).catch(function (e) { $('#cm').disabled = false; $('#ce').textContent = e.message; });
    };
  }
  function cupUrl(w) { var u = new URL('index.html', location.href); u.search = '?cup=' + cup.code + (w ? '&xem=1' : ''); return u.href; }
  function liveCup() {
    $('#cg').textContent = cup.grade;
    $('#cup').innerHTML = '<div class="live"><div class="qr" id="cq"><b>Mã trận ' + cup.code + '</b><small>' + esc(cupUrl()) + '</small></div><div><ul id="cl"></ul><p id="ct"></p><div class="row"><button class="btn" id="cs">Xuất phát</button><a class="btn alt" target="_blank" rel="noopener" href="' + esc(cupUrl(1)) + '">Mở màn hình chiếu</a><button class="btn alt" id="cx">Kết thúc trận</button></div><p class="err" id="ce" role="alert"></p></div></div>';
    $('#cq').insertBefore(qrCanvas(cupUrl()), $('#cq').children[1]);
    var act = function (o) { $('#ce').textContent = ''; o.code = cup.code; return post(o).then(function (d) { cup = d.cup; paintCup(); }).catch(function (e) { $('#ce').textContent = e.message; }); };
    $('#cs').onclick = function () { act({ a: 'cupStart' }); };
    var sure = false; $('#cx').onclick = function () {
      if (cup.status === 'run') { if (!sure) { sure = true; this.textContent = 'Bấm lần nữa để kết thúc'; setTimeout(function () { sure = false; if ($('#cx') && cup && cup.status === 'run') $('#cx').textContent = 'Kết thúc trận'; }, 4000); return; } act({ a: 'cupEnd' }); }
      else { cup = null; clearTimeout(cupT); drawCup(); }
    };
    $('#cl').onclick = function (e) { var i = e.target.dataset.f; if (i) act({ a: 'cupFree', i: +i }); };
    paintCup(); tick();
  }
  function paintCup() {
    var run = cup.status === 'run', end = cup.status === 'end', l = cup.players.map(function (p, i) { return { p: p, i: i }; }); if (end) l.sort(function (a, b) { return a.p.rank - b.p.rank; });
    $('#cl').innerHTML = l.map(function (o) { var p = o.p; return '<li><span>' + (end ? '<strong>' + p.rank + '.</strong> ' : '') + '<strong>' + esc(p.name) + '</strong>, ' + esc(p.cls) + '</span><span>' + (end || run ? 'đúng ' + p.right + ', làm ' + p.n + '/15 câu' : p.joined ? '<span class="good">Đã vào</span>' : 'Chưa vào') + (p.joined && !end ? ' <button data-f="' + o.i + '">Đổi máy</button>' : '') + '</span></li>'; }).join('');
    var n = cup.players.filter(function (p) { return p.joined; }).length; $('#cs').hidden = run || end; $('#cs').disabled = n < 4; $('#cs').style.opacity = n < 4 ? .5 : 1; $('#cs').style.display = run || end ? 'none' : '';
    $('#ct').textContent = end ? 'Trận đã xong. Kết quả được lưu ở trang tính SieuCup.' : run ? 'Đang thi đấu.' : n < 4 ? 'Đã vào ' + n + '/4 bạn. Đủ 4 bạn thì bấm được Xuất phát.' : 'Đủ 4 bạn, sẵn sàng xuất phát.'; $('#cx').textContent = run ? 'Kết thúc trận' : end ? 'Mở trận khác' : 'Hủy trận';
  }
  function tick() { clearTimeout(cupT); cupT = setTimeout(function () { if (!cup || cup.status === 'end') return; var code = cup.code; fetch(API + '?a=cup&code=' + code + '&t=' + Date.now()).then(function (r) { return r.json(); }).then(function (d) { if (cup && cup.code === code && d.ok) { cup = d.cup; paintCup(); } }).catch(function () { }).then(tick); }, 2500); }

  var RH = ['Thời gian', 'Họ tên', 'Lớp', 'Khối', 'Cặp bò', 'Vòng', 'Số câu đúng', 'Tổng số câu', 'Hạng', 'Kết quả', 'Số giây'];
  function shown() { var f = $('#fc').value; return results.filter(function (r) { return !f || r[2] === f; }).slice().reverse(); }
  function drawR() { var l = shown(); $('#res').innerHTML = l.length ? '<table><tr>' + RH.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr>' + l.slice(0, 500).map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>' : '<p>Chưa có lượt chơi nào.</p>'; }
  function loadResults() { $('#res').innerHTML = '<p>Đang tải…</p>'; post({ a: 'results' }).then(function (d) { results = d.rows; var v = $('#fc').value; $('#fc').innerHTML = '<option value="">Tất cả các lớp</option>' + Array.from(new Set(results.map(function (r) { return r[2]; }))).sort().map(function (c) { return '<option>' + esc(c) + '</option>'; }).join(''); $('#fc').value = v; drawR(); drawRank(); }).catch(function (e) { $('#res').innerHTML = $('#rank').innerHTML = '<p class="bad">' + esc(e.message) + '</p>'; }); }
  $('#lr').onclick = loadResults; $('#fc').onchange = drawR;
  $('#xr').onclick = function () { dl(Xlsx.write('KetQua', [RH].concat(shown()), [18, 26, 9, 8, 14, 12, 13, 13, 8, 12, 10]), 'ket-qua-dua-bo.xlsx'); };

  $('#base').value = location.href.replace(/admin\.html.*$/, '');
  $('#mk').onclick = function () {
    var u; try { u = new URL($('#base').value.trim()); if (u.protocol !== 'https:' && u.hostname !== 'localhost') throw 0; } catch (e) { $('#qe').textContent = 'Địa chỉ game phải bắt đầu bằng https://. Thầy đưa game lên mạng trước rồi tạo mã.'; return; }
    var cl = $('#cls').value.split(/[,;\n]+/).map(function (s) { return s.replace(/\s+/g, '').toUpperCase(); }).filter(Boolean), bad = cl.filter(function (c) { return !/^(1[0-2]|[6-9])(?!\d)/.test(c); });
    var list = Object.keys(qg).filter(function (g) { return qg[g]; }).map(function (g) { return ['khoi', g, 'Khối ' + g]; }).concat(bad.length ? [] : Array.from(new Set(cl)).map(function (c) { return ['lop', c, 'Lớp ' + c]; }));
    $('#qrs').innerHTML = ''; $('#qe').textContent = bad.length ? 'Tên lớp chưa đúng: ' + bad.join(', ') + '. Tên lớp bắt đầu bằng số từ 6 đến 12.' : list.length ? '' : 'Thầy chọn ít nhất một khối.'; if (bad.length) return;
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
  function drawQG() { $('#qg').innerHTML = [6, 7, 8, 9, 10, 11, 12].map(function (g) { return '<button data-g="' + g + '" aria-pressed="' + !!qg[g] + '">Khối ' + g + '</button>'; }).join(''); }
  $('#qg').onclick = function (e) { var g = e.target.dataset.g; if (!g) return; qg[g] = !qg[g]; e.target.setAttribute('aria-pressed', qg[g]); if (Object.keys(qg).some(function (x) { return qg[x]; }) || $('#cls').value.trim()) $('#mk').click(); else $('#qrs').innerHTML = ''; };
  drawQG();
  $('#pr').onclick = function () { if (!$('#qrs').children.length) $('#mk').click(); if ($('#qrs').children.length) window.print(); };

  if (API) { $('#conn').hidden = true; $('#slog').hidden = false; } else { $('#conn').innerHTML = '<strong>Chưa kết nối Google Sheet.</strong> Thầy có thể xem câu hỏi, kiểm tra file và tạo mã QR. Lưu câu hỏi, xem kết quả và bảng xếp hạng sẽ dùng được sau khi nối.'; open(); }
})();
