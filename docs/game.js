(function () {
  'use strict';
  var A = window.Art, B = window.Bank, $ = function (s) { return document.querySelector(s); };
  var ui = $('#ui'), cv = $('#cv'), ctx = cv.getContext('2d', { alpha: false });
  var ROUNDS = [
    { id: 1, name: 'Vòng sơ loại', n: 10, sec: 20, pass: 7, place: 2, rivals: [8.5, 6.5, 4.5], rule: 'Về nhất hoặc nhì (đúng từ 7 câu)' },
    { id: 2, name: 'Vòng bán kết', n: 10, sec: 30, pass: 8, place: 1, rivals: [7.5, 6, 4.5], rule: 'Về nhất (đúng từ 8 câu)' },
    { id: 3, name: 'Vòng chung kết', n: 15, sec: 40, pass: 12, place: 1, rivals: [11.5, 9.5, 7.5], rule: 'Về nhất (đúng từ 12 câu)' }
  ];
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;

  /* ---- lưu trên máy ---- */
  var mem = {};
  function load(k, d) { try { var v = localStorage.getItem('duabo.' + k); return v == null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch (e) { return k in mem ? mem[k] : d; } }
  function save(k, v) { mem[k] = v; try { localStorage.setItem('duabo.' + k, JSON.stringify(v)); } catch (e) { } }

  var me = load('me', null), bank = null, mute = load('mute', false);
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function gap(q) { return esc(q).replace(/_{2,}/g, '<span class="gap"><span class="sr">chỗ trống</span></span>'); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.random() * (i + 1) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ---- câu hỏi và kết quả ---- */
  function setBank() { var r = load('remote', null); bank = B.merge(r ? B.parseRows(r) : []); }
  function sync() {
    if (!window.API_URL) return;
    fetch(API_URL + '?a=questions').then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.ok && Array.isArray(d.rows)) { save('remote', d.rows); setBank(); }
    }).catch(function () { });
    flush();
  }
  var sending = false;
  function flush() {
    var q = load('queue', []); if (!window.API_URL || !q.length || sending) return; sending = true;
    var batch = q.slice(0, 50);
    fetch(API_URL, { method: 'POST', body: JSON.stringify({ a: 'submit', items: batch }) }).then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.ok) { var ids = batch.map(function (x) { return x.id; }); save('queue', load('queue', []).filter(function (x) { return ids.indexOf(x.id) < 0; })); sending = false; flush(); } else sending = false;
    }).catch(function () { sending = false; });
  }
  addEventListener('online', sync);
  function pick(grade, R) {
    var pool = bank.filter(function (x) { return x.g === grade && x.r === R.id; }), key = 'seen' + grade + '-' + R.id, seen = load(key, []);
    var fresh = shuffle(pool.filter(function (x) { return seen.indexOf(B.id(x)) < 0; }));
    var old = pool.filter(function (x) { return seen.indexOf(B.id(x)) >= 0; }).sort(function (a, b) { return seen.indexOf(B.id(a)) - seen.indexOf(B.id(b)); });
    return shuffle(fresh.concat(old).slice(0, R.n));
  }
  function markSeen(x) { var k = 'seen' + x.g + '-' + x.r, i = B.id(x), s = load(k, []).filter(function (y) { return y !== i; }); s.push(i); save(k, s.slice(-400)); }

  /* ---- âm thanh tổng hợp ---- */
  var ac = null, noise = null;
  function audio() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); var d = noise.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch (e) { } }
    if (ac && ac.state === 'suspended') ac.resume();
  }
  function tone(f, t, d, type, v, f2) { if (!ac || mute) return; var o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t; o.type = type || 'sine'; o.frequency.setValueAtTime(f, s); if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + d); g.gain.setValueAtTime(v || 0.15, s); g.gain.exponentialRampToValueAtTime(0.001, s + d); o.connect(g).connect(ac.destination); o.start(s); o.stop(s + d); }
  function hiss(t, d, f, v, swell) { if (!ac || mute) return; var b = ac.createBufferSource(), g = ac.createGain(), q = ac.createBiquadFilter(), s = ac.currentTime + t; b.buffer = noise; b.loop = true; q.type = 'bandpass'; q.frequency.value = f; q.Q.value = 0.7; g.gain.setValueAtTime(swell ? 0.001 : v, s); if (swell) g.gain.linearRampToValueAtTime(v, s + d * 0.3); g.gain.exponentialRampToValueAtTime(0.001, s + d); b.connect(q).connect(g).connect(ac.destination); b.start(s); b.stop(s + d); }
  var S = {
    hoof: function () { tone(95, 0, 0.09, 'sine', 0.13, 45); hiss(0, 0.05, 900, 0.025); },
    ok: function () { tone(660, 0, 0.13, 'triangle', 0.2); tone(990, 0.1, 0.25, 'triangle', 0.2); hiss(0, 0.9, 1300, 0.05, true); },
    no: function () { tone(220, 0, 0.28, 'sawtooth', 0.07, 120); },
    beat: function (hi) { tone(hi ? 170 : 120, 0, 0.3, 'sine', 0.4, 55); hiss(0, 0.06, 400, 0.12); },
    cheer: function () { hiss(0, 3.2, 1200, 0.16, true); hiss(0.3, 2.8, 2300, 0.07, true); },
    win: function () { [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { tone(f, i * 0.15, 0.35, 'triangle', 0.2); }); S.cheer(); }
  };

  /* ---- khung hình ---- */
  var W = 0, H = 0, VH = 0, VW = 0, dpr = 1, scenes = {}, sprCache = {}, sprScale = 1, mode = 'idle', sceneNo = 0, panelH = 0;
  function side() { return innerHeight <= 480 && innerWidth > innerHeight; }
  function layout() {
    W = innerWidth; H = innerHeight; dpr = Math.min(window.devicePixelRatio || 1, 2);
    var racing = mode === 'race';
    VW = racing && side() ? Math.round(W * 0.48) : W;
    VH = racing && !side() ? Math.round(H * (W < 600 ? 0.40 : 0.52)) : H;
    cv.style.width = VW + 'px'; cv.style.height = VH + 'px'; cv.width = VW * dpr; cv.height = VH * dpr;
    scenes = {}; sprCache = {};
    var p = $('.panel'); if (p) { if (side()) p.style.top = 0; else p.style.top = VH + 'px'; }
  }
  var rz; addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(layout, 120); });
  function scene(n) { return scenes[n] || (scenes = {}, scenes[n] = A.scene(n, VW, VH, dpr)); }
  function teamK() { return Math.min(VH * 0.0019, VW / 720, 1.15); }
  function spr(i) { if (!sprCache[i]) sprCache[i] = A.sprites(i, Math.max(0.3, Math.min(2, teamK() * 1.12 * dpr)), String(i + 1)); return sprCache[i]; }

  var winTeam = null, race = null, scroll = 0, phase = 0, parts = [], last = 0, clock = 0, conf = [], lastBeat = 0;
  function splash(x, y, k, n) { if (calm) return; for (var i = 0; i < n && parts.length < 160; i++) parts.push({ x: x + (Math.random() - 0.5) * 60 * k, y: y - 4 * k, vx: -(60 + Math.random() * 190) * k, vy: -(70 + Math.random() * 190) * k, r: (1.5 + Math.random() * 4) * k, t: 0, y0: y, c: Math.random() < 0.5 ? '#7a5b41' : (Math.random() < 0.5 ? '#c9b79b' : '#5c422d') }); }
  function drawParts(dt) {
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i]; p.t += dt; p.vy += 560 * dt * teamK() * 1.2; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y > p.y0 + 6 || p.t > 1.2) { parts.splice(i, 1); continue; }
      ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
    }
  }
  function finishLine(x) {
    var y0 = VH * 0.43, y1 = VH * 0.95, s = VH * 0.026;
    for (var r = 0; r < Math.ceil((y1 - y0) / s); r++) for (var k = 0; k < 2; k++) { ctx.fillStyle = (r + k) % 2 ? '#fff' : '#1d1512'; ctx.fillRect(x + k * s - r * s * 0.12, y0 + r * s, s, s); }
    var top = Math.max(VH * 0.16, 62); ctx.fillStyle = '#7a1420'; ctx.fillRect(x + s * 0.5, top, 5, y0 - top);
    ctx.fillStyle = '#d8232a'; var fs = Math.max(13, VH * 0.045); ctx.font = fs + 'px "Paytone One",sans-serif'; var tw = ctx.measureText('ĐÍCH').width + fs;
    ctx.fillRect(x + s * 0.5, top, tw, fs * 1.7); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('ĐÍCH', x + s * 0.5 + tw / 2, top + fs * 0.9);
  }
  function laneY(l) { return VH * (0.565 + l * 0.125); }
  function laneK(l) { return teamK() * (0.88 + l * 0.08); }

  function frame(ts) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts; if (document.hidden || !W) return; clock += dt;
    tick(dt);
  }
  function tick(dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (mode === 'race' && race) return drawRace(dt);
    if (!calm) scroll += dt * 26;
    A.drawScene(ctx, scene(sceneNo), scroll, VW, VH, clock, false);
    if (mode === 'win') drawWin(dt); else {
      var k = teamK() * 1.5; phase += calm ? 0 : dt * 9;
      A.drawSprite(ctx, spr(me && me.team != null ? me.team : 0), VW >= 900 ? VW * 0.3 : VW * 0.42, VH * 0.88, k, phase);
    }
    A.drawScene(ctx, scene(sceneNo), scroll, VW, VH, clock, true);
  }
  function drawRace(dt) {
    var R = race, sp = R.speed; R.speed += (R.want - R.speed) * Math.min(1, dt * 2.2);
    var stop = R.state === 'ready';
    if (!stop) { scroll += dt * sp * VH * 1.15; phase += dt * (6 + sp * 7); }
    A.drawScene(ctx, scene(R.cfg.id - 1), scroll, VW, VH, stop ? 0 : clock, false);
    if (R.state === 'run' && phase - lastBeat > Math.PI) { lastBeat = phase; S.hoof(); }
    var ds = R.t.map(function (t) { return t.d; }), mid = (Math.max.apply(0, ds) + Math.min.apply(0, ds)) / 2;
    if (R.state === 'sprint') {
      R.st += dt; var fx = VW * 0.66, inx = Math.max(fx, VW * 1.15 - (R.st / 1.7) * (VW * 1.15 - fx)); if (R.st > 1.7) R.want = 0.0; finishLine(inx);
    }
    R.t.slice().sort(function (a, b) { return a.lane - b.lane; }).forEach(function (t) {
      t.d += (t.goal - t.d) * Math.min(1, dt * 1.6);
      var k = laneK(t.lane), y = laneY(t.lane), base = VW * 0.5 + 30 * k + (t.d - mid) * VW * 0.062, x = base + (stop ? 0 : Math.sin(clock * 0.9 + t.lane * 2) * 5);
      if (R.state === 'sprint') {
        var at = 2.0 + t.rank * 0.45, fx2 = VW * 0.66 - 140 * k; // mũi bò chạm đích tại thời điểm at
        if (t.sx == null) t.sx = x;
        x = R.st < at ? t.sx + (fx2 - t.sx) * Math.pow(R.st / at, 2) : fx2 + (R.st - at) * VW * 0.75;
        if (!t.done && R.st >= at) { t.done = true; if (t.rank === 1) S.cheer(); }
      }
      A.drawSprite(ctx, spr(t.team), x, y, k, stop ? 0 : phase * (1 + t.lane * 0.012) + t.lane * 1.7);
      if (!stop && Math.random() < dt * 26 * (0.4 + sp)) { splash(x + 40 * k, y, k, 1); splash(x - 178 * k, y, k, 2); }
      if ((t.me || t.label) && x < VW + 100) {
        var fs = Math.max(11, 13 * k * 1.3), lab = t.label || 'BẠN'; ctx.font = '700 ' + fs + 'px "Be Vietnam Pro",sans-serif'; var w = ctx.measureText(lab).width + 14, bx = x - 178 * k, by = y - 158 * k;
        ctx.fillStyle = t.me || !R.cup ? '#f2b632' : '#fff7e6'; ctx.beginPath(); ctx.moveTo(bx - 7, by); ctx.lineTo(bx + 7, by); ctx.lineTo(bx, by + 8); ctx.fill(); ctx.fillRect(bx - w / 2, by - fs * 1.5, w, fs * 1.5); ctx.fillStyle = '#2b1911'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(lab, bx, by - fs * 0.72);
      }
    });
    drawParts(dt); A.drawScene(ctx, scene(R.cfg.id - 1), scroll, VW, VH, clock, true);
    if (R.state === 'sprint' && R.st > 4.6 && !R.over) { R.over = true; R.onEnd(); }
  }
  function drawWin(dt) {
    var k = Math.min(VW / 620, VH / 620, 1.3), y = Math.min(VH * 0.5, VH - 330) , x = VW * 0.5 + 10 * k;
    if (y < 215 * k) k = Math.max(0.5, y / 215);
    ctx.fillStyle = '#b01822'; ctx.fillRect(VW / 2 - 300 * k, y + 2, 600 * k, 20 * k); ctx.fillStyle = '#f2b632'; ctx.fillRect(VW / 2 - 300 * k, y + 2, 600 * k, 4 * k);
    ctx.save(); ctx.translate(x - 40 * k, y); ctx.scale(k, k); A.team(ctx, winTeam == null ? me.team : winTeam, clock * 1.5, { num: String((winTeam == null ? me.team : winTeam) + 1), still: true, wreath: true }); ctx.restore();
    A.cup(ctx, x + 195 * k, y, k * (calm ? 1 : 1 + Math.sin(clock * 3) * 0.03));
    if (!calm) {
      if (conf.length < 90) conf.push({ x: Math.random() * VW, y: -10, v: 60 + Math.random() * 120, a: Math.random() * 6, c: ['#d8232a', '#f2b632', '#1e9ed8', '#2f9f5a', '#fff'][Math.random() * 5 | 0] });
      conf.forEach(function (p) { p.y += p.v * dt; p.a += dt * 4; if (p.y > VH) { p.y = -10; p.x = Math.random() * VW; } ctx.save(); ctx.translate(p.x + Math.sin(p.a) * 12, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-4, -2.5 * Math.cos(p.a), 8, 5); ctx.restore(); });
    }
  }

  /* ---- màn hình ---- */
  function show(html, cls) { ui.className = cls || ''; ui.innerHTML = html; ui.scrollTop = 0; }
  function setMode(m) { mode = m; layout(); }
  function on(s, f) { var e = $(s); if (e) e.onclick = function (ev) { audio(); f(ev); }; }
  function param(k) { try { return new URLSearchParams(location.search).get(k) || ''; } catch (e) { return ''; } }
  function gradeOf(c) { var m = /^\s*(?:lớp|lop)?\s*(1[0-2]|[6-9])(?!\d)/i.exec(c); return m ? +m[1] : 0; }

  function login() {
    sceneNo = 0; race = null; winTeam = null; setMode('idle');
    var cls = param('lop'), kh = +param('khoi') || 0; if (!(kh >= 6 && kh <= 12)) kh = 0;
    show('<form class="card" id="f"><h1 class="brand">Đua bò Tiếng Anh</h1><p class="sub">Trả lời đúng để cặp bò của bạn về đích trước.</p>' +
      '<label for="n">Họ và tên</label><input type="text" id="n" maxlength="60" autocomplete="name" placeholder="Nguyễn Văn An">' +
      '<label for="c">' + (kh ? 'Lớp của bạn ở khối ' + kh : 'Lớp') + '</label><input type="text" id="c" maxlength="12" autocapitalize="characters" autocomplete="off" placeholder="Ví dụ: ' + (kh || 10) + 'A1">' +
      '<p class="err" id="e" role="alert"></p><button class="btn full">Vào chơi</button></form>');
    $('#c').value = cls || (kh ? (me && me.grade === kh ? me.cls : String(kh)) : me ? me.cls : '');
    $('#f').onsubmit = function (ev) {
      ev.preventDefault(); audio();
      var n = $('#n').value.replace(/\s+/g, ' ').trim(), c = $('#c').value.replace(/\s+/g, '').toUpperCase().replace(/^(LỚP|LOP)/, ''), g = gradeOf(c);
      if (n.length < 2) { $('#e').textContent = 'Bạn hãy nhập họ và tên.'; $('#n').focus(); return; }
      if (!g) { $('#e').textContent = 'Lớp phải bắt đầu bằng số từ 6 đến 12, ví dụ 7A2.'; $('#c').focus(); return; }
      if (kh && g !== kh) { $('#e').textContent = 'Mã này dành cho khối ' + kh + '. Lớp phải bắt đầu bằng ' + kh + '.'; $('#c').focus(); return; }
      if (kh && c === String(kh)) { $('#e').textContent = 'Bạn hãy ghi đủ tên lớp, ví dụ ' + kh + 'A1.'; $('#c').focus(); return; }
      me = { name: n, cls: c, grade: g, team: null, round: 0 }; save('me', me); choose();
    };
  }
  function resume() {
    sceneNo = Math.min(me.round, 2); setMode('idle');
    show('<div class="card"><h1 class="brand">Chào ' + esc(me.name) + '</h1><p class="sub">Lớp ' + esc(me.cls) + '. Bạn đang ở ' + ROUNDS[me.round].name.toLowerCase() + '.</p><div class="row"><button class="btn" id="go">Chơi tiếp</button><button class="btn alt" id="new">Người chơi khác</button></div></div>');
    on('#go', function () { me.team == null ? choose() : brief(); }); on('#new', login);
  }
  function choose() {
    sceneNo = 0; if (mode !== 'idle') setMode('idle');
    show('<div class="card wide"><h2>Chọn cặp bò của bạn</h2><p class="sub">Tám cặp chạy khỏe như nhau. Mỗi vòng có ba cặp khác đua cùng bạn, thắng hay thua là do câu trả lời.</p><div class="teams">' +
      A.TEAMS.map(function (t, i) { return '<button class="team" aria-pressed="false" data-i="' + i + '"><canvas width="430" height="270"></canvas><b>' + (i + 1) + '. ' + t.name + '</b><span>' + t.note + '</span></button>'; }).join('') +
      '</div><div class="row"><button class="btn" id="go" disabled style="opacity:.5">Vào đường đua</button></div></div>');
    document.querySelectorAll('.team').forEach(function (b) {
      var i = +b.dataset.i, c = b.querySelector('canvas').getContext('2d'); c.translate(246, 238); A.team(c, i, 1 + i, { num: String(i + 1) });
      b.onclick = function () { audio(); document.querySelectorAll('.team').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); me.team = i; save('me', me); var g = $('#go'); g.disabled = false; g.style.opacity = 1; S.beat(true); };
    });
    on('#go', brief);
  }
  function brief() {
    var R = ROUNDS[me.round]; sceneNo = me.round; race = null; setMode('idle');
    show('<div class="card"><h2>' + R.name + '</h2><p class="sub">' + R.n + ' câu trắc nghiệm, mỗi câu ' + R.sec + ' giây. Hết giờ tính là sai.</p><ul class="rounds">' +
      ROUNDS.map(function (r, i) { return '<li class="' + (i === me.round ? 'now' : i < me.round ? 'done' : '') + '"><span>' + r.name + '</span><span>' + (i < me.round ? 'Đã vượt qua' : r.rule) + '</span></li>'; }).join('') +
      '</ul><div class="row"><button class="btn" id="go">Xuất phát</button><button class="btn alt" id="alt">Đổi cặp bò</button></div></div>');
    on('#go', start); on('#alt', choose);
  }
  function muteLabel() { return mute ? 'Bật tiếng' : 'Tắt tiếng'; }
  function start() {
    var R = ROUNDS[me.round], qs = pick(me.grade, R), riv = shuffle(R.rivals), k = 0, others = shuffle(A.TEAMS.map(function (_, i) { return i; }).filter(function (i) { return i !== me.team; })).slice(0, 3);
    // Đường đua: bò của thí sinh ở làn gần nhất để dễ theo dõi
    var teams = others.map(function (tm, i) { return { team: tm, lane: i, d: 0, goal: 0, target: riv[k++], plan: null }; });
    teams.forEach(function (t) { // lộ trình ngẫu nhiên nhưng luôn kết thúc đúng mức định trước
      var a = [], s = 0; for (var i = 0; i < R.n; i++) { var v = 0.4 + Math.random(); a.push(v); s += v; }
      var acc = 0; t.plan = a.map(function (v) { acc += v / s * t.target; return acc; });
    });
    teams.push({ team: me.team, lane: 3, d: 0, goal: 0, me: true });
    race = { cfg: R, t: teams, qs: qs, i: 0, right: 0, wrong: [], state: 'ready', speed: 0, want: 0, t0: Date.now(), busy: true };
    parts = []; mode = 'race';
    show('<div class="hud"><span class="pill">' + R.name + '</span><span class="pill rank" id="rk" hidden></span><button class="icon" id="mu">' + muteLabel() + '</button></div><div class="big" id="big"></div><div class="panel"><div class="qwrap" id="q"><h2>Chuẩn bị xuất phát</h2><p class="sub">Chọn đáp án bằng cách chạm, hoặc bấm phím A, B, C, D.</p></div></div>', 'race');
    layout(); teams.forEach(function (t) { spr(t.team); });
    on('#mu', function () { mute = !mute; save('mute', mute); $('#mu').textContent = muteLabel(); });
    count(race, ask);
  }
  function count(my, then) {
    var n = 3; (function cd() {
      if (race !== my) return; var b = $('#big'); b.style.top = VH * 0.3 + 'px'; if (side()) b.style.right = '52%'; b.className = 'big'; void b.offsetWidth; b.className = 'big pop';
      if (n > 0) { b.textContent = n--; S.beat(); setTimeout(cd, 800); }
      else { b.textContent = 'ĐUA!'; S.beat(true); S.cheer(); my.state = 'run'; my.want = 0.75; setTimeout(function () { if (race === my && my.state === 'run') { b.textContent = ''; then(); } }, 750); }
    })();
  }
  function mine() { return race.t.filter(function (t) { return t.me; })[0]; }
  function rankNow() { var m = mine(); return 1 + race.t.filter(function (t) { return !t.me && t.goal > m.goal; }).length; }
  var timer = 0;
  function ask() {
    var R = race, x = R.qs[R.i], lock = x.o.some(function (o) { return /^(all|both|none|neither)\b.*(of|are)|^(both )?[A-D] (and|or) [A-D]\b/i.test(o); });
    var ord = lock ? [0, 1, 2, 3].sort(function (a, b) { return x.o[a] < x.o[b] ? -1 : 1; }) : shuffle([0, 1, 2, 3]);
    R.busy = false; R.asked = performance.now(); R.x = x; R.ord = ord;
    $('.panel').innerHTML = '<div class="timer"><i></i></div><div class="qwrap"><div class="meta"><span>Câu ' + (R.i + 1) + '/' + R.cfg.n + '</span><span>Đúng ' + R.right + '</span><span class="t" id="sec">' + R.cfg.sec + ' giây</span></div><p class="q">' + gap(x.q) + '</p><div class="opts">' +
      ord.map(function (o, i) { return '<button class="opt" data-o="' + o + '"><b>' + 'ABCD'[i] + '</b><span>' + esc(x.o[o]) + '</span></button>'; }).join('') + '</div><div id="fb"></div></div>';
    $('.panel').scrollTop = 0; $('#say').textContent = 'Câu ' + (R.i + 1);
    document.querySelectorAll('.opt').forEach(function (b) { b.onclick = function () { audio(); answer(+b.dataset.o); }; });
    var bar = $('.timer i'), box = $('.timer'), sec = $('#sec'), end = performance.now() + R.cfg.sec * 1000;
    clearInterval(timer); timer = setInterval(function () {
      if (race !== R) return clearInterval(timer);
      var l = Math.max(0, end - performance.now()); bar.style.transform = 'scaleX(' + l / R.cfg.sec / 1000 + ')'; sec.textContent = Math.ceil(l / 1000) + ' giây'; box.className = 'timer' + (l < 5000 ? ' low' : ''); if (!l) answer(-1);
    }, 100);
  }
  function answer(o) {
    var R = race; if (!R || R.busy) return; R.busy = true; clearInterval(timer);
    var ok = o === 0, x = R.x, m = mine(); if (!R.cup) markSeen(x);
    if (ok) { R.right++; m.goal += 1; R.want = 1.25; S.ok(); } else { R.wrong.push({ x: x, o: o }); R.want = 0.45; S.no(); }
    if (!R.cup) R.t.forEach(function (t) { if (!t.me) t.goal = t.plan[R.i]; });
    else { R.ms += Math.min(R.cfg.sec * 1000, performance.now() - R.asked); R.push(R.i + 1, R.right, Math.round(R.ms)); }
    document.querySelectorAll('.opt').forEach(function (b) { b.disabled = true; if (+b.dataset.o === 0) b.classList.add('ok'); else if (+b.dataset.o === o) b.classList.add('no'); });
    var rk = $('#rk'); rk.hidden = false; rk.textContent = 'Hạng ' + rankNow();
    var head = ok ? 'Đúng rồi!' : (o < 0 ? 'Hết giờ.' : 'Chưa đúng.') + ' Đáp án: ' + x.o[0] + '.';
    $('#fb').innerHTML = '<div class="fb ' + (ok ? 'good' : '') + '"><p><strong>' + esc(head) + '</strong> ' + esc(x.e) + '</p><button class="btn" id="nx">Tiếp</button></div>';
    $('#say').textContent = head; $('#fb').scrollIntoView({ block: 'nearest' }); $('#nx').focus({ preventScroll: true });
    var gone = false, go = function () { if (gone || race !== R || R.state !== 'run') return; gone = true; R.i++; if (R.i < R.qs.length) { R.want = 0.75; ask(); } else if (R.cup) R.wait(); else sprint(); };
    on('#nx', go); setTimeout(go, ok ? 1900 : 8000);
  }
  addEventListener('keydown', function (e) {
    if (!race || race.busy || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; var i = 'abcd'.indexOf(e.key.toLowerCase()); if (i < 0) i = '1234'.indexOf(e.key); if (i >= 0 && e.key.length === 1) { audio(); answer(race.ord[i]); }
  });
  function sprint() {
    var R = race, s = R.t.slice().sort(function (a, b) { return b.goal - a.goal; }); s.forEach(function (t, i) { t.rank = i + 1; });
    R.rank = mine().rank; R.st = 0; R.want = 1.4; R.state = 'sprint'; $('#rk').textContent = 'Nước rút!';
    $('.panel').innerHTML = '<div class="qwrap"><h2>Nước rút về đích</h2><p class="sub">Bạn trả lời đúng ' + R.right + '/' + R.cfg.n + ' câu.</p></div>'; S.beat(true);
    R.onEnd = result;
  }
  function result() {
    var R = race, C = R.cfg, pass = R.rank <= C.place, q = load('queue', []);
    q.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), at: new Date().toISOString(), name: me.name, cls: me.cls, grade: me.grade, team: A.TEAMS[me.team].name, round: C.id, right: R.right, total: C.n, rank: R.rank, pass: pass, sec: Math.round((Date.now() - R.t0) / 1000) });
    save('queue', q.slice(-500)); flush();
    var order = R.t.slice().sort(function (a, b) { return a.rank - b.rank; }), champ = pass && me.round === 2;
    var rev = R.wrong.length ? '<details><summary>Xem lại ' + R.wrong.length + ' câu sai</summary>' + R.wrong.map(function (w) { return '<div class="rev"><p>' + esc(w.x.q) + '</p><p class="a">' + esc(w.x.o[0]) + '</p><p>' + (w.o >= 0 ? 'Bạn chọn: ' + esc(w.x.o[w.o]) + '. ' : 'Bạn chưa kịp chọn. ') + esc(w.x.e) + '</p></div>'; }).join('') + '</details>' : '';
    race = null; sceneNo = C.id - 1;
    if (champ) {
      me.round = 0; save('me', me); setMode('win'); S.win();
      show('<div class="card win"><h1 class="brand">Vô địch!</h1><p class="sub">Ban tổ chức trao vòng nguyệt quế và cúp cho <strong>' + esc(me.name) + '</strong>, lớp ' + esc(me.cls) + ', cùng cặp bò ' + A.TEAMS[me.team].name + '. Bạn đúng ' + R.right + '/' + C.n + ' câu.</p>' + rev + '<div class="row"><button class="btn" id="go">Đua lại từ đầu</button><button class="btn alt" id="new">Người chơi khác</button></div></div>');
      on('#go', choose); on('#new', login); return;
    }
    if (pass) { me.round++; save('me', me); S.win(); }
    setMode('idle');
    show('<div class="card"><h2>' + (pass ? 'Bạn vào ' + ROUNDS[me.round].name.toLowerCase().replace('vòng ', '') + '!' : 'Chưa qua ' + C.name.toLowerCase()) + '</h2><p class="sub">Bạn về thứ ' + R.rank + ', đúng ' + R.right + '/' + C.n + ' câu.' + (pass ? '' : ' Cần đúng từ ' + C.pass + ' câu để đi tiếp. Lần sau sẽ có câu hỏi mới.') + '</p><ol class="podium">' +
      order.map(function (t) { return '<li class="' + (t.me ? 'me' : '') + '"><b>' + t.rank + '</b><span>' + A.TEAMS[t.team].name + (t.me ? ' (bạn)' : '') + '</span></li>'; }).join('') + '</ol>' + rev +
      '<div class="row"><button class="btn" id="go">' + (pass ? 'Đua tiếp' : 'Đấu lại vòng này') + '</button><button class="btn alt" id="new">Người chơi khác</button></div></div>');
    on('#go', brief); on('#new', login);
  }

  /* ---- siêu cúp: bốn bạn, bốn máy, cùng 15 câu ---- */
  var CUP = { id: 3, name: 'Siêu cúp', n: 15, sec: 40 };
  function cupPost(o) { return fetch(API_URL, { method: 'POST', body: JSON.stringify(o) }).then(function (r) { return r.json(); }).then(function (d) { if (!d.ok) { var e = new Error(d.error); e.said = true; throw e; } return d; }); }
  function cupOpen(code, watch) {
    var key = load('cupkey', '') || Math.random().toString(36).slice(2) + Date.now().toString(36), my = -1, cup = null, quiet = 0, R = null, ended = false, sentN = 0, qs = null;
    save('cupkey', key); sceneNo = 2; winTeam = null; race = null; setMode('idle');
    function note(t, sub) { show('<div class="card"><h2>' + t + '</h2><p class="sub" id="cs">' + (sub || '') + '</p></div>'); }
    if (!window.API_URL) return note('Chưa mở được trận siêu cúp', 'Game chưa nối với Google Sheet.');
    note('Siêu cúp', 'Đang tải trận đấu…');
    function poll() {
      if (ended) return;
      fetch(API_URL + '?a=cup&code=' + encodeURIComponent(code) + '&t=' + Date.now()).then(function (r) { return r.json(); }).then(function (d) {
        if (!d.ok) { if (!cup) note('Không mở được trận', esc(d.error)); else setTimeout(poll, 4000); return; }
        quiet = 0; got(d.cup); setTimeout(poll, d.cup.status === 'run' ? 2500 : 2000);
      }).catch(function () { if (++quiet > 2 && !cup) $('#cs').textContent = 'Mạng yếu, đang thử lại…'; setTimeout(poll, 4000); });
    }
    function got(c) {
      var first = !cup; cup = c;
      if (R) { R.t.forEach(function (t) { var p = c.players[t.i]; if (!t.me && p) t.goal = Math.max(t.goal, p.right); }); if (R.t.some(function (t) { return t.me; }) && R.i) $('#rk') && R.state === 'run' && ($('#rk').textContent = 'Hạng ' + rankNow()); if (watch) board(); }
      if (c.status === 'end') return finish();
      if (watch) { if (c.status === 'run' && !R) go(); else if (!R) lobby(); return; }
      if (my < 0) { if (first || !document.querySelector('.pickme')) who(); else mark(); return; }
      if (c.status === 'run' && !R) go(); else if (!R) lobby();
    }
    function who() {
      show('<div class="card"><h1 class="brand">Siêu cúp khối ' + cup.grade + '</h1><p class="sub">Chọn đúng tên của bạn để vào trận.</p><div class="names">' + cup.players.map(function (p, i) { return '<button class="btn alt pickme" data-i="' + i + '"><span>' + esc(p.name) + '<small>Lớp ' + esc(p.cls) + ', cặp bò ' + A.TEAMS[p.team].name + '</small></span></button>'; }).join('') + '</div><p class="err" id="e" role="alert"></p></div>');
      document.querySelectorAll('.pickme').forEach(function (b) { b.onclick = function () { audio(); join(+b.dataset.i); }; }); mark();
    }
    function mark() { document.querySelectorAll('.pickme').forEach(function (b, i) { b.classList.toggle('in', cup.players[i].joined); }); }
    function join(i) {
      $('#e').textContent = 'Đang vào trận…';
      cupPost({ a: 'cupJoin', code: cup.code, i: i, key: key }).then(function (d) { my = i; qs = d.qs; save('cupseat', { code: cup.code, i: i }); got(d.cup); }).catch(function (e) { if (!$('#e')) who(); $('#e').textContent = e.said ? e.message : 'Mạng yếu, bạn bấm lại nhé.'; });
    }
    function lobby() {
      var h = '<h1 class="brand">Siêu cúp khối ' + cup.grade + '</h1><p class="sub">' + (watch ? 'Mã trận ' + cup.code + '. Đang chờ bốn bạn vào chỗ.' : 'Bạn đã vào chỗ. Thầy cô sẽ bấm xuất phát.') + '</p><ul class="rounds">' + cup.players.map(function (p, i) { return '<li class="' + (i === my ? 'now' : p.joined ? 'done' : '') + '"><span>' + esc(p.name) + ', ' + esc(p.cls) + '</span><span>' + (p.joined ? 'Đã vào' : 'Chưa vào') + '</span></li>'; }).join('') + '</ul>';
      if (document.querySelector('.lob')) $('.lob').innerHTML = h; else show('<div class="card lob">' + h + '</div>');
    }
    function short(n) { return n.trim().split(/\s+/).slice(-2).join(' '); }
    function go() {
      var p0 = my >= 0 ? cup.players[my] : null, order = [0, 1, 2, 3].filter(function (i) { return i !== my; }); if (my >= 0) order.push(my);
      if (p0) me = Object.assign({}, me || { round: 0 }, { name: p0.name, cls: p0.cls, grade: cup.grade, team: p0.team });
      R = race = { cfg: CUP, cup: true, qs: qs || [], i: p0 ? p0.n : 0, right: p0 ? p0.right : 0, ms: p0 ? p0.ms : 0, wrong: [], state: 'ready', speed: 0, want: 0, t0: Date.now(), busy: true,
        t: order.map(function (i, l) { var p = cup.players[i]; return { team: p.team, lane: l, i: i, d: p.right, goal: p.right, me: i === my, label: i === my ? 'BẠN' : short(p.name) }; }) };
      R.push = function (n, right, ms) { var last = { n: n, right: right, ms: ms }; R.last = last; send(); };
      R.wait = function () { R.want = 0.75; $('.panel').innerHTML = '<div class="qwrap"><h2>Bạn đã làm xong</h2><p class="sub">Đúng ' + R.right + '/' + CUP.n + ' câu. Chờ các bạn khác về đích.</p></div>'; if (cup.status === 'end') finish(); };
      parts = []; mode = 'race';
      show('<div class="hud"><span class="pill">Siêu cúp khối ' + cup.grade + '</span><span class="pill rank" id="rk" hidden></span><button class="icon" id="mu">' + muteLabel() + '</button></div><div class="big" id="big"></div><div class="panel"><div class="qwrap" id="q"><h2>Chuẩn bị xuất phát</h2></div></div>', 'race');
      layout(); R.t.forEach(function (t) { spr(t.team); });
      on('#mu', function () { mute = !mute; save('mute', mute); $('#mu').textContent = muteLabel(); });
      count(R, function () { if (watch) board(); else if (R.i < R.qs.length) ask(); else R.wait(); });
    }
    var busy = false;
    function send() { // gửi điểm mới nhất, mất mạng thì gửi lại
      if (busy || !R.last || R.last.n <= sentN) return; busy = true; var l = R.last;
      cupPost({ a: 'cupPush', code: cup.code, i: my, key: key, n: l.n, right: l.right, ms: l.ms }).then(function (d) { busy = false; sentN = l.n; if (!ended) got(d.cup); send(); }).catch(function (e) { busy = false; if (e.said) { ended = true; race = null; setMode('idle'); return note('Bạn đã rời trận', esc(e.message)); } setTimeout(send, 2500); });
    }
    function board() {
      if (!R || R.state !== 'run') return; var l = cup.players.map(function (p) { return p; }).sort(function (a, b) { return b.right - a.right || b.n - a.n || a.ms - b.ms; });
      $('.panel').innerHTML = '<div class="qwrap live">' + l.map(function (p, i) { return '<div class="lv"><b>' + (i + 1) + '</b><span><strong>' + esc(p.name) + '</strong> ' + esc(p.cls) + '</span><i><u style="width:' + p.right / CUP.n * 100 + '%"></u></i><span class="t">' + p.right + ' đúng, ' + p.n + '/' + CUP.n + ' câu</span></div>'; }).join('') + '</div>';
    }
    function finish() {
      if (ended) return; ended = true; clearInterval(timer);
      if (!R) return podium();
      R.busy = true; R.i = CUP.n; R.t.forEach(function (t) { var p = cup.players[t.i]; t.goal = p.right; t.rank = p.rank; });
      $('#big').textContent = ''; var end = function () { R.st = 0; R.want = 1.4; R.state = 'sprint'; R.onEnd = podium; $('.panel').innerHTML = '<div class="qwrap"><h2>Nước rút về đích</h2></div>'; var k = $('#rk'); k.hidden = false; k.textContent = 'Nước rút!'; S.beat(true); };
      if (R.state === 'ready') setTimeout(end, 4000); else end();
    }
    function podium() {
      var l = cup.players.slice().sort(function (a, b) { return a.rank - b.rank; }), w = l[0], won = my >= 0 && cup.players[my].rank === 1; race = null; winTeam = w.team; sceneNo = 2; setMode('win'); S.win();
      show('<div class="card win"><h1 class="brand">' + (won ? 'Bạn đoạt siêu cúp!' : 'Siêu cúp khối ' + cup.grade) + '</h1><p class="sub"><strong>' + esc(w.name) + '</strong>, lớp ' + esc(w.cls) + ', đoạt siêu cúp cùng cặp bò ' + A.TEAMS[w.team].name + '.</p><ol class="podium">' + l.map(function (p) { return '<li class="' + (p === cup.players[my] ? 'me' : '') + '"><b>' + p.rank + '</b><span>' + esc(p.name) + ', ' + esc(p.cls) + ': đúng ' + p.right + '/' + CUP.n + ' câu, ' + Math.round(p.ms / 1000) + ' giây</span></li>'; }).join('') + '</ol></div>');
      me = load('me', null);
    }
    var seat = load('cupseat', null);
    if (!watch && seat && seat.code === code) cupPost({ a: 'cupJoin', code: code, i: seat.i, key: key }).then(function (d) { my = seat.i; qs = d.qs; sentN = d.cup.players[my].n; got(d.cup); poll(); }).catch(poll); else poll();
  }

  setBank(); sync();
  var q = param('lop'), qk = +param('khoi');
  if (param('cup')) cupOpen(param('cup'), !!param('xem'));
  else if (me && ROUNDS[me.round] && (!q || q.toUpperCase() === me.cls) && (!qk || qk === me.grade)) resume(); else login();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { scenes = {}; sprCache = {}; });
  requestAnimationFrame(frame);
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !window.PREVIEW) navigator.serviceWorker.register('sw.js').catch(function () { });
  window.__duabo = { get race() { return race; }, get me() { return me; }, get bank() { return bank; } };
})();
