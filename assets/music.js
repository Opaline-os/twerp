'use strict';
/* Music: your own songs from Jellyfin first, then free internet radio. */
function Music(cfg, onChange) {
  var self = this, el = new Audio(), list = [], at = 0, tries = 0, vol = 0.75, low = false, slow = 0, run = 0;
  var HOSTS = ['https://de1.api.radio-browser.info', 'https://de2.api.radio-browser.info', 'https://fi1.api.radio-browser.info', 'https://nl1.api.radio-browser.info'];
  self.on = false; self.paused = false; self.now = null;
  function set() { onChange(self); }
  function get(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); }
  function jf(path) { return cfg.jf.replace(/\/+$/, '') + path + (path.indexOf('?') < 0 ? '?' : '&') + 'ApiKey=' + encodeURIComponent(cfg.jfkey); }
  function songs(items) { return items.map(function (i) { return { t: i.Name, by: (i.Artists || [])[0] || i.AlbumArtist || '', u: jf('/Audio/' + i.Id + '/stream?static=true') }; }); }
  function mix(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function mine(q) {
    if (!cfg.jf || !cfg.jfkey) return Promise.resolve([]);
    var A = '/Items?Recursive=true&Limit=60&IncludeItemTypes=Audio'; if (!q) return get(jf(A + '&SortBy=Random')).then(function (r) { return songs(r.Items || []); });
    var m = /^(.+?) by (.+)$/.exec(q), s = m ? m[1] : q;
    return get(jf('/Items?Recursive=true&Limit=24&IncludeItemTypes=Audio,MusicAlbum,MusicArtist&SearchTerm=' + encodeURIComponent(s))).then(function (r) {
      var l = r.Items || [], who = m && m[2].toLowerCase(), a = l.filter(function (i) { return i.Type === 'Audio' && (!who || JSON.stringify([i.Artists, i.AlbumArtist]).toLowerCase().indexOf(who) >= 0); }), same = function (i) { return i.Name.toLowerCase() === s.toLowerCase(); };
      var ar = l.filter(function (i) { return i.Type === 'MusicArtist'; }), al = l.filter(function (i) { return i.Type === 'MusicAlbum'; });
      if (a.some(same) || (a.length && !ar.length && !al.length)) return songs(a.sort(function (x, y) { return same(y) - same(x); }));
      if (ar.length) return get(jf(A + '&ArtistIds=' + ar[0].Id)).then(function (x) { return mix(songs(x.Items || [])); });
      if (al.length) return get(jf(A + '&SortBy=ParentIndexNumber,IndexNumber&ParentId=' + al[0].Id)).then(function (x) { return songs(x.Items || []); }); return songs(a);
    });
  }
  function ask(path, h) { h = h || 0; return get(HOSTS[h] + path).catch(function (e) { if (h + 1 < HOSTS.length) return ask(path, h + 1); throw e; }); }
  function radio(q) {
    var base = '/json/stations/search?hidebroken=true&order=clickcount&reverse=true&limit=25', w = q.replace(/\b(music|songs?|radio|station|tunes|stuff)\b/g, '').trim() || 'pop'; w = { 'hip hop': 'hiphop', lofi: 'lofi', 'lo-fi': 'lofi', christmas: 'christmas', 'video game': 'video game music' }[w] || w;
    function clean(l) { var seen = {}; return (l || []).filter(function (s) { var k = s.name.trim().toLowerCase(); if (s.hls || !s.url_resolved || !/MP3|AAC|OGG/i.test(s.codec) || Parse.blocked(s.name + ' ' + s.tags) || seen[k]) return false; seen[k] = 1; return true; }).map(function (s) { return { t: s.name.trim().slice(0, 60), by: 'Radio', u: s.url_resolved, live: true }; }); }
    return ask(base + '&tag=' + encodeURIComponent(w) + '&tagExact=true&language=english').then(clean).then(function (l) { if (l.length >= 3) return l; return ask(base + '&name=' + encodeURIComponent(w)).then(clean).then(function (n) { return l.concat(n); }); });
  }
  // Resolves with what started, or null when there is nothing like it.
  self.play = function (q) {
    q = (q || '').toLowerCase().trim(); if (Parse.blocked(q)) return Promise.resolve(null); var any = !q || /^(music|something|anything|a song|songs|tunes|my music|my songs)$/.test(q), me = ++run;
    return mine(any ? '' : q).catch(function (e) { console.log('jellyfin: ' + e.message); return []; }).then(function (l) { return l.length ? l : / by /.test(q) ? [] : radio(any ? 'pop' : q); }).then(function (l) { if (me !== run || !l.length) return null; list = l; at = 0; tries = 0; go(); return list[0]; });
  };
  function go() { var x = self.now = list[at]; self.on = true; self.paused = false; el.src = x.u; el.volume = low ? 0.06 : vol; var p = el.play(); if (p) p.catch(function (e) { if (e.name === 'NotSupportedError') fail(); }); clearTimeout(slow); slow = setTimeout(fail, 12000); set(); }
  function fail() { clearTimeout(slow); if (!self.on || self.paused) return; console.log('music: could not play ' + (self.now || {}).t); if (++tries > 6 || list.length < 2) { self.stop(); if (self.onfail) self.onfail(); return; } at = (at + 1) % list.length; go(); }
  el.onplaying = function () { clearTimeout(slow); tries = 0; }; el.onerror = function () { if (self.on && el.src) fail(); }; el.onended = function () { self.next(); };
  self.next = function () { if (!list.length) return null; at = (at + 1) % list.length; go(); return self.now; };
  self.pause = function () { if (!self.on) return; self.paused = true; clearTimeout(slow); el.pause(); set(); };
  self.resume = function () { if (!self.now) return false; if (self.now.live || !self.on) go(); else { self.paused = false; el.play(); set(); } return true; };
  self.stop = function () { run++; clearTimeout(slow); if (!self.on) return; self.on = self.paused = false; el.pause(); el.removeAttribute('src'); el.load(); set(); };
  self.duck = function (v) { low = v; el.volume = v ? 0.06 : vol; };
}
