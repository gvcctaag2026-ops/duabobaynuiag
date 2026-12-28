(function () {
  'use strict';
  var A = window.Art, B = window.Bank, Acc = window.Acc, Snd = window.Sound, S = Snd.S, $ = function (s) { return document.querySelector(s); };
  var ui = $('#ui'), cv = $('#cv'), ctx = cv.getContext('2d', { alpha: false });
  // Một đường đua 30 câu chia ba chặng. rivals = mức chạy trung bình mỗi câu của ba đối thủ 250$, 300$, 400$ (chưa nhân tốc độ bò)
  // lost = số giây mất khi sai, wrong = quãng đường còn đi được khi sai so với một câu chuẩn
  var ROUNDS = [
    { id: 1, name: 'Chặng sơ loại', n: 10, pts: 10, sec: 20, place: 2, rivals: [0.68, 0.76, 0.82], lost: 1.5, wrong: 0.2, fx: 'wobble', rule: 'Về nhất hoặc nhì' },
    { id: 2, name: 'Chặng bán kết', n: 10, pts: 20, sec: 30, place: 1, rivals: [0.66, 0.70, 0.78], lost: 2.5, wrong: 0.1, fx: 'off', rule: 'Về nhất' },
    { id: 3, name: 'Chặng chung kết', n: 10, pts: 50, sec: 40, place: 1, rivals: [0.66, 0.71, 0.78], lost: 4, wrong: 0, fx: 'fall', rule: 'Về nhất' }
  ];
  var RIVALS = [3, 4, 6]; // Song Ngưu 250$, Thanh Ngưu 300$, Hắc Ngưu 400$. Cặp cuối luôn dẫn đầu ba đối thủ
  // Người chơi dùng trùng cặp bò với đối thủ thì đối thủ đổi sang cặp có giá gần nhất, để không có hai số giống nhau
  var SWAP = { 3: 2, 4: 5, 6: 5 };
  function rivals() { return RIVALS.map(function (t) { return t === me.team ? SWAP[t] : t; }); }
  var SLOW = 0.4; // còn dưới 40% thời gian mà chưa trả lời thì các cặp bò khác bắt đầu vượt lên
  var LEAD = 0.9, CATCH = 3, FAR = 2.4; // cặp dẫn đầu hơn hai cặp kia ít nhất LEAD; tuột lại FAR và phải đúng CATCH câu mới bằng cả đoàn
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;

  /* ---- lưu trên máy ---- */
  var mem = {};
  function load(k, d) { try { var v = localStorage.getItem('duabo.' + k); return v == null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch (e) { return k in mem ? mem[k] : d; } }
  function save(k, v) { mem[k] = v; try { localStorage.setItem('duabo.' + k, JSON.stringify(v)); } catch (e) { } }

  var me = load('me', null), bank = null, practice = null; Snd.mute = load('mute', false); Acc.init(load, save);
  if (me && me.v !== 2) { save('me', null); me = null; } // tài khoản của bản game trước
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function gap(q) { return esc(q).replace(/_{2,}/g, '<span class="gap"><span class="sr">chỗ trống</span></span>'); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.random() * (i + 1) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ---- câu hỏi và kết quả ---- */
  function setBank() { var r = load('remote', null); bank = B.merge(r ? B.parseRows(r) : []); var p = load('remotep', null); practice = B.merge(p ? B.parseRows(p, 'p') : [], 'p'); }
  function sync() {
    if (!window.API_URL) return;
    fetch(API_URL + '?a=questions').then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.ok && Array.isArray(d.rows)) { save('remote', d.rows); setBank(); }
    }).catch(function () { });
    Acc.server().then(function (v) {
      if (v === 'srv') fetch(API_URL + '?a=practice').then(function (r) { return r.json(); }).then(function (d) { if (d && d.ok && Array.isArray(d.rows)) { save('remotep', d.rows); setBank(); } }).catch(function () { });
    });
    Acc.flush().catch(function () { });
    flush();
  }
  var sending = false;
  function flush() {
    var q = load('queue', []); if (!window.API_URL || !q.length || sending) return; sending = true;
    var batch = q.slice(0, 50);
    Acc.post({ a: 'submit', items: batch }).then(function (d) {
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

  /* ---- khung hình ---- */
  var W = 0, H = 0, VH = 0, VW = 0, dpr = 1, scenes = {}, sprCache = {}, manCache = {}, mode = 'idle', sceneNo = 0, panelH = 0;
  function side() { return innerHeight <= 480 && innerWidth > innerHeight; }
  function layout() {
    W = innerWidth; H = innerHeight; dpr = Math.min(window.devicePixelRatio || 1, 2);
    var racing = mode === 'race';
    VW = racing && side() ? Math.round(W * 0.48) : W;
    VH = racing && !side() ? Math.round(H * (W < 600 ? 0.40 : 0.52)) : H;
    cv.style.width = VW + 'px'; cv.style.height = VH + 'px'; cv.width = VW * dpr; cv.height = VH * dpr;
    scenes = {}; sprCache = {}; manCache = {};
    var p = $('.panel'); if (p) { if (side()) p.style.top = 0; else p.style.top = VH + 'px'; }
  }
  var rz; addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(layout, 120); });
  function scene(n) { return scenes[n] || (scenes = {}, scenes[n] = A.scene(n, VW, VH, dpr)); }
  function teamK() { return Math.min(VH * 0.0019, VW / 720, 1.15); }
  function sprK() { return Math.max(0.3, Math.min(2, teamK() * 1.12 * dpr)); }
  function spr(i, fallen) { var k = i + (fallen ? 'f' : ''); if (!sprCache[k]) sprCache[k] = A.sprites(i, sprK(), fallen); return sprCache[k]; }
  function manImg(i) { return manCache[i] || (manCache[i] = A.man(i, sprK())); }

  var winTeam = null, winName = '', cere = null, viewer = false, race = null, scroll = 0, phase = 0, parts = [], last = 0, clock = 0, conf = [], lastBeat = 0, beats = 0;
  function splash(x, y, k, n) { if (calm) return; for (var i = 0; i < n && parts.length < 160; i++) parts.push({ x: x + (Math.random() - 0.5) * 60 * k, y: y - 4 * k, vx: -(60 + Math.random() * 190) * k, vy: -(70 + Math.random() * 190) * k, r: (1.5 + Math.random() * 4) * k, t: 0, y0: y, c: Math.random() < 0.5 ? '#7a5b41' : (Math.random() < 0.5 ? '#c9b79b' : '#5c422d') }); }
  function drawParts(dt) {
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i]; p.t += dt; p.vy += 560 * dt * teamK() * 1.2; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y > p.y0 + 6 || p.t > 1.2) { parts.splice(i, 1); continue; }
      ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
    }
  }
  function finishLine(x, label) {
    var y0 = VH * 0.43, y1 = VH * 0.95, s = VH * 0.026;
    for (var r = 0; r < Math.ceil((y1 - y0) / s); r++) for (var k = 0; k < 2; k++) { ctx.fillStyle = (r + k) % 2 ? '#fff' : '#1d1512'; ctx.fillRect(x + k * s - r * s * 0.12, y0 + r * s, s, s); }
    var top = Math.max(VH * 0.16, 62); ctx.fillStyle = '#7a1420'; ctx.fillRect(x + s * 0.5, top, 5, y0 - top);
    ctx.fillStyle = '#d8232a'; var fs = Math.max(13, VH * 0.045); ctx.font = fs + 'px "Paytone One",sans-serif'; var tw = ctx.measureText(label).width + fs;
    ctx.fillRect(x + s * 0.5, top, tw, fs * 1.7); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x + s * 0.5 + tw / 2, top + fs * 0.9);
  }
  function scoreSign(x, pts) { // bảng điểm của câu cắm bên đường đua
    var y = VH * 0.475, h = VH * 0.2, fs = Math.max(15, VH * 0.062), t = pts + ' điểm'; ctx.font = fs + 'px "Paytone One",sans-serif';
    var w = ctx.measureText(t).width + fs * 1.1, bh = fs * 1.75, col = pts === 10 ? '#1f7a3a' : pts === 20 ? '#1576ab' : '#b01822';
    ctx.fillStyle = '#5c3a20'; ctx.fillRect(x - w * 0.32, y - h, 5, h); ctx.fillRect(x + w * 0.32 - 5, y - h, 5, h);
    ctx.fillStyle = '#fff7e6'; ctx.fillRect(x - w / 2 - 4, y - h - bh / 2 - 4, w + 8, bh + 8); ctx.fillStyle = col; ctx.fillRect(x - w / 2, y - h - bh / 2, w, bh);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y - h + fs * 0.05);
  }
  // Cảnh mất lái: loạng choạng, chạy lệch đường, hoặc người điều khiển té xuống bùn
  function trouble(t, dt, x, y, k) {
    var f = t.fx, p, env; f.t += dt; p = Math.min(1, f.t / f.dur); env = Math.sin(Math.PI * p);
    var rot = 0, dx = 0, dy = 0;
    if (calm) { dx = -20 * k * env; }
    else if (f.kind === 'wobble') { rot = Math.sin(f.t * 13) * 0.075 * env; dy = Math.sin(f.t * 17) * 4 * k; dx = -26 * k * env; }
    else if (f.kind === 'off') { dy = -VH * 0.15 * env; rot = -0.2 * Math.cos(Math.PI * p) * Math.min(1, env * 2); dx = -34 * k * env; }
    ctx.save(); ctx.translate(x + dx, y + dy); ctx.rotate(rot); A.drawSprite(ctx, spr(t.team, f.kind === 'fall'), 0, 0, k, phase * (1 + t.lane * 0.012) + t.lane * 1.7); ctx.restore();
    if (f.kind === 'fall') {
      var hx = x - 183 * k, hy = y - 55 * k, mx, my, mr; // vị trí đứng trên bừa
      if (p < 0.16) { var a = p / 0.16; mx = -46 * a; my = -46 * Math.sin(Math.PI * a) + 40 * a; mr = -1.62 * a; }
      else if (p < 0.62) { var b = (p - 0.16) / 0.46; mx = -46 - 34 * b; my = 40; mr = -1.62; if (!f.hit) { f.hit = true; splash(hx - 40 * k, y, k * 1.3, 34); S.fall(); } if (Math.random() < dt * 18) splash(hx + mx * k, y, k, 2); }
      else if (p < 0.72) { var c = (p - 0.62) / 0.1; mx = -80; my = 40 * (1 - c); mr = -1.62 * (1 - c); }
      else { var d = (p - 0.72) / 0.28; mx = -80 * (1 - d); my = -Math.abs(Math.sin(d * 16)) * 7; mr = 0.14 * (1 - d); }
      A.drawMan(ctx, manImg(t.team), hx + mx * k, hy + my * k, k, mr);
    }
    if (p >= 1) t.fx = null;
  }
  function laneY(l) { return VH * (0.565 + l * 0.125); }
  // Khoảng cách trên màn hình: hơn kém nhau một câu là thấy rõ, cách rất xa vẫn còn trong khung hình
  function spread(d) { var A = Math.min(VW * 0.34, Math.max(VW * 0.29, VW * 0.5 - 150 * laneK(3))); return A * Math.tanh(d * VW * (VW < 700 ? 0.16 : 0.11) / A); }
  var RUN = calm ? 1.1 : 1.9; // mặt đường trôi nhanh hay chậm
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
      if (me && me.name && !viewer) A.plate(ctx, (VW >= 900 ? VW * 0.3 : VW * 0.42) + 34 * k, VH * 0.88 - 170 * k, A.shortName(me.name), Math.max(12, 21 * k), true, 0, VW);
    }
    A.drawScene(ctx, scene(sceneNo), scroll, VW, VH, clock, true);
  }
  /* ---- chuỗi đúng và chướng ngại ---- */
  var HOT = { 3: 10, 5: 20, 7: 30 }; // đúng liên tiếp bao nhiêu câu thì thưởng bao nhiêu tiền
  function heat(n) { return n >= 7 ? 3 : n >= 5 ? 2 : n >= 3 ? 1 : 0; }
  function mudSec(g) { return g <= 5 ? 12 : 8; }
  // Mỗi chặng có một vũng bùn và một rương, ở câu 3 đến câu 9. Câu ngắn nhất được xếp vào vũng bùn vì thời gian rất ít.
  function traps(R, qs) {
    var p = shuffle([2, 3, 4, 5, 6, 7, 8]), len = function (x) { return x.q.length + x.o.join('').length; }, s = 0, t;
    qs.forEach(function (x, i) { if (len(x) < len(qs[s])) s = i; }); t = qs[p[0]]; qs[p[0]] = qs[s]; qs[s] = t; R.mud = p[0]; R.gift = p[1];
  }
  function openChest(R, m) {
    var l = ['m20', 'm50', 'x2', 'half']; if (!m.debt) l.push('run'); var g = shuffle(l)[0], got = 0;
    if (g[0] === 'm') { got = Acc.bonus(+g.slice(1)); R.cash += got; if (got) return 'Rương có ' + got + '$!'; g = 'x2'; } // hết suất tiền trong ngày thì đổi sang quyền trợ giúp
    if (g === 'run') { m.own += 0.6; R.boost = 1.5; return 'Rương có cỏ thần, bò chạy vượt lên một đoạn!'; }
    R.aid[g]++; return 'Rương có thêm một lượt ' + (g === 'x2' ? 'X2!' : '50:50!');
  }
  function ahead_(R) { var m = mine(); return R.t.filter(function (t) { return !t.me && t.at > m.at; }); } // các cặp bò đang chạy trước bạn trên màn hình
  function drawRace(dt) {
    var R = race, sp = R.speed; R.speed += (R.want - R.speed) * Math.min(1, dt * 2.2);
    var stop = R.state === 'ready'; Snd.crowd(stop ? 0.5 : R.busy ? 0.75 + sp * 0.25 : 0.3);
    if (R.state === 'sprint') { R.st += dt; sp = R.speed = R.v0 * Math.max(0, 1 - R.st / 2.2); }
    if (!stop) { scroll += dt * sp * VH * RUN; phase += dt * (R.state === 'sprint' ? 20 : 8 + sp * 8); }
    A.drawScene(ctx, scene(R.cfg.id - 1), scroll, VW, VH, stop ? 0 : clock, false);
    if (R.state === 'run' && phase - lastBeat > Math.PI) { lastBeat = phase; S.hoof(); if (R.busy && ++beats % 7 === 0) S.drum(); }
    var low = Math.min.apply(0, R.t.filter(function (t) { return !t.me; }).map(function (t) { return t.d; }));
    R.t.forEach(function (t) {
      t.d += (t.goal - t.d) * Math.min(1, dt * 1.6);
      // Siêu cúp, trả lời sai: bò của người chơi tuột ra sau cả đoàn một lúc, rồi mới đuổi lên lại
      if (t.hold > 0) t.hold -= dt;
      var back = t.hold > 0 && R.state === 'run' ? Math.max(0, t.d - low) + 1.6 : 0; t.lag = (t.lag || 0) + (back - (t.lag || 0)) * Math.min(1, dt * (back ? 3.2 : 1)); if (t.surgeT > 0) t.surgeT -= dt; t.up = (t.up || 0) + ((t.surgeT > 0 ? t.surge : 0) - (t.up || 0)) * Math.min(1, dt * 3); t.at = t.d - t.lag + t.up;
    });
    if (!R.cup) { // nghĩ lâu: bò của bạn tuột dần, từng cặp bò khác vượt qua. Còn 10% thời gian thì đã ở sau cùng
      var M = mine(), late = !R.busy && R.state === 'run' && !M.debt ? Math.max(0, Math.min(1, (SLOW - R.q) / (SLOW - 0.1))) : 0, rest = Math.min.apply(0, R.t.filter(function (t) { return !t.me; }).map(function (t) { return t.at; }));
      M.slip = (M.slip || 0) + (late * Math.max(0, M.at - rest + 0.7) - (M.slip || 0)) * Math.min(1, dt * (late ? 3 : 1.6)); M.at -= M.slip;
      if (late) { var ah = ahead_(R).length; if (ah > R.over_) { R.over_ = ah; var rp = $('#rk'); rp.hidden = false; rp.textContent = 'Tụt hạng ' + (ah + 1); if (!R.cried) { R.cried = true; shout('slow'); } } }
    }
    var ds = R.t.map(function (t) { return t.at; }), mid = (Math.max.apply(0, ds) + Math.min.apply(0, ds)) / 2;
    if (R.state === 'sprint') { // vạch đích gắn với mặt đường, máy quay hãm lại đúng lúc vạch vào chỗ
      finishLine(VW * 0.66 + R.v0 * VH * RUN * 1.1 * Math.pow(Math.max(0, 1 - R.st / 2.2), 2), R.cup || R.cfg.id === 3 ? 'ĐÍCH' : 'HẾT CHẶNG ' + R.cfg.id);
    }
    if (R.sign) {
      var G = R.sign, nose = VW * 0.5 + 150 * laneK(3); G.t += dt;
      if (G.t < G.dur) G.x = VW + 90 - (VW + 90 - nose) * G.t / G.dur; else { G.x -= dt * Math.max(0.35, sp) * VH * RUN; if (G.then) { var th = G.then; G.then = null; th(); } }
      if (G.x < -140) R.sign = null; else scoreSign(G.x, G.pts);
    }
    if (R.pool) { R.pool.x = R.sign && R.sign.then ? R.sign.x + 40 : R.pool.x - dt * Math.max(0.35, sp) * VH * RUN; A.mud(ctx, R.pool.x, laneY(3) - 2, laneK(3) * 1.15); if (R.pool.x < VW * 0.5 && !R.pool.hit) { R.pool.hit = true; splash(VW * 0.5, laneY(3), laneK(3) * 1.3, 30); } if (R.pool.x < -220) R.pool = null; }
    if (R.boost > 0 || sp > 1.3) { R.boost -= dt; if (!calm) { ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; for (var bi = 0; bi < 14; bi++) { var ly = VH * (0.5 + 0.45 * ((bi * 37 % 14) / 14)), lx = VW - ((clock * 1500 + bi * 211) % (VW + 260)); ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 110, ly); ctx.stroke(); } } }
    R.t.slice().sort(function (a, b) { return a.lane - b.lane; }).forEach(function (t) {
      var k = laneK(t.lane), y = laneY(t.lane), base = VW * 0.5 + 30 * k + spread(t.at - mid), x = base + (stop ? 0 : Math.sin(clock * 0.9 + t.lane * 2) * 5);
      if (R.state === 'sprint') {
        var at = 2.0 + t.rank * 0.45, fx2 = VW * 0.66 - 140 * k; // mũi bò chạm đích tại thời điểm at
        if (t.sx == null) t.sx = x;
        x = R.st < at ? t.sx + (fx2 - t.sx) * Math.pow(R.st / at, 2) : fx2 + (R.st - at) * VW * 0.75;
        if (!t.done && R.st >= at) { t.done = true; if (t.rank === 1) { S.cheer(); shout('here'); } }
      }
      var hot = t.me && !t.fx ? heat(R.streak || 0) : 0; if (hot) A.fire(ctx, x, y, k, calm ? 0 : clock, hot);
      if (t.fx) trouble(t, dt, x, y, k); else A.drawSprite(ctx, spr(t.team), x, y, k, stop ? 0 : phase * (1 + t.lane * 0.012) + t.lane * 1.7);
      if (hot) A.fire(ctx, x, y, k, calm ? 0 : clock, hot, true);
      if (!stop && Math.random() < dt * 26 * (0.4 + Math.min(1.6, sp))) { splash(x + 40 * k, y, k, 1); splash(x - 178 * k, y, k, 2); }
      t.px = x; t.py = y; t.pk = k;
    });
    if (R.box) { // rương chạy cùng bò cho đến khi trả lời xong
      var bx = R.box, stay = R.sign && R.sign.then ? R.sign.x + 50 : Math.min(VW - 34 * laneK(3), VW * 0.5 + 215 * laneK(3));
      bx.x = bx.x == null ? stay : bx.x + (stay - bx.x) * Math.min(1, dt * 8); if (bx.done) { bx.t += dt; if (bx.ok) bx.open = Math.min(1, bx.open + dt * 3); }
      ctx.save(); if (bx.t > 2) ctx.globalAlpha = Math.max(0, 1 - (bx.t - 2) * 2); A.chest(ctx, bx.x, laneY(3) - (calm ? 6 : 8 + Math.abs(Math.sin(clock * 5)) * 7) * laneK(3), laneK(3) * (VW < 600 ? 0.75 : 0.95), bx.open); ctx.restore(); if (bx.t > 2.5) R.box = null;
    }
    drawParts(dt); A.drawScene(ctx, scene(R.cfg.id - 1), scroll, VW, VH, clock, true);
    // Bảng tên vẽ sau cùng để không bị cặp bò khác che
    R.t.forEach(function (t) { if (t.px < VW + 60 * t.pk) A.plate(ctx, t.px + 34 * t.pk, t.py - 170 * t.pk, t.name, Math.max(11.5, 21 * t.pk), t.me, 0, t.px + 34 * t.pk > VW ? 1e6 : VW); });
    if (R.state === 'sprint' && R.st > 4.6 && !R.over) { R.over = true; R.onEnd(); }
  }
  // Lễ trao giải siêu cúp: xướng tên từ hạng tư lên hạng nhất, từng bạn bước lên bục, nhận vòng hoa rồi nhận cúp
  var CALL = [0, 5.6, 3.8, 2.2, 0.7]; // giây bắt đầu xướng tên của mỗi hạng
  function ease(x) { x = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - x, 3); }
  function drawCere(dt) {
    var e = cere, C = 142, H = [0, 118, 88, 64, 42], X = [0, -0.5, -1.5, 0.5, 1.5], n = e.l.length, box = ui.querySelector('.win'), r = box ? box.getBoundingClientRect() : { left: 0, top: VH };
    e.t += dt; if (calm) e.t = 99;
    var side = r.left > VW * 0.4, w = side ? r.left : VW, base = Math.min(side ? VH - 16 : r.top - 12, VH * 0.86);
    var k = Math.max(0.3, Math.min(w / (4 * C + 36), (base - 8) / 412, 1.5)), ox = w > (4 * C + 380) * k, x0 = w / 2 + (ox ? 165 * k : 0);
    var t1 = e.t - CALL[1];
    if (ox && t1 > 0) { ctx.save(); ctx.translate(x0 - (2 * C + 175) * k - (1 - ease(t1 / 1.2)) * w * 0.5, base); ctx.scale(k, k); A.team(ctx, e.l[0].team, clock * 1.5, { still: true, wreath: true, noDriver: true }); ctx.restore(); }
    ctx.save(); ctx.translate(x0, base); ctx.scale(k, k); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (t1 > 0 && !calm) { // hào quang sau lưng nhà vô địch
      ctx.save(); ctx.translate(X[1] * C, -36 - H[1] - 130); ctx.rotate(clock * 0.25); ctx.globalAlpha = 0.45 * ease(t1); ctx.fillStyle = '#fff3c0';
      for (var i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-17, -165); ctx.lineTo(17, -165); ctx.closePath(); ctx.fill(); } ctx.restore();
    }
    e.l.forEach(function (p, i) { // người đứng trước, bục vẽ sau để thấy bạn ấy bước từ sau bục lên
      var t = e.t - CALL[i + 1]; if (t <= 0) return; var a = ease(t / 0.7), y = -36 - H[i + 1], hop = i || calm ? 0 : Math.abs(Math.sin(clock * 3.2)) * 7 * ease(t - 2);
      ctx.save(); ctx.beginPath(); ctx.rect(X[i + 1] * C - C, y - 600, 2 * C, 602 + 4); ctx.clip();
      ctx.translate(X[i + 1] * C, y + (1 - a) * 175 - hop);
      A.rider(ctx, A.TEAMS[p.team], calm ? 0 : clock + i, { wreath: ease((t - 0.7) / 0.5), lift: !i && t > 1.4, cup: t > 1.4 && [0, 'silver', 'bronze'][i], wave: t > 1.4 }); ctx.restore();
    });
    e.l.forEach(function (p, i) {
      var h = H[i + 1], x = X[i + 1] * C, m = ['#f2b632', '#cfd6dc', '#d08a4c', '#e9dcc0'][i];
      ctx.fillStyle = i ? '#8f1a20' : '#b01822'; ctx.fillRect(x - C / 2 + 1, -36 - h, C - 2, h); ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fillRect(x + C / 2 - 12, -36 - h, 11, h);
      ctx.fillStyle = m; ctx.fillRect(x - C / 2 - 3, -36 - h, C + 6, 9);
      ctx.font = Math.min(58, h * 0.68) + 'px "Paytone One",sans-serif'; ctx.fillText(i + 1, x, -36 - h / 2 + 6);
    });
    ctx.fillStyle = '#17306f'; ctx.fillRect(-2 * C - 10, -36, 4 * C + 20, 36); ctx.fillStyle = '#f2b632'; ctx.fillRect(-2 * C - 10, -36, 4 * C + 20, 3);
    e.l.forEach(function (p, i) {
      if (e.t < CALL[i + 1]) return; var f = 23; ctx.font = '700 ' + f + 'px "Be Vietnam Pro",sans-serif'; f = Math.min(f, f * (C - 10) / ctx.measureText(e.names[i]).width);
      ctx.font = '700 ' + f + 'px "Be Vietnam Pro",sans-serif'; ctx.fillStyle = p.me ? '#ffd25c' : '#fff'; ctx.fillText(e.names[i], X[i + 1] * C, -16);
    });
    ctx.restore();
    while (e.next > 0 && e.t >= CALL[e.next]) { var q = e.next--; if (q <= n) e.call(q); }
    if (t1 > 0.8) confetti(dt);
  }
  function drawWin(dt) {
    if (cere) return drawCere(dt);
    var k = Math.min(VW / 620, VH / 620, 1.3), y = Math.min(VH * 0.5, VH - 330) , x = VW * 0.5 + 10 * k;
    if (y < 215 * k) k = Math.max(0.5, y / 215);
    ctx.fillStyle = '#b01822'; ctx.fillRect(VW / 2 - 300 * k, y + 2, 600 * k, 20 * k); ctx.fillStyle = '#f2b632'; ctx.fillRect(VW / 2 - 300 * k, y + 2, 600 * k, 4 * k);
    ctx.save(); ctx.translate(x - 40 * k, y); ctx.scale(k, k); A.team(ctx, winTeam == null ? me.team : winTeam, clock * 1.5, { name: A.shortName(winName || (me && me.name)), mine: true, still: true, wreath: true }); ctx.restore();
    A.cup(ctx, x + 195 * k, y, k * (calm ? 1 : 1 + Math.sin(clock * 3) * 0.03));
    confetti(dt);
  }
  function confetti(dt) {
    if (calm) return;
    if (conf.length < 90) conf.push({ x: Math.random() * VW, y: -10, v: 60 + Math.random() * 120, a: Math.random() * 6, c: ['#d8232a', '#f2b632', '#1e9ed8', '#2f9f5a', '#fff'][Math.random() * 5 | 0] });
    conf.forEach(function (p) { p.y += p.v * dt; p.a += dt * 4; if (p.y > VH) { p.y = -10; p.x = Math.random() * VW; } ctx.save(); ctx.translate(p.x + Math.sin(p.a) * 12, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-4, -2.5 * Math.cos(p.a), 8, 5); ctx.restore(); });
  }

  /* ---- màn hình ---- */
  function show(html, cls) { ui.className = cls || ''; ui.innerHTML = html; ui.scrollTop = 0; }
  function setMode(m) { mode = m; layout(); }
  function on(s, f) { var e = $(s); if (e) e.onclick = function (ev) { Snd.wake(); f(ev); }; }
  function param(k) { try { return new URLSearchParams(location.search).get(k) || ''; } catch (e) { return ''; } }
  var gradeOf = B.gradeOf;

  function shout(kind) {
    var s = Snd.shout(kind), e = $('#cry'); if (!e) return;
    e.textContent = s; e.className = 'cry'; e.style.top = Math.round(VH - e.offsetHeight - 6) + 'px'; void e.offsetWidth; e.className = 'cry on ' + (kind === 'fall' || kind === 'slow' ? 'low' : '');
  }
  function login(msg) {
    sceneNo = 0; race = null; winTeam = null; winName = ''; cere = null; Snd.crowd(0); setMode('idle');
    var cls = param('lop'), kh = +param('khoi') || 0; if (B.GRADES.indexOf(kh) < 0) kh = 0;
    show('<form class="card" id="f"><h1 class="brand">Đua bò Tiếng Anh</h1><p class="sub">' + (msg ? esc(msg) : 'Làm bài kiếm tiền, mua bò, rồi đua về đích.') + '</p>' +
      '<label for="n">Họ và tên</label><input type="text" id="n" maxlength="60" autocomplete="name" placeholder="Nguyễn Văn An">' +
      '<label for="c">' + (kh ? 'Lớp của bạn ở khối ' + kh : 'Lớp') + '</label><input type="text" id="c" maxlength="12" autocapitalize="characters" autocomplete="off" placeholder="Ví dụ: ' + (kh || 10) + 'A1">' +
      '<p class="err" id="e" role="alert"></p><button class="btn full" id="in">Vào chơi</button>' + (window.API_URL ? '<button type="button" class="link" id="sc">Vào trận siêu cúp</button>' : '') + '</form>');
    on('#sc', function () { cupEnter(login); });
    if (msg && me) $('#n').value = me.name;
    $('#c').value = cls || (kh ? (me && me.grade === kh ? me.cls : String(kh)) : me ? me.cls : '');
    $('#f').onsubmit = function (ev) {
      ev.preventDefault(); Snd.wake();
      var n = $('#n').value.replace(/\s+/g, ' ').trim(), c = $('#c').value.replace(/\s+/g, '').toUpperCase().replace(/^(LỚP|LOP)/, ''), g = gradeOf(c), er = $('#e'), bt = $('#in');
      if (n.length < 2) { er.textContent = 'Bạn hãy nhập họ và tên.'; $('#n').focus(); return; }
      if (!g) { er.textContent = 'Lớp phải bắt đầu bằng 3, 5 hoặc số từ 6 đến 12, ví dụ 5A2.'; $('#c').focus(); return; }
      if (kh && g !== kh) { er.textContent = 'Mã này dành cho khối ' + kh + '. Lớp phải bắt đầu bằng ' + kh + '.'; $('#c').focus(); return; }
      if (kh && c === String(kh)) { er.textContent = 'Bạn hãy ghi đủ tên lớp, ví dụ ' + kh + 'A1.'; $('#c').focus(); return; }
      var m = { v: 2, name: n, cls: c, grade: g, team: null, round: 0 }; er.textContent = 'Đang mở tài khoản…'; bt.disabled = true;
      Acc.server().then(function (v) {
        if (v === 'local') { Acc.openLocal(m); return enter(m); }
        if (v === 'off') { if (Acc.restore(m) && !Acc.cur.local) return enter(m); throw Object.assign(new Error('Cần có mạng để mở tài khoản lần đầu trên máy này.'), { said: true }); }
        if (m.grade <= 5 && Acc.num < 6) throw Object.assign(new Error('Lớp 3 và lớp 5 chưa mở được. Thầy cô cần cập nhật Code.gs mới.'), { said: true });
        return Acc.find(m).then(function (d) { pinScreen(m, d); });
      }).catch(function (e) { bt.disabled = false; er.textContent = e.said ? e.message : 'Mạng yếu, bạn thử lại nhé.'; });
    };
  }
  function pinScreen(m, d) {
    var isNew = !d.exists || !d.pin;
    show('<form class="card" id="f"><h2>' + (isNew ? 'Tạo mã PIN' : 'Nhập mã PIN') + '</h2><p class="sub">' + esc(m.name) + ', lớp ' + esc(m.cls) + '. ' + (isNew ? 'Bạn đặt 4 chữ số để giữ tiền và bò của mình. Nhớ mã này để chơi lại lần sau.' : 'Tên này đã có tài khoản. Nếu quên mã, bạn nhờ thầy cô đặt lại.') + '</p>' +
      '<label for="p">Mã PIN 4 số</label><input type="text" id="p" class="pin" inputmode="numeric" maxlength="4" autocomplete="off">' + (isNew ? '<label for="p2">Nhập lại mã PIN</label><input type="text" id="p2" class="pin" inputmode="numeric" maxlength="4" autocomplete="off">' : '') +
      '<p class="err" id="e" role="alert"></p><div class="row"><button class="btn" id="in">' + (isNew ? 'Tạo tài khoản' : 'Vào chơi') + '</button><button type="button" class="btn alt" id="bk">Quay lại</button></div></form>');
    $('#p').focus(); on('#bk', function () { login(); });
    $('#f').onsubmit = function (ev) {
      ev.preventDefault(); Snd.wake(); var p = $('#p').value.trim(), er = $('#e'), bt = $('#in');
      if (!/^\d{4}$/.test(p)) { er.textContent = 'Mã PIN gồm đúng 4 chữ số.'; return; }
      if (isNew && $('#p2').value.trim() !== p) { er.textContent = 'Hai lần nhập chưa giống nhau.'; return; }
      er.textContent = 'Đang mở tài khoản…'; bt.disabled = true;
      Acc.open(m, p).then(function () { enter(m); }).catch(function (e) { bt.disabled = false; er.textContent = e.said ? e.message : 'Mạng yếu, bạn thử lại nhé.'; });
    };
  }
  function enter(m) {
    var old = load('prog:' + Acc.cur.key, null); // chặng và cặp bò đang dùng của chính bạn này trên máy này
    if (old) { m.round = old.round || 0; m.team = old.team; }
    if (m.team == null || !Acc.owns(m.team)) { m.team = null; for (var i = A.TEAMS.length - 1; i >= 0; i--) if (Acc.owns(i)) { m.team = i; break; } }
    me = m; keep(); home();
  }
  function keep() { save('me', me); if (Acc.cur) save('prog:' + Acc.cur.key, { round: me.round, team: me.team }); }
  function purse() { return '<span class="purse">' + Acc.money() + '$</span>'; }

  function home() {
    sceneNo = Math.min(me.round, 2); race = null; Snd.crowd(0); setMode('idle');
    var has = me.team != null, low = A.TEAMS[0].price;
    show('<div class="card"><div class="top"><div><h2>' + esc(me.name) + '</h2><p class="sub">Lớp ' + esc(me.cls) + '</p></div>' + purse() + '</div>' +
      '<p class="own">' + (has ? 'Đang dùng cặp bò <strong>' + A.TEAMS[me.team].name + '</strong>, tốc độ ' + pct(me.team) + '.' : Acc.money() >= low ? 'Bạn đủ tiền mua bò rồi. Vào cửa hàng chọn một cặp nhé.' : 'Bạn chưa có bò. Làm câu ôn tập để kiếm tiền, cặp rẻ nhất giá ' + low + '$.') + '</p>' +
      '<div class="menu"><button class="btn' + (has ? ' alt' : '') + '" id="ea">Kiếm tiền</button><button class="btn alt" id="sh">Cửa hàng bò</button><button class="btn' + (has ? '' : ' alt') + '" id="go"' + (has ? '' : ' disabled') + '>' + (me.round ? 'Đua tiếp ' + ROUNDS[me.round].name.toLowerCase() : 'Vào đường đua') + '</button></div>' +
      (Acc.cur.local && window.API_URL ? '<p class="sub">Tài khoản này đang lưu trên máy này.</p>' : '') + '<div class="ends"><button class="link" id="new">Người chơi khác</button>' + (window.API_URL ? '<button class="link" id="sc">Vào trận siêu cúp</button>' : '') + '</div></div>');
    on('#sc', function () { cupEnter(home); });
    on('#ea', earnScreen); on('#sh', shop); on('#go', brief); on('#new', function () { me = null; save('me', null); login(); });
    Acc.flush().then(function () { var p = $('.purse'); if (p) p.textContent = Acc.money() + '$'; }).catch(relog);
  }
  function relog(e) { if (e && e.relog && !race) { me = null; save('me', null); login('Tài khoản hoặc mã PIN đã được thầy cô thay đổi. Bạn đăng nhập lại nhé.'); return true; } }
  function pct(i) { return Math.round(A.TEAMS[i].v * 100) + '%'; }

  /* ---- kiếm tiền: 20 ô câu hỏi, học sinh tự chọn giá ---- */
  function practicePool(g, lv) {
    var p = practice.filter(function (x) { return x.g === g && x.r === lv; });
    return p.filter(function (x) { return !Acc.has(B.id(x)); });
  }
  function earnScreen() {
    setMode('idle'); var tiles = [], got = 0;
    [1, 2, 3].forEach(function (lv) {
      var key = 'tried' + me.grade + '-' + lv, tried = load(key, []), p = shuffle(practicePool(me.grade, lv));
      p.sort(function (a, b) { return tried.indexOf(B.id(a)) - tried.indexOf(B.id(b)); }); // câu chưa làm trước, câu làm sai lâu nhất kế tiếp
      p.slice(0, B.NEED_P[lv]).forEach(function (x) { tiles.push({ x: x, lv: lv, st: 0 }); });
    });
    function grid() {
      var left = tiles.filter(function (t) { return !t.st; }).length;
      show('<div class="card wide"><div class="top"><div><h2>Kiếm tiền mua bò</h2><p class="sub">' + (tiles.length ? 'Chọn một ô. Trả lời đúng thì được số tiền ghi trên ô, sai thì không mất tiền.' : 'Bạn đã làm đúng hết ngân hàng câu hỏi của khối ' + me.grade + '.') + '</p></div>' + purse() + '</div>' +
        [1, 2, 3].map(function (lv) { var l = tiles.filter(function (t) { return t.lv === lv; }); return l.length ? '<h3 class="lvl">' + B.LEVEL[lv] + '</h3><div class="tiles">' + l.map(function (t) { return '<button class="tile l' + lv + (t.st ? t.st > 0 ? ' won' : ' lost' : '') + '" data-i="' + tiles.indexOf(t) + '"' + (t.st ? ' disabled' : '') + '>' + (t.st > 0 ? '+' : '') + B.PAY[lv] + '$' + (t.st < 0 ? '<span class="sr"> đã trả lời sai</span>' : '') + '</button>'; }).join('') + '</div>' : ''; }).join('') +
        '<div class="row"><button class="btn' + (left && !got ? ' alt' : '') + '" id="sh">Cửa hàng bò</button>' + (left ? '' : '<button class="btn alt" id="mo">Lượt mới</button>') + '<button class="btn alt" id="hm">Về chuồng bò</button></div></div>');
      document.querySelectorAll('.tile').forEach(function (b) { b.onclick = function () { Snd.wake(); openTile(tiles[+b.dataset.i]); }; });
      on('#sh', shop); on('#hm', home); on('#mo', earnScreen);
    }
    function openTile(t) {
      var x = t.x, ord = order(x), done = false;
      show('<div class="card wide quiz"><div class="top"><span class="tile l' + t.lv + '">' + B.PAY[t.lv] + '$</span>' + purse() + '</div><p class="q">' + gap(x.q) + '</p><div class="opts">' + optHtml(x, ord) + '</div><div id="fb"></div></div>');
      document.querySelectorAll('.opt').forEach(function (b) { b.onclick = function () { choose(+b.dataset.o); }; });
      function choose(o) {
        if (done) return; done = true; Snd.wake(); var ok = o === 0, pay = ok ? Acc.earn(x) : 0; t.st = ok ? 1 : -1; got += pay; marks(o); if (ok) S.coin(); else S.no();
        var k = 'tried' + x.g + '-' + x.r, id = B.id(x), l = load(k, []).filter(function (y) { return y !== id; }); if (!ok) l.push(id); save(k, l.slice(-300));
        $('.purse').textContent = Acc.money() + '$'; feedback(ok, ok ? 'Đúng rồi! Bạn được ' + pay + '$.' : 'Chưa đúng.', x, 'Chọn ô khác'); $('#nx').onclick = grid;
        if (tiles.every(function (z) { return z.st; }) || tiles.filter(function (z) { return z.st; }).length % 5 === 0) Acc.flush().catch(relog);
      }
      keyPick = function (i) { choose(ord[i]); };
    }
    grid();
  }

  /* ---- cửa hàng ---- */
  function shop() {
    Acc.flush().catch(relog); if (mode !== 'idle') setMode('idle');
    show('<div class="card wide"><div class="top"><div><h2>Cửa hàng bò</h2><p class="sub">Bò càng đắt chạy càng nhanh. Trả lời đúng và nhanh thì bò rẻ vẫn thắng được.</p></div>' + purse() + '</div><div class="teams">' +
      A.TEAMS.map(function (t, i) {
        var own = Acc.owns(i), can = Acc.money() >= t.price, w = Math.round((t.v - 0.9) / 0.26 * 100);
        return '<div class="team' + (me.team === i ? ' on' : '') + '"><canvas width="430" height="270"></canvas><b>' + t.name + '</b><span class="spd"><i style="width:' + w + '%"></i></span><span>Tốc độ ' + pct(i) + '</span>' +
          (me.team === i ? '<button class="btn sm" disabled>Đang dùng</button>' : own ? '<button class="btn sm alt" data-use="' + i + '">Dùng cặp này</button>' : can ? '<button class="btn sm" data-buy="' + i + '">Mua ' + t.price + '$</button>' : '<button class="btn sm no" disabled>' + t.price + '$, thiếu ' + (t.price - Acc.money()) + '$</button>') + '</div>';
      }).join('') + '</div><p class="err" id="e" role="alert"></p><div class="row">' + (me.team != null ? '<button class="btn" id="go">Vào đường đua</button>' : '') + '<button class="btn alt" id="ea">Kiếm thêm tiền</button><button class="btn alt" id="hm">Về chuồng bò</button></div></div>');
    document.querySelectorAll('.team').forEach(function (b, i) { var c = b.querySelector('canvas').getContext('2d'); c.translate(246, 238); A.team(c, i, 1 + i); });
    document.querySelectorAll('[data-use]').forEach(function (b) { b.onclick = function () { me.team = +b.dataset.use; keep(); S.beat(true); shop(); }; });
    var sure = -1; document.querySelectorAll('[data-buy]').forEach(function (b) {
      b.onclick = function () {
        Snd.wake(); var i = +b.dataset.buy, t = A.TEAMS[i];
        if (sure !== i) { document.querySelectorAll('[data-buy]').forEach(function (z) { z.textContent = 'Mua ' + A.TEAMS[+z.dataset.buy].price + '$'; }); sure = i; b.textContent = 'Bấm lần nữa để mua'; return; }
        document.querySelectorAll('[data-buy]').forEach(function (z) { z.disabled = true; }); $('#e').textContent = 'Đang mua…';
        var slow = setTimeout(function () { if ($('#e')) { $('#e').textContent = 'Nhiều bạn đang mua cùng lúc. Bạn chờ một chút, đừng đóng game.'; $('#e').className = 'err okay'; } }, 4000);
        Acc.buy(i).finally(function () { clearTimeout(slow); }).then(function () { me.team = i; keep(); S.coin(); S.cheer(); shop(); $('#e').textContent = 'Bạn đã mua ' + t.name + '.'; $('#e').className = 'err okay'; }).catch(function (e) { if (relog(e)) return; shop(); $('#e').textContent = e.said ? e.message : 'Cần có mạng để mua bò. Bạn thử lại nhé.'; });
      };
    });
    on('#go', brief); on('#ea', earnScreen); on('#hm', home);
  }

  function brief() {
    if (me.team == null) return shop();
    var R = ROUNDS[me.round]; sceneNo = me.round; race = null; setMode('idle');
    show('<div class="card"><h2>Đường đua 30 câu</h2><p class="sub">Ba đối thủ dùng bò ' + rivals().map(function (t) { return A.TEAMS[t].price + '$'; }).join(', ').replace(/, (?=[^,]*$)/, ' và ') + '. Trả lời càng nhanh, bò chạy càng nhanh. Nghĩ quá lâu thì bị vượt qua.</p><ul class="rounds">' +
      ROUNDS.map(function (r, i) { return '<li class="' + (i === me.round ? 'now' : i < me.round ? 'done' : '') + '"><span>' + r.name + '<small>Câu ' + (i * 10 + 1) + ' đến ' + (i * 10 + 10) + ', mỗi câu ' + r.pts + ' điểm</small></span><span>' + (i < me.round ? 'Đã qua' : r.rule) + '</span></li>'; }).join('') +
      '</ul><ul class="aids"><li><b>X2</b>Đúng thì chạy nhanh gấp đôi, sai thì té và mất thời gian gấp đôi.</li><li><b>X3</b>Chỉ có ở 3 câu cuối. Đúng thì chạy nhanh gấp ba, sai thì té lâu hơn nữa.</li><li><b>50:50</b>Bỏ hai phương án sai. Đúng thì chạy bình thường, sai thì chậm lại.</li><li><b>Lửa</b>Đúng liền 3, 5, 7 câu thì bò bốc lửa, thưởng 10$, 20$, 30$. Sai là mất chuỗi.</li><li><b>Bùn</b>Câu ở vũng bùn chỉ có ' + mudSec(me.grade) + ' giây.</li><li><b>Rương</b>Đúng thì mở được quà bất ngờ.</li></ul><p class="sub">Mỗi chặng có một vũng bùn, một rương và mỗi quyền một lượt. Tiền thưởng trên đường đua tối đa ' + Acc.DAILY + '$ mỗi ngày. Sai một câu là bò tuột lại sau cả đoàn, phải đúng 3 câu mới đuổi kịp. Ở 3 câu cuối chỉ cần đúng 1 câu.</p><div class="row"><button class="btn" id="go">Xuất phát</button><button class="btn alt" id="hm">Về chuồng bò</button></div></div>');
    on('#go', start); on('#hm', home);
  }
  function muteLabel() { return Snd.mute ? 'Bật tiếng' : 'Tắt tiếng'; }
  function start() {
    var R = ROUNDS[me.round]; if (me.grade <= 5) R = Object.assign({}, R, { sec: R.sec + 10 }); // học sinh tiểu học đọc chậm hơn nên thêm 10 giây mỗi câu
    var qs = pick(me.grade, R);
    // Đường đua: bò của thí sinh ở làn gần nhất để dễ theo dõi
    var teams = rivals().map(function (tm, i) { return { team: tm, name: A.TEAMS[tm].name, lane: i, d: 0, goal: 0, plan: plan(R, A.TEAMS[tm].v * R.n * R.rivals[i] * (0.97 + Math.random() * 0.06), i === 2) }; });
    teams[2].plan.forEach(function (p, i) { p.to = Math.max(p.to, teams[0].plan[i].to + LEAD, teams[1].plan[i].to + LEAD); });
    teams.push({ team: me.team, name: A.shortName(me.name), lane: 3, d: 0, goal: 0, own: 0, debt: 0, me: true });
    race = { cfg: R, t: teams, qs: qs, i: 0, right: 0, score: 0, wrong: [], aid: { x2: 1, x3: 1, half: 1 }, streak: 0, cash: 0, state: 'ready', speed: 0, want: 0, t0: Date.now(), busy: true };
    traps(race, qs); parts = []; mode = 'race';
    show('<div class="hud"><span class="pill">' + R.name + '</span><span class="pill rank" id="rk" hidden></span><span class="pill" id="sc">0 điểm</span><span class="pill hot" id="ho" hidden></span><button class="icon" id="mu">' + muteLabel() + '</button></div><div class="big" id="big"></div><div class="cry" id="cry" aria-hidden="true"></div><div class="panel"><div class="qwrap" id="q"><h2>Chuẩn bị xuất phát</h2><p class="sub">Chọn đáp án bằng cách chạm, hoặc bấm phím A, B, C, D.</p></div></div>', 'race');
    layout(); teams.forEach(function (t) { spr(t.team); }); if (R.fx === 'fall' || race.aid.x2) { spr(me.team, true); manImg(me.team); }
    on('#mu', function () { Snd.mute = !Snd.mute; save('mute', Snd.mute); $('#mu').textContent = muteLabel(); if (!Snd.mute) Snd.shout('run'); });
    count(race, approach);
  }
  // Lộ trình của đối thủ: ngẫu nhiên từng câu, có câu bị chậm, nhưng tổng luôn bằng mức định trước
  function plan(R, total, steady) {
    var a = [], s = 0, i; for (i = 0; i < R.n; i++) a.push(0.85 + Math.random() * 0.4);
    if (!steady) shuffle(a.map(function (_, k) { return k; })).slice(0, 1 + (Math.random() * 2 | 0)).forEach(function (k) { a[k] = 0.35; });
    a.forEach(function (v) { s += v; }); var acc = 0; return a.map(function (v) { acc += v / s * total; return { to: acc, bad: v === 0.35 }; });
  }
  function count(my, then) {
    var n = 3; (function cd() {
      if (race !== my) return; var b = $('#big'); b.style.top = VH * 0.3 + 'px'; if (side()) b.style.right = '52%'; b.className = 'big'; void b.offsetWidth; b.className = 'big pop';
      if (n > 0) { b.textContent = n--; S.beat(); setTimeout(cd, 800); }
      else { b.textContent = 'ĐUA!'; S.beat(true); S.cheer(); my.state = 'run'; my.want = 1.2; if (!my.cup) my.t[2].goal = LEAD; shout('run'); setTimeout(function () { if (race === my && my.state === 'run') { b.textContent = ''; then(); } }, 750); }
    })();
  }
  function secs(ms) { return (ms / 1000).toFixed(1).replace('.', ',') + ' giây'; }
  // Siêu cúp: đúng nhiều hơn đứng trước, bằng nhau thì ai trả lời tốn ít thời gian hơn đứng trước. Phải khớp với cupEnd_ trong Code.gs
  function ahead(a, b) { return b.right - a.right || (a.n ? 0 : 1) - (b.n ? 0 : 1) || a.ms - b.ms; }
  // Bằng số câu đúng thì bạn nhanh hơn chạy trước 0,3 câu, đủ để thấy ai nhanh mà không vượt người đúng nhiều hơn
  function cupLine(R) { R.t.forEach(function (t) { t.goal = t.right + 0.3 * R.t.filter(function (u) { return u.right === t.right && ahead(t, u) < 0; }).length; }); }
  function burst(t, left) { t.surge = 0.9 * left; t.surgeT = 1 + 1.6 * left; } // trả lời càng nhanh, bò vọt lên càng xa và càng lâu
  function mine() { return race.t.filter(function (t) { return t.me; })[0]; }
  function rankNow() { var m = mine(); return 1 + race.t.filter(function (t) { return !t.me && t.goal > m.goal; }).length; }
  var timer = 0, keyPick = null;
  function order(x) {
    var lock = x.o.some(function (o) { return /^(all|both|none|neither)\b.*(of|are)|^(both )?[A-D] (and|or) [A-D]\b/i.test(o); });
    lock = lock || x.o.every(function (o) { return /^[A-D]$/.test(o); }); // câu tìm lỗi: phương án là chữ A đến D thì giữ đúng thứ tự
    return lock ? [0, 1, 2, 3].sort(function (a, b) { return x.o[a] < x.o[b] ? -1 : 1; }) : shuffle([0, 1, 2, 3]);
  }
  function optHtml(x, ord) { return ord.map(function (o, i) { return '<button class="opt" data-o="' + o + '"><b>' + 'ABCD'[i] + '</b><span>' + esc(x.o[o]) + '</span></button>'; }).join(''); }
  function marks(o) { keyPick = null; document.querySelectorAll('.opt').forEach(function (b) { b.disabled = true; if (+b.dataset.o === 0) b.classList.add('ok'); else if (+b.dataset.o === o) b.classList.add('no'); }); }
  function feedback(ok, head, x, next) {
    $('#fb').innerHTML = '<div class="fb ' + (ok ? 'good' : '') + '"><p><strong>' + esc(head) + '</strong> Đáp án: ' + esc(x.o[0]) + '. ' + esc(x.e) + '</p><button class="btn" id="nx">' + next + '</button></div>';
    $('#say').textContent = head + ' Đáp án: ' + x.o[0]; $('#fb').scrollIntoView({ block: 'nearest' }); $('#nx').focus({ preventScroll: true });
  }
  function numOf(R) { return R.cup ? 'Câu ' + (R.i + 1) + '/' + R.cfg.n : 'Câu ' + ((R.cfg.id - 1) * 10 + R.i + 1) + '/30'; }

  // Bò chạy tới bảng điểm thì câu hỏi mở ra
  function approach() {
    var R = race, mud = R.i === R.mud, gift = R.i === R.gift; R.busy = true; R.want = 1.3; if (mud) R.pool = { x: VW + 130 }; if (gift) R.box = { open: 0, t: 0 };
    R.sign = { x: VW + 90, t: 0, dur: mud || gift ? 1.9 : 1.05, pts: R.cfg.pts, then: function () { if (race === R && R.state === 'run') ask(); } };
    $('.panel').innerHTML = '<div class="qwrap"><h2>' + numOf(R) + '</h2><p class="sub">' + (mud ? '<strong>Vũng bùn phía trước! Chỉ có ' + mudSec(me.grade) + ' giây để trả lời.</strong>' : gift ? '<strong>Rương bí mật! Trả lời đúng để mở quà.</strong>' : 'Câu này ' + R.cfg.pts + ' điểm.') + '</p></div>';
  }
  function ask() {
    var R = race, x = R.qs[R.i], ord = order(x), mud = R.i === R.mud, sec0 = R.sec = mud ? mudSec(me.grade) : R.cfg.sec;
    R.busy = false; R.asked = performance.now(); R.x = x; R.use = ''; R.q = 1; R.over_ = R.cup ? 0 : ahead_(R).length; R.cried = false;
    $('.panel').innerHTML = '<div class="timer"><i></i></div><div class="qwrap"><div class="meta"><span>' + numOf(R) + '</span><span>' + R.cfg.pts + ' điểm</span><span class="t" id="sec">' + sec0 + ' giây</span></div>' + (mud ? '<p class="trap mud">Vũng bùn: trả lời thật nhanh!</p>' : R.i === R.gift ? '<p class="trap">Rương bí mật: đúng thì mở được quà.</p>' : '') +
      (R.cup ? '' : '<div class="aid"><button id="a2"' + (R.aid.x2 ? '' : ' disabled') + '>X2 tốc độ</button>' + (R.i >= R.cfg.n - CATCH ? '<button id="a3"' + (R.aid.x3 ? '' : ' disabled') + '>X3 tốc độ</button>' : '') + '<button id="a5"' + (R.aid.half ? '' : ' disabled') + '>50:50</button><span id="an"></span></div>') +
      '<p class="q">' + gap(x.q) + '</p><div class="opts">' + optHtml(x, ord) + '</div><div id="fb"></div></div>';
    $('.panel').scrollTop = 0; $('#say').textContent = numOf(R);
    document.querySelectorAll('.opt').forEach(function (b) { b.onclick = function () { Snd.wake(); answer(+b.dataset.o); }; });
    keyPick = function (i) { answer(ord[i]); };
    function aid(kind, note) { if (R.busy || R.use) return false; R.use = kind; R.aid[kind]--; document.querySelectorAll('.aid button').forEach(function (b) { b.disabled = true; }); $({ x2: '#a2', x3: '#a3', half: '#a5' }[kind]).className = 'using'; $('#an').textContent = note; return true; }
    on('#a2', function () { if (aid('x2', 'Đúng chạy gấp đôi, sai té gấp đôi.')) S.boost(); });
    on('#a3', function () { if (aid('x3', 'Đúng chạy gấp ba, sai té lâu hơn.')) S.boost(); });
    on('#a5', function () {
      if (!aid('half', 'Đã bỏ hai phương án sai.')) return; S.beat(true);
      R.gone = shuffle([1, 2, 3]).slice(0, 2); document.querySelectorAll('.opt').forEach(function (b) { if (R.gone.indexOf(+b.dataset.o) >= 0) { b.disabled = true; b.classList.add('gone'); } });
    });
    R.gone = [];
    var bar = $('.timer i'), box = $('.timer'), sec = $('#sec'), end = performance.now() + sec0 * 1000;
    clearInterval(timer); timer = setInterval(function () {
      if (race !== R) return clearInterval(timer);
      var l = Math.max(0, end - performance.now()), q = l / sec0 / 1000; R.q = q; R.want = 0.6 + 0.5 * q; // càng nghĩ lâu bò càng chậm lại
      bar.style.transform = 'scaleX(' + q + ')'; sec.textContent = Math.ceil(l / 1000) + ' giây'; box.className = 'timer' + (l < 5000 ? ' low' : ''); if (!l) answer(-1);
    }, 100);
  }
  function praise(left, took) { return left > 0.6 ? 'Đúng và nhanh, ' + secs(took) + '! Bò tăng tốc.' : left > 0.25 ? 'Đúng rồi, ' + secs(took) + '.' : 'Đúng, nhưng hơi chậm, ' + secs(took) + '.'; }
  function answer(o) {
    var R = race; if (!R || R.busy || R.gone.indexOf(o) >= 0) return; R.busy = true; clearInterval(timer);
    var C = R.cfg, ok = o === 0, x = R.x, m = mine(), before = rankNow(), took = Math.min(R.sec * 1000, performance.now() - R.asked), left = 1 - took / R.sec / 1000, lost = 0, head, cry, own0 = 0, late = !R.cup && left < SLOW ? ahead_(R) : []; if (!R.cup) markSeen(x);
    if (ok) R.right++; else R.wrong.push({ x: x, o: o });
    if (R.cup) {
      R.ms += took; m.n = R.i + 1; m.right = R.right; m.ms = Math.round(R.ms); cupLine(R);
      if (!ok) m.fx = { kind: 'wobble', t: 0, dur: 1.5 };
      R.push(R.i + 1, R.right, Math.round(R.ms));
      head = ok ? praise(left, took) : o < 0 ? 'Hết giờ.' : 'Chưa đúng.';
    } else {
      R.t.forEach(function (t) { if (t.me) return; var p = t.plan[R.i]; t.goal = p.to; if (p.bad && !t.fx) t.fx = { kind: C.id === 1 ? 'wobble' : 'off', t: 0, dur: 1.6 }; });
      var mul = { x2: 2, x3: 3 }[R.use] || 1, extra = 0, v = A.TEAMS[m.team].v, pace = 0.7 + 0.6 * left; // trả lời ngay: 1,3; sát giờ: 0,7
      if (ok) {
        R.score += C.pts; if (R.use === 'half') pace = 1; if (mul > 1) { extra = v * pace * (mul - 1); pace *= mul; R.boost = 1.1 * mul; S.boost(); }
        m.own += v * pace; head = mul > 1 ? 'Đúng rồi! Bò chạy nhanh gấp ' + (mul === 3 ? 'ba.' : 'đôi.') : R.use === 'half' ? 'Đúng rồi!' : praise(left, took);
      } else {
        var why = o < 0 ? 'Hết giờ. ' : 'Chưa đúng. ';
        if (R.use === 'half') { m.own += v * 0.3; m.fx = { kind: 'wobble', t: 0, dur: 1.2 }; lost = 1.2; head = why + 'Bò chậm lại, tuột ra sau.'; }
        else {
          lost = Math.min(9, C.lost * mul); m.own += mul > 1 ? 0 : v * C.wrong;
          var kind = mul > 1 ? 'fall' : C.fx; m.fx = { kind: kind, t: 0, dur: lost };
          head = why + (kind === 'fall' ? 'Người điều khiển bị té, bò tuột lại phía sau.' : kind === 'off' ? 'Bò chạy lệch đường, tuột lại phía sau.' : 'Bò loạng choạng, tuột lại phía sau.');
        }
      }
      // own là quãng đường tự chạy được. Sai một câu thì rơi xuống sau cả đoàn, phải đúng đủ CATCH câu mới bằng lại.
      // Nới 3 câu cuối: đến đoạn đó chỉ cần đúng 1 câu là bằng. Đang không bị tuột mà sai câu cuối cùng thì giữ quãng đường đã chạy.
      var pack = [R.t[0].goal, R.t[1].goal], owed = m.debt, togo = C.n - R.i - 1, gift = '';
      own0 = m.own; if (R.i === R.gift && R.box) { R.box.done = true; R.box.ok = ok; gift = ok ? ' ' + openChest(R, m) : ' Rương đóng lại.'; }
      if (!ok) { if (togo || owed) m.debt = Math.min(CATCH, Math.max(0, togo - CATCH) + 1); if (togo) head += ' Đúng ' + m.debt + ' câu nữa mới đuổi kịp.'; }
      else if (owed) { m.debt--; if (!m.debt) m.own = Math.min(R.t[2].goal + 0.05 + extra, Math.max(m.own, Math.max(pack[0], pack[1]) - 0.1 + extra)); head = 'Đúng rồi! ' + (m.debt ? 'Bò đang đuổi theo, đúng ' + m.debt + ' câu nữa là kịp.' : (extra ? 'X' + mul + ' giúp bò đuổi kịp và vượt lên.' : 'Bò đã đuổi kịp cả đoàn.')); }
      // Chuỗi đúng liên tiếp
      if (ok) {
        R.streak++; var prize = HOT[R.streak]; if (prize) { var cash = Acc.bonus(prize); R.cash += cash; S.boost(); head += ' Đúng liền ' + R.streak + ' câu, bò nổi lửa!' + (cash ? ' Thưởng ' + cash + '$.' : ' Hôm nay bạn đã nhận đủ tiền thưởng.'); }
      } else { if (R.streak >= 3) head += ' Mất chuỗi ' + R.streak + ' câu đúng.'; R.streak = 0; }
      if (ok && R.i === R.mud) head += ' Bò đã vượt vũng bùn.';
      head += gift; if (ok && gift) S.coin(); var ho = $('#ho'); ho.hidden = R.streak < 2; ho.textContent = 'Chuỗi ' + R.streak; ho.classList.toggle('on', R.streak >= 3);
      m.goal = m.debt ? Math.min(pack[0], pack[1]) - FAR * (ok ? m.debt / CATCH : 1) : m.own;
      // Đúng nhưng nghĩ quá lâu: đứng sau những cặp vừa vượt qua, cho đến khi trả lời đúng và nhanh hơn. X2, X3, cỏ thần hoặc vừa đuổi kịp đoàn thì không bị.
      var slow = false; if (ok && !owed && mul === 1 && m.own === own0) late.forEach(function (t) { if (t.goal - 0.15 < m.goal) { m.goal = t.goal - 0.15; slow = true; } });
      if (slow) head += ' Nghĩ lâu nên bị vượt, câu sau nhanh lên nhé.';
      $('#sc').textContent = R.score + ' điểm';
    }
    if (ok) S.ok(); else S.no();
    if (ok && !m.debt && !slow) burst(m, left);
    R.want = ok ? (R.use === 'x3' ? 3 : R.use === 'x2' ? 2.4 : 1.2 + 0.6 * left) : 1.7; // sai: cả đoàn vẫn phóng đi, bỏ bò của bạn lại
    var behind = ok ? 0 : Math.max(lost, 2.4); if (R.cup || !m.debt) m.hold = behind;
    marks(o); var now = rankNow(), next = R.t.filter(function (t) { return !t.me && t.goal > m.goal; }).sort(function (a, b) { return a.goal - b.goal; })[0];
    cry = !ok ? 'fall' : R.i >= R.cfg.n - 2 ? 'near' : now > before || left < 0.25 ? 'slow' : now < before || (next && next.goal - m.goal < 0.9) ? 'pass' : 'run';
    setTimeout(function () { if (race === R && R.busy && R.state === 'run') shout(cry); }, ok ? 250 : 650);
    var rk = $('#rk'); rk.hidden = false; rk.textContent = behind ? 'Tuột lại!' : 'Hạng ' + now;
    if (behind) setTimeout(function () { if (race === R && R.state === 'run' && rk.isConnected) rk.textContent = 'Hạng ' + rankNow(); }, behind * 1000);
    feedback(ok, head, x, 'Tiếp'); var nx = $('#nx'), gone = false, open = performance.now() + lost * 1000;
    var go = function () { if (gone || race !== R || R.state !== 'run' || performance.now() < open - 30) return; gone = true; R.i++; if (R.i < R.qs.length) approach(); else if (R.cup) R.wait(); else sprint(); };
    nx.onclick = go; setTimeout(go, ok ? 1900 : Math.max(8000, lost * 1000 + 2500));
    if (lost) { nx.disabled = true; nx.className = 'btn wait'; nx.textContent = 'Đang trở lại'; setTimeout(function () { if (race === R && !gone && nx.isConnected) { nx.disabled = false; nx.className = 'btn'; nx.textContent = 'Tiếp'; nx.focus({ preventScroll: true }); R.want = 1.6; } }, lost * 1000); }
  }
  addEventListener('keydown', function (e) {
    if (!keyPick || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || (race && race.busy) || !$('.opt')) return; var i = 'abcd'.indexOf(e.key.toLowerCase()); if (i < 0) i = '1234'.indexOf(e.key); if (i >= 0) { Snd.wake(); keyPick(i); }
  });
  function sprint() {
    var R = race, s = R.t.slice().sort(function (a, b) { return b.goal - a.goal; }); s.forEach(function (t, i) { t.rank = i + 1; });
    R.rank = mine().rank; R.st = 0; R.v0 = Math.max(R.speed, 1.6); R.state = 'sprint'; $('#rk').textContent = 'Nước rút!'; shout('near');
    $('.panel').innerHTML = '<div class="qwrap"><h2>Nước rút về đích</h2><p class="sub">Bạn đúng ' + R.right + '/' + R.cfg.n + ' câu, được ' + R.score + ' điểm.</p></div>'; S.beat(true);
    R.onEnd = result;
  }
  function result() {
    var R = race, C = R.cfg, pass = R.rank <= C.place, q = load('queue', []);
    q.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), at: new Date().toISOString(), name: me.name, cls: me.cls, grade: me.grade, team: A.TEAMS[me.team].name, round: C.id, right: R.right, total: C.n, score: R.score, rank: R.rank, pass: pass, sec: Math.round((Date.now() - R.t0) / 1000) });
    save('queue', q.slice(-500)); flush(); if (R.cash) Acc.flush().catch(function () { }); var cash = R.cash ? ' Tiền thưởng trên đường đua: ' + R.cash + '$.' : '';
    var list = R.t.slice().sort(function (a, b) { return a.rank - b.rank; }), champ = pass && me.round === 2;
    var rev = R.wrong.length ? '<details><summary>Xem lại ' + R.wrong.length + ' câu sai</summary>' + R.wrong.map(function (w) { return '<div class="rev"><p>' + esc(w.x.q) + '</p><p class="a">' + esc(w.x.o[0]) + '</p><p>' + (w.o >= 0 ? 'Bạn chọn: ' + esc(w.x.o[w.o]) + '. ' : 'Bạn chưa kịp chọn. ') + esc(w.x.e) + '</p></div>'; }).join('') + '</details>' : '';
    race = null; sceneNo = C.id - 1; Snd.crowd(0);
    if (champ) {
      me.round = 0; keep(); cere = null; setMode('win'); S.win(); Snd.shout('champ');
      show('<div class="card win"><h1 class="brand">Vô địch!</h1><p class="sub">Ban tổ chức trao vòng nguyệt quế và cúp cho <strong>' + esc(me.name) + '</strong>, lớp ' + esc(me.cls) + ', cùng cặp bò ' + A.TEAMS[me.team].name + '. Bạn đúng ' + R.right + '/' + C.n + ' câu ở chặng cuối.' + cash + '</p>' + rev + '<div class="row"><button class="btn" id="go">Đua lại từ đầu</button><button class="btn alt" id="hm">Về chuồng bò</button></div></div>');
      on('#go', brief); on('#hm', home); return;
    }
    if (pass) { me.round++; keep(); S.win(); }
    Snd.shout('race'); setMode('idle');
    show('<div class="card"><h2>' + (pass ? 'Bạn vào ' + ROUNDS[me.round].name.toLowerCase().replace('chặng ', '') + '!' : 'Chưa qua ' + C.name.toLowerCase()) + '</h2><p class="sub">Bạn về thứ ' + R.rank + ', đúng ' + R.right + '/' + C.n + ' câu, được ' + R.score + ' điểm.' + cash + (pass ? '' : ' Chặng này cần về ' + (C.place === 2 ? 'nhất hoặc nhì' : 'nhất') + '. Lần sau sẽ có câu hỏi mới.') + '</p><ol class="podium">' +
      list.map(function (t) { return '<li class="' + (t.me ? 'me' : '') + '"><b>' + t.rank + '</b><span>' + (t.me ? esc(me.name) : A.TEAMS[t.team].name) + '</span></li>'; }).join('') + '</ol>' + rev +
      '<div class="row"><button class="btn" id="go">' + (pass ? 'Chạy tiếp chặng sau' : 'Đua lại chặng này') + '</button><button class="btn alt" id="hm">Về chuồng bò</button></div></div>');
    on('#go', start); on('#hm', home);
  }

  /* ---- siêu cúp: bốn bạn, bốn máy, cùng 15 câu ---- */
  var CUP = { id: 3, name: 'Siêu cúp', n: 15, sec: 40, pts: 50, lost: 1.5, fx: 'wobble' };
  var cupPost = Acc.post;
  // Máy không quét được mã QR (laptop) thì gõ mã trận 4 số
  function cupEnter(back) {
    show('<form class="card" id="cf"><h1 class="brand">Vào trận siêu cúp</h1><p class="sub">Gõ mã trận 4 số đang hiện trên màn hình của thầy cô.</p><label for="cc">Mã trận</label><input type="text" id="cc" class="code" inputmode="numeric" maxlength="4" autocomplete="off"><p class="err" id="e" role="alert"></p><button class="btn full" id="ci">Vào trận</button><button type="button" class="link" id="bk">Quay lại</button></form>');
    $('#cc').focus(); on('#bk', function () { back(); });
    $('#cf').onsubmit = function (ev) {
      ev.preventDefault(); var c = $('#cc').value.replace(/\D/g, ''), er = $('#e'), bt = $('#ci'); if (c.length !== 4) { er.textContent = 'Mã trận gồm đúng 4 chữ số.'; return; }
      bt.disabled = true; er.textContent = 'Đang tìm trận…';
      fetch(API_URL + '?a=cup&code=' + c + '&t=' + Date.now()).then(function (r) { return r.json(); }).then(function (d) {
        if (d.ok) { location.search = '?cup=' + c; return; }
        if (!$('#ci')) return; bt.disabled = false; er.textContent = d.error;
      }).catch(function () { bt.disabled = false; er.textContent = 'Mạng yếu, bạn thử lại nhé.'; });
    };
  }
  function leave() { location.href = location.pathname; }
  function cupOpen(code, watch) {
    var key = load('cupkey', '') || Math.random().toString(36).slice(2) + Date.now().toString(36), my = -1, cup = null, quiet = 0, R = null, ended = false, sentN = 0, qs = null;
    save('cupkey', key); viewer = !!watch; sceneNo = 2; winTeam = null; race = null; setMode('idle');
    function note(t, sub) { show('<div class="card"><h2>' + t + '</h2><p class="sub" id="cs">' + (sub || '') + '</p>' + (watch ? '' : '<button class="link" id="lv">Về màn hình chính</button>') + '</div>'); on('#lv', leave); }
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
      if (R) { R.t.forEach(function (t) { 
        var p = c.players[t.i]; if (t.me || !p || p.n <= t.n) return;
        var left = Math.max(0, 1 - (p.ms - t.ms) / (p.n - t.n) / CUP.sec / 1000); if (p.right > t.right && R.state === 'run') burst(t, left); t.n = p.n; t.right = p.right; t.ms = p.ms;
      }); cupLine(R); if (R.t.some(function (t) { return t.me; }) && R.i) $('#rk') && R.state === 'run' && ($('#rk').textContent = 'Hạng ' + rankNow()); if (watch) board(); }
      if (c.status === 'end') return finish();
      if (watch) { if (c.status === 'run' && !R) go(); else if (!R) lobby(); return; }
      if (my < 0) { if (first || !document.querySelector('.pickme')) who(); else mark(); return; }
      if (c.status === 'run' && !R) go(); else if (!R) lobby();
    }
    function who() {
      show('<div class="card"><h1 class="brand">Siêu cúp khối ' + cup.grade + '</h1><p class="sub">Chọn đúng tên của bạn để vào trận.</p><div class="names">' + cup.players.map(function (p, i) { return '<button class="btn alt pickme" data-i="' + i + '"><span>' + esc(p.name) + '<small>Lớp ' + esc(p.cls) + ', cặp bò ' + A.TEAMS[p.team].name + '</small></span></button>'; }).join('') + '</div><p class="err" id="e" role="alert"></p></div>');
      document.querySelectorAll('.pickme').forEach(function (b) { b.onclick = function () { Snd.wake(); join(+b.dataset.i); }; }); mark();
    }
    function mark() { document.querySelectorAll('.pickme').forEach(function (b, i) { b.classList.toggle('in', cup.players[i].joined); }); }
    function join(i) {
      $('#e').textContent = 'Đang vào trận…';
      cupPost({ a: 'cupJoin', code: cup.code, i: i, key: key }).then(function (d) { my = i; qs = d.qs; save('cupseat', { code: cup.code, i: i }); got(d.cup); }).catch(function (e) { if (!$('#e')) who(); $('#e').textContent = e.said ? e.message : 'Mạng yếu, bạn bấm lại nhé.'; });
    }
    function lobby() {
      var h = '<h1 class="brand">Siêu cúp khối ' + cup.grade + '</h1><p class="sub">' + (watch ? 'Mã trận ' + cup.code + '. Laptop thì mở game, bấm Vào trận siêu cúp rồi gõ mã này.' : 'Bạn đã vào chỗ. Đúng nhiều câu thì dẫn đầu, bằng nhau thì ai trả lời nhanh hơn xếp trên.') + '</p><ul class="rounds">' + cup.players.map(function (p, i) { return '<li class="' + (i === my ? 'now' : p.joined ? 'done' : '') + '"><span>' + esc(p.name) + ', ' + esc(p.cls) + '</span><span>' + (p.joined ? 'Đã vào' : 'Chưa vào') + '</span></li>'; }).join('') + '</ul>';
      if (document.querySelector('.lob')) $('.lob').innerHTML = h; else show('<div class="card lob">' + h + '</div>');
    }
    function go() {
      var p0 = my >= 0 ? cup.players[my] : null, order = [0, 1, 2, 3].filter(function (i) { return i !== my; }); if (my >= 0) order.push(my); var names = A.shortNames(cup.players); if (watch) Snd.wake();
      if (p0) me = Object.assign({}, me || { round: 0 }, { name: p0.name, cls: p0.cls, grade: cup.grade, team: p0.team });
      R = race = { cfg: CUP, cup: true, qs: qs || [], i: p0 ? p0.n : 0, right: p0 ? p0.right : 0, ms: p0 ? p0.ms : 0, wrong: [], score: 0, state: 'ready', speed: 0, want: 0, t0: Date.now(), busy: true,
        t: order.map(function (i, l) { var p = cup.players[i]; return { team: p.team, lane: l, i: i, n: p.n, right: p.right, ms: p.ms, d: p.right, goal: p.right, me: i === my, name: names[i] }; }) };
      cupLine(R); R.t.forEach(function (t) { t.d = t.goal; });
      R.push = function (n, right, ms) { var last = { n: n, right: right, ms: ms }; R.last = last; send(); };
      R.wait = function () { R.want = 1.1; $('.panel').innerHTML = '<div class="qwrap"><h2>Bạn đã làm xong</h2><p class="sub">Đúng ' + R.right + '/' + CUP.n + ' câu. Chờ các bạn khác về đích.</p></div>'; if (cup.status === 'end') finish(); };
      parts = []; mode = 'race';
      show('<div class="hud"><span class="pill">Siêu cúp khối ' + cup.grade + '</span><span class="pill rank" id="rk" hidden></span><button class="icon" id="mu">' + muteLabel() + '</button></div><div class="big" id="big"></div><div class="panel"><div class="qwrap" id="q"><h2>Chuẩn bị xuất phát</h2></div></div>', 'race');
      layout(); R.t.forEach(function (t) { spr(t.team); });
      on('#mu', function () { Snd.mute = !Snd.mute; save('mute', Snd.mute); $('#mu').textContent = muteLabel(); if (!Snd.mute) Snd.shout('run'); });
      count(R, function () { if (watch) board(); else if (R.i < R.qs.length) approach(); else R.wait(); });
    }
    var busy = false;
    function send() { // gửi điểm mới nhất, mất mạng thì gửi lại
      if (busy || !R.last || R.last.n <= sentN) return; busy = true; var l = R.last;
      cupPost({ a: 'cupPush', code: cup.code, i: my, key: key, n: l.n, right: l.right, ms: l.ms }).then(function (d) { busy = false; sentN = l.n; if (!ended) got(d.cup); send(); }).catch(function (e) { busy = false; if (e.said) { ended = true; race = null; setMode('idle'); return note('Bạn đã rời trận', esc(e.message)); } setTimeout(send, 2500); });
    }
    function board() {
      if (!R || R.state !== 'run') return; var l = cup.players.map(function (p) { return p; }).sort(ahead);
      $('.panel').innerHTML = '<div class="qwrap live">' + l.map(function (p, i) { return '<div class="lv"><b>' + (i + 1) + '</b><span><strong>' + esc(p.name) + '</strong> ' + esc(p.cls) + '</span><i><u style="width:' + p.right / CUP.n * 100 + '%"></u></i><span class="t">' + p.right + ' đúng, ' + p.n + '/' + CUP.n + ' câu, ' + secs(p.ms) + '</span></div>'; }).join('') + '</div>';
    }
    function finish() {
      if (ended) return; ended = true; clearInterval(timer);
      if (!R) return podium();
      R.busy = true; R.i = CUP.n; R.t.forEach(function (t) { var p = cup.players[t.i]; t.n = p.n; t.right = p.right; t.ms = p.ms; t.rank = p.rank; }); cupLine(R);
      $('#big').textContent = ''; var end = function () { R.st = 0; R.v0 = Math.max(R.speed, 1.6); R.state = 'sprint'; R.onEnd = podium; $('.panel').innerHTML = '<div class="qwrap"><h2>Nước rút về đích</h2></div>'; var k = $('#rk'); k.hidden = false; k.textContent = 'Nước rút!'; S.beat(true); };
      if (R.state === 'ready') setTimeout(end, 4000); else end();
    }
    function podium() {
      var l = cup.players.map(function (p, i) { return Object.assign({ me: i === my }, p); }).sort(function (a, b) { return a.rank - b.rank; }), w = l[0]; race = null; winTeam = w.team; winName = w.name; sceneNo = 2; conf = [];
      show('<div class="card win gala"><h1 class="brand">Lễ trao giải siêu cúp khối ' + cup.grade + '</h1><p class="sub wait" id="ws"><strong>' + esc(w.name) + '</strong>, lớp ' + esc(w.cls) + ', đoạt siêu cúp cùng cặp bò ' + A.TEAMS[w.team].name + '.</p><ol class="podium">' + l.map(function (p) { return '<li class="wait' + (p.me ? ' me' : '') + '"><b>' + p.rank + '</b><span>' + esc(p.name) + ', ' + esc(p.cls) + ': đúng ' + p.right + '/' + CUP.n + ' câu, ' + secs(p.ms) + '</span></li>'; }).join('') + '</ol>' + (watch ? '' : '<button class="link wait" id="lv">Về màn hình chính</button>') + '</div>'); on('#lv', leave);
      cere = { l: l, names: A.shortNames(l), t: 0, next: 4, call: function (q) {
        var li = document.querySelectorAll('.podium li')[q - 1]; if (li) li.classList.remove('wait');
        if (q > 1) { S.drum(); if (!calm) S.cheer(); return; }
        var s = $('#ws'); if (s) s.classList.remove('wait'); if ($('#lv')) $('#lv').classList.remove('wait'); if (w.me) $('.win h1').textContent = 'Bạn đoạt siêu cúp!'; shout('champ'); S.win();
      } };
      setMode('win');
      me = load('me', null);
    }
    var seat = load('cupseat', null);
    if (!watch && seat && seat.code === code) cupPost({ a: 'cupJoin', code: code, i: seat.i, key: key }).then(function (d) { my = seat.i; qs = d.qs; sentN = d.cup.players[my].n; got(d.cup); poll(); }).catch(poll); else poll();
  }

  setBank(); sync();
  var q = param('lop'), qk = +param('khoi');
  if (param('cup')) cupOpen(param('cup'), !!param('xem'));
  else if (me && Acc.restore(me) && (!q || q.toUpperCase() === me.cls) && (!qk || qk === me.grade)) {
    home();
    // Tài khoản tạm trên máy: khi máy chủ đã có tài khoản thì mời đăng nhập lại
    Acc.server().then(function (v) { if (v === 'srv' && Acc.cur && Acc.cur.local && !race && mode === 'idle') login('Game đã nối Google Sheet. Bạn tạo tài khoản có mã PIN để chơi trên mọi máy.'); });
  } else login();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { scenes = {}; sprCache = {}; });
  requestAnimationFrame(frame);
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !window.PREVIEW) navigator.serviceWorker.register('sw.js').catch(function () { });
  window.__duabo = { get race() { return race; }, get me() { return me; }, get bank() { return bank; }, get practice() { return practice; } };
})();
