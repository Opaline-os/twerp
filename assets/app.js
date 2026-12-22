'use strict';
var $ = function (i) { return document.getElementById(i); }, B = document.body;
var DEF = { url: '', token: '', dash: '', hue: 45, bright: 0.8, gain: 8, h24: false, unit: 'auto', nightOn: true, nightFrom: 22, nightTo: 6, antics: 'normal', follow: true, captions: true, voice: 'fast', patience: 500, wake: 'normal', names: true, far: 0, who: 'en_US-ryan-medium', pitch: 1, got: {}, jf: '', jfkey: '', place: '', lat: null, lon: null };
var N = window.Native || null, cfg = Object.assign({}, DEF, JSON.parse(N ? N.getConfig() : localStorage.cfg || '{}'));
if (!cfg.far) { cfg.far = 1; if (+cfg.gain <= 8) cfg.gain = 16; } // 1.4 listens for quieter, more distant voices
function save() { var j = JSON.stringify(cfg); if (N) N.setConfig(j); else localStorage.cfg = j; }
function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
function btn(cls, text, fn) { var b = el('button', cls, text); b.onclick = fn; return b; }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

/* ---------- pictures for weather and the menu ---------- */
var CL = '<path fill="#c9d3e2" d="M17 38h26a9 9 0 0 0 1-18 14 14 0 0 0-27-2 10 10 0 0 0 0 20z"/>', SUN = '<circle cx="30" cy="30" r="11" fill="#ffc61a"/><g stroke="#ffc61a" stroke-width="4" stroke-linecap="round"><path d="M30 7v4M30 49v4M7 30h4M49 30h4M14 14l3 3M43 43l3 3M46 14l-3 3M17 43l-3 3"/></g>', MOON = '<path fill="#e8dfb8" d="M40 38A18 18 0 0 1 24 12a19 19 0 1 0 25 25 18 18 0 0 1-9 1z"/>';
function svg(x) { return '<svg viewBox="0 0 60 60" aria-hidden="true">' + x + '</svg>'; }
function small(x) { return '<g transform="translate(20 -4) scale(.62)">' + x + '</g>'; }
function drops(c, n) { var o = ''; for (var i = 0; i < n; i++) o += '<path stroke="' + c + '" stroke-width="3.6" stroke-linecap="round" d="M' + (20 + i * 10) + ' 44l-3 8"/>'; return o; }
function sky(code, day) {
  if (code <= 1) return [day ? SUN : MOON, code ? 'Mostly clear' : 'Clear', '']; if (code === 2) return [small(day ? SUN : MOON) + '<g transform="translate(0 6)">' + CL + '</g>', 'Partly cloudy', ''];
  if (code === 3) return ['<g transform="translate(0 3)">' + CL + '</g>', 'Cloudy', '']; if (code <= 48) return [CL + '<path stroke="#8d97a8" stroke-width="4" stroke-linecap="round" d="M14 45h32M20 53h22"/>', 'Foggy', ''];
  if (code <= 57) return [CL + drops('#7fb4ff', 2), 'Drizzle', 'rain']; if (code <= 67 || (code >= 80 && code <= 82)) return [CL + drops('#5c9dff', 3), code === 66 || code === 67 ? 'Freezing rain' : 'Rain', 'rain'];
  if (code <= 77 || code === 85 || code === 86) return [CL + '<g fill="#fff"><circle cx="19" cy="46" r="2.8"/><circle cx="30" cy="51" r="2.8"/><circle cx="41" cy="46" r="2.8"/></g>', 'Snow', 'snow'];
  return [CL + '<path fill="#ffc61a" d="M31 37l-9 12h7l-3 10 11-14h-7l4-8z"/>', 'Thunderstorms', 'rain'];
}
function icon(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
var IC = {
  lights: icon('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.500A6 6 0 0 0 12 3z"/>'), timers: icon('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.500 2M9 2h6"/>'),
  weather: icon('<path d="M7 18h10a4 4 0 0 0 .4-8 6 6 0 0 0-11.600-.8A4.500 4.500 0 0 0 7 18z"/>'), dash: icon('<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2"/><rect x="13" y="11" width="8" height="10" rx="2"/><rect x="3" y="14" width="8" height="7" rx="2"/>'),
  sleep: icon('<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z"/>'), settings: icon('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.600"/><circle cx="8" cy="17" r="2.600"/>')
};

/* ---------- clock, burn-in protection, night ---------- */
var home = $('home'), tick = 0, nightHush = 0, manualNight = null, isNight = false;
function tri(n, m) { n = n % (2 * m); return n < m ? n : 2 * m - n; }
function time12(d) { var h = d.getHours(), m = ('0' + d.getMinutes()).slice(-2); return cfg.h24 ? [h + ':' + m, ''] : [(h % 12 || 12) + ':' + m, h < 12 ? 'AM' : 'PM']; }
function inNight(d) { var h = d.getHours(), a = +cfg.nightFrom, b = +cfg.nightTo; return cfg.nightOn && (a < b ? h >= a && h < b : h >= a || h < b); }
function everySecond() {
  var d = new Date(), t = time12(d); tick++;
  var html = t[0] + (t[1] ? '<small>' + t[1] + '</small>' : ''); if ($('time')._h !== html) { $('time').innerHTML = $('time')._h = html; }
  var ds = d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }); if ($('date').textContent !== ds) $('date').textContent = ds;
  // One pixel a second in each direction. 23 and 14 share no factor, so the path covers the whole patch before repeating.
  home.style.transform = 'translate(' + (tri(tick, 23) - 11) + 'px,' + (tri(tick, 14) - 6) + 'px)';
  var sched = inNight(d); if (manualNight && manualNight.sched !== sched) manualNight = null; // a manual choice lasts until the next scheduled change
  setNight(manualNight ? manualNight.on : sched); runTimers(d); if (!view && !pics) placeEyes();
}
function placeEyes() {
  if (view || pics) Eyes.place(0.15, pics ? 0.27 : 0.42, 0.40);
  else {
    var x = 0.5 + Math.sin(tick / 47) * 0.018, w = Math.sin(tick / 31) * 0.022, up = mode === 'ringing' || $('menu').classList.contains('on');
    // Make room for whatever is at the bottom of the screen.
    if (up) Eyes.place(x, 0.36 + w, 0.80); else if (B.classList.contains('talk')) Eyes.place(x, 0.44 + w, $('caption').offsetHeight > innerHeight * 0.17 ? 0.74 : 0.88); else Eyes.place(x, 0.53 + w, 1);
  }
  Eyes.sky(view || pics || !awake() || !wx ? '' : sky(wx.code, wx.day)[2]);
}
function setNight(on) {
  if (on === isNight && tick > 1 && !setNight.force) return; setNight.force = false; isNight = on; applyLight(); if (mode === 'idle') rest();
}
function awake() { return !isNight || Date.now() < nightHush; }
function applyLight() { var up = awake(); $('sleeper').hidden = up; ears(); B.classList.toggle('night', !up); if (N) N.setBrightness(up ? +cfg.bright : 0.02); Eyes.dim(up ? 1 : 0.55); }
function rouse(ms) { if (!isNight) return; nightHush = Date.now() + (ms || 25000); applyLight(); clearTimeout(rouse.t); rouse.t = setTimeout(function () { applyLight(); if (mode === 'idle') rest(); }, (ms || 25000) + 60); }
function rest() { Eyes.look(awake() ? 'neutral' : 'asleep'); Eyes.gaze(0, 0); }

/* ---------- idle antics ---------- */
var mode = 'idle', anticT = 0, seq = 0;
function play(steps) { var me = ++seq, at = 0; steps.forEach(function (s) { setTimeout(function () { if (seq === me && mode === 'idle' && awake()) s[1](); }, at); at += s[0]; }); setTimeout(function () { if (seq === me && mode === 'idle' && awake()) rest(); }, at); return at; }
function lk(l) { return function () { Eyes.look(l); }; } function gz(x, y) { return function () { Eyes.gaze(x, y); }; } function rnd() { return Math.random() * 1.6 - 0.8; }
function both(a, b) { return function () { a(); b(); }; }
var ANTICS = {
  glance: function () { return [[900 + Math.random() * 1500, gz(rnd(), rnd() * 0.6)]]; },
  twoGlances: function () { var x = rnd(); return [[700, gz(x, 0.1)], [1100, gz(-x, -0.1)]]; },
  clock: function () { return [[1300, gz(-0.8, -0.7)], [600, both(gz(0, 0), lk('annoyed'))], [900, lk('bored')]]; },
  wink: function () { return [[650, lk('wink')], [500, lk('smug')]]; },
  roll: function () { var o = [], i; for (i = 0; i <= 8; i++) o.push([95, both(lk('annoyed'), gz(-Math.cos(i / 8 * Math.PI) * 0.8, -Math.sin(i / 8 * Math.PI) * 0.9))]); return o.concat([[700, both(gz(0.2, 0.2), lk('bored'))]]); },
  yawn: function () { return [[900, lk('sleepy')], [500, function () { Eyes.look('asleep'); Eyes.bounce(-2); }], [500, lk('surprised')], [1000, lk('sleepy')], [300, function () { Eyes.blink(); }]]; },
  sus: function () { return [[1500, both(lk('suspicious'), gz(0.8, 0))], [1500, gz(-0.8, 0)], [700, gz(0, 0)]]; },
  giggle: function () { return [[260, both(lk('laugh'), function () { Eyes.bounce(3); })], [260, function () { Eyes.bounce(3); }], [260, function () { Eyes.bounce(3); }], [700, lk('happy')]]; },
  fly: function () { var o = [], x = rnd(), y = rnd(), i; for (i = 0; i < 16; i++) { x = Math.max(-0.9, Math.min(0.9, x + rnd() * 0.9)); y = Math.max(-0.8, Math.min(0.8, y + rnd() * 0.8)); o.push([190, both(lk('focus'), gz(x, y))]); } return o.concat([[350, function () { Eyes.gaze(0, 0); Eyes.look('surprised'); Eyes.blink(); }], [900, both(lk('smug'), gz(0.1, 0))]]); },
  jump: function () { return [[700, both(lk('scared'), function () { Eyes.shake(1); })], [900, both(lk('suspicious'), gz(0.7, -0.1))], [600, lk('neutral')]]; },
  think: function () { return [[1800, both(lk('thinking'), gz(0.5, -0.7))], [900, both(lk('excited'), gz(0, 0))]]; },
  bored: function () { return [[1900, both(lk('bored'), gz(0.3, 0.4))], [1400, gz(-0.4, 0.4)]]; },
  sneeze: function () { return [[500, both(lk('confused'), gz(0, -0.5))], [500, both(lk('sleepy'), gz(0, -0.8))], [180, function () { Eyes.look('laugh'); Eyes.bounce(7); Eyes.shake(1.2); }], [1100, both(lk('dizzy'), gz(0, 0))]]; },
  stare: function () { return [[2600, function () { Eyes.look('focus'); Eyes.gaze(0, 0); Eyes.noBlink(2600); }], [500, function () { Eyes.blink(); Eyes.look('happy'); }]]; },
  love: function () { return [[1500, lk('love')]]; }, dizzy: function () { return [[1700, lk('dizzy')], [600, lk('confused')]]; },
  weather: function () { return [[1200, gz(0.85, -0.7)], [1000, lk(wx && wx.temp <= (metric() ? 0 : 32) ? 'scared' : 'happy')]]; }
};
var CALM = ['glance', 'glance', 'glance', 'twoGlances', 'clock', 'weather', 'think'], NORMAL = CALM.concat(['wink', 'roll', 'yawn', 'sus', 'giggle', 'fly', 'bored', 'stare', 'jump', 'sneeze']), WILD = NORMAL.concat(['fly', 'jump', 'sneeze', 'dizzy', 'giggle', 'love', 'sus', 'roll']), lastAntic = '';
function antic(name) {
  clearTimeout(anticT); var d = 0;
  if (mode === 'idle' && awake() && !document.hidden) { if (!name) do name = pick(cfg.antics === 'calm' ? CALM : cfg.antics === 'wild' ? WILD : NORMAL); while (name === lastAntic && name !== 'glance'); lastAntic = name; if (!(view || pics) || CALM.indexOf(name) >= 0) d = play(ANTICS[name]()); }
  anticT = setTimeout(antic, d + (cfg.antics === 'wild' ? 900 + Math.random() * 2200 : cfg.antics === 'calm' ? 6000 + Math.random() * 9000 : 2400 + Math.random() * 5200));
}

/* ---------- captions and sound ---------- */
var capT = 0, ac = null;
function caption(text, you, ms) { var c = $('caption'); clearTimeout(capT); if (!text || (!cfg.captions && !ms)) { c.className = ''; B.classList.remove('talk'); placeEyes(); return; } c.textContent = text; c.className = 'on' + (you ? ' you' : ''); B.classList.add('talk'); placeEyes(); if (ms) capT = setTimeout(function () { caption(''); }, ms); }
function actx() { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; }
function beep(notes, vol) { try { var a = actx(), t = a.currentTime + 0.01; notes.forEach(function (n) { var o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = n[0]; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol || 0.16, t + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + n[1]); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + n[1] + 0.02); t += n[1] * 0.62; }); } catch (e) { console.log('sound: ' + e.message); } }

/* ---------- talking to Home Assistant ---------- */
var ha = new Hass(function (s, why) { if (s === 'on') { haReady(); } if (s === 'error') caption(why, false, 7000); if (view === 'settings') status(); }), haCfg = null, convo = null, convoAt = 0;
function haReady() { ha.send({ type: 'tts/engine/list' }).then(function (l) { engines = (l.providers || []).filter(function (p) { return !p.deprecated; }).map(function (p) { return p.engine_id; }); console.log('voices: ' + engines.join(', ')); }).catch(function () {}); ha.send({ type: 'get_config' }).then(function (c) { haCfg = c; loadWeather(); }).catch(function (e) { console.log('config: ' + e.message); }); }
var took = {}, turn = 0, live = null, handler = null, early = [], player = null, fetches = {}, fid = 0, micT = 0;
function unb64(s) { var b = atob(s), o = new Uint8Array(b.length), i; for (i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; }
// How sure he has to be. sure: "Hey Twerp" by itself. far, weak: a shout both listeners half agree on. loose: "Okay Twerp" or "Twerp".
var WAKE = { picky: [1, 1.5, -0.5, 3], normal: [0, 0.5, -1.5, 2], eager: [-0.6, 0, -2, 1.2] }, earKey = '', micBad = false;
function ears(force) {
  if (!N || !N.setWake) return; var w = WAKE[cfg.wake], on = !!w && !document.hidden, asleep = isNight && !awake(), key = on + cfg.wake + asleep + cfg.names; if (key === earKey && force !== true) return; earKey = key; w = w || WAKE.normal;
  N.setWake(on, w[0], asleep ? 99 : w[1], w[2], asleep || !cfg.names ? 99 : w[3]); // asleep, only a clear "Hey Twerp" counts
}
// Asleep, touch does nothing: he wakes for "Hey Twerp", an alarm, or a three second hold in case the microphone is off.
function sleeping() { return isNight && !awake() && mode === 'idle'; }
function wakeUp() { if (manualNight && manualNight.on) { manualNight = inNight(new Date()) ? null : { on: false, sched: false }; setNight.force = true; everySecond(); } rouse(60000); }
// Mid-sentence or mid-question he ignores his own name. Everything else can be interrupted by it.
window.onWake = function () { micBad = false; if (sleeping()) wakeUp(); if (mode !== 'idle' && mode !== 'ringing') { micOff(); return; } if (mode === 'ringing') quiet(); if (view || pics) closeAll(); listen(true); };
function setMode(m) { mode = m; if (music) music.duck(m !== 'idle'); if (N && N.pauseWake) N.pauseWake(m !== 'idle' && m !== 'ringing'); B.classList.toggle('listen', m === 'listening'); if (m !== 'listening') Eyes.level(0); }
function micOff() { clearTimeout(micT); if (N) N.stopMic(); $('wave').style.transform = 'scaleX(0)'; }
// Twerp decides for himself when you've stopped talking, which is quicker than waiting for Home Assistant to notice.
var ear = null;
function heardEnd(raw) {
  var e = ear; if (!e) return false; e.n++; e.floor = e.n < 4 ? Math.min(e.floor, raw) : raw < e.floor ? raw : e.floor * 1.015 + 0.01; var loud = raw > e.floor * 2.1 + 5 && raw > e.top * 0.10;
  if (loud) { e.talk += 64; e.quiet = 0; e.top = Math.max(e.top * 0.995, raw); } else if (e.talk >= 190) e.quiet += 64; else if (e.n % 12 === 0) e.talk = 0;
  if (e.talk === 0 && e.n > (soft ? 80 : 110)) { setTimeout(function () { if (mode === 'listening') { hush(); nothing(); } }, 0); return false; }
  return e.talk >= 190 && e.quiet >= +cfg.patience;
}
window.onMic = function (b64, lv, raw) {
  if (mode !== 'listening') return; var ended = raw !== undefined && heardEnd(raw); Eyes.level(lv * 0.8); $('wave').style.transform = 'scaleX(' + Math.max(0.03, lv).toFixed(3) + ')';
  var b = unb64(b64); if (handler === null) { early.push(b); if (early.length > 60) early.shift(); } else { ha.audio(handler, b); if (ended) endAudio(); }
};
window.onMicError = function (w) { micBad = true; setTimeout(function () { ears(true); }, 5000); if (mode === 'listening') { hush(); oops('My ears are broken: ' + w); } };
window.onMicPermission = function () { ears(true); }; window.onFetch = function (id, d, why) { var f = fetches[id]; delete fetches[id]; if (f) f(d, why); };
function hush() { turn++; micOff(); if (live) { live.cancel(); live = null; } handler = null; early = []; talk = null; if (player) { player.onended = null; try { player.stop(); } catch (e) {} player = null; } setMode('idle'); }
function oops(msg) { setMode('idle'); seq++; Eyes.look('sad', 3500); beep([[330, 0.16], [247, 0.26]]); caption(msg, false, 6500); }
function plain(e) { var c = e.code || ''; if (c === 'stt-no-text-recognized' || c === 'timeout') return ''; if (/not connected|dropped/i.test(e.message)) return "I can't reach Home Assistant. Is the server on?"; if (/stt/.test(c)) return "Speech to text isn't working in Home Assistant."; if (/tts/.test(c)) return "I lost my voice. Check text to speech in Home Assistant."; return 'Something broke: ' + e.message; }

var soft = false;
function listen(woke, quietly) {
  hush(); closeMenu(); rouse(60000);
  if (ha.state !== 'on') { oops(ha.state === 'unset' ? 'Swipe up, open Settings, and connect me to Home Assistant.' : "I can't reach Home Assistant. Is the server on?"); return; }
  took = {}; soft = !!quietly; var me = turn; setMode('listening'); ear = { n: 0, floor: 1e9, top: 0, talk: 0, quiet: 0 }; seq++; Eyes.look('listening'); Eyes.gaze(0, 0); if (!soft) caption(pick(['Yeah?', "I'm listening", 'What?', 'Go ahead']), true); if (woke) Eyes.bounce(5); else if (!soft) beep([[660, 0.09], [880, 0.12]], 0.10);
  if (!N || !N.startMic(+cfg.gain)) { oops(N ? 'I need permission to use the microphone.' : 'No microphone here.'); return; }
  micT = setTimeout(function () { if (turn === me && mode === 'listening') endAudio(); }, 15000);
  live = ha.run({ start_stage: 'stt', end_stage: 'stt', input: { sample_rate: 16000 }, timeout: 30 }, function (e, out) {
    if (turn !== me) return;
    if (e.type === 'run-start') { handler = out.start.runner_data.stt_binary_handler_id; early.forEach(function (b) { ha.audio(handler, b); }); early = []; }
    if (e.type === 'stt-vad-end') endAudio();
  });
  live.then(function (out) { if (turn !== me) return; micOff(); handler = null; live = null; out.heard = out.heard && out.heard.replace(/^\W*((hey|hay|a|they|ok|okay|o\.k\.)\W+)?(twerp|twirp|terp|twrp)\b\W*/i, ''); took.end = took.end || Date.now(); took.heard = Date.now(); if (!out.heard) { nothing(); return; } if (soft && /^(thanks|thank you|okay|ok|cool|nice|bye|good ?bye|never ?mind|that's all|nothing|stop|no|nope|got it|all right|alright)( twerp)?[.!]*$/i.test(out.heard) && !pending) { note('me', out.heard); setMode('idle'); seq++; caption(''); Eyes.look('happy', 1200); return; } caption(out.heard, true); act(out.heard, me); })
    .catch(function (e) { if (turn !== me) return; var m = plain(e); hush(); if (m) oops(m); else nothing(); });
}
function endAudio() { if (!took.end) took = { end: Date.now() }; micOff(); if (handler !== null) { ha.audio(handler); handler = null; } if (mode === 'listening') { setMode('thinking'); Eyes.look('thinking'); Eyes.gaze(0.4, -0.6); } }
function nothing() { micOff(); setMode('idle'); seq++; if (soft) { rest(); caption(''); return; } Eyes.look('confused', 1800); caption("Didn't catch that.", false, 2200); }
/* What has been said lately, by anyone: Gemini only sees its own half unless Twerp fills it in. */
var chat = [], unseen = [], facts = [], pending = null, lastSaid = ''; try { chat = JSON.parse(localStorage.chat || '[]'); facts = JSON.parse(localStorage.facts || '[]'); } catch (e) { chat = []; facts = []; }
function note(who, text, seen) { if (!text) return; var l = { w: who, t: text.slice(0, 300), at: Date.now() }; chat.push(l); chat = chat.slice(-16); localStorage.chat = JSON.stringify(chat); if (!seen) { unseen.push(l); unseen = unseen.slice(-10); } }
var HOUSE = /^(please )?(turn|switch|set|dim|brighten|open|close|lock|unlock|start|stop|run|activate|arm|disarm|is|are)\b.*\b(on|off|up|down|lights?|lamps?|bulbs?|strips?|switch(es)?|plugs?|fans?|doors?|garage|locks?|locked|blinds?|curtains?|scenes?|thermostat|temperature|heat|vacuum|alarm system|percent|red|blue|green|purple|pink|orange|yellow|white)\b/i;
function brief(text, fresh) {
  // Plain house commands go through untouched so Home Assistant can do them instantly without the AI.
  if (HOUSE.test(text)) return text; var o = [], old = chat.slice(0, -1).filter(function (l) { return Date.now() - l.at < 18e5; }), lines = fresh ? old : unseen.filter(function (l) { return l !== chat[chat.length - 1]; });
  if (fresh) {
    o.push("You are Twerp, a small, funny, slightly sarcastic assistant living in an Echo Show as a pair of eyes. Tease like a friend, never cruelly; if someone is upset or hurt, be kind and direct. Everything you say is read aloud, so answer in one to three short sentences with no lists or emoji. Your name comes from TWRP, the recovery software that was used to free this Echo from Amazon; you are proud of that but only bring it up if asked about your name. Hold a real conversation: use what was said before, and if a message is short, treat it as a reply to the last thing you said.");
    o.push('Start each reply with a mood tag: [happy] [laugh] [love] [excited] [sad] [angry] [annoyed] [bored] [suspicious] [smug] [surprised] [scared] [confused] [sleepy] [wink].');
    o.push('You can really do these by putting a tag in your reply (tags are never read aloud): [timer: 10 minutes pizza], [alarm: 7:30 am], [music: jazz] for a song, artist or genre, [pause], [next], [stop music], [show: red panda] for all-ages pictures, [open: weather] or lights, timers, dashboard, settings, [volume: 40], [remember: their dog is Biscuit] for lasting facts they want kept. Only say you did something if you used its tag or a Home Assistant tool. If you need a detail first, ask for it.');
    var d = new Date(), t = time12(d); o.push('It is ' + d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) + ', ' + t[0] + ' ' + t[1] + '.'); if (wx) o.push('Weather: ' + wxLine() + ' Tomorrow: ' + sky(wx.d.weather_code[1], 1)[1].toLowerCase() + ', high ' + Math.round(wx.d.temperature_2m_max[1]) + ', low ' + Math.round(wx.d.temperature_2m_min[1]) + ', ' + wx.d.precipitation_probability_max[1] + '% chance of rain or snow.');
    if (facts.length) o.push('They asked you to remember: ' + facts.join('; ') + '.');
  }
  if (timers.length && (fresh || lines.length)) o.push('Running now: ' + timers.map(function (x) { return (x.name ? x.name + ' ' : '') + x.kind + ' ' + label(x); }).join(', ') + '.'); if (music.on) o.push('Playing now: ' + music.now.t + '.');
  if (lines.length) o.push((fresh ? 'The conversation so far' : 'Said since your last reply') + ':\n' + lines.map(function (l) { return (l.w === 'me' ? 'Them: ' : 'You: ') + l.t; }).join('\n'));
  return o.length ? '(Background from the device, not something they said.\n' + o.join('\n') + ')\n\nThey just said: ' + text : text;
}
function act(text, me) {
  note('me', text); var c = Parse.command(text, new Date()), p = pending && Date.now() - pending.at < 60000 ? pending : null, s; pending = null;
  // Finish what he asked about before treating this as something new.
  if (p && !(c && c.do !== 'time' && !(c.do === 'timer' && !c.seconds))) {
    if (/^(never ?mind|no|nope|forget it|cancel|nothing)\b/i.test(text)) { say('Fine, forget it.', 'annoyed', me); return; }
    if (p.do === 'timer' && (s = Parse.howLong(text))) { doIt({ do: 'timer', seconds: s, name: p.name || '' }, text, me); return; }
    if (p.do === 'alarm' && (s = Parse.clock(text, Date.now()))) { doIt({ do: 'alarm', at: s }, text, me); return; }
    if (p.do === 'music') { doIt({ do: 'music', q: text.toLowerCase().replace(/[.!?]+$/, '') }, text, me); return; }
  }
  if (c && doIt(c, text, me)) return; ask(text, me);
}
/* Things the AI asked for with a tag. */
function runTags(l) {
  l.forEach(function (a) {
    var s, v = a.v; if (a.k === 'timer' && (s = Parse.howLong(v))) addTimer(s, v.toLowerCase().replace(/[\d.]+|\b(an?|and|half|hours?|hrs?|minutes?|mins?|seconds?|secs?|for|timer|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty)\b|[,:]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 24));
    if (a.k === 'alarm' && (s = Parse.clock(v, Date.now()))) addAlarm(s); if (a.k === 'music') playMusic(v); if (a.k === 'pause') music.pause(); if (a.k === 'next') music.next(); if (a.k === 'stop music') music.stop();
    if (a.k === 'remember') remember(v); if (a.k === 'volume' && !isNaN(parseFloat(v))) level('volume', parseFloat(v) / 100); if (a.k === 'open') { v = v.toLowerCase(); if (/dash/.test(v)) after.dash = true; else if (VIEWS[v]) openView(v); }
  });
}
function remember(f) { f = f.replace(/\s+/g, ' ').trim().slice(0, 160); if (facts.indexOf(f) < 0) facts.push(f); facts = facts.slice(-40); localStorage.facts = JSON.stringify(facts); convoAt = 0; }
var after = {};
function ask(text, me, quietPics) {
  setMode('thinking'); seq++; Eyes.look('thinking'); Eyes.gaze(0.4, -0.6); var id = Date.now() - convoAt < 240000 ? convo : null, sent = brief(text, !id || !briefed), briefing = sent !== text && (!id || !briefed), got = '', used = 0, who = 'assistant', t = null, shown = false;
  function speak(part) { var a = Parse.reply(part); if (a.show && !quietPics && !shown) { shown = true; showPics(a.show); } if (a.acts.length) runTags(a.acts); if (!t) t = speech(me); if (a.tagged) t.look = a.look; else if (!t.look) t.look = a.look; if (a.text) t.add(a.text); }
  live = ha.run({ start_stage: 'intent', end_stage: 'intent', input: { text: sent }, conversation_id: id, timeout: 60 }, function (e) {
    // The answer arrives a few words at a time. Start talking as soon as there is a whole sentence.
    var d = e.type === 'intent-progress' && e.data && e.data.chat_log_delta; if (!d || turn !== me) return; if (d.role) { who = d.role; if (got && !/\s$/.test(got)) got += ' '; } if (who !== 'assistant' || typeof d.content !== 'string') return; got += d.content;
    var c = Parse.sentence(got.slice(used)); if (c) { speak(got.slice(used, used + c)); used += c; }
  });
  live.then(function (out) {
    if (turn !== me) return; live = null; var o = out.intent || {}, r = o.response || {}, full = ((r.speech || {}).plain || {}).speech || ''; convo = o.conversation_id || null; briefed = briefing || (briefed && !!id && convo === id); convoAt = Date.now(); if (sent !== text || !HOUSE.test(text)) unseen = [];
    var rest = used ? got.slice(used) : full; if (rest.trim()) speak(rest); if (!t || !t.text) { if (!t) t = speech(me); t.add('Done.'); } t.more = o.continue_conversation || /\?\s*$/.test(t.text) ? 'ask' : 'chat'; t.ai = true; t.finish();
  }).catch(function (e) { if (turn !== me) return; live = null; if (t && t.text) { t.ai = true; t.finish(); return; } oops(plain(e) || 'That took way too long. Try again?'); });
}
function say(text, look, me, more) { var asked = me !== undefined; if (me === undefined) { hush(); me = turn; } var t = speech(me); t.look = look; t.more = more === undefined && asked ? 'chat' : more; t.add(text.slice(0, 900)); t.finish(); }

/* One reply: sentences are fetched as they arrive and played in order. */
var briefed = false, talk = null, engines = [], lastBad = {}, voiceErr = '', lastTook = '';
var CAST = [['Ryan', 'en_US-ryan-medium'], ['Joe', 'en_US-joe-medium'], ['Danny', 'en_US-danny-low'], ['Bryce', 'en_US-bryce-medium'], ['John', 'en_US-john-medium'], ['Sam', 'en_US-sam-medium'], ['Norman', 'en_US-norman-medium'], ['Alan', 'en_GB-alan-medium'], ['Northerner', 'en_GB-northern_english_male-medium'], ['Amy', 'en_US-amy-medium'], ['Kristin', 'en_US-kristin-medium'], ['Alba', 'en_GB-alba-medium']];
function actor(e) { return /piper/i.test(e) ? cfg.who : ''; }
function pickEngines() {
  // Fast first. Gemini's voice sounds best but makes the whole clip before it plays, and its free limit runs out.
  var fast = engines.filter(function (e) { return /piper|google_translate|cloud|edge/i.test(e); }).sort(function (a, b) { return rank(a) - rank(b); }); function rank(e) { return /piper/i.test(e) ? 0 : /cloud/i.test(e) ? 1 : /google_translate/i.test(e) ? 2 : 3; }
  var l = cfg.voice === 'fast' ? fast.concat(['']) : [''].concat(fast), now = Date.now(); return l.filter(function (e) { return !(lastBad[e] > now); }).concat(l.filter(function (e) { return lastBad[e] > now; }));
}
function getAudio(text, me, done) {
  var list = pickEngines(), i = 0;
  (function next() {
    if (turn !== me) return; if (i >= list.length || !N || ha.state !== 'on') { done(null); return; } var e = list[i++], who = actor(e), fresh = who && !cfg.got[who], t0 = Date.now(); if (fresh) caption('Downloading that voice. The first time takes a minute.', false, 60000);
    function bad(why) { voiceErr = (e || "Home Assistant's voice") + ': ' + why; console.log('voice failed, ' + voiceErr); lastBad[e] = Date.now() + 6e5; next(); }
    var id = ++fid, dead = setTimeout(function () { if (fetches[id]) { delete fetches[id]; bad('took too long'); } }, fresh ? 150000 : e ? 7000 : 20000);
    fetches[id] = function (d, why) { clearTimeout(dead); if (turn !== me) return; if (!d) { bad(why || 'no audio'); return; } actx().decodeAudioData(unb64(d).buffer, function (buf) { if (buf.duration < 0.05) { bad('empty audio'); return; } if (fresh) { cfg.got[who] = 1; save(); } console.log('voice ' + (e || 'default') + ' took ' + (Date.now() - t0) + ' ms'); done(buf); }, function () { bad('audio would not decode'); }); };
    if (e) { N.speak(id, e, text, who); return; }
    ha.run({ start_stage: 'tts', end_stage: 'tts', input: { text: text }, timeout: 40 }).then(function (out) { var u = (out.tts || {}).url; if (!fetches[id]) return; if (!u) { delete fetches[id]; clearTimeout(dead); bad('no audio'); return; } N.fetch(id, ha.base + u.replace(/^https?:\/\/[^/]+/, '')); }).catch(function (x) { if (fetches[id]) { delete fetches[id]; clearTimeout(dead); bad(x.message); } });
  })();
}
function speech(me) {
  var q = [], playing = false, ended = false, t = talk = { look: '', text: '', more: false };
  t.add = function (text) { var c = { text: text, buf: undefined }; t.text += (t.text ? ' ' : '') + text; q.push(c); getAudio(text, me, function (b) { c.buf = b; pump(); }); };
  t.finish = function () { ended = true; pump(); };
  function pump() {
    if (turn !== me || playing) return; if (!q.length) { if (ended) after(); return; } var c = q[0]; if (c.buf === undefined) return; q.shift(); playing = true;
    if (!took.voice && took.heard) { took.voice = Date.now(); lastTook = 'Heard you in ' + sec(took.heard - took.end) + ', answered in ' + sec(took.voice - took.heard); console.log(lastTook); }
    setMode('speaking'); Eyes.look(t.look || 'neutral'); Eyes.gaze(0, 0); caption(c.text);
    function next() { if (turn !== me) return; player = null; playing = false; Eyes.level(0); pump(); }
    if (c.buf) sound(c.buf, me, next, 0); else setTimeout(next, Math.min(9000, 900 + c.text.length * 55));
  }
  function after() { talk = null; lastSaid = t.text; note('you', t.text, t.ai); setMode('idle'); Eyes.level(0); Eyes.look(!t.look || t.look === 'neutral' ? 'happy' : t.look, 1600); caption($('caption').textContent, false, 2600); var on = cfg.follow === true ? t.more : cfg.follow && t.more && t.more !== 'chat'; if (on && !ringing) { setTimeout(function () { if (turn === me && mode === 'idle') listen(false, t.more === 'chat'); }, 260); } else rouse(12000); if (after_dash()) return; }
  return t;
}
function after_dash() { if (!after.dash) return false; after.dash = false; hush(); dashboard(); return true; }
function sec(ms) { return (Math.max(0, ms) / 1000).toFixed(1) + 's'; }
function sound(buf, me, done, tries) {
  var a = actx(), s = a.createBufferSource(), an = a.createAnalyser(), dat = new Uint8Array(512), at = a.currentTime, over = false; an.fftSize = 512; s.buffer = buf; s.playbackRate.value = +cfg.pitch || 1; s.connect(an); an.connect(a.destination); player = s;
  function fin() { if (over) return; over = true; if (player === s) player = null; clearTimeout(limit); done(); } s.onended = fin; s.start(); var limit = setTimeout(fin, buf.duration * 1000 / (+cfg.pitch || 1) + 1500);
  // On the Echo the speaker can go dead after the microphone was on: the sound clock stops. Notice, and start it again.
  setTimeout(function () { if (over || turn !== me || player !== s || a.currentTime > at + 0.02) return; console.log('speaker stalled, restarting it'); over = true; clearTimeout(limit); s.onended = null; try { a.close(); } catch (e) {} ac = null; if (tries < 2) sound(buf, me, done, tries + 1); else { voiceErr = 'the speaker is not responding'; done(); } }, 450);
  (function meter() { if (player !== s || over) return; an.getByteTimeDomainData(dat); var i, v = 0; for (i = 0; i < 512; i++) v += Math.abs(dat[i] - 128); Eyes.level(Math.min(1, v / 512 / 22)); if (Math.random() < 0.012) Eyes.gaze(rnd() * 0.4, rnd() * 0.25); requestAnimationFrame(meter); })();
}
function doIt(c, text, me) {
  var s;
  if (c.do === 'stop') { hush(); music.stop(); caption(''); closeAll(); Eyes.look('smug', 1200); return true; }
  if (c.do === 'timer') { if (!c.seconds) { pending = { do: 'timer', at: Date.now() + 8000, name: c.name }; say('A timer for how long?', 'confused', me, true); return true; } addTimer(c.seconds, c.name); say(pick(['Okay, ', 'Fine. ', 'You got it. ']) + Parse.spell(c.seconds) + ', starting now.', 'happy', me); return true; }
  if (c.do === 'alarm') { if (!c.at) { pending = { do: 'alarm', at: Date.now() + 8000 }; say('An alarm for what time?', 'confused', me, true); return true; } addAlarm(c.at); s = time12(c.at); say('Alarm set for ' + s[0] + ' ' + s[1] + (c.at.getDate() !== new Date().getDate() ? ' tomorrow.' : '.'), 'smug', me); return true; }
  if (c.do === 'clear') { var n = timers.length; timers = timers.filter(function (t) { return t.kind !== c.what; }); keep(); say(n === timers.length ? 'There was nothing to cancel, genius.' : 'Cancelled.', n === timers.length ? 'smug' : 'happy', me); return true; }
  if (c.do === 'left') { s = timers.filter(function (t) { return t.kind === 'timer'; })[0]; say(s ? Parse.spell(Math.max(1, Math.round((s.at - Date.now()) / 1000))) + ' left.' : "You don't have a timer running.", s ? 'neutral' : 'smug', me); return true; }
  if (c.do === 'time') { s = time12(new Date()); say("It's " + s[0] + (s[1] ? ' ' + s[1] : '') + '.', 'neutral', me); return true; }
  if (c.do === 'date') { say("It's " + new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) + '.', 'neutral', me); return true; }
  if (c.do === 'repeat') { say(lastSaid || "I didn't say anything.", 'annoyed', me); return true; }
  if (c.do === 'wx') { if (!wx) return false; say(wxLine(), 'neutral', me); return true; }
  if (c.do === 'coin') { say(pick(['Heads.', 'Tails.']), 'smug', me); return true; } if (c.do === 'dice') { say('You got ' + (1 + Math.floor(Math.random() * Math.max(2, Math.min(1000, c.n)))) + '.', 'excited', me); return true; }
  if (c.do === 'remember') { remember(c.what); say(pick(["Got it. I'll remember.", 'Locked in.', "Okay, that's in my brain now."]), 'happy', me); return true; }
  if (c.do === 'recall') { say(facts.length ? 'You told me: ' + facts.slice(-6).join('. ') + '.' : "Nothing yet. Say remember, and then the thing.", facts.length ? 'smug' : 'neutral', me); return true; }
  if (c.do === 'forget') { var k = facts.length, w = c.what.replace(/^(my|the|everything about) /, ''); facts = /^(everything|all of it|it all)$/.test(c.what) ? [] : facts.filter(function (f) { return f.toLowerCase().indexOf(w) < 0; }); localStorage.facts = JSON.stringify(facts); convoAt = 0; if (/^everything$/.test(c.what)) { chat = []; unseen = []; localStorage.chat = '[]'; } say(k === facts.length ? "I didn't know that in the first place." : 'Forgotten.', 'neutral', me); return true; }
  if (c.do === 'music') { setMode('thinking'); Eyes.look('thinking'); playMusic(c.q).then(function (x) { if (turn !== me) return; if (!x) { say("I couldn't find " + (c.q || 'any music') + '. Try a kind of music, like lofi or rock.', 'sad', me); return; } if (x.live) say('Here\'s ' + (c.q && !/^(music|something|anything)$/.test(c.q) ? c.q.replace(/ (music|radio)$/, '') + ' ' : '') + 'radio.', 'excited', me, false); else say(x.t + (x.by ? ' by ' + x.by : '') + '.', 'excited', me, false); }); return true; }
  if (c.do === 'pause') { if (!music.on) return false; music.pause(); hush(); caption(''); rest(); return true; } if (c.do === 'resume') { if (!music.now) { return doIt({ do: 'music', q: '' }, text, me); } hush(); caption(''); music.resume(); rest(); return true; }
  if (c.do === 'next') { if (!music.on) return false; music.next(); hush(); caption(''); rest(); return true; } if (c.do === 'nomusic') { music.stop(); hush(); caption(''); Eyes.look('sad', 1200); return true; }
  if (c.do === 'playing') { if (!music.on) return false; say(music.now.live ? "It's a radio station called " + music.now.t + '.' : music.now.t + (music.now.by ? ' by ' + music.now.by : '') + '.', 'smug', me); return true; }
  if (c.do === 'open') { openView(c.what); hush(); caption(''); if (c.what === 'weather' && wx) say(wxLine(), 'neutral'); return true; }
  if (c.do === 'dashboard') { hush(); caption(''); dashboard(); return true; }
  if (c.do === 'sleep') { say(pick(['Finally. Good night.', 'Night. Do not wake me up.', 'Sweet dreams, weirdo.']), 'sleepy', me, false); manualNight = { on: true, sched: inNight(new Date()) }; return true; }
  if (c.do === 'wake') { manualNight = { on: false, sched: inNight(new Date()) }; setNight.force = true; everySecond(); say(pick(['Ugh. Morning.', "I'm up, I'm up.", 'Good morning. ']) + (wx ? ' ' + wxLine() : ''), 'sleepy', me); return true; }
  if (c.do === 'set') { level(c.what, c.value); say('Okay.', 'happy', me); return true; }
  if (c.do === 'nudge') { level(c.what, (c.what === 'volume' ? (N ? N.getVolume() : 0.5) : +cfg.bright) + c.by); say(c.what === 'volume' ? 'How is this?' : 'Better?', 'neutral', me); return true; }
  if (c.do === 'face') { say(pick(['Like this?', 'Ta da.', 'Watch this.']), c.look, me); Eyes.look(c.look); return true; }
  if (c.do === 'pics') { if (Parse.blocked(c.q)) { say("Yeah, I'm not showing that.", 'annoyed', me); return true; } showPics(c.q); if (c.ask) ask(text, me, true); else say(pick(['Here you go.', 'Found some.', 'Feast your eyes. Not mine, yours.']), 'happy', me); return true; }
  return false;
}
function level(what, v) { v = Math.max(0.05, Math.min(1, v)); if (what === 'volume') { if (N) N.setVolume(v); } else { cfg.bright = v; save(); applyLight(); } }

/* ---------- music ---------- */
var PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h3.500v14H7zM13.500 5H17v14h-3.500z"/></svg>', PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>', NEXT = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 5l9 7-9 7zM15.500 5H19v14h-3.500z"/></svg>', grooveT = 0;
var music = new Music(cfg, function (m) {
  $('np').hidden = !m.on; Eyes.song(m.on && !m.paused); if (m.on) { $('npt').textContent = m.now.t; $('npt').appendChild(el('small', '', m.now.by)); $('npp').innerHTML = m.paused ? PLAY : PAUSE; } clearInterval(grooveT); if (m.on && !m.paused) { var n = 0; grooveT = setInterval(function () { n++; if (mode !== 'idle' || !awake() || view || pics) return; seq++; Eyes.bounce(2.6); Eyes.gaze(n % 4 < 2 ? -0.35 : 0.35, n % 2 ? 0.12 : -0.05); if (n % 16 === 1) Eyes.look(pick(['happy', 'smug', 'happy', 'laugh', 'love', 'neutral'])); }, 520); } else if (mode === 'idle') rest();
});
music.onfail = function () { caption("That music won't play. Try something else.", false, 5000); Eyes.look('sad', 1600); };
$('npn').innerHTML = NEXT; $('npp').onclick = function () { if (music.paused) music.resume(); else music.pause(); }; $('npn').onclick = function () { music.next(); }; $('npx').onclick = function () { music.stop(); };
function playMusic(q) { return music.play(q).catch(function (e) { console.log('music: ' + e.message); return null; }); }

/* ---------- pictures ---------- */
var pics = null, picT = 0;
function showPics(q) {
  if (Parse.blocked(q)) return;
  var u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=24&gsrsearch=' + encodeURIComponent('filetype:bitmap ' + q) + '&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=960';
  fetch(u).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (j) {
    var p = (j.query || {}).pages || {}, l = Object.keys(p).map(function (k) { return p[k]; }).sort(function (a, b) { return a.index - b.index; }).map(function (x) { var i = (x.imageinfo || [{}])[0]; return { t: x.title.replace(/^File:/, '').replace(/\.\w+$/, '').replace(/_/g, ' '), u: i.thumburl, m: i.mime, w: i.width, h: i.height }; })
      .filter(function (x) { return x.u && /jpeg|png|webp/.test(x.m) && x.w > 500 && x.w / x.h < 3 && x.h / x.w < 2.2 && !Parse.blocked(x.t); }).slice(0, 8);
    if (!l.length) { caption("I couldn't find a picture of that.", false, 4000); return; }
    closePanel(); pics = { list: l, i: 0 }; B.classList.add('pics'); $('stage').hidden = false; placeEyes(); Eyes.gaze(0.8, 0.1); showPic(0);
  }).catch(function (e) { console.log('pictures: ' + e.message); caption("I couldn't load pictures. Is the internet working?", false, 4000); });
}
function showPic(i) {
  if (!pics) return; clearTimeout(picT); pics.i = i = (i + pics.list.length) % pics.list.length; var x = pics.list[i], im = $('pic'), me = pics; im.style.opacity = 0;
  im.onload = function () { im.style.opacity = 1; }; im.onerror = function () { if (pics !== me) return; me.list.splice(i, 1); if (me.list.length) showPic(i % me.list.length); else closePics(); };
  im.src = x.u; im.alt = x.t; $('piccap').textContent = x.t; $('piccount').textContent = (i + 1) + ' of ' + pics.list.length + ' · Wikimedia Commons'; if (mode === 'idle') Eyes.gaze(0.8, 0.1);
  picT = setTimeout(function () { if (!pics) return; pics.seen = (pics.seen || 0) + 1; if (pics.seen >= Math.max(4, pics.list.length)) closePics(); else showPic(pics.i + 1); }, 9000);
}
function closePics() { clearTimeout(picT); pics = null; $('pic').removeAttribute('src'); $('stage').hidden = true; B.classList.remove('pics'); placeEyes(); Eyes.gaze(0, 0); }

/* ---------- weather ---------- */
var wx = null, wxT = 0;
function metric() { return cfg.unit === 'c' || (cfg.unit === 'auto' && haCfg && haCfg.unit_system && /C/.test(haCfg.unit_system.temperature || '')); }
function loadWeather() {
  clearTimeout(wxT); wxT = setTimeout(loadWeather, 9e5); var la = cfg.lat, lo = cfg.lon; if (la === null && haCfg) { la = haCfg.latitude; lo = haCfg.longitude; } if (la === null || la === undefined) return;
  var q = 'https://api.open-meteo.com/v1/forecast?latitude=' + (+la).toFixed(2) + '&longitude=' + (+lo).toFixed(2) + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day&hourly=temperature_2m,weather_code,precipitation_probability,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&timezone=auto&forecast_days=6' + (metric() ? '' : '&temperature_unit=fahrenheit&wind_speed_unit=mph');
  fetch(q).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (j) {
    var c = j.current; wx = { temp: Math.round(c.temperature_2m), feels: Math.round(c.apparent_temperature), hum: c.relative_humidity_2m, wind: Math.round(c.wind_speed_10m), code: c.weather_code, day: !!c.is_day, at: c.time, h: j.hourly, d: j.daily };
    var s = sky(wx.code, wx.day); $('wicon').innerHTML = svg(s[0]); $('wtemp').textContent = wx.temp + '°'; placeEyes(); if (view === 'weather') openView('weather');
  }).catch(function (e) { console.log('weather: ' + e.message); clearTimeout(wxT); wxT = setTimeout(loadWeather, 6e4); });
}
function wxLine() { var p = wx.d.precipitation_probability_max[0]; return "It's " + wx.temp + ' degrees and ' + sky(wx.code, wx.day)[1].toLowerCase() + '. High of ' + Math.round(wx.d.temperature_2m_max[0]) + ', low of ' + Math.round(wx.d.temperature_2m_min[0]) + '.' + (p >= 40 ? ' ' + p + ' percent chance of rain or snow.' : ''); }
function hm(iso) { return time12(new Date(+iso.slice(0, 4), iso.slice(5, 7) - 1, +iso.slice(8, 10), +iso.slice(11, 13), +iso.slice(14, 16))); }

/* ---------- timers and alarms ---------- */
var timers = [], ringing = null, ringT = 0; try { timers = JSON.parse(localStorage.timers || '[]'); } catch (e) { timers = []; }
function keep() { timers.sort(function (a, b) { return a.at - b.at; }); localStorage.timers = JSON.stringify(timers); chips(); if (view === 'timers') openView('timers'); }
function addTimer(s, name) { timers.push({ kind: 'timer', at: Date.now() + s * 1000, len: s, name: name || '' }); keep(); }
function addAlarm(d) { timers.push({ kind: 'alarm', at: +d, name: '' }); keep(); }
function mmss(ms) { var s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = ('0' + s % 60).slice(-2); return h ? h + ':' + ('0' + m).slice(-2) + ':' + x : m + ':' + x; }
function label(t) { if (t.kind === 'timer') return mmss(t.at - Date.now()); var x = time12(new Date(t.at)); return x[0] + (x[1] ? ' ' + x[1] : ''); }
function chips() { var c = $('chips'); if (c.childNodes.length !== Math.min(3, timers.length)) { c.textContent = ''; timers.slice(0, 3).forEach(function () { c.appendChild(btn('chip', '', function () { openView('timers'); })); }); } timers.slice(0, 3).forEach(function (t, i) { var h = c.childNodes[i], a = t.name || (t.kind === 'alarm' ? 'Alarm' : 'Timer'); h.textContent = a + ' '; h.appendChild(el('b', '', label(t))); }); }
function runTimers() {
  var now = Date.now(), due = timers.filter(function (t) { return t.at <= now; })[0]; if (due && !ringing) { timers.splice(timers.indexOf(due), 1); keep(); if (now - due.at < 36e5) ring(due); }
  chips(); if (view === 'timers') Array.prototype.forEach.call(document.querySelectorAll('[data-at]'), function (e) { var t = timers[+e.getAttribute('data-at')]; if (t) e.textContent = label(t); });
}
function ring(t) {
  ringing = t; hush(); rouse(6e5); closeAll(); seq++; setMode('ringing'); Eyes.look('surprised'); $('ringt').textContent = t.kind === 'alarm' ? pick(['WAKE UP', 'Up. Now.', "Rise and shine, it's " + label(t)]) : (t.name ? t.name.charAt(0).toUpperCase() + t.name.slice(1) + ' timer is done' : "Time's up"); $('ring').hidden = false; placeEyes(); Eyes.gaze(0, 0); var n = 0;
  (function go() { beep([[784, 0.2], [988, 0.2], [1175, 0.34]], Math.min(0.5, 0.12 + n * 0.03)); Eyes.bounce(4); Eyes.look(n % 4 === 3 ? 'annoyed' : n % 2 ? 'surprised' : 'excited'); n++; if (n > 400) { quiet(); return; } ringT = setTimeout(go, 1500); })();
}
function quiet() { clearTimeout(ringT); ringing = null; $('ring').hidden = true; setMode('idle'); placeEyes(); nightHush = Date.now() + 20000; rouse(20000); Eyes.look('happy', 1400); }
$('stopring').onclick = quiet; $('snooze').onclick = function () { var t = ringing; quiet(); if (t) { timers.push({ kind: t.kind, at: Date.now() + 3e5, len: 300, name: t.name }); keep(); } };

/* ---------- panels ---------- */
var view = '', idleT = 0;
function bump() { clearTimeout(idleT); idleT = setTimeout(function () { if (view === 'settings' && document.activeElement && document.activeElement.tagName === 'INPUT') { bump(); return; } closeMenu(); closePanel(); }, 75000); }
function openView(v) {
  var fresh = view !== v; closeMenu(); if (pics) closePics(); view = v; B.classList.add('panel'); $('panel').hidden = false; var b = $('pbody'), top = fresh ? 0 : b.scrollTop; b.textContent = '';
  $('ptitle').textContent = { weather: 'Weather', lights: 'Lights and switches', timers: 'Timers and alarms', settings: 'Settings' }[v]; VIEWS[v](b); b.scrollTop = top; placeEyes(); if (fresh && mode === 'idle') { seq++; Eyes.look('neutral'); Eyes.gaze(0.75, 0); } bump();
}
function closePanel() { if (!view) return; view = ''; $('panel').hidden = true; B.classList.remove('panel'); if (document.activeElement) document.activeElement.blur(); placeEyes(); if (mode === 'idle') rest(); }
function closeMenu() { if (!$('menu').classList.contains('on')) return; $('menu').classList.remove('on'); placeEyes(); if (mode === 'idle') Eyes.gaze(0, 0); } function closeAll() { closeMenu(); closePanel(); if (pics) closePics(); }
function dashboard() { if (!cfg.url || !cfg.token) { openView('settings'); return; } if (N) N.openDashboard(cfg.dash || '/'); }
window.onDash = function (on) { if (!on) { everySecond(); Eyes.look('happy', 1200); } };
var VIEWS = {
  weather: function (b) {
    if (!wx) { b.appendChild(el('p', 'note', cfg.lat === null && !haCfg ? 'Connect me to Home Assistant in Settings, or type your town there, and the forecast shows up here.' : 'Still fetching the forecast.')); return; }
    var s = sky(wx.code, wx.day), d = wx.d, n = el('div', 'now'), rise = hm(d.sunrise[0]), set = hm(d.sunset[0]); n.innerHTML = svg(s[0]) + '<div class="big">' + wx.temp + '°</div><p>' + s[1] + '<br><span>Feels like</span> ' + wx.feels + '° &nbsp;<span>Wind</span> ' + wx.wind + (metric() ? ' km/h' : ' mph') + '<br><span>Sun</span> ' + rise.join(' ') + ' <span>to</span> ' + set.join(' ') + '</p>'; b.appendChild(n);
    var i, h = el('div', 'strip'), start = wx.h.time.indexOf(wx.at.slice(0, 13) + ':00'); for (i = 0; i < 8; i++) { var k = start + 1 + i; if (start < 0 || k >= wx.h.time.length) break; var t = hm(wx.h.time[k]), p = wx.h.precipitation_probability[k]; h.insertAdjacentHTML('beforeend', '<div><small>' + (cfg.h24 ? t[0] : t[0].replace(':00', '') + ' ' + t[1]) + '</small>' + svg(sky(wx.h.weather_code[k], wx.h.is_day[k])[0]) + Math.round(wx.h.temperature_2m[k]) + '°<br><i>' + (p >= 15 ? p + '%' : '&nbsp;') + '</i></div>'); } b.appendChild(h);
    var g = el('div', 'strip days'); for (i = 0; i < d.time.length; i++) { var q = d.time[i], dd = new Date(+q.slice(0, 4), q.slice(5, 7) - 1, +q.slice(8, 10)), pp = d.precipitation_probability_max[i]; g.insertAdjacentHTML('beforeend', '<div><small>' + (i ? dd.toLocaleDateString('en-US', { weekday: 'short' }) : 'Today') + '</small>' + svg(sky(d.weather_code[i], 1)[0]) + Math.round(d.temperature_2m_max[i]) + '° <small style="display:inline">' + Math.round(d.temperature_2m_min[i]) + '°</small><br><i>' + (pp >= 15 ? pp + '%' : '&nbsp;') + '</i></div>'); } b.appendChild(g);
    b.appendChild(el('p', 'note', 'Forecast from Open-Meteo'));
  },
  lights: function (b) {
    var note = el('p', 'note', 'Asking Home Assistant.'); b.appendChild(note); if (ha.state !== 'on') { note.textContent = 'Not connected to Home Assistant. Check Settings.'; return; }
    ha.send({ type: 'get_states' }).then(function (l) {
      if (view !== 'lights') return; l = l.filter(function (s) { return /^(light|switch|fan)\./.test(s.entity_id); }).sort(function (x, y) { return x.entity_id < y.entity_id ? -1 : 1; }); b.textContent = '';
      if (!l.length) { b.appendChild(el('p', 'note', "Home Assistant doesn't have any lights or switches yet.")); return; } var g = el('div', 'tiles'); b.appendChild(g);
      l.forEach(function (s) {
        var t = el('button', 'tile'), a = el('span', '', s.attributes.friendly_name || s.entity_id), z = el('small'); t.appendChild(a); t.appendChild(z);
        function show() { var gone = s.state === 'unavailable'; t.className = 'tile' + (s.state === 'on' ? ' on' : gone ? ' off' : ''); z.textContent = gone ? 'Offline' : s.state === 'on' ? (s.attributes.brightness ? Math.round(s.attributes.brightness / 2.55) + '%' : 'On') : 'Off'; } show();
        t.onclick = function () { if (s.state === 'unavailable') { Eyes.look('confused', 1200); return; } var was = s.state; s.state = was === 'on' ? 'off' : 'on'; show(); Eyes.blink(); ha.send({ type: 'call_service', domain: 'homeassistant', service: 'toggle', target: { entity_id: s.entity_id } }).catch(function (e) { s.state = was; show(); caption(e.message, false, 4000); }); }; g.appendChild(t);
      });
    }).catch(function (e) { note.textContent = e.message; });
  },
  timers: function (b) {
    var r = el('div', 'row'); [[60, '1 min'], [180, '3 min'], [300, '5 min'], [600, '10 min'], [1200, '20 min'], [3600, '1 hour']].forEach(function (x) { r.appendChild(btn('btn', x[1], function () { addTimer(x[0]); Eyes.look('happy', 900); })); }); b.appendChild(r); var l = el('div', 'list'); b.appendChild(l);
    if (!timers.length) l.appendChild(el('p', 'note', 'Nothing running. Tap one above, or say "set a timer for 12 minutes" or "wake me up at 6:30".'));
    timers.forEach(function (t, i) { var it = el('div', 'item'), v = el('span', 'v', label(t)); v.setAttribute('data-at', i); it.appendChild(el('span', '', t.name || (t.kind === 'alarm' ? 'Alarm' : Parse.spell(t.len)))); it.appendChild(v); it.appendChild(btn('btn', 'Cancel', function () { timers.splice(timers.indexOf(t), 1); keep(); })); l.appendChild(it); });
  },
  settings: function (b) {
    function item(name, sub, ctl) { var i = el('div', 'item'), s = el('span', '', name); if (sub) { var z = el('small', '', sub); if (name === 'Home Assistant') z.id = 'hastat'; s.appendChild(z); } i.appendChild(s); [].concat(ctl).forEach(function (c) { i.appendChild(c); }); b.appendChild(i); }
    function text(k, ph, type, fn) { var i = el('input'); i.type = type || 'text'; i.value = cfg[k]; i.placeholder = ph; i.autocomplete = 'off'; i.setAttribute('autocapitalize', 'off'); i.onchange = function () { cfg[k] = i.value.trim(); save(); if (fn) fn(); }; return i; }
    function range(v, min, max, st, fn) { var i = el('input'); i.type = 'range'; i.min = min; i.max = max; i.step = st; i.value = v; i.oninput = function () { bump(); fn(+i.value); }; return i; }
    function seg(k, o, fn) { var g = el('div', 'seg'); o.forEach(function (x) { var t = btn(cfg[k] === x[0] ? 'on' : '', x[1], function () { cfg[k] = x[0]; save(); Array.prototype.forEach.call(g.children, function (c) { c.className = c === t ? 'on' : ''; }); if (fn) fn(); }); g.appendChild(t); }); return g; }
    function re() { ha.connect(cfg.url, cfg.token); }
    item('Home Assistant', ' ', text('url', 'http://192.168.1.50:8123', 'text', re)); status(); item('Access token', 'Long-lived token from your profile page', text('token', 'Paste it here', 'password', re)); item('Dashboard page', 'Blank opens the default one', text('dash', '/twerp-home'));
    var sw = el('div', 'row'); [45, 22, 350, 320, 270, 205, 165, 105].forEach(function (h) { var s = btn('sw' + (cfg.hue === h ? ' on' : ''), '', function () { cfg.hue = h; save(); paint(); Array.prototype.forEach.call(sw.children, function (c) { c.className = 'sw' + (c === s ? ' on' : ''); }); Eyes.look('happy', 900); }); s.style.background = 'hsl(' + h + ',100%,56%)'; s.setAttribute('aria-label', 'Eye color'); sw.appendChild(s); }); item('Eye color', '', sw);
    item('Brightness', '', range(cfg.bright, 0.1, 1, 0.05, function (v) { cfg.bright = v; save(); applyLight(); })); item('Volume', '', range(N ? N.getVolume() : 0.5, 0, 1, 0.05, function (v) { if (N) N.setVolume(v); }));
    item('Voice', voiceNote(), seg('voice', [['fast', 'Fastest'], ['ha', 'Home Assistant']], function () { lastBad = {}; say(cfg.voice === 'fast' ? 'This is my fast voice.' : 'This is my Home Assistant voice.', 'happy'); }));
    function hear(t) { lastBad = {}; say(t || "I turned off your lights. You're welcome, genius.", 'smug'); }
    if (engines.some(function (e) { return /piper/i.test(e); })) { var cast = el('div', 'cast'); CAST.forEach(function (c) { var o = btn('btn' + (cfg.who === c[1] ? ' hot' : ''), c[0], function () { cfg.who = c[1]; cfg.voice = 'fast'; save(); Array.prototype.forEach.call(cast.children, function (k) { k.className = 'btn' + (k === o ? ' hot' : ''); }); hear("Hey, I'm " + c[0] + ". I turned off your lights. You're welcome, genius."); }); cast.appendChild(o); }); item('Who he sounds like', 'Tap one to hear it. New ones download first.', []); b.appendChild(cast); }
    var pt = range(cfg.pitch, 0.8, 1.5, 0.05, function (v) { cfg.pitch = v; save(); }); pt.onchange = function () { hear(); }; item('Pitch', 'Right is squeakier and faster, left is deeper', pt);
    item('Reply speed', lastTook || 'Shows how long his last answer took', seg('patience', [[500, 'Quick'], [800, 'Normal'], [1300, 'Patient']]));
    item('"Hey Twerp"', 'Listens on the Echo only, until he hears his name', seg('wake', [['off', 'Off'], ['picky', 'Picky'], ['normal', 'Normal'], ['eager', 'Eager']], ears)); item('"Okay Twerp" and "Twerp"', 'Not while he sleeps. Turn off if he butts in', seg('names', [[true, 'On'], [false, 'Off']], ears));
    item('Hearing', "Turn up if he can't hear you across the room", range(cfg.gain, 1, 24, 1, function (v) { cfg.gain = v; save(); })); item('How random is he', '', seg('antics', [['calm', 'Calm'], ['normal', 'Normal'], ['wild', 'Unhinged']], function () { antic(cfg.antics === 'wild' ? 'sneeze' : 'glance'); }));
    item('Keep listening', 'So you can talk back without his name', seg('follow', [[true, 'Always'], ['ask', 'If he asks'], [false, 'Off']])); item('Jellyfin address', 'For playing your own music', text('jf', 'http://192.168.1.50:8096')); item('Jellyfin key', 'Dashboard, then API Keys, in Jellyfin', text('jfkey', 'Paste it here', 'password')); item('Captions', '', seg('captions', [[true, 'On'], [false, 'Off']])); item('Clock', '', seg('h24', [[false, '12 hour'], [true, '24 hour']], everySecond)); item('Temperature', '', seg('unit', [['auto', 'Auto'], ['f', '°F'], ['c', '°C']], loadWeather));
    item('Town for weather', 'Blank uses your Home Assistant location', text('place', 'Chicago', 'text', findTown)); item('Sleep at night', 'Only "Hey Twerp" or a 3 second hold wakes him', seg('nightOn', [[true, 'On'], [false, 'Off']], everySecond));
    function hour(k) { var o = btn('btn', '', function () { cfg[k] = (+cfg[k] + 1) % 24; save(); show(); }); function show() { var h = +cfg[k]; o.textContent = cfg.h24 ? h + ':00' : (h % 12 || 12) + (h < 12 ? ' AM' : ' PM'); } show(); return o; } item('Asleep from', 'Tap to move an hour later', [hour('nightFrom'), el('span', '', 'to'), hour('nightTo')]);
    item('Android', '', [btn('btn', 'Android settings', function () { if (N) N.openAndroidSettings(); }), btn('btn', 'Lineage home', function () { if (N) N.openLauncher(); })]); b.appendChild(el('p', 'note', 'Twerp 1.4. No ads, no accounts. "Hey Twerp" is spotted on the Echo itself. After that, your voice goes to your Home Assistant, then to whatever speech and AI you picked there. Weather is from Open-Meteo and pictures are from Wikimedia Commons. Radio stations are from Radio Browser.'));
  }
};
function voiceNote() { var f = engines.filter(function (e) { return /piper|google_translate|cloud|edge/i.test(e); }); return voiceErr ? 'Last problem: ' + voiceErr.slice(0, 90) : f.length ? 'Using ' + (cfg.voice === 'fast' ? pickEngines()[0] || 'the default' : 'the default') : 'No fast voice found. Add Google Translate or Piper in Home Assistant.'; }
function status() { var s = $('hastat'); if (s) s.textContent = { on: 'Connected', connecting: 'Connecting', lost: "Can't reach it, trying again", unset: 'Needs an address and a token', error: 'Address or token was not accepted', off: '' }[ha.state]; }
function findTown() { if (!cfg.place) { cfg.lat = cfg.lon = null; save(); loadWeather(); return; } fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&name=' + encodeURIComponent(cfg.place)).then(function (r) { return r.json(); }).then(function (j) { var p = (j.results || [])[0]; if (!p) { caption("I couldn't find that town.", false, 4000); return; } cfg.lat = p.latitude; cfg.lon = p.longitude; save(); caption('Weather is now for ' + p.name + (p.admin1 ? ', ' + p.admin1 : '') + '.', false, 4000); loadWeather(); }).catch(function () { caption("I couldn't look that up.", false, 4000); }); }
function paint() { Eyes.color(cfg.hue); document.documentElement.style.setProperty('--hot', 'hsl(' + cfg.hue + ',100%,56%)'); }

/* ---------- touch ---------- */
var MENU = [['lights', 'Lights'], ['timers', 'Timers'], ['weather', 'Weather'], ['dash', 'Dashboard'], ['sleep', 'Sleep'], ['settings', 'Settings']];
MENU.forEach(function (m) { var b = el('button'); b.innerHTML = IC[m[0]] + '<span>' + m[1] + '</span>'; b.onclick = function () { closeMenu(); if (m[0] === 'dash') dashboard(); else if (m[0] === 'sleep') { var on = !(isNight && !(Date.now() < nightHush)); nightHush = 0; manualNight = { on: on, sched: inNight(new Date()) }; setNight.force = true; everySecond(); } else openView(m[0]); }; $('menu').appendChild(b); });
$('pclose').onclick = closePanel; $('tr').onclick = function () { openView('weather'); };
var holdT = 0; $('sleeper').addEventListener('pointerdown', function (e) {
  e.stopPropagation(); down = null; if (cfg.wake === 'off' || micBad || !N) { wakeUp(); Eyes.look('sleepy', 2200); return; } clearTimeout(holdT); caption('Zzz. Say "Hey Twerp".', true, 2500); holdT = setTimeout(function () { caption(''); wakeUp(); Eyes.look('sleepy', 2200); }, 3000);
});
['pointerup', 'pointercancel', 'pointermove'].forEach(function (k) { $('sleeper').addEventListener(k, function (e) { e.stopPropagation(); if (k !== 'pointermove') clearTimeout(holdT); }); });
var down = null, rub = 0, pokes = 0, pokeT = 0;
function ignore(t) { return t.closest && t.closest('button,input,#panel,#menu.on,#ring,.seg'); }
document.addEventListener('pointerdown', function (e) { bump(); down = null; if (ignore(e.target)) return; down = { x: e.clientX, y: e.clientY, t: Date.now(), lx: e.clientX, far: 0, dir: 0 }; rub = 0; if (mode === 'idle' && awake() && !view && !pics) { seq++; follow(e); } });
document.addEventListener('pointermove', function (e) { if (!down) return; var dx = e.clientX - down.lx; if (Math.abs(dx) > 12) { var d = dx > 0 ? 1 : -1; if (d !== down.dir) { if (down.dir) rub++; down.dir = d; } down.lx = e.clientX; } down.far = Math.max(down.far, Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y)); if (mode === 'idle' && !view && !pics && awake()) { if (rub >= 3) { Eyes.look(rub > 8 ? 'love' : 'happy', 1800); } follow(e); } });
document.addEventListener('pointerup', function (e) {
  if (!down) return; var d = down, dx = e.clientX - d.x, dy = e.clientY - d.y, W = innerWidth, H = innerHeight; down = null;
  if (rub >= 3) return; // petting, not a tap or a swipe
  if (Math.abs(dy) > H * 0.14 && Math.abs(dy) > Math.abs(dx)) { if (dy < 0) { rouse(20000); $('menu').classList.add('on'); placeEyes(); Eyes.gaze(0, 0.5); } else closeAll(); return; }
  if (Math.abs(dx) > W * 0.10) { if (pics) showPic(pics.i + (dx < 0 ? 1 : -1)); else if (!view) openView(dx < 0 ? 'weather' : 'lights'); else if (dx > 0) closePanel(); return; }
  if (d.far > 26) return; tap(e.clientX, e.clientY);
});
document.addEventListener('pointercancel', function () { down = null; });
function follow(e) { var c = Eyes.center(); Eyes.gaze((e.clientX - c.x) / (innerWidth * 0.38), (e.clientY - c.y) / (innerHeight * 0.42)); }
function tap(x, y) {
  if (mode === 'ringing') { quiet(); return; } if ($('menu').classList.contains('on')) { closeMenu(); return; }
  if (isNight && !awake()) { rouse(25000); Eyes.look('sleepy', 2200); return; } if (mode === 'speaking') { hush(); caption(''); Eyes.look('annoyed', 900); return; } if (mode === 'listening') { endAudio(); return; } if (mode === 'thinking') { hush(); caption(''); rest(); return; }
  var c = Eyes.center(), hit = !view && !pics && Math.abs(Math.abs(x - c.x) - c.u * 0.72) < c.u * 0.20 && Math.abs(y - c.y) < c.u * 0.24;
  if (hit) { clearTimeout(pokeT); pokes++; pokeT = setTimeout(function () { pokes = 0; }, 5000); if (pokes >= 2) { seq++; Eyes.shake(1); Eyes.bounce(4); Eyes.look(pokes > 4 ? 'dizzy' : pokes > 3 ? 'cry' : pokes > 2 ? 'angry' : 'annoyed', 2000); caption(pick(['OW.', 'My EYE.', 'Quit it.', 'Dude.', 'I need those.']), false, 1500); return; } }
  listen();
}
window.onBack = function () { if (mode !== 'idle' && mode !== 'ringing') { hush(); caption(''); } closeAll(); };
window.onVisible = function (on) { if (!on && mode !== 'ringing') hush(); if (on) { everySecond(); applyLight(); ears(true); } else earKey = ''; };

/* ---------- go ---------- */
Eyes.start($('eyes'), !!window.TEST); paint(); placeEyes(); everySecond(); setInterval(everySecond, 1000); ha.connect(cfg.url, cfg.token); ears(); loadWeather(); if (cfg.lat !== null) loadWeather(); if (!window.TEST) setTimeout(antic, 2500);
if (!cfg.url || !cfg.token) setTimeout(function () { caption("Hey. I'm Twerp. Swipe up for Settings and hook me up to Home Assistant.", false, 12000); }, 1200);
