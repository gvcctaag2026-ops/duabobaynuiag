/* Lưu game vào máy để chơi khi mất mạng. Đổi số phiên bản mỗi lần cập nhật game. */
var V = 'duabo-17';
var F = ['./', 'index.html', 'style.css', 'config.js', 'questions.js', 'practice.js', 'bank.js', 'art.js', 'sound.js', 'account.js', 'game.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
  'vendor/paytone-one-vietnamese-400-normal.woff2', 'vendor/paytone-one-latin-400-normal.woff2', 'vendor/be-vietnam-pro-vietnamese-500-normal.woff2', 'vendor/be-vietnam-pro-latin-500-normal.woff2', 'vendor/be-vietnam-pro-vietnamese-700-normal.woff2', 'vendor/be-vietnam-pro-latin-700-normal.woff2',
  'cheer/come-on-dont-give-up.mp3', 'cheer/come-on-move-faster.mp3', 'cheer/congratulations-to-the-winning-team.mp3', 'cheer/dont-give-up-now.mp3', 'cheer/dont-lose-the-lead.mp3', 'cheer/faster-faster.mp3', 'cheer/get-back-in-the-race.mp3', 'cheer/get-back-on-track.mp3', 'cheer/give-it-all-youve-got.mp3', 'cheer/go-go-go.mp3', 'cheer/here-they-come.mp3', 'cheer/keep-going.mp3', 'cheer/keep-moving.mp3', 'cheer/move-ahead.mp3', 'cheer/pass-them-pass-them.mp3', 'cheer/pick-up-the-pace.mp3', 'cheer/take-the-lead.mp3', 'cheer/what-a-shame.mp3', 'cheer/what-an-exciting-race.mp3', 'cheer/youre-almost-at-the-finish-line.mp3'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(V).then(function (c) { return c.addAll(F.map(function (f) { return new Request(f, { cache: 'reload' }); })); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x.indexOf('duabo-') === 0 && x !== V; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); })); });
// Có mạng thì lấy bản mới, mất mạng thì dùng bản đã lưu
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(function (r) { if (r.ok && !/admin|\.xlsx|\/img\//.test(u.pathname)) { var c = r.clone(); caches.open(V).then(function (k) { k.put(u.origin + u.pathname, c); }); } return r; }).catch(function () { return caches.match(e.request, { ignoreSearch: true }).then(function (r) { return r || Response.error(); }); }));
});
