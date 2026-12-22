'use strict';
/* Home Assistant over its websocket: sign in, call services, run the voice pipeline. */
function Hass(onState) {
  var ws = null, id = 1, wait = {}, subs = {}, url = '', token = '', tries = 0, timer = 0, beat = 0, self = this, bad = false;
  self.state = 'off'; self.base = '';
  function set(s, why) { if (self.state !== s || why) { self.state = s; onState(s, why || ''); } }
  function drop() {
    Object.keys(wait).forEach(function (k) { wait[k].no(new Error('Home Assistant connection dropped')); }); wait = {};
    Object.keys(subs).forEach(function (k) { if (subs[k].gone) subs[k].gone(); }); subs = {};
  }
  self.connect = function (u, t) {
    self.close(); bad = false; tries = 0; url = (u || '').trim().replace(/\/+$/, ''); token = (t || '').trim(); self.base = url;
    if (!url || !token) { set('unset'); return; } open();
  };
  self.close = function () { clearTimeout(timer); clearInterval(beat); if (ws) { ws.onclose = ws.onmessage = ws.onerror = null; try { ws.close(); } catch (e) {} ws = null; } drop(); };
  function open() {
    set('connecting'); var s;
    try { s = new WebSocket(url.replace(/^http/, 'ws') + '/api/websocket'); } catch (e) { set('error', 'That address does not look right'); return; }
    ws = s; s.binaryType = 'arraybuffer';
    var slow = setTimeout(function () { if (s.readyState !== 1) s.close(); }, 9000);
    s.onmessage = function (ev) {
      var list = JSON.parse(ev.data); (Array.isArray(list) ? list : [list]).forEach(function (m) {
        if (m.type === 'auth_required') s.send(JSON.stringify({ type: 'auth', access_token: token }));
        else if (m.type === 'auth_ok') { tries = 0; set('on'); clearInterval(beat); beat = setInterval(ping, 25000); }
        else if (m.type === 'auth_invalid') { bad = true; set('error', 'Home Assistant did not accept the token'); }
        else if (m.type === 'result' && wait[m.id]) { var w = wait[m.id]; delete wait[m.id]; if (m.success) w.ok(m.result); else { delete subs[m.id]; w.no(Object.assign(new Error((m.error || {}).message || 'failed'), { code: (m.error || {}).code })); } }
        else if (m.type === 'pong' && wait[m.id]) { wait[m.id].ok(); delete wait[m.id]; }
        else if (m.type === 'event' && subs[m.id]) subs[m.id].on(m.event);
      });
    };
    s.onclose = function () { clearTimeout(slow); clearInterval(beat); if (ws !== s) return; ws = null; drop(); if (bad) return; set('lost'); timer = setTimeout(open, Math.min(30000, 1000 * Math.pow(1.7, tries++))); };
  }
  function ping() {
    var s = ws, n = id++, dead = setTimeout(function () { delete wait[n]; if (s && ws === s) s.close(); }, 8000);
    wait[n] = { ok: function () { clearTimeout(dead); }, no: function () { clearTimeout(dead); } }; s.send(JSON.stringify({ id: n, type: 'ping' }));
  }
  self.send = function (msg, on, gone) {
    var n = id++;
    var p = new Promise(function (ok, no) {
      if (!ws || self.state !== 'on') { no(new Error('Not connected to Home Assistant')); return; }
      wait[n] = { ok: ok, no: no }; if (on) subs[n] = { on: on, gone: gone }; ws.send(JSON.stringify(Object.assign({ id: n }, msg)));
    }); p.id = n; return p;
  };
  self.end = function (n) { delete subs[n]; if (ws && self.state === 'on') { var k = id++; wait[k] = { ok: function () {}, no: function () {} }; ws.send(JSON.stringify({ id: k, type: 'unsubscribe_events', subscription: n })); } };
  self.audio = function (handler, bytes) { if (!ws || ws.readyState !== 1) return; var o = new Uint8Array((bytes ? bytes.length : 0) + 1); o[0] = handler; if (bytes) o.set(bytes, 1); ws.send(o); };
  // One run of the pipeline. Resolves with everything it produced.
  self.run = function (msg, on) {
    var n, out = {}, finished = false, p = new Promise(function (ok, no) {
      function done(f, v) { if (!finished) { finished = true; delete subs[n]; f(v); } }
      var r = self.send(Object.assign({ type: 'assist_pipeline/run' }, msg), function (e) {
        if (e.type === 'run-start') { out.start = e.data; out.tts = e.data.tts_output; }
        if (e.type === 'stt-end') out.heard = ((e.data.stt_output || {}).text || '').trim();
        if (e.type === 'intent-end') out.intent = e.data.intent_output;
        if (e.type === 'tts-end') out.tts = e.data.tts_output;
        if (on) on(e, out);
        if (e.type === 'error') done(no, Object.assign(new Error(e.data.message || 'failed'), { code: e.data.code }));
        if (e.type === 'run-end') done(ok, out);
      }, function () { done(no, new Error('Home Assistant connection dropped')); });
      n = r.id; r.catch(function (x) { done(no, x); });
    });
    p.cancel = function () { if (!finished) { finished = true; self.end(n); } }; return p;
  };
}
