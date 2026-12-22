'use strict';
/* Twerp's eyes. Every look is a set of numbers; springs carry the eyes from one look to the next. */
var Eyes = (function () {
  // w,h size | top,bot lid cover 0..1 | tilt inner(-)/outer(+) slope | tc,bc lid curve | p pupil size | x,y gaze | r rotate | dy lift
  var BASE = { w: 1, h: 1, top: 0.04, bot: 0, tilt: 0, tc: 0.10, bc: 0, p: 1, r: 0, dy: 0, dx: 0 };
  function L(o, l, r) { return { both: o || {}, l: l || {}, r: r || {} }; }
  var LOOKS = {
    neutral: L(), 
    happy: L({ bot: 0.32, bc: 0.24, top: 0.02, w: 1.06, h: 0.96, p: 1.08 }),
    laugh: L({ bot: 0.60, bc: 0.52, top: 0.03, tc: 0.2, w: 1.14, h: 0.92 }),
    love: L({ w: 1.08, h: 1.08, bot: 0.10, bc: 0.13, p: 1.25 }),
    excited: L({ w: 1.12, h: 1.14, top: 0, p: 1.3, dy: -0.06 }),
    sad: L({ top: 0.26, tilt: 0.24, bot: 0.05, p: 1.12, h: 0.95, dy: 0.06 }),
    cry: L({ top: 0.30, tilt: 0.30, bot: 0.12, bc: -0.05, p: 1.2, h: 0.94, dy: 0.06 }),
    angry: L({ top: 0.30, tilt: -0.36, bot: 0.14, tc: 0, p: 0.72, w: 1.04 }),
    annoyed: L({ top: 0.42, tilt: -0.10, tc: 0, bot: 0.10, p: 0.85 }),
    bored: L({ top: 0.50, tc: 0, bot: 0.06, p: 0.9, h: 0.97 }),
    suspicious: L({ top: 0.40, tc: 0, bot: 0.30, p: 0.8 }, { top: 0.48, tilt: -0.10 }, { top: 0.24, bot: 0.18 }),
    smug: L({ top: 0.44, tc: 0.02, bot: 0.18, bc: 0.15, p: 0.95 }, { top: 0.36, tilt: 0.05 }, { top: 0.46, tilt: -0.05 }),
    surprised: L({ w: 1.08, h: 1.24, top: 0, tc: 0.1, p: 0.66, dy: -0.06 }),
    scared: L({ w: 1.06, h: 1.18, top: 0, tilt: 0.1, p: 0.42 }),
    thinking: L({ top: 0.18, p: 0.86 }, { top: 0.36, h: 0.9, bot: 0.12 }, { top: 0.06, h: 1.06 }),
    confused: L({ p: 0.85 }, { h: 0.80, top: 0.30, r: -0.06 }, { h: 1.16, top: 0, r: 0.07, dy: -0.06 }),
    listening: L({ w: 1.05, h: 1.13, top: 0, p: 1.16, dy: -0.02 }),
    sleepy: L({ top: 0.60, tc: 0.02, bot: 0.10, tilt: 0.07, p: 1, h: 0.94, dy: 0.05 }),
    asleep: L({ top: 0.86, tc: 0.42, bot: 0.03, w: 1.05, h: 0.80, dy: 0.12 }),
    wink: L({ bot: 0.22, bc: 0.28 }, {}, { top: 0.52, bot: 0.50, bc: 0.34, w: 1.1 }),
    dizzy: L({ w: 1.04, h: 1.06, top: 0 }),
    focus: L({ top: 0.26, bot: 0.20, tc: 0, p: 0.92, w: 1.02 })
  };
  var PUPIL = { love: 'heart', excited: 'star', dizzy: 'swirl' };
  var KEYS = Object.keys(BASE);

  var cv, cx, W = 0, H = 0, dpr = 1, hue = null, glow = null, body = null, iris = null, dim = 1;
  var look = 'neutral', hold = 0, gaze = { x: 0, y: 0 }, held = null, level = 0, lvl = 0, tears = [], zs = [], song = false, parts = [], sky = '';
  var S = [{}, {}], G = { x: 0, y: 0, vx: 0, vy: 0 }, P = { x: 0.5, y: 0.5, s: 1, vx: 0, vy: 0, vs: 0 }, place = { x: 0.5, y: 0.5, s: 1 };
  var blink = 0, blinkT = -1, nextBlink = 1500, shake = 0, squash = 0, vsq = 0, spin = 0, last = 0, mode = 'idle';
  [0, 1].forEach(function (i) { KEYS.forEach(function (k) { S[i][k] = BASE[k]; S[i]['v' + k] = 0; }); });

  function hsl(h, s, l, a) { return 'hsla(' + h + ',' + s + '%,' + l + '%,' + (a === undefined ? 1 : a) + ')'; }
  function color(h, sat) {
    hue = h; sat = sat === undefined ? 100 : sat;
    var c = document.createElement('canvas'), g, x; c.width = c.height = 256; x = c.getContext('2d');
    g = x.createRadialGradient(128, 128, 20, 128, 128, 128);
    g.addColorStop(0, hsl(h, sat, 55, 0.55)); g.addColorStop(0.45, hsl(h, sat, 50, 0.20)); g.addColorStop(1, hsl(h, sat, 45, 0));
    x.fillStyle = g; x.fillRect(0, 0, 256, 256); glow = c;
    // The glowing eye itself, painted once and reused every frame.
    c = document.createElement('canvas'); c.width = c.height = 512; x = c.getContext('2d');
    g = x.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, hsl(h + 9, sat, 78)); g.addColorStop(0.42, hsl(h, sat, 58)); g.addColorStop(1, hsl(h - 17, sat, 44));
    x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    g = x.createRadialGradient(256, 236, 120, 256, 256, 330);
    g.addColorStop(0, hsl(h + 12, sat, 80, 0.30)); g.addColorStop(0.55, hsl(h, sat, 50, 0)); g.addColorStop(1, hsl(h - 28, sat, 18, 0.72));
    x.fillStyle = g; x.fillRect(0, 0, 512, 512); body = c;
    c = document.createElement('canvas'); c.width = c.height = 256; x = c.getContext('2d');
    g = x.createRadialGradient(128, 150, 8, 128, 128, 126);
    g.addColorStop(0, '#04050a'); g.addColorStop(0.62, '#07070d'); g.addColorStop(0.82, hsl(h - 14, sat * 0.7, 13)); g.addColorStop(1, hsl(h - 18, sat * 0.8, 20));
    x.fillStyle = g; x.beginPath(); x.arc(128, 128, 126, 0, 7); x.fill();
    x.save(); x.beginPath(); x.arc(128, 128, 118, 0, 7); x.clip();
    g = x.createRadialGradient(128, 214, 6, 128, 200, 84);
    g.addColorStop(0, hsl(h, sat, 62, 0.62)); g.addColorStop(1, hsl(h, sat, 40, 0)); x.fillStyle = g; x.fillRect(0, 100, 256, 156);
    x.restore(); iris = c;
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  }
  function want(i, k) {
    var e = LOOKS[look] || LOOKS.neutral, one = i ? e.r : e.l;
    return one[k] !== undefined ? one[k] : e.both[k] !== undefined ? e.both[k] : BASE[k];
  }
  function spring(o, k, t, dt, f, z) {
    var vk = 'v' + k; o[vk] += (f * f * (t - o[k]) - 2 * z * f * o[vk]) * dt; o[k] += o[vk] * dt;
  }
  function bodyPath(c, w, h) {
    // A superellipse-ish blob: rounder than a rounded box, chunkier than an oval.
    var a = w / 2, b = h / 2, k = 0.80;
    c.moveTo(0, -b); c.bezierCurveTo(a * k, -b, a, -b * k, a, 0); c.bezierCurveTo(a, b * k, a * k, b, 0, b);
    c.bezierCurveTo(-a * k, b, -a, b * k, -a, 0); c.bezierCurveTo(-a, -b * k, -a * k, -b, 0, -b);
  }
  function lids(e, side, w, h) {
    var bl = blink, top = e.top + (0.60 - Math.min(0.6, e.top)) * bl, bot = e.bot + (0.41 - Math.min(0.41, e.bot)) * bl;
    var t = e.tilt * side * h * 0.5 * (1 - bl * 0.6), y0 = -h / 2 + top * h, y1 = h / 2 - bot * h, a = w * 0.5;
    // tc bows the upper lid up (positive) - or down when asleep; bc lifts the middle of the lower lid.
    var tc = (look === 'asleep' ? e.tc : -e.tc * (1 - bl)) * h * 0.5, bc = -e.bc * h * 0.62 * (1 - bl * 0.7);
    var edge = bot < 0.02 ? h * 0.05 : 0;
    var gapY = Math.max(0, y1 - y0), rt = Math.min(w * 0.13, gapY * 0.4) * Math.min(1, (top + Math.abs(e.tilt)) * 6), rb = Math.min(w * 0.10, gapY * 0.35) * Math.min(1, bot * 7);
    return { rt: Math.max(0, rt), rb: Math.max(0, rb), a: a, l: y0 - t, r: y0 + t, m: y0 + tc, bl: y1 + edge, bm: y1 + bc + edge };
  }
  function lidPath(c, q) {
    // Rounded corners where a lid meets the side of the eye.
    var a = q.a, t = q.rt, b = q.rb, mt = q.m + (q.m - (q.l + q.r) / 2), mb = q.bm + (q.bm - q.bl);
    c.moveTo(-a, q.l + t); c.quadraticCurveTo(-a, q.l, -a + t, q.l + (q.r - q.l) * t / (2 * a));
    c.quadraticCurveTo(0, mt, a - t, q.r - (q.r - q.l) * t / (2 * a)); c.quadraticCurveTo(a, q.r, a, q.r + t);
    c.lineTo(a, q.bl - b); c.quadraticCurveTo(a, q.bl, a - b, q.bl); c.quadraticCurveTo(0, mb, -a + b, q.bl); c.quadraticCurveTo(-a, q.bl, -a, q.bl - b); c.closePath();
  }
  function heart(c, r) {
    c.moveTo(0, r * 0.95); c.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.8, -r * 1.15, 0, -r * 0.42); c.bezierCurveTo(r * 0.8, -r * 1.15, r * 1.5, -r * 0.1, 0, r * 0.95);
  }
  function star(c, r, a) {
    for (var i = 0; i < 10; i++) { var q = i % 2 ? r * 0.50 : r * 1.08, t = a + i * Math.PI / 5 - Math.PI / 2; c[i ? 'lineTo' : 'moveTo'](Math.cos(t) * q, Math.sin(t) * q); } c.closePath();
  }
  function eye(i, now) {
    var e = S[i], side = i ? 1 : -1, u = Math.min(W * 0.48, H) * 0.50 * P.s, c = cx;
    var breathe = Math.sin(now / (look === 'asleep' ? 1300 : 1700)) * 0.012, talk = lvl * 0.13;
    var w = u * 1.0 * e.w * (1 + squash * 0.10 + blink * 0.05 - talk * 0.25), h = u * 1.14 * e.h * (1 - squash * 0.14 - blink * 0.05 + breathe + talk);
    var gap = u * 0.72, X = P.x * W + side * gap + G.x * u * 0.10 + e.dx * u, Y = P.y * H + e.dy * u + G.y * u * 0.08 - talk * u * 0.35 + breathe * u * 1.4;
    if (shake > 0) { X += Math.sin(now / 17 + i) * shake * u * 0.05; }
    if (look === 'scared') X += Math.sin(now / 23) * u * 0.012;
    // The eye you look toward grows a touch, which reads as his head turning.
    var turn = 1 + G.x * side * 0.07; w *= turn; h *= (1 + G.x * side * 0.05);
    var open = Math.max(0, 1 - e.top - e.bot) * (1 - blink);
    c.save(); c.translate(X, Y); c.rotate(e.r * 1.0);
    c.globalAlpha = (0.55 + 0.45 * open + lvl * 0.3) * dim; var q = lids(e, side, w, h), mid = Math.max(-h / 2, Math.min(h / 2, (q.m + q.bm) / 2)) * 0.9; c.drawImage(glow, -w * 1.2, mid - h * (0.65 + 0.45 * open), w * 2.4, h * (1.3 + 0.9 * open)); c.globalAlpha = 1;
    if (look === 'asleep' && e.top > 0.6) { closed(c, w, h, u); c.restore(); return; }
    c.beginPath(); bodyPath(c, w, h); c.clip(); c.beginPath(); lidPath(c, q); c.clip();
    c.drawImage(body, -w / 2 - 1, -h / 2 - 1, w + 2, h + 2);
    if (look !== 'asleep') {
      var pr = u * 0.29 * e.p * (1 + Math.sin(now / 900) * 0.012 + lvl * 0.08), gx = G.x * (w / 2 - pr * 0.62), gy = G.y * (h / 2 - pr * 0.62), kind = PUPIL[look];
      gx -= side * u * 0.035; c.save(); c.translate(gx, gy);
      if (kind) {
        var pop = pr * (1 + Math.sin(now / 160) * 0.05) * 1.02; c.beginPath();
        if (kind === 'heart') { c.fillStyle = '#e8213f'; heart(c, pop); c.fill(); }
        else if (kind === 'star') { c.fillStyle = '#0b0b12'; star(c, pop * 1.12, Math.sin(now / 300) * 0.2); c.fill(); }
        else {
          c.strokeStyle = '#0b0b12'; c.lineWidth = u * 0.045; c.lineCap = 'round'; spin = now / 180 * side;
          for (var t = 0; t < 15; t += 0.3) { var rr = t / 15 * pr * 1.35; c[t ? 'lineTo' : 'moveTo'](Math.cos(t + spin) * rr, Math.sin(t + spin) * rr); } c.stroke();
        }
      } else c.drawImage(iris, -pr, -pr * 1.04, pr * 2, pr * 2.08);
      if (kind !== 'swirl') {
        // Reflections stay with the room, so they lag behind the pupil.
        c.fillStyle = 'rgba(255,255,255,.96)'; c.beginPath(); c.ellipse(-pr * 0.34 - G.x * pr * 0.12, -pr * 0.40 - G.y * pr * 0.1, pr * 0.27, pr * 0.31, -0.5, 0, 7); c.fill();
        c.fillStyle = 'rgba(255,255,255,.70)'; c.beginPath(); c.arc(pr * 0.40 - G.x * pr * 0.12, pr * 0.34, pr * 0.11, 0, 7); c.fill();
        if (look === 'sad' || look === 'cry') { c.beginPath(); c.arc(pr * 0.05, pr * 0.62, pr * 0.16, 0, 7); c.fill(); }
      }
      c.restore();
    }
    // Shadow the upper lid throws on the eye.
    var g = c.createLinearGradient(0, q.m - h * 0.02, 0, q.m + h * 0.20); g.addColorStop(0, hsl(hue - 30, 90, 8, 0.62 * Math.min(1, open * 1.6))); g.addColorStop(1, hsl(hue - 30, 90, 8, 0));
    c.fillStyle = g; c.fillRect(-w, q.m - h, w * 2, h * 1.2);
    // Glassy sweep across the top.
    c.fillStyle = 'rgba(255,255,255,.13)'; c.beginPath(); c.ellipse(-w * 0.10, -h * 0.40, w * 0.36, h * 0.11, -0.10, 0, 7); c.fill();
    c.restore();
    if (dim < 1) { c.fillStyle = 'rgba(0,0,0,' + (1 - dim) + ')'; c.fillRect(X - w, Y - h, w * 2, h * 2); }
    if (look === 'cry' && Math.random() < 0.05) tears.push({ x: X + side * w * 0.22, y: Y + h * 0.32, v: 0, r: u * 0.055 });
  }
  function closed(c, w, h, u) {
    c.lineCap = 'round'; c.lineWidth = u * 0.085; c.strokeStyle = hsl(hue, 100, 58, dim); c.beginPath();
    c.moveTo(-w * 0.40, h * 0.04); c.quadraticCurveTo(0, h * 0.40, w * 0.40, h * 0.04); c.stroke();
  }
  function extras(dt) {
    var c = cx, i, q;
    for (i = tears.length - 1; i >= 0; i--) {
      q = tears[i]; q.v += 500 * dt; q.y += q.v * dt; c.fillStyle = 'rgba(130,205,255,.9)';
      c.beginPath(); c.moveTo(q.x, q.y - q.r * 2); c.quadraticCurveTo(q.x + q.r * 1.3, q.y, q.x, q.y + q.r); c.quadraticCurveTo(q.x - q.r * 1.3, q.y, q.x, q.y - q.r * 2); c.fill();
      if (q.y > H + 20) tears.splice(i, 1);
    }
    if (look === 'asleep') { if (Math.random() < dt * 0.45 && zs.length < 3) zs.push({ t: 0, c: 'z', x: P.x * W + W * 0.21 * P.s }); }
    else if (song && Math.random() < dt * 0.9 && zs.length < 4) zs.push({ t: 0, c: Math.random() < 0.5 ? '\u266a' : '\u266b', x: P.x * W + (Math.random() < 0.5 ? -1 : 0.86) * W * 0.27 * P.s });
    for (i = zs.length - 1; i >= 0; i--) {
      q = zs[i]; q.t += dt * 0.28; if (q.t > 1) { zs.splice(i, 1); continue; }
      c.globalAlpha = Math.sin(q.t * Math.PI) * 0.8 * dim; c.fillStyle = hsl(hue, 90, 65); c.font = '600 ' + (H * (0.05 + q.t * 0.07)) + 'px Fredoka, sans-serif';
      c.fillText(q.c, q.x + Math.sin(q.t * 7) * 10 + q.t * 40, P.y * H - H * 0.13 - q.t * H * 0.27); c.globalAlpha = 1;
    }
  }
  function weather(dt) {
    var n = sky === 'rain' ? 34 : sky === 'snow' ? 30 : 0, c = cx, i, q;
    while (parts.length < n) parts.push({ x: Math.random() * W, y: Math.random() * H, z: 0.35 + Math.random() * 0.65, o: Math.random() * 6 });
    if (parts.length > n) parts.length = n;
    if (!n) return;
    c.strokeStyle = 'rgba(120,170,255,.26)'; c.fillStyle = 'rgba(215,230,255,.42)'; c.lineWidth = 1.5; c.beginPath();
    for (i = 0; i < n; i++) {
      q = parts[i];
      if (sky === 'rain') { q.y += (380 + 260 * q.z) * dt; q.x -= 45 * dt; c.moveTo(q.x, q.y); c.lineTo(q.x + 2, q.y - 16 * q.z); }
      else { q.o += dt; q.y += (18 + 30 * q.z) * dt; q.x += Math.sin(q.o) * 14 * dt; c.moveTo(q.x + 3 * q.z, q.y); c.arc(q.x, q.y, 2.6 * q.z, 0, 7); }
      if (q.y > H + 16) { q.y = -10; q.x = Math.random() * (W + 40); } if (q.x < -10) q.x = W;
    }
    if (sky === 'rain') c.stroke(); else c.fill();
  }
  function step(now, dt) {
    var i, k, n;
    for (n = 0; n < 2; n++) { // two half steps keep the springs steady when a frame runs long
      for (i = 0; i < 2; i++) for (k = 0; k < KEYS.length; k++) spring(S[i], KEYS[k], want(i, KEYS[k]), dt / 2, 17, 0.62);
      spring(G, 'x', gaze.x, dt / 2, 21, 0.78); spring(G, 'y', gaze.y, dt / 2, 21, 0.78);
      spring(P, 'x', place.x, dt / 2, 9, 0.86); spring(P, 'y', place.y, dt / 2, 9, 0.86); spring(P, 's', place.s, dt / 2, 9, 0.86);
      vsq += (-260 * squash - 15 * vsq) * dt / 2; squash += vsq * dt / 2;
    }
    lvl += (level - lvl) * Math.min(1, dt * 18); shake = Math.max(0, shake - dt * 1.8);
    if (blinkT < 0 && look !== 'asleep' && now > nextBlink) { blinkT = 0; nextBlink = now + 1800 + Math.random() * 4600; if (Math.random() < 0.16) nextBlink = now + 260; }
    if (blinkT >= 0) { blinkT += dt; blink = blinkT < 0.07 ? blinkT / 0.07 : blinkT < 0.10 ? 1 : Math.max(0, 1 - (blinkT - 0.10) / 0.12); if (blinkT > 0.22) { blinkT = -1; blink = 0; } }
    if (hold && now > hold) { hold = 0; look = 'neutral'; }
  }
  function draw(now, dt) {
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); weather(dt); eye(0, now); eye(1, now); extras(dt);
  }
  var clock = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    if (ts - last < 30) return; // about 30 frames a second: smooth, and easy on the Echo
    var dt = Math.min(0.06, (ts - last) / 1000); last = ts; clock = ts; if (document.hidden) return;
    step(ts, dt); draw(ts, dt);
  }
  return {
    start: function (canvas, manual) { cv = canvas; cx = cv.getContext('2d'); color(45); resize(); window.addEventListener('resize', resize); if (!manual) requestAnimationFrame(frame); },
    // For tests: move time forward by hand.
    tick: function (ms) { var n = Math.max(1, Math.round(ms / 33)); for (var i = 0; i < n; i++) { clock += 33; step(clock, 0.033); } draw(clock, 0.033); },
    look: function (name, ms) { if (!LOOKS[name]) name = 'neutral'; if (name !== look) { vsq += 1.6; } look = name; hold = ms ? clock + ms : 0; },
    gaze: function (x, y) { gaze.x = Math.max(-1, Math.min(1, x)); gaze.y = Math.max(-1, Math.min(1, y)); },
    place: function (x, y, s) { place.x = x; place.y = y; place.s = s; },
    drift: function (x, y) { place.x = x; place.y = y; },
    level: function (v) { level = v; }, blink: function () { blinkT = 0; }, shake: function (v) { shake = v; }, bounce: function (v) { vsq += v; },
    noBlink: function (ms) { nextBlink = clock + ms; }, color: color, song: function (v) { song = v; }, sky: function (s) { sky = s; }, dim: function (v) { dim = v; },
    current: function () { return look; }, center: function () { return { x: P.x * W, y: P.y * H, u: Math.min(W * 0.48, H) * 0.50 * P.s }; }, looks: Object.keys(LOOKS), resize: resize
  };
})();
