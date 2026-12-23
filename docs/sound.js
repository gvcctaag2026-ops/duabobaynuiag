/* Âm thanh: tiếng hiệu tổng hợp trực tiếp. Lời hô là file thu sẵn trong cheer/ nên máy nào cũng nghe được;
   giọng đọc có sẵn trong máy chỉ dùng khi chưa tải được file. */
(function () {
  'use strict';
  var ac = null, noise = null, mute = false, bed = null, voice = null, primed = false, lastSaid = {}, raw = {}, clip = {}, said = null, quiet = 0;
  // iPhone: vẫn phát tiếng khi máy đang gạt nút im lặng
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { }
  function wake() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); var d = noise.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch (e) { } }
    if (ac && ac.state !== 'running') { var p = ac.resume(); if (p && p.catch) p.catch(function () { }); }
    decode();
    // iPhone chỉ cho đọc sau khi người chơi đã chạm màn hình
    if (!primed && window.speechSynthesis) { primed = true; try { var u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) { } }
  }
  function tone(f, t, d, type, v, f2) { if (!ac || mute) return; var o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t; o.type = type || 'sine'; o.frequency.setValueAtTime(f, s); if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + d); g.gain.setValueAtTime(v || 0.15, s); g.gain.exponentialRampToValueAtTime(0.001, s + d); o.connect(g).connect(ac.destination); o.start(s); o.stop(s + d); }
  function hiss(t, d, f, v, swell) { if (!ac || mute) return; var b = ac.createBufferSource(), g = ac.createGain(), q = ac.createBiquadFilter(), s = ac.currentTime + t; b.buffer = noise; b.loop = true; q.type = 'bandpass'; q.frequency.value = f; q.Q.value = 0.7; g.gain.setValueAtTime(swell ? 0.001 : v, s); if (swell) g.gain.linearRampToValueAtTime(v, s + d * 0.3); g.gain.exponentialRampToValueAtTime(0.001, s + d); b.connect(q).connect(g).connect(ac.destination); b.start(s); b.stop(s + d); }
  var S = {
    hoof: function () { tone(95, 0, 0.09, 'sine', 0.13, 45); hiss(0, 0.05, 900, 0.025); },
    ok: function () { tone(660, 0, 0.13, 'triangle', 0.2); tone(990, 0.1, 0.25, 'triangle', 0.2); hiss(0, 0.9, 1300, 0.05, true); },
    no: function () { tone(220, 0, 0.28, 'sawtooth', 0.07, 120); },
    fall: function () { tone(300, 0, 0.4, 'triangle', 0.14, 70); hiss(0.35, 0.5, 500, 0.3); hiss(0.4, 1.4, 700, 0.1, true); },
    coin: function () { tone(1046, 0, 0.09, 'square', 0.05); tone(1568, 0.08, 0.28, 'square', 0.05); },
    boost: function () { tone(180, 0, 0.6, 'sawtooth', 0.07, 900); hiss(0, 0.7, 1800, 0.08, true); },
    beat: function (hi) { tone(hi ? 170 : 120, 0, 0.3, 'sine', 0.4, 55); hiss(0, 0.06, 400, 0.12); },
    drum: function () { [0, 0.17, 0.34].forEach(function (t, i) { tone(i === 2 ? 120 : 160, t, 0.22, 'sine', 0.2, 55); hiss(t, 0.04, 500, 0.05); }); },
    cheer: function () { hiss(0, 3.2, 1200, 0.16, true); hiss(0.3, 2.8, 2300, 0.07, true); },
    win: function () { [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { tone(f, i * 0.15, 0.35, 'triangle', 0.2); }); S.cheer(); }
  };
  // Tiếng khán giả nền: v từ 0 đến 1
  function crowd(v) {
    if (!ac) return;
    if (!bed) { var b = ac.createBufferSource(), q = ac.createBiquadFilter(); bed = ac.createGain(); b.buffer = noise; b.loop = true; q.type = 'bandpass'; q.frequency.value = 850; q.Q.value = 0.6; bed.gain.value = 0.0001; b.connect(q).connect(bed).connect(ac.destination); b.start(); }
    bed.gain.setTargetAtTime(mute ? 0 : v * (ac.currentTime < quiet ? 0.02 : 0.06), ac.currentTime, 0.35);
  }

  var SAY = {
    run: ['Come on! Move faster!', 'Go! Go! Go!', 'Faster! Faster!', 'Keep going!', 'Pick up the pace!'],
    pass: ['Move ahead!', 'Pass them! Pass them!', 'Take the lead!'],
    slow: ["Come on! Don't give up!", 'Keep moving!', "Don't lose the lead!"],
    fall: ['What a shame!', 'Get back on track!', "Don't give up now!", 'Get back in the race!'],
    near: ["Give it all you've got!", "You're almost at the finish line!"],
    here: ['Here they come!'], race: ['What an exciting race!'], champ: ['Congratulations to the winning team!']
  };
  function file(s) { return 'cheer/' + s.toLowerCase().replace(/'/g, '').replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '') + '.mp3'; }
  // Tải trước mọi lời hô, giải mã khi người chơi đã chạm màn hình
  Object.keys(SAY).forEach(function (k) {
    SAY[k].forEach(function (s) { fetch(file(s)).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { raw[s] = b; decode(); }).catch(function () { }); });
  });
  function decode() {
    if (!ac) return;
    Object.keys(raw).forEach(function (s) { var b = raw[s]; delete raw[s]; ac.decodeAudioData(b, function (x) { clip[s] = x; }, function () { }); });
  }
  function hush() { if (said) { try { said.stop(); } catch (e) { } said = null; } if (window.speechSynthesis) speechSynthesis.cancel(); }
  function play(s) {
    if (!ac || ac.state !== 'running' || !clip[s]) return false;
    hush(); var b = ac.createBufferSource(); b.buffer = clip[s]; b.connect(ac.destination); b.start(); said = b;
    quiet = ac.currentTime + clip[s].duration; // hạ tiếng khán giả trong lúc hô để nghe rõ lời
    return true;
  }
  function pickVoice() {
    var l = window.speechSynthesis ? speechSynthesis.getVoices().filter(function (v) { return /^en[-_]/i.test(v.lang); }) : [];
    voice = l.filter(function (v) { return /US|GB/i.test(v.lang) && v.localService; })[0] || l[0] || null;
  }
  if (window.speechSynthesis) { pickVoice(); try { speechSynthesis.addEventListener('voiceschanged', pickVoice); } catch (e) { speechSynthesis.onvoiceschanged = pickVoice; } }
  // Trả về câu hô để hiện chữ. Không lặp lại câu vừa hô cùng loại.
  function shout(kind) {
    var l = SAY[kind], c = l.length > 1 ? l.filter(function (x) { return x !== lastSaid[kind]; }) : l, s = c[Math.random() * c.length | 0]; lastSaid[kind] = s;
    if (!mute && !play(s) && window.speechSynthesis) {
      try { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(s); u.lang = 'en-US'; if (!voice) pickVoice(); if (voice) { u.voice = voice; u.lang = voice.lang; } u.rate = 1.12; u.pitch = 1.25; u.volume = 1; window.__utter = u; speechSynthesis.speak(u); } catch (e) { }
    }
    return s;
  }
  window.Sound = { S: S, wake: wake, crowd: crowd, shout: shout, SAY: SAY, get mute() { return mute; }, set mute(v) { mute = !!v; if (mute) hush(); if (bed && mute) bed.gain.setTargetAtTime(0, ac.currentTime, 0.05); } };
})();
