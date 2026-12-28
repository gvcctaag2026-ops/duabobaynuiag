/* Tài khoản học sinh: tiền, bò đã mua, câu đã được thưởng.
   Máy chủ đã nối thì lưu trong Google Sheet. Chưa nối hoặc còn bản cũ thì lưu ngay trên máy này. */
(function () {
  'use strict';
  var B = window.Bank, A = window.Art, load, save, a = null, ver = null, num = 0, sending = null;

  // Gửi lên máy chủ. Máy chủ bận hoặc mạng chập chờn thì tự gửi lại. Gửi trùng vẫn an toàn vì máy chủ chỉ tính một lần.
  var WAIT = [1500, 3000, 5000, 8000];
  function post(o, k) {
    k = k || 0;
    return fetch(window.API_URL, { method: 'POST', body: JSON.stringify(o) }).then(function (r) { return r.json(); }).then(function (d) {
      if (d.ok) return d;
      var e = new Error(d.error || 'Có lỗi ở máy chủ.'); e.busy = !!d.busy || /khóa|khoá|\block\b|quá nhiều lần gọi|too many/i.test(e.message);
      if (e.busy) e.message = 'Máy chủ đang bận. Bạn thử lại sau ít giây nhé.'; else e.said = true; e.relog = !!d.relog; throw e;
    }).catch(function (e) {
      if (e.said || k >= WAIT.length || navigator.onLine === false) { if (e.busy) e.said = !o.code; throw e; }
      return new Promise(function (ok) { setTimeout(ok, WAIT[k] * (0.6 + Math.random() * 0.8)); }).then(function () { return post(o, k + 1); });
    });
  }
  // 'srv' = máy chủ có tài khoản, 'local' = chưa có, 'off' = mất mạng
  function server() {
    if (!window.API_URL) return Promise.resolve('local');
    if (ver) return Promise.resolve(ver);
    return fetch(window.API_URL + '?a=ver').then(function (r) { return r.json(); }).then(function (d) { num = d && d.ver || 0; return (ver = d && d.ver >= 2 ? 'srv' : 'local'); }).catch(function () { return 'off'; });
  }
  function keyOf(m) { return m.name.normalize('NFC').toLowerCase() + '|' + m.cls; }
  function store() { save('acc:' + a.key, a); }
  function fill(m, d, local) {
    var old = load('acc:' + keyOf(m), null);
    a = { key: keyOf(m), name: m.name, cls: m.cls, local: !!local, token: d.token || '', money: d.money || 0, earned: d.earned || 0, owned: d.owned || [], paid: d.paid || [], wait: old && !!old.local === !!local && old.wait || [] };
    store(); return a;
  }
  function find(m) { return post({ a: 'accFind', name: m.name, cls: m.cls }); }
  function open(m, pin) { return post({ a: 'accOpen', name: m.name, cls: m.cls, pin: pin }).then(function (d) { fill(m, d); return flush().then(function () { return a; }, function () { return a; }); }); }
  function openLocal(m) { var o = load('acc:' + keyOf(m), null); return o && o.local ? (a = o) : fill(m, {}, true); }
  function restore(m) { var o = load('acc:' + keyOf(m), null); return (a = o && (o.local || o.token) ? o : null); }

  function has(id) { return a.paid.indexOf(id) >= 0 || a.wait.some(function (x) { return x.id === id; }); }
  function money() { return a.money + a.wait.reduce(function (s, x) { return s + B.PAY[x.lv]; }, 0); }
  // Ghi nhận một câu đúng. Trả về số tiền được cộng, 0 nếu câu đã trả tiền rồi.
  function earn(q) {
    var id = B.id(q); if (has(id)) return 0;
    if (a.local) { a.paid.push(id); a.money += B.PAY[q.r]; a.earned += B.PAY[q.r]; } else a.wait.push({ id: id, lv: q.r });
    store(); return B.PAY[q.r];
  }
  // Thưởng trong cuộc đua: mỗi ngày có 15 suất 10$. Mỗi suất là một mã theo ngày nên gửi lại hay đổi máy cũng chỉ tính một lần.
  var DAILY = 15;
  function bonus(money) {
    var d = new Date(), day = Math.floor((d - d.getTimezoneOffset() * 60000) / 864e5), got = 0;
    for (var i = 0; i < DAILY && got < money; i++) { var id = 'bo' + day + (i < 10 ? '0' : '') + i; if (has(id)) continue; if (a.local) { a.paid.push(id); a.money += 10; a.earned += 10; } else a.wait.push({ id: id, lv: 1 }); got += 10; }
    if (got) store(); return got;
  }
  function sync(d, sent) {
    a.money = d.money; a.earned = d.earned; a.owned = d.owned; a.paid = d.paid;
    if (sent) a.wait = a.wait.filter(function (x) { return !sent[x.id]; }); store();
  }
  // Gửi tiền đang chờ. Gửi lại nhiều lần vẫn an toàn vì máy chủ chỉ trả tiền một lần cho mỗi câu.
  function flush() {
    if (!a || a.local || !a.wait.length) return Promise.resolve();
    if (sending) return sending;
    var me = a, batch = a.wait.slice(0, 200), ids = {}; batch.forEach(function (x) { ids[x.id] = 1; });
    sending = post({ a: 'accEarn', name: a.name, cls: a.cls, token: a.token, items: batch }).then(function (d) { sending = null; if (a === me) sync(d, ids); }, function (e) { sending = null; throw e; });
    return sending;
  }
  function buy(i) {
    var t = A.TEAMS[i], me = a;
    if (a.owned.indexOf(t.name) >= 0) return Promise.resolve();
    if (money() < t.price) return Promise.reject(Object.assign(new Error('Bạn còn thiếu ' + (t.price - money()) + '$.'), { said: true }));
    if (a.local) { a.money -= t.price; a.owned.push(t.name); store(); return Promise.resolve(); }
    return flush().then(function () { return post({ a: 'accBuy', name: me.name, cls: me.cls, token: me.token, team: t.name }); }).then(function (d) { if (a === me) sync(d); });
  }
  window.Acc = {
    post: post,    init: function (l, s) { load = l; save = s; }, server: server, find: find, open: open, openLocal: openLocal, restore: restore,
    has: has, bonus: bonus, DAILY: DAILY * 10, money: money, earn: earn, flush: flush, buy: buy, owns: function (i) { return !!a && a.owned.indexOf(A.TEAMS[i].name) >= 0; }, get cur() { return a; }, get num() { return num; }
  };
})();
