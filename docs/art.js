/* Tranh vẽ: tám cặp bò, ba sân đua. Tất cả vẽ bằng canvas, không dùng ảnh ngoài. */
(function () {
  'use strict';
  var TAU = Math.PI * 2;

  // Màu lấy theo bốn ảnh cặp bò thầy cung cấp.
  // Xếp theo giá. v = tốc độ gốc, dùng khi đua. Giá phải khớp với bảng GIA_BO trong Code.gs
  var TEAMS = [
    { name: 'Bạch Ngưu', price: 100, v: 1, note: 'Cặp bò trắng kem, nài áo xanh dương',
      near: ['#f4ead8', '#d9c6a6', '#a88f6c'], far: ['#e6d8bf', '#c4af8c', '#947b5a'],
      collar: '#8c2f22', shirt: '#1f3f8f', pants: '#1c1c28', hat: '#6d7480', skin: '#a8673f', flag: '#d8232a', horn: '#5a4a3c' },
    { name: 'Hỏa Ngưu', price: 150, v: 1.02, note: 'Cặp bò nâu đỏ, nài áo xanh nhạt, nón trắng',
      near: ['#c9702a', '#9c4a16', '#5f2a0c'], far: ['#8f3d1b', '#6b2a10', '#401808'],
      collar: '#e0a72c', shirt: '#5fb2d6', pants: '#20303f', hat: '#f4f1e8', skin: '#a0603a', flag: '#1c1c1c', horn: '#33261d' },
    { name: 'Ngân Ngưu', price: 200, v: 1.04, note: 'Cặp bò trắng bạc, cờ đỏ trên cần',
      near: ['#ffffff', '#dfe0dc', '#a3a49e'], far: ['#ecece8', '#c6c7c1', '#8b8c86'],
      collar: '#b0202a', shirt: '#3b3f92', pants: '#5a2430', hat: '#3a3a44', skin: '#9a5c38', flag: '#e3121b', horn: '#4a4038' },
    { name: 'Song Ngưu', price: 250, v: 1.06, note: 'Một trắng một nâu, nài quấn khăn rằn',
      near: ['#b9713f', '#8a4a24', '#522811'], far: ['#f0e8da', '#cfc0a8', '#97866c'],
      collar: '#c22a3a', shirt: '#1d2a4a', pants: '#141c30', hat: null, scarf: '#c23a45', skin: '#96562f', flag: '#1e9ed8', horn: '#3a2c22' },
    { name: 'Thanh Ngưu', price: 300, v: 1.08, note: 'Cặp bò xám xanh, khăn cam, nài áo cam',
      near: ['#a9bccb', '#7f96a9', '#51677a'], far: ['#90a5b6', '#6a8194', '#435768'],
      collar: '#f07c1e', shirt: '#f07c1e', pants: '#1f3a4a', hat: '#157a8a', skin: '#9a5c38', flag: '#12a0a0', horn: '#2f3a44', cloth: '#f07c1e', trim: '#0f7f86' },
    { name: 'Hoa Ngưu', price: 350, v: 1.1, note: 'Cặp bò đốm đen trắng, khăn hồng, nài áo xanh lá',
      near: ['#ffffff', '#e4e3df', '#a9a8a2'], far: ['#f0efeb', '#cdccc6', '#92918b'], spots: '#2b2422',
      collar: '#e0448c', shirt: '#1f9a55', pants: '#1c2f28', hat: '#e0448c', skin: '#96562f', flag: '#f0509a', horn: '#4a4038', cloth: '#e84f96', trim: '#fff3cf' },
    { name: 'Hắc Ngưu', price: 400, v: 1.12, note: 'Cặp bò đen tuyền, khăn vàng, nài áo đỏ',
      near: ['#4a4650', '#2b2830', '#121015'], far: ['#3b3841', '#221f27', '#0d0b10'],
      collar: '#f2b632', shirt: '#d8232a', pants: '#1c1c28', hat: '#f2b632', skin: '#a0603a', flag: '#f2b632', horn: '#e6d9bd', cloth: '#f2b632', trim: '#d8232a', eye: '#f7d774' },
    { name: 'Kim Ngưu', price: 500, v: 1.16, note: 'Cặp bò vàng óng, khăn tím, nài áo tím',
      near: ['#f6cb62', '#dc9f2e', '#a56c14'], far: ['#e8b548', '#c08422', '#86550e'],
      collar: '#7a2f9a', shirt: '#7a2f9a', pants: '#2a1c3c', hat: '#f4f1e8', skin: '#a8673f', flag: '#9a3fc0', horn: '#4a3320', cloth: '#7a2f9a', trim: '#ffe48a' }
  ];

  function leg(c, hx, hy, up, low, l1, l2, w, col, hind) {
    var kx = hx + Math.sin(up) * l1, ky = hy + Math.cos(up) * l1;
    var fx = kx + Math.sin(low) * l2, fy = ky + Math.cos(low) * l2;
    c.fillStyle = col;
    // đùi
    var nx = Math.cos(up), ny = -Math.sin(up), w1 = w * (hind ? 1.5 : 1.15), w2 = w * 0.55;
    c.beginPath();
    c.moveTo(hx - nx * w1, hy - ny * w1);
    c.quadraticCurveTo(kx - nx * w2 * 1.4, (hy + ky) / 2, kx - nx * w2, ky - ny * w2);
    c.lineTo(kx + nx * w2, ky + ny * w2);
    c.quadraticCurveTo(hx + nx * w1 * 1.05, (hy + ky) / 2, hx + nx * w1, hy + ny * w1);
    c.closePath(); c.fill();
    c.beginPath(); c.arc(kx, ky, w2 * 1.08, 0, TAU); c.fill();
    // cẳng
    var mx = Math.cos(low), my = -Math.sin(low), w3 = w * 0.36;
    c.beginPath();
    c.moveTo(kx - mx * w2, ky - my * w2); c.lineTo(fx - mx * w3, fy - my * w3);
    c.lineTo(fx + mx * w3, fy + my * w3); c.lineTo(kx + mx * w2, ky + my * w2);
    c.closePath(); c.fill();
    // móng
    c.save(); c.translate(fx, fy); c.rotate(-low * 0.75);
    c.fillStyle = '#2b1d14';
    c.beginPath(); c.moveTo(-w3 * 1.1, -2); c.lineTo(w3 * 1.2, -2); c.lineTo(w3 * 1.9, 7); c.lineTo(-w3 * 1.2, 7); c.closePath(); c.fill();
    c.restore();
  }

  function horn(c, x, y, col, k) {
    c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = col;
    c.beginPath(); c.moveTo(-5, 0); c.bezierCurveTo(-9, -14, -3, -26, 13, -37);
    c.bezierCurveTo(6, -25, 5, -14, 7, -1); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.moveTo(-3, -4); c.bezierCurveTo(-5, -14, 0, -24, 9, -32); c.bezierCurveTo(2, -22, 0, -14, 0, -4); c.fill();
    c.restore();
  }

  function ox(c, p, pal, t, still) {
    var amp = still ? 0 : 1;
    var bob = Math.sin(p * 2) * 3.2 * amp, pitch = Math.sin(p + 0.6) * 0.045 * amp;
    function legs(farSide) {
      var o = farSide ? 0.75 : 0, col = farSide ? pal[2] : null;
      var a = Math.sin(p + o) * 0.72 * amp, b = Math.max(0, Math.cos(p + o)) * 1.25 * amp;
      var a2 = Math.sin(p + o + 2.5) * 0.68 * amp, b2 = Math.max(0, Math.cos(p + o + 2.5)) * 1.0 * amp;
      var off = farSide ? 9 : 0;
      if (still) { a = farSide ? 0.12 : -0.05; a2 = farSide ? -0.12 : 0.05; }
      leg(c, 42 + off, -62 + bob, a, a - b, 31, 29, 11, col || pal[1], false);
      leg(c, -58 + off, -70 + bob, a2 + 0.16, a2 - 0.22 - b2 * 0.8, 36, 32, 12, col || pal[1], true);
    }
    legs(true);
    c.save();
    c.translate(0, bob); c.translate(0, -80); c.rotate(pitch); c.translate(0, 80);
    // đuôi
    var tw = Math.sin(p + 1) * 12 * amp;
    c.strokeStyle = pal[1]; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-79, -100);
    if (still) c.bezierCurveTo(-96, -96, -92, -60, -92, -40);
    else c.bezierCurveTo(-100, -112, -112, -96 + tw, -124, -92 + tw);
    c.stroke();
    c.fillStyle = '#2a1c14'; c.beginPath();
    if (still) c.ellipse(-92, -34, 5, 12, 0, 0, TAU); else c.ellipse(-130, -90 + tw, 13, 5.5, -0.2, 0, TAU);
    c.fill();
    // thân
    var g = c.createLinearGradient(0, -134, 0, -44);
    g.addColorStop(0, pal[0]); g.addColorStop(0.55, pal[0]); g.addColorStop(1, pal[2]);
    c.fillStyle = g; c.beginPath();
    c.moveTo(-81, -98);
    c.bezierCurveTo(-74, -114, -42, -111, -12, -107);
    c.bezierCurveTo(8, -105, 14, -110, 23, -124);
    c.bezierCurveTo(30, -138, 48, -138, 54, -121);
    c.bezierCurveTo(62, -115, 76, -119, 92, -128);
    c.lineTo(106, -98);
    c.bezierCurveTo(100, -80, 90, -60, 76, -49);
    c.bezierCurveTo(68, -42, 58, -47, 50, -50);
    c.bezierCurveTo(26, -43, -18, -43, -46, -55);
    c.bezierCurveTo(-66, -56, -88, -66, -86, -84);
    c.bezierCurveTo(-86, -92, -84, -95, -81, -98);
    c.closePath(); c.fill();
    // khối cơ, sườn
    c.save(); c.clip();
    if (t.spots) {
      c.fillStyle = t.spots;
      [[-64, -92, 21, 15, 0.4], [-22, -72, 24, 14, -0.3], [26, -106, 17, 21, 0.3], [70, -88, 13, 20, -0.4], [-52, -54, 13, 8, 0], [36, -62, 12, 10, 0.5], [2, -101, 9, 6, 0]].forEach(function (m) { c.beginPath(); c.ellipse(m[0], m[1], m[2], m[3], m[4], 0, TAU); c.fill(); });
    }
    c.globalAlpha = 0.5; c.fillStyle = pal[1];
    c.beginPath(); c.ellipse(-60, -66, 24, 30, 0.2, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(45, -66, 19, 32, 0.15, 0, TAU); c.fill();
    c.globalAlpha = 0.35; c.strokeStyle = pal[2]; c.lineWidth = 2;
    for (var i = 0; i < 4; i++) { c.beginPath(); c.arc(-26 + i * 13, -78, 26, -0.5, 1.0); c.stroke(); }
    c.globalAlpha = 0.55; c.strokeStyle = pal[2];
    for (i = 0; i < 3; i++) { c.beginPath(); c.moveTo(74 + i * 8, -112 + i * 6); c.quadraticCurveTo(74 + i * 6, -80, 64 + i * 7, -54); c.stroke(); }
    c.globalAlpha = 0.4; c.fillStyle = '#fff';
    c.beginPath(); c.ellipse(-30, -106, 46, 5, 0.03, 0, TAU); c.fill();
    c.restore();
    if (t.cloth) { // khăn phủ lưng viền tua
      c.fillStyle = t.cloth; c.beginPath(); c.moveTo(-50, -111); c.quadraticCurveTo(-20, -112, 8, -106); c.lineTo(11, -74); c.quadraticCurveTo(-20, -68, -53, -76); c.closePath(); c.fill();
      c.strokeStyle = t.trim; c.lineWidth = 4; c.beginPath(); c.moveTo(-52, -80); c.quadraticCurveTo(-20, -72, 11, -78); c.stroke();
      c.fillStyle = t.trim; for (i = 0; i < 9; i++) { c.beginPath(); c.arc(-50 + i * 7.4, -72 + Math.sin(i / 8 * Math.PI) * 3.4, 2.6, 0, TAU); c.fill(); }
      c.beginPath(); for (i = 0; i < 10; i++) { var sa = -Math.PI / 2 + i * Math.PI / 5, sr = i % 2 ? 4 : 9.5; c.lineTo(-21 + Math.cos(sa) * sr, -92 + Math.sin(sa) * sr); } c.closePath(); c.fill();
    }
    // bùn bắn trên bụng
    c.fillStyle = 'rgba(92,64,44,.45)';
    [[-50, -56, 5], [-38, -51, 3], [20, -50, 4], [34, -54, 3], [60, -52, 4], [-70, -62, 3], [2, -50, 3]].forEach(function (m) {
      c.beginPath(); c.arc(m[0], m[1], m[2], 0, TAU); c.fill();
    });
    // đầu
    c.save(); c.translate(94, -112); c.rotate((still ? 0.05 : -0.1 + Math.sin(p + 1.4) * 0.07 * amp));
    // tai xa, sừng xa
    horn(c, 13, -15, t.horn, 0.9);
    g = c.createLinearGradient(0, -20, 40, 40);
    g.addColorStop(0, pal[0]); g.addColorStop(0.7, pal[0]); g.addColorStop(1, pal[2]);
    c.fillStyle = g; c.beginPath();
    c.moveTo(-6, -15); c.bezierCurveTo(2, -23, 14, -20, 20, -10);
    c.bezierCurveTo(29, 2, 41, 15, 47, 25);
    c.bezierCurveTo(53, 34, 46, 43, 36, 40);
    c.bezierCurveTo(26, 37, 16, 28, 6, 24);
    c.bezierCurveTo(-4, 20, -12, 4, -6, -15);
    c.closePath(); c.fill();
    c.fillStyle = '#5b4238'; c.beginPath(); c.ellipse(44, 32, 8, 8.5, 0.6, 0, TAU); c.fill();
    c.fillStyle = '#1d120d'; c.beginPath(); c.ellipse(47, 28, 2.2, 3, 0.6, 0, TAU); c.fill();
    c.strokeStyle = '#3a2820'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(33, 37); c.quadraticCurveTo(39, 36, 45, 39); c.stroke();
    // mắt
    c.fillStyle = '#1a100b'; c.beginPath(); c.ellipse(18, 3, 4, 4.6, 0.4, 0, TAU); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(19.4, 1.4, 1.4, 0, TAU); c.fill();
    // tai
    c.fillStyle = pal[1]; c.beginPath(); c.moveTo(-2, -8); c.quadraticCurveTo(-22, -18, -27, -4); c.quadraticCurveTo(-16, 5, -1, 0); c.closePath(); c.fill();
    c.fillStyle = '#c98f7c'; c.beginPath(); c.ellipse(-15, -6, 8, 3, 0.1, 0, TAU); c.fill();
    // sừng gần
    horn(c, 1, -14, t.horn, 1);
    if (t.cloth) { // tua hoa trên trán
      [[-3, -17, t.cloth], [5, -21, t.trim], [13, -17, t.cloth]].forEach(function (m) { c.fillStyle = m[2]; c.beginPath(); c.arc(m[0], m[1], 5, 0, TAU); c.fill(); });
    }
    if (t.spots) { c.fillStyle = t.spots; c.beginPath(); c.ellipse(17, 3, 9, 8, 0.5, 0, TAU); c.fill(); }
    if (t.spots || t.eye) { c.fillStyle = t.eye || '#fff'; c.beginPath(); c.ellipse(18, 3, 4.6, 5, 0.4, 0, TAU); c.fill(); c.fillStyle = '#1a100b'; c.beginPath(); c.arc(18.6, 3, 2.8, 0, TAU); c.fill(); }
    // dây mũi
    c.strokeStyle = t.collar; c.lineWidth = 3; c.beginPath(); c.moveTo(30, 6); c.quadraticCurveTo(26, 22, 21, 31); c.stroke();
    c.beginPath(); c.moveTo(26, 19); c.lineTo(0, 6); c.stroke();
    c.restore();
    // vòng cổ lục lạc
    c.strokeStyle = t.collar; c.lineWidth = 7; c.beginPath(); c.moveTo(70, -118); c.quadraticCurveTo(68, -84, 88, -62); c.stroke();
    c.fillStyle = '#f2b632';
    for (i = 0; i < 6; i++) { var k = i / 5; c.beginPath(); c.arc(70 - 4 * Math.sin(k * 3) + 18 * k * k, -114 + 51 * k, 3.4, 0, TAU); c.fill(); }
    c.restore();
    legs(false);
  }

  // part: bỏ trống = vẽ đủ, 'sled' = chỉ giàn bừa, 'man' = chỉ người điều khiển
  function driver(c, p, t, still, part) {
    // đứng trên giàn bừa, ngả người ra sau
    var s = still ? 0 : Math.sin(p) * 3, L = -178;
    c.lineCap = 'round'; c.lineJoin = 'round';
    if (part !== 'man') {
    // bừa + cần
    c.strokeStyle = '#5c3a20'; c.lineWidth = 8;
    c.beginPath(); c.moveTo(L - 34, -8); c.lineTo(L + 36, -8); c.stroke();
    c.lineWidth = 5;
    for (var i = 0; i < 5; i++) { c.beginPath(); c.moveTo(L - 28 + i * 14, -8); c.lineTo(L - 30 + i * 14, 4); c.stroke(); }
    c.strokeStyle = '#7a4e2a'; c.lineWidth = 6;
    c.beginPath(); c.moveTo(L + 26, -10); c.quadraticCurveTo(-70, -58, 54, -120); c.stroke();
    }
    if (part === 'sled') return;
    // chân
    c.strokeStyle = t.pants; c.lineWidth = 13;
    c.beginPath(); c.moveTo(L - 6, -58 + s); c.lineTo(L + 14, -36 + s * 0.5); c.lineTo(L + 4, -20); c.stroke();
    c.beginPath(); c.moveTo(L - 10, -58 + s); c.lineTo(L - 12, -34); c.lineTo(L - 18, -20); c.stroke();
    c.strokeStyle = t.skin; c.lineWidth = 8;
    c.beginPath(); c.moveTo(L + 4, -20); c.lineTo(L + 3, -11); c.lineTo(L + 11, -11); c.stroke();
    c.beginPath(); c.moveTo(L - 18, -20); c.lineTo(L - 19, -11); c.lineTo(L - 11, -11); c.stroke();
    // thân
    c.save(); c.translate(L - 8, -58 + s); c.rotate(-0.14);
    c.fillStyle = t.shirt; c.beginPath();
    c.moveTo(-11, 4); c.quadraticCurveTo(-17, -24, -12, -42); c.quadraticCurveTo(2, -50, 15, -41); c.quadraticCurveTo(16, -18, 11, 4); c.closePath(); c.fill();
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.moveTo(-11, 4); c.quadraticCurveTo(-17, -24, -12, -42); c.lineTo(-4, -44); c.quadraticCurveTo(-7, -18, -3, 4); c.closePath(); c.fill();
    // tay giữ dây
    c.strokeStyle = t.shirt; c.lineWidth = 10; c.beginPath(); c.moveTo(9, -36); c.lineTo(23, -22); c.stroke();
    c.strokeStyle = t.skin; c.lineWidth = 7.5; c.beginPath(); c.moveTo(23, -22); c.lineTo(39, -28); c.stroke();
    // đầu
    c.fillStyle = t.skin; c.fillRect(-2, -52, 9, 10);
    c.beginPath(); c.ellipse(5, -60, 11, 12.5, 0.1, 0, TAU); c.fill();
    c.fillStyle = '#1a1210'; c.beginPath(); c.arc(3, -64, 11.6, Math.PI * 0.95, TAU * 0.98); c.quadraticCurveTo(0, -66, -8, -56); c.closePath(); c.fill();
    c.beginPath(); c.arc(11.5, -60, 1.6, 0, TAU); c.fill();
    c.strokeStyle = '#5b2a1c'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(10, -53); c.lineTo(14.5, -54); c.stroke();
    if (t.hat) {
      c.fillStyle = t.hat; c.beginPath(); c.arc(4, -66, 12.4, Math.PI, TAU); c.closePath(); c.fill();
      c.beginPath(); c.ellipse(16, -66, 10, 3, 0.1, 0, TAU); c.fill();
    }
    if (t.scarf) {
      c.fillStyle = '#f4efe6'; c.beginPath(); c.moveTo(-9, -47); c.lineTo(14, -47); c.lineTo(10, -37); c.lineTo(-10, -38); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(-8, -46); c.quadraticCurveTo(-30, -48 + s, -46, -38 - s); c.lineTo(-44, -29 - s); c.quadraticCurveTo(-26, -38, -9, -38); c.closePath(); c.fill();
      c.strokeStyle = t.scarf; c.lineWidth = 1.7;
      for (i = 0; i < 9; i++) { c.beginPath(); c.moveTo(-42 + i * 6, -40 - (i > 5 ? 6 : 3)); c.lineTo(-41 + i * 6, -31 - (i > 5 ? 6 : 3)); c.stroke(); }
      c.beginPath(); c.moveTo(-44, -34 - s); c.quadraticCurveTo(-24, -43, 12, -42); c.stroke();
    }
    // tay cầm roi
    var w = still ? -0.4 : Math.sin(p) * 0.35;
    c.save(); c.translate(-7, -37); c.rotate(w);
    c.strokeStyle = t.shirt; c.lineWidth = 10; c.beginPath(); c.moveTo(0, 0); c.lineTo(-9, -17); c.stroke();
    c.strokeStyle = t.skin; c.lineWidth = 7.5; c.beginPath(); c.moveTo(-9, -17); c.lineTo(-3, -35); c.stroke();
    c.strokeStyle = '#c79a4e'; c.lineWidth = 3.2; c.beginPath(); c.moveTo(-6, -30); c.quadraticCurveTo(12, -58, 40, -70); c.stroke();
    c.restore();
    c.restore();
    if (part === 'man') return;
    // dây cương
    c.strokeStyle = 'rgba(70,45,25,.9)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(L + 27, -92 + s); c.quadraticCurveTo(-60, -98 + s * 2, 78, -116); c.stroke();
  }

  // Tên rút gọn: hai chữ cuối của họ tên. Trong một danh sách, ai trùng thì ghi đủ, vẫn trùng thì thêm lớp
  function shortName(n) { return String(n || '').trim().split(/\s+/).slice(-2).join(' '); }
  function shortNames(l) {
    var same = function (a, x) { return a.filter(function (y) { return y.toLowerCase() === x.toLowerCase(); }).length > 1; }, s = l.map(function (p) { return shortName(p.name); }), f = l.map(function (p) { return p.name.trim(); });
    return l.map(function (p, i) { return !same(s, s[i]) ? s[i] : !same(f, f[i]) ? f[i] : f[i] + ' ' + p.cls; });
  }
  // Bảng tên treo trên cần của cặp bò. (x, y) là tâm bảng, fs là cỡ chữ, lo và hi là hai mép không được vượt qua
  function plate(c, x, y, name, fs, mine, lo, hi) {
    c.save(); c.font = '700 ' + fs + 'px "Be Vietnam Pro",sans-serif'; if (name.length > 24) name = name.slice(0, 23) + '…';
    var w = c.measureText(name).width + fs * 1.1, h = fs * 1.6; if (hi) x = Math.max(lo + w / 2 + 3, Math.min(hi - w / 2 - 3, x));
    c.fillStyle = mine ? '#f2b632' : '#17306f'; c.strokeStyle = mine ? '#7a1420' : '#fff'; c.lineWidth = Math.max(1.5, fs * 0.12);
    c.beginPath(); c.rect(x - w / 2, y - h / 2, w, h); c.fill(); c.stroke();
    c.fillStyle = mine ? '#2b1911' : '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, x, y + fs * 0.06); c.restore();
  }

  function pole(c, p, t, still) {
    // cần cao trên ách, treo cờ như ở hội đua
    var s = still ? 0 : Math.sin(p + 0.5) * 2;
    c.strokeStyle = '#6b2f1c'; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(46, -112 + s); c.lineTo(28, -206 + s); c.stroke();
    c.fillStyle = t.flag; c.beginPath(); c.moveTo(27, -210 + s);
    c.bezierCurveTo(10, -216 + s * 2, 2, -200 - s * 2, -20, -206 + s * 2); c.lineTo(-15, -188 + s * 2);
    c.bezierCurveTo(2, -184 - s, 14, -196 + s, 30, -190 + s); c.closePath(); c.fill();
    // ách
    c.strokeStyle = '#7a4e2a'; c.lineWidth = 9; c.beginPath(); c.moveTo(52, -118 + s); c.lineTo(72, -137 + s); c.stroke();
  }

  // Gốc (0,0) = mặt đất dưới con bò gần. Chiếm khoảng x -240..165, y -235..12
  function team(c, i, p, o) {
    o = o || {}; var t = TEAMS[i];
    c.fillStyle = 'rgba(30,18,8,.22)'; c.beginPath(); c.ellipse(5, 4, 112, 9, 0, 0, TAU); c.fill();
    if (!o.noDriver) { c.beginPath(); c.ellipse(-178, 4, 50, 6, 0, 0, TAU); c.fill(); }
    c.save(); c.translate(24, -17); ox(c, p + 0.9, t.far, t, o.still); c.restore();
    if (!o.noDriver) driver(c, p, t, o.still, o.fallen ? 'sled' : '');
    pole(c, p, t, o.still);
    ox(c, p, t.near, t, o.still);
    if (o.name) plate(c, 34, -170, o.name, 23, o.mine);
    if (o.wreath) { wreath(c, 80, -84, 30, 40, 0.35); }
  }

  function wreath(c, x, y, rx, ry, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0);
    for (var i = 0; i < 26; i++) {
      var a = i / 26 * TAU, px = Math.cos(a) * rx, py = Math.sin(a) * ry;
      c.save(); c.translate(px, py); c.rotate(a + 1.0);
      c.fillStyle = i % 2 ? '#2f7d32' : '#58a83a'; c.beginPath(); c.ellipse(0, 0, 11, 5, 0, 0, TAU); c.fill(); c.restore();
    }
    for (i = 0; i < 9; i++) {
      a = i / 9 * TAU + 0.2; c.fillStyle = i % 3 ? '#f2b632' : '#d8232a';
      c.beginPath(); c.arc(Math.cos(a) * rx, Math.sin(a) * ry, 5.5, 0, TAU); c.fill();
      c.fillStyle = '#fff3cf'; c.beginPath(); c.arc(Math.cos(a) * rx, Math.sin(a) * ry, 2, 0, TAU); c.fill();
    }
    c.restore();
  }

  // Người nhận giải nhìn thẳng, gốc (0,0) là chỗ đứng. o.lift: nâng cúp bằng hai tay, o.cup: cầm cúp một tay, o.wave: vẫy tay
  function rider(c, t, p, o) {
    function limb(pts, col, w) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); pts.forEach(function (q, i) { if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); c.stroke(); }
    function arm(d, ex, ey, hx, hy) { limb([[d * 17, -104], [ex, ey]], t.shirt, 12); limb([[ex, ey], [hx, hy]], t.skin, 9); c.fillStyle = t.skin; c.beginPath(); c.arc(hx, hy, 6, 0, TAU); c.fill(); }
    var w = Math.sin(p * 5) * 6;
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    c.fillStyle = 'rgba(30,18,8,.25)'; c.beginPath(); c.ellipse(0, 0, 32, 5, 0, 0, TAU); c.fill();
    limb([[-9, -58], [-11, -14]], t.pants, 15); limb([[9, -58], [11, -14]], t.pants, 15);
    limb([[-11, -13], [-12, -5], [-17, -4]], t.skin, 8); limb([[11, -13], [12, -5], [17, -4]], t.skin, 8);
    if (o.cup) arm(1, 32, -84, 36, -98); else if (!o.lift) arm(1, 25, -80, 24, -58);
    if (!o.lift) { if (o.wave) arm(-1, -33, -122, -36 + w, -148); else arm(-1, -25, -80, -24, -58); }
    c.fillStyle = t.shirt; c.beginPath(); c.moveTo(-19, -54); c.quadraticCurveTo(-20, -84, -21, -106); c.quadraticCurveTo(0, -118, 21, -106); c.quadraticCurveTo(20, -84, 19, -54); c.closePath(); c.fill();
    c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(-19, -58, 38, 5);
    c.fillStyle = t.skin; c.fillRect(-6, -119, 12, 12);
    c.beginPath(); c.ellipse(-15, -130, 3.5, 5, 0, 0, TAU); c.ellipse(15, -130, 3.5, 5, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(0, -130, 15, 17, 0, 0, TAU); c.fill();
    c.fillStyle = '#1a1210'; c.beginPath(); c.arc(0, -134, 16, Math.PI, TAU); c.quadraticCurveTo(8, -140, 0, -139); c.quadraticCurveTo(-8, -140, -16, -134); c.closePath(); c.fill();
    c.beginPath(); c.arc(-5.5, -130, 1.9, 0, TAU); c.arc(5.5, -130, 1.9, 0, TAU); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(0, -124.5, 5.5, 0, Math.PI); c.closePath(); c.fill();
    if (t.hat) { c.fillStyle = t.hat; c.beginPath(); c.arc(0, -137, 16.5, Math.PI, TAU); c.closePath(); c.fill(); c.beginPath(); c.ellipse(0, -137, 18, 3.6, 0, 0, TAU); c.fill(); }
    if (t.scarf) { c.strokeStyle = t.scarf; c.lineWidth = 6; c.beginPath(); c.arc(0, -137, 14, Math.PI * 1.02, TAU * 0.99); c.stroke(); c.strokeStyle = '#f4efe6'; c.lineWidth = 1.6; c.beginPath(); c.arc(0, -137, 14, Math.PI * 1.02, TAU * 0.99); c.stroke(); }
    if (o.wreath > 0) { c.save(); c.globalAlpha = Math.min(1, o.wreath * 2); c.translate(0, -92 - (1 - o.wreath) * 90); c.scale(0.62, 0.62); wreath(c, 0, 0, 27, 36, 0); c.restore(); }
    if (o.lift) { arm(-1, -34, -128, -23, -166); arm(1, 34, -128, 23, -166); }
    if (o.lift) cup(c, 0, -164, 0.62); else if (o.cup) cup(c, 37, -96, 0.38, o.cup);
    c.restore();
  }

  // Lửa trên lưng và dưới chân bò. (x, y) là mặt đất dưới con bò gần, lv 1 đến 3 là độ lớn. front: phần lửa vẽ đè lên bò
  function flame(c, x, y, w, h, lean) {
    [['#e0321c', 1], ['#ff8a1c', 0.7], ['#ffe066', 0.4]].forEach(function (f) {
      var a = w * f[1], b = h * f[1]; c.fillStyle = f[0]; c.beginPath(); c.moveTo(x - a / 2, y); c.quadraticCurveTo(x - a * 0.7, y - b * 0.5, x - lean * f[1], y - b); c.quadraticCurveTo(x + a * 0.6, y - b * 0.45, x + a / 2, y); c.quadraticCurveTo(x, y + a * 0.28, x - a / 2, y); c.fill();
    });
  }
  function fire(c, x, y, k, t, lv, front) {
    var s = 0.55 + lv * 0.22, i, f; c.save(); c.translate(x, y); c.scale(k, k);
    if (front) { for (i = 0; i < 4; i++) { f = 0.75 + 0.25 * Math.sin(t * 13 + i * 2.1); flame(c, -92 + i * 46 + (i > 1 ? 26 : 0), 4, 24 * s, 44 * s * f, 20); } }
    else {
      var g = c.createRadialGradient(0, -80, 10, 0, -80, 175); g.addColorStop(0, 'rgba(255,190,60,.75)'); g.addColorStop(1, 'rgba(255,120,20,0)'); c.fillStyle = g; c.fillRect(-190, -260, 380, 300);
      for (i = 0; i < 8; i++) { f = 0.72 + 0.28 * Math.sin(t * 11 + i * 1.7); flame(c, -112 + i * 27, -72, 46 * s, (92 + (i % 3) * 22) * s * f, 34 + 8 * Math.sin(t * 7 + i)); }
    }
    c.restore();
  }
  function mud(c, x, y, k) {
    c.save(); c.translate(x, y); c.scale(k, k);
    c.fillStyle = '#2c1a0e'; c.beginPath(); c.ellipse(0, 0, 150, 24, 0, 0, TAU); c.ellipse(-105, 8, 62, 14, 0, 0, TAU); c.ellipse(112, 7, 66, 15, 0, 0, TAU); c.fill();
    c.fillStyle = '#4b2e19'; c.beginPath(); c.ellipse(-6, -4, 128, 16, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,240,210,.35)'; c.beginPath(); c.ellipse(-45, -9, 42, 4, 0, 0, TAU); c.ellipse(52, -3, 26, 3, 0, 0, TAU); c.fill();
    c.restore();
  }
  // o từ 0 (đóng) đến 1 (mở)
  function chest(c, x, y, k, o) {
    c.save(); c.translate(x, y); c.scale(k, k);
    if (o > 0) { c.save(); c.globalAlpha = o * 0.8; c.fillStyle = '#ffe98a'; for (var i = -3; i <= 3; i++) { c.save(); c.translate(0, -44); c.rotate(i * 0.32); c.beginPath(); c.moveTo(-5, 0); c.lineTo(-16, -120 * o); c.lineTo(16, -120 * o); c.lineTo(5, 0); c.closePath(); c.fill(); c.restore(); } c.restore(); }
    c.save(); c.translate(-46, -44); c.rotate(-1.25 * o); c.fillStyle = '#9a5a26'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -12); c.quadraticCurveTo(46, -46, 92, -12); c.lineTo(92, 0); c.closePath(); c.fill(); c.strokeStyle = '#f2b632'; c.lineWidth = 6; c.stroke(); c.restore();
    if (o > 0.3) { c.fillStyle = '#f2b632'; [-26, -8, 10, 27].forEach(function (q, j) { c.beginPath(); c.arc(q, -46 - (j % 2) * 6, 11, 0, TAU); c.fill(); }); }
    c.fillStyle = '#7a4218'; c.fillRect(-46, -44, 92, 44); c.strokeStyle = '#f2b632'; c.lineWidth = 6; c.strokeRect(-46, -44, 92, 44); c.fillStyle = '#f2b632'; c.fillRect(-9, -46, 18, 20); c.fillStyle = '#3a1d08'; c.beginPath(); c.arc(0, -36, 4, 0, TAU); c.fill();
    c.restore();
  }

  var METAL = { gold: ['#b87a10', '#ffe48a', '#f2b632', '#a86a08', '#d99a1c', '#fff0b3', '#c08416'], silver: ['#7f8a94', '#ffffff', '#c9d1d8', '#737d87', '#a9b3bc', '#f4f7f9', '#8f9aa4'], bronze: ['#7c421a', '#f3bd8c', '#cd7f3e', '#6e3813', '#b06a30', '#f7cfa8', '#8a4c20'] };
  function cup(c, x, y, s, metal) {
    var m = METAL[metal || 'gold'];
    c.save(); c.translate(x, y); c.scale(s, s);
    var g = c.createLinearGradient(-40, 0, 40, 0);
    g.addColorStop(0, m[0]); g.addColorStop(0.35, m[1]); g.addColorStop(0.6, m[2]); g.addColorStop(1, m[3]);
    c.strokeStyle = m[4]; c.lineWidth = 8;
    c.beginPath(); c.ellipse(-38, -88, 17, 21, 0, 0, TAU); c.stroke(); c.beginPath(); c.ellipse(38, -88, 17, 21, 0, 0, TAU); c.stroke();
    c.fillStyle = g; c.beginPath(); c.moveTo(-40, -118); c.lineTo(40, -118); c.bezierCurveTo(40, -70, 24, -54, 8, -48); c.lineTo(8, -28); c.lineTo(24, -18); c.lineTo(-24, -18); c.lineTo(-8, -28); c.lineTo(-8, -48); c.bezierCurveTo(-24, -54, -40, -70, -40, -118); c.closePath(); c.fill();
    c.fillStyle = m[5]; c.beginPath(); c.ellipse(0, -118, 40, 7, 0, 0, TAU); c.fill();
    c.fillStyle = m[6]; c.beginPath(); c.ellipse(0, -117, 34, 4.5, 0, 0, TAU); c.fill();
    c.fillStyle = '#6b1a14'; c.fillRect(-30, -18, 60, 18);
    c.fillStyle = '#fff7dc'; c.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 6 : 14; c.lineTo(Math.cos(a) * r, -88 + Math.sin(a) * r); }
    c.closePath(); c.fill();
    c.restore();
  }

  /* ---------- Sân đua ---------- */
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
  function mk(w, h) { var a = document.createElement('canvas'); a.width = Math.max(1, Math.round(w)); a.height = Math.max(1, Math.round(h)); return a; }
  // vẽ một vật lặp vòng để mép trái và phải khớp nhau
  function wrap(c, W, x, r, f) { [0, -W, W].forEach(function (d) { if (x + d > -r && x + d < W + r) { c.save(); c.translate(x + d, 0); f(); c.restore(); } }); }

  function tree(c, x, y, r, R, cols) {
    for (var i = 0; i < 11; i++) {
      var a = R() * TAU, d = R() * r * 0.75; c.fillStyle = cols[(R() * cols.length) | 0];
      c.beginPath(); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8 - (i > 6 ? r * 0.25 : 0), r * (0.35 + R() * 0.3), 0, TAU); c.fill();
    }
  }
  function palm(c, x, y, h) { // thốt nốt
    c.strokeStyle = '#6f5a45'; c.lineWidth = h * 0.05; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + h * 0.03, y - h * 0.5, x, y - h); c.stroke();
    for (var i = 0; i < 15; i++) {
      var a = -Math.PI * 1.15 + i / 14 * Math.PI * 1.3; c.fillStyle = i % 2 ? '#3f7a34' : '#5a9440';
      c.save(); c.translate(x, y - h); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.lineTo(h * 0.27, -h * 0.06); c.lineTo(h * 0.34, 0); c.lineTo(h * 0.27, h * 0.06); c.closePath(); c.fill(); c.restore();
    }
  }
  var SHIRTS = ['#d8232a', '#1f5fb8', '#f4f1e8', '#f2b632', '#2f8f46', '#f07fa0', '#15254a', '#e8762c', '#8fc7e8', '#6a3f8f', '#fff', '#444'];
  function person(c, x, y, s, R, seat) {
    c.fillStyle = SHIRTS[(R() * SHIRTS.length) | 0];
    c.beginPath(); c.moveTo(x - s * 0.42, y); c.quadraticCurveTo(x - s * 0.5, y - s * 1.0, x, y - s * 1.05); c.quadraticCurveTo(x + s * 0.5, y - s * 1.0, x + s * 0.42, y); c.closePath(); c.fill();
    if (seat) { c.fillStyle = '#26324a'; c.fillRect(x - s * 0.4, y - s * 0.1, s * 0.8, s * 0.45); }
    var sk = ['#b87a50', '#a4683f', '#c98e62'][(R() * 3) | 0];
    c.fillStyle = sk; c.beginPath(); c.arc(x, y - s * 1.32, s * 0.33, 0, TAU); c.fill();
    var h = R();
    if (h < 0.55) { c.fillStyle = '#1d1512'; c.beginPath(); c.arc(x, y - s * 1.4, s * 0.34, Math.PI, TAU); c.fill(); }
    else if (h < 0.65) { c.fillStyle = '#ead9a8'; c.beginPath(); c.moveTo(x - s * 0.62, y - s * 1.36); c.lineTo(x, y - s * 1.95); c.lineTo(x + s * 0.62, y - s * 1.36); c.closePath(); c.fill(); }
    else { c.fillStyle = SHIRTS[(R() * SHIRTS.length) | 0]; c.beginPath(); c.arc(x, y - s * 1.42, s * 0.36, Math.PI, TAU); c.fill(); c.fillRect(x, y - s * 1.46, s * 0.55, s * 0.1); }
    if (R() < 0.13) { c.strokeStyle = sk; c.lineWidth = s * 0.17; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + s * 0.35, y - s * 0.8); c.lineTo(x + s * 0.62, y - s * 1.75); c.stroke(); }
  }
  function crowd(c, W, y, s, rows, R, seatFront) {
    for (var r = 0; r < rows; r++) {
      var yy = y - (rows - 1 - r) * s * 0.8, n = Math.round(W / (s * 0.86));
      for (var i = 0; i < n; i++) (function () {
        var x = (i + (r % 2) * 0.5 + R() * 0.3) * W / n, dy = R() * s * 0.25, sd = (R() * 1e8 | 0) + 7;
        wrap(c, W, x, s * 2, function () { person(c, 0, yy - dy, s, rng(sd), seatFront && r === rows - 1); });
      })();
    }
  }
  function sail(c, x, y, h, col, sh) { // cờ phướn đứng
    c.strokeStyle = '#d9d9d4'; c.lineWidth = Math.max(1.5, h * 0.018); c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.stroke();
    c.fillStyle = col; c.beginPath(); c.moveTo(x, y - h); c.bezierCurveTo(x + h * 0.2, y - h * 0.9, x + h * 0.1, y - h * 0.6, x + h * 0.17, y - h * 0.32); c.quadraticCurveTo(x + h * 0.08, y - h * 0.28, x, y - h * 0.3); c.closePath(); c.fill();
    c.fillStyle = sh; c.beginPath(); c.moveTo(x, y - h); c.bezierCurveTo(x + h * 0.07, y - h * 0.8, x + h * 0.03, y - h * 0.5, x + h * 0.06, y - h * 0.3); c.lineTo(x, y - h * 0.3); c.closePath(); c.fill();
  }
  function umbrella(c, x, y, r, a, b) {
    c.strokeStyle = '#ddd'; c.lineWidth = r * 0.06; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - r * 1.5); c.stroke();
    var top = y - r * 1.95, bot = y - r * 1.25;
    for (var i = 0; i < 6; i++) { c.fillStyle = i % 2 ? a : b; c.beginPath(); c.moveTo(x, top); c.quadraticCurveTo(x - r + i * r / 3 + (i < 3 ? -r * 0.05 : 0), top + r * 0.2, x - r + i * r / 3, bot); c.quadraticCurveTo(x - r + (i + 0.5) * r / 3, bot + r * 0.12, x - r + (i + 1) * r / 3, bot); c.quadraticCurveTo(x - r + (i + 1) * r / 3 + (i >= 3 ? r * 0.05 : 0), top + r * 0.2, x, top); c.fill(); }
  }
  function bunting(c, W, y, sag, R) {
    var spans = 3, cols = ['#1e63c8', '#f2c230', '#d8232a', '#ffffff', '#ee7a24'];
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1.5;
    for (var s = 0; s < spans; s++) {
      var x0 = s * W / spans, x1 = (s + 1) * W / spans; c.beginPath(); c.moveTo(x0, y); c.quadraticCurveTo((x0 + x1) / 2, y + sag * 2, x1, y); c.stroke();
      for (var i = 1; i < 11; i++) {
        var t = i / 11, x = x0 + (x1 - x0) * t, yy = y + 4 * t * (1 - t) * sag, w = W / 95, h = w * 0.75;
        for (var k = 0; k < 5; k++) { c.fillStyle = cols[k]; c.fillRect(x - w / 2 + k * w / 5, yy, w / 5 + 0.4, h); }
      }
    }
  }
  function pagoda(c, x, y, s) { // chùa Khmer: mái nhiều tầng, tháp nhọn
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = '#d8c79c'; c.fillRect(-150, -16, 300, 16); c.fillStyle = '#efe2bf'; c.fillRect(-132, -92, 264, 76);
    for (var i = 0; i < 11; i++) { c.fillStyle = '#fff8e2'; c.fillRect(-130 + i * 25, -92, 8, 76); if (i < 10) { c.fillStyle = '#8a5a34'; c.beginPath(); c.moveTo(-117 + i * 25, -20); c.lineTo(-117 + i * 25, -62); c.lineTo(-111 + i * 25, -72); c.lineTo(-105 + i * 25, -62); c.lineTo(-105 + i * 25, -20); c.fill(); } }
    function roof(w, yy, h, col, edge) {
      c.fillStyle = col; c.beginPath(); c.moveTo(-w, yy); c.quadraticCurveTo(-w * 0.72, yy - h * 0.35, -w * 0.62, yy - h); c.lineTo(w * 0.62, yy - h); c.quadraticCurveTo(w * 0.72, yy - h * 0.35, w, yy); c.closePath(); c.fill();
      c.strokeStyle = edge; c.lineWidth = 4; c.beginPath(); c.moveTo(-w, yy); c.lineTo(w, yy); c.stroke();
      c.lineWidth = 3; [-1, 1].forEach(function (d) { c.beginPath(); c.moveTo(d * w, yy); c.quadraticCurveTo(d * (w + 10), yy - 4, d * (w + 9), yy - 17); c.stroke(); });
    }
    roof(165, -90, 34, '#c0563a', '#f2c752'); roof(118, -122, 30, '#cf6a48', '#f2c752'); roof(76, -150, 27, '#c0563a', '#f2c752');
    c.fillStyle = '#e8b63c'; c.beginPath(); c.moveTo(0, -222); c.lineTo(48, -150); c.lineTo(-48, -150); c.closePath(); c.fill();
    c.fillStyle = '#b5452e'; c.beginPath(); c.moveTo(0, -208); c.lineTo(36, -153); c.lineTo(-36, -153); c.closePath(); c.fill();
    c.fillStyle = '#e8b63c'; for (i = 0; i < 5; i++) c.fillRect(-13 + i * 2, -216 - i * 11, 26 - i * 4, 9);
    c.beginPath(); c.moveTo(-4, -266); c.lineTo(0, -330); c.lineTo(4, -266); c.fill();
    c.restore();
  }
  function stupa(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = '#c98f1e'; c.fillRect(-34, -12, 68, 12); c.fillStyle = '#e8b63c'; c.fillRect(-28, -24, 56, 12);
    c.beginPath(); c.moveTo(-24, -24); c.bezierCurveTo(-24, -60, -8, -62, -6, -84); c.lineTo(0, -132); c.lineTo(6, -84); c.bezierCurveTo(8, -62, 24, -60, 24, -24); c.fill();
    c.fillStyle = 'rgba(255,245,190,.6)'; c.beginPath(); c.moveTo(-14, -26); c.bezierCurveTo(-13, -56, -4, -60, -3, -82); c.lineTo(-6, -26); c.fill(); c.restore();
  }

  // Trả về các lớp nền có tốc độ trôi khác nhau. hz = đường chân sân (phần trăm chiều cao).
  function scene(n, w, h, dpr) {
    var R = rng(101 + n * 97), hz = 0.42, H = h * dpr, HZ = H * hz, u = H / 400;
    var W = Math.max(w * dpr, H * 2.6), L = [];
    // trời + xa
    var a = mk(W, HZ + 4 * u), c = a.getContext('2d'), g = c.createLinearGradient(0, 0, 0, HZ), i, x;
    var sky = [['#9fd4ee', '#e9f5ee'], ['#7cc3ea', '#dff0e6'], ['#f7b45c', '#ffe9bd']][n];
    g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]); c.fillStyle = g; c.fillRect(0, 0, W, HZ + 4 * u);
    if (n === 2) { c.fillStyle = 'rgba(255,247,214,.9)'; c.beginPath(); c.arc(W * 0.78, 38 * u, 20 * u, 0, TAU); c.fill(); }
    // núi Thất Sơn
    c.fillStyle = ['#8fb8a8', '#7fae9d', '#c98f63'][n];
    c.beginPath(); c.moveTo(0, HZ);
    for (i = 0; i <= 60; i++) { x = i / 60; c.lineTo(x * W, HZ - (62 + 26 * Math.sin(x * TAU * 2 + n) + 13 * Math.sin(x * TAU * 5 + 1) + 5 * Math.sin(x * TAU * 11)) * u); }
    c.lineTo(W, HZ); c.fill();
    L.push({ img: a, y: 0, v: 0.06 });
    // hàng cây (và chùa)
    a = mk(W, HZ); c = a.getContext('2d');
    var greens = [['#3f7a34', '#5a9440', '#2f6329', '#79ab4e'], ['#25592a', '#34702f', '#1c4722', '#4b8a3a'], ['#4d6b2c', '#6d8434', '#3a5524', '#94983f']][n];
    var cnt = n === 1 ? 34 : 24;
    for (i = 0; i < cnt; i++) (function () { var X = i / cnt * W, r = (n === 1 ? 26 + R() * 16 : 16 + R() * 14) * u, s = R() * 1e8 | 0 || 3; wrap(c, W, X, r * 2, function () { tree(c, 0, HZ - r * (n === 1 ? 1.2 : 0.9) - 14 * u, r, rng(s), greens); }); })();
    c.fillStyle = greens[2]; c.fillRect(0, HZ - 30 * u, W, 30 * u);
    if (n === 0) { palm(c, W * 0.18, HZ - 10 * u, 95 * u); palm(c, W * 0.23, HZ - 10 * u, 74 * u); palm(c, W * 0.71, HZ - 10 * u, 88 * u); }
    if (n === 2) { palm(c, W * 0.12, HZ - 8 * u, 92 * u); palm(c, W * 0.86, HZ - 8 * u, 100 * u); pagoda(c, W * 0.4, HZ - 22 * u, 0.4 * u); stupa(c, W * 0.4 - 92 * u, HZ - 20 * u, 0.5 * u); }
    L.push({ img: a, y: 0, v: 0.2 });
    // khán giả
    var ch = 86 * u; a = mk(W, ch); c = a.getContext('2d');
    if (n === 1) { for (i = 0; i < 7; i++) umbrella(c, (i + 0.5) / 7 * W + R() * 20 * u, ch - 30 * u, (15 + R() * 6) * u, i % 3 ? '#d8232a' : '#f2b632', '#fbeee6'); }
    crowd(c, W, ch - (n === 0 ? 15 : 8) * u, 10.5 * u, n === 1 ? 5 : 4, R, true);
    if (n === 0) { // bờ kè đá
      c.fillStyle = '#8d8571'; c.fillRect(0, ch - 13 * u, W, 13 * u);
      for (i = 0; i < 90; i++) { c.fillStyle = ['#a39b86', '#7b735f', '#b3ab95'][i % 3]; c.fillRect(i / 90 * W + 1, ch - 12 * u + (i % 2) * 6 * u, W / 90 - 2, 5 * u); }
      bunting(c, W, 5 * u, 11 * u, R);
    }
    if (n === 1) for (i = 0; i < 9; i++) sail(c, (i + 0.4) / 9 * W, ch - 1, 82 * u, '#1e9ed8', '#1579ae');
    if (n === 0) for (i = 0; i < 4; i++) sail(c, (i + 0.55) / 4 * W, ch, 72 * u, i % 2 ? '#2f9f5a' : '#d8232a', 'rgba(0,0,0,.18)');
    if (n === 2) {
      bunting(c, W, 6 * u, 9 * u, R);
      for (i = 0; i < 8; i++) sail(c, (i + 0.5) / 8 * W, ch, 76 * u, ['#d8232a', '#f2b632', '#1e9ed8'][i % 3], 'rgba(0,0,0,.15)');
      [0.3, 0.8].forEach(function (k) { c.fillStyle = '#b01822'; c.fillRect(W * k, ch - 21 * u, 190 * u, 19 * u); c.strokeStyle = '#f2c752'; c.lineWidth = 2 * u; c.strokeRect(W * k, ch - 21 * u, 190 * u, 19 * u); c.fillStyle = '#ffe9a8'; c.font = '700 ' + 11.5 * u + 'px "Be Vietnam Pro",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('HỘI ĐUA BÒ BẢY NÚI', W * k + 95 * u, ch - 11 * u); });
    }
    L.push({ img: a, y: (HZ - ch + 6 * u) / dpr, v: 0.62, crowd: 1 });
    // mặt sân
    var gh = H - HZ; a = mk(W, gh); c = a.getContext('2d');
    var mud = [['#b9b6a8', '#8f7f6a', '#6a5039'], ['#b39a72', '#8e6e47', '#6d4f30'], ['#c19263', '#93653c', '#6a4426']][n];
    g = c.createLinearGradient(0, 0, 0, gh); g.addColorStop(0, mud[0]); g.addColorStop(0.5, mud[1]); g.addColorStop(1, mud[2]); c.fillStyle = g; c.fillRect(0, 0, W, gh);
    var glint = ['rgba(214,232,240,', 'rgba(236,232,206,', 'rgba(255,226,166,'][n];
    for (i = 0; i < 230; i++) (function () {
      var y = Math.pow(R(), 1.3) * gh, k = 0.35 + y / gh, rx = (14 + R() * 46) * u * k, ry = (0.8 + R() * 2.2) * u * k, op = 0.14 + R() * 0.36, dark = R() < 0.4;
      wrap(c, W, R() * W, rx, function () { c.fillStyle = dark ? 'rgba(50,30,16,' + op * 0.7 + ')' : glint + op + ')'; c.beginPath(); c.ellipse(0, y, rx, ry, 0, 0, TAU); c.fill(); });
    })();
    c.fillStyle = n === 1 ? '#7fa044' : '#6d8f3d'; c.fillRect(0, 0, W, 5 * u);
    for (i = 0; i < W / (3 * u); i++) { c.fillStyle = i % 2 ? '#5b8433' : '#8fb052'; c.fillRect(i * 3 * u, (1 + R() * 3) * u, 1.6 * u, (3 + R() * 6) * u); }
    L.push({ img: a, y: HZ / dpr, v: 1 });
    // cỏ tiền cảnh
    var fh = 26 * u; a = mk(W, fh); c = a.getContext('2d'); c.fillStyle = '#3f6a26'; c.fillRect(0, fh * 0.62, W, fh);
    for (i = 0; i < W / (2.6 * u); i++) (function () { var hh = (8 + R() * 16) * u, d = (R() - 0.5) * 9 * u, k = i; wrap(c, W, i * 2.6 * u, 12 * u, function () { c.fillStyle = ['#4f8a2e', '#3c7024', '#74a83e'][k % 3]; c.beginPath(); c.moveTo(-1.6 * u, fh); c.quadraticCurveTo(0, fh - hh * 0.6, d, fh - hh); c.quadraticCurveTo(1.8 * u, fh - hh * 0.5, 2 * u, fh); c.fill(); }); })();
    L.push({ img: a, y: h - fh / dpr, v: 1.45, front: 1 });
    return { layers: L, hz: hz, dpr: dpr };
  }
  function drawScene(c, sc, scroll, w, h, time, front) {
    sc.layers.forEach(function (l) {
      if (!!l.front !== !!front) return;
      var iw = l.img.width / sc.dpr, ih = l.img.height / sc.dpr, x = -((scroll * l.v) % iw), dy = l.crowd ? Math.abs(Math.sin(time * 6)) * -1.8 : 0;
      for (; x < w; x += iw) c.drawImage(l.img, x, l.y + dy, iw + 0.5, ih);
    });
  }

  // Khung hình chạy vẽ sẵn, để lúc đua chỉ cần dán ảnh
  var FR = 14, BX = 250, BY = 240, BW = 430, BH = 258;
  function sprites(i, scale, fallen) {
    var out = [];
    for (var f = 0; f < FR; f++) { var a = mk(BW * scale, BH * scale), c = a.getContext('2d'); c.scale(scale, scale); c.translate(BX, BY); team(c, i, f / FR * TAU, { fallen: fallen }); out.push(a); }
    return out;
  }
  function drawSprite(c, fr, x, y, k, phase) {
    var f = fr[((Math.floor(phase / TAU * FR) % FR) + FR) % FR];
    c.drawImage(f, x - BX * k, y - BY * k, BW * k, BH * k);
  }
  // Người điều khiển vẽ riêng, gốc (0,0) ở ngang hông
  function man(i, scale) {
    var a = mk(170 * scale, 200 * scale), c = a.getContext('2d'); c.scale(scale, scale); c.translate(85 + 183, 130 + 55); driver(c, 1, TEAMS[i], false, 'man'); return a;
  }
  function drawMan(c, img, x, y, k, rot) { c.save(); c.translate(x, y); c.rotate(rot); c.drawImage(img, -85 * k, -130 * k, 170 * k, 200 * k); c.restore(); }
  window.Art = { TEAMS: TEAMS, plate: plate, shortName: shortName, shortNames: shortNames, team: team, fire: fire, mud: mud, chest: chest, rider: rider, cup: cup, wreath: wreath, scene: scene, drawScene: drawScene, sprites: sprites, drawSprite: drawSprite, man: man, drawMan: drawMan };
})();
