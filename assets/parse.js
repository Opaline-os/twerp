'use strict';
/* Turning words into things to do. Pure functions, so they can be tested without an Echo. */
var Parse = (function () {
  var ONES = { zero: 0, a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, ninety: 90 };
  function digits(t) {
    t = t.toLowerCase().replace(/[’']/g, "'").replace(/\b(twenty|thirty|forty|fifty)[ -](one|two|three|four|five|six|seven|eight|nine)\b/g, function (m, x, y) { return ONES[x] + ONES[y]; });
    return t.replace(/\b[a-z]+\b/g, function (w) { return w !== 'a' && w !== 'an' && ONES.hasOwnProperty(w) ? ONES[w] : w; });
  }
  function duration(t) {
    t = digits(t).replace(/\bhalf an? hour\b/g, '30 minutes').replace(/\bquarter (of )?an? hour\b/g, '15 minutes').replace(/\bhalf a minute\b/g, '30 seconds').replace(/(\d+) and a half (hours?|minutes?)/g, '$1.5 $2');
    var s = 0, hit = false, re = /(\d+(?:\.\d+)?|\ban?)[ -]*(hours?|hrs?|minutes?|mins?|seconds?|secs?)\b( and a half)?/g, m;
    while ((m = re.exec(t))) { var n = /^a/.test(m[1]) ? 1 : +m[1], u = /^h/.test(m[2]) ? 3600 : /^m/.test(m[2]) ? 60 : 1; s += (n + (m[3] ? 0.5 : 0)) * u; hit = true; }
    return hit ? Math.round(s) : 0;
  }
  // "7", "7:30 pm", "6 30 am", "noon" -> a Date in the future
  function clock(t, now) {
    t = digits(t).replace(/\bnoon\b/, '12:00 pm').replace(/\bmidnight\b/, '12:00 am').replace(/\b([ap])\.? ?m\b\.?/g, '$1m');
    var m = /\b(\d{1,2})(?:[: ](\d{2}))? ?(am|pm)?\b/.exec(t); if (!m) return null;
    var h = +m[1], mi = +(m[2] || 0), ap = m[3] || (/morning/.test(t) ? 'am' : /(afternoon|evening|tonight|night)/.test(t) ? 'pm' : ''); if (h > 23 || mi > 59) return null;
    var d = new Date(now); d.setSeconds(0, 0);
    if (ap) { d.setHours(h % 12 + (ap === 'pm' ? 12 : 0), mi); if (/tomorrow/.test(t)) d.setDate(new Date(now).getDate() + 1); else if (d <= now) d.setDate(d.getDate() + 1); return d; }
    d.setHours(h, mi); if (/tomorrow/.test(t)) { d.setDate(d.getDate() + 1); return d; }
    if (h > 12 || h === 0) { if (d <= now) d.setDate(d.getDate() + 1); return d; }
    d.setHours(h % 12, mi); while (d <= now) d.setTime(d.getTime() + 432e5); return d; // the next time the clock reads that
  }
  function spell(s) {
    var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60, o = [];
    if (h) o.push(h + (h > 1 ? ' hours' : ' hour')); if (m) o.push(m + (m > 1 ? ' minutes' : ' minute')); if (x) o.push(x + (x > 1 ? ' seconds' : ' second')); return o.join(' and ');
  }
  function command(text, now) {
    var t = text.toLowerCase().replace(/[.!?,]+$/g, '').replace(/^((hey|ok|okay),? )?twerp,? /, '').replace(/^(can|could|would|will) you (please )?/, '').replace(/^please /, '').replace(/ please$/, '').trim(), m;
    if (/^(stop|cancel|shut up|be quiet|never ?mind|quiet|hush)$/.test(t)) return { do: 'stop' };
    if (/^(what time is it|what's the time|tell me the time|what is the time)( right now| now)?$/.test(t)) return { do: 'time' };
    if (/^(what day is it|what's today|what's the date|what is the date|what day is today|what's today's date)( today)?$/.test(t)) return { do: 'date' };
    if (/^(repeat that|say that again|what did you say|come again|huh|what was that)$/.test(t)) return { do: 'repeat' };
    if (/^(how's|what's|what is|how is) the weather( like)?( today| right now| outside| now)?$/.test(t)) return { do: 'wx' };
    if (/^flip a coin$/.test(t)) return { do: 'coin' }; if ((m = /^roll (?:a|the|an?|some)? ?(?:(\d+)[- ]sided )?(?:dice|die|d(\d+))$/.exec(digits(t)))) return { do: 'dice', n: +(m[1] || m[2] || 6) };
    if (/^(pause|pause (it|that|this|the (music|song|radio)|music))$/.test(t)) return { do: 'pause' }; if (/^(resume|unpause|keep playing|play|continue)( it| the (music|song)| music)?$/.test(t) && !/^play (the )?music$/.test(t)) return { do: 'resume' };
    if (/^(next|skip|next (song|track|station|one)|skip (it|this|that|this (song|one)|the song)|play the next (song|one))$/.test(t)) return { do: 'next' };
    if (/^(stop|turn off|shut off|kill|end) (the |this |that )?(music|song|radio|tunes)$/.test(t)) return { do: 'nomusic' }; if (/^(what's|what is|who's|who is) (playing|this song|this|singing|singing this|this by)( right now)?$|^what song is (this|playing)$/.test(t)) return { do: 'playing' };
    if (!/\b(games?|trivia|chess|rock paper|hide and seek|a? ?joke|video|movie|dead)\b/.test(t) && (m = /^(?:play|put on|listen to|start playing)(?: me| us)?(?: some| a little| any| a| the)?(?: (.+))?$/.exec(t))) return { do: 'music', q: (m[1] || '').replace(/ (from|on|using) (jellyfin|the radio|optis)$/, '').trim() };
    if ((m = /^(?:remember|don't forget|keep in mind)(?: that)? (.{4,160})$/.exec(t)) && !/^(when|how|the time|what|who)\b/.test(m[1])) return { do: 'remember', what: m[1] };
    if (/^(what do you remember|what do you know about me|what have i told you)( about me)?$/.test(t)) return { do: 'recall' }; if ((m = /^forget (?:that |about )?(.+)$/.exec(t))) return { do: 'forget', what: m[1] };
    if (/\b(cancel|stop|delete|clear|turn off)\b.*\b(timers?|alarms?)\b/.test(t)) return { do: 'clear', what: /alarm/.test(t) ? 'alarm' : 'timer' };
    if (/\b(how (long|much time)|time left)\b.*\b(timer|left)\b/.test(t)) return { do: 'left' };
    if (/\btimer\b/.test(t) || /^remind me in\b/.test(t)) { var s = duration(t); if (s) { m = /(?:called|named|for (?:the|my)) ([a-z ]{2,24})$/.exec(t) || /\bto ([a-z ]{2,40})$/.exec(t) || /\b([a-z]+) timer\b/.exec(t); var n = m ? m[1].replace(/^(a|an|the|my|minute|second|hour|another|new|minutes|seconds|hours)$/, '').trim() : ''; return { do: 'timer', seconds: s, name: n }; } if (/^(open|show)/.test(t)) return { do: 'open', what: 'timers' }; return { do: 'timer', seconds: 0 }; }
    if (/^wake me up (at|in|tomorrow)|\balarm\b.*\b(for|at)\b/.test(t)) { var dd = /\bin\b/.test(t) && duration(t); return { do: 'alarm', at: dd ? new Date(+now + dd * 1000) : clock(t.replace(/^.*?\b(for|at|up)\b/, ''), +now) }; }
    if (/^(show|open|pull up|bring up|go to)( me)?( the| my)? ?(twerp home|dashboard|home assistant)$/.test(t)) return { do: 'dashboard' };
    if (/^(show|open|pull up)( me)?( the| my)? ?(weather|forecast)( .*)?$/.test(t)) return { do: 'open', what: 'weather' };
    if (/^(show|open|pull up)( me)?( the| my)? ?(lights?|light switches)$/.test(t)) return { do: 'open', what: 'lights' };
    if (/^(show|open|pull up)( me)?( the| your)? ?settings$/.test(t)) return { do: 'open', what: 'settings' };
    if (/^(go to sleep|good ?night|night mode|nap time)$/.test(t)) return { do: 'sleep' };
    if (/^(wake up|good morning|rise and shine)$/.test(t)) return { do: 'wake' };
    if ((m = /^(?:set |turn |change )?(?:the |your )?(volume|brightness)(?: to| at)? (\d{1,3})(?: ?%| percent)?$/.exec(digits(t)))) return { do: 'set', what: m[1], value: Math.min(100, +m[2]) / 100 };
    if ((m = /^(?:turn |set )?(?:the |your )?(volume|brightness) (up|down)$/.exec(t) || /^turn (up|down) (?:the |your )?(volume|brightness)$/.exec(t))) return { do: 'nudge', what: /up|down/.test(m[1]) ? m[2] : m[1], by: /up/.test(m[0]) ? 0.15 : -0.15 };
    if (/^(louder|quieter)$/.test(t)) return { do: 'nudge', what: 'volume', by: t === 'louder' ? 0.15 : -0.15 };
    if ((m = /^(?:show|find|pull up|get|bring up)(?: me| us)?(?: some| a few| a| an| the| more)? ?(?:pictures?|photos?|images?|pics?)(?: of| about)? (.+)$/.exec(t))) return { do: 'pics', q: strip(m[1]) };
    if ((m = /^what (?:does|do|did) (.+?) look like$/.exec(t))) return { do: 'pics', q: strip(m[1]), ask: true };
    if ((m = /^show (?:me|us) (.+)$/.exec(t)) && !/\b(how|what|why|where|when|who|camera|door|light|lights|timers?|alarms?|video|list|calendar|yourself|your)\b/.test(m[1])) return { do: 'pics', q: strip(m[1]), ask: true };
    if ((m = /^(?:do|make|show me|give me)(?: a| an| your)? ?(happy|laugh|laughing|love|heart eyes|excited|sad|cry|crying|angry|mad|annoyed|bored|suspicious|smug|surprised|scared|confused|sleepy|wink|dizzy)(?: face| look| eyes)?$/.exec(t))) return { do: 'face', look: mood(m[1]) };
    return null;
  }
  function strip(q) { return q.replace(/^(some|a|an|the|my) /, '').replace(/[^\w\s'-]/g, ' ').trim(); }
  var ALIAS = { mad: 'angry', crying: 'cry', laughing: 'laugh', 'heart eyes': 'love', heart: 'love', shocked: 'surprised', curious: 'thinking', sarcastic: 'smug', proud: 'smug', tired: 'sleepy', joy: 'happy', amused: 'happy', worried: 'scared', evil: 'smug', cool: 'smug', silly: 'dizzy', disgusted: 'annoyed', skeptical: 'suspicious' };
  var MOODS = ['neutral', 'happy', 'laugh', 'love', 'excited', 'sad', 'cry', 'angry', 'annoyed', 'bored', 'suspicious', 'smug', 'surprised', 'scared', 'thinking', 'confused', 'sleepy', 'wink', 'dizzy'];
  function mood(w) { w = (w || '').toLowerCase().trim(); w = ALIAS[w] || w; return MOODS.indexOf(w) >= 0 ? w : ''; }
  // The assistant can put [happy] or [show: red panda] in a reply; those are for Twerp, not for speaking.
  function reply(text) {
    var look = '', show = '', acts = [], out = String(text || '').replace(/[\[\(\*]\s*(show|pic|picture|image|mood|face|look|timer|alarm|music|play|remember|open|volume|pause|next|stop music)\s*(?:[:=]\s*([^\]\)\*]+))?[\]\)\*]/gi, function (m, k, v) {
      k = k.toLowerCase(); v = (v || '').trim(); if (!v && !/^(pause|next|stop music)$/.test(k)) return m; if (/^(mood|face|look)$/.test(k)) look = look || mood(v); else if (/^(show|pic|picture|image)$/.test(k)) show = show || strip(v.toLowerCase()); else acts.push({ k: k === 'play' ? 'music' : k, v: v }); return ' ';
    }).replace(/\[\s*([a-z ]{3,12})\s*\]/gi, function (m, w) { var x = mood(w); if (x) { look = look || x; return ' '; } return m; });
    out = out.replace(/\*\*|__|`|^#+ /gm, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
    var tagged = !!look; return { text: out, look: look || guess(out), show: show, tagged: tagged, acts: acts };
  }
  // An answer to "a timer for how long?": anything with a length in it, or a bare number, which means minutes.
  function howLong(t) { var s = duration(t), m; if (s) return s; m = /^\D{0,14}(\d{1,3})\W*$/.exec(digits(t)); return m ? +m[1] * 60 : 0; }
  // How much of a half-arrived answer is safe to speak: whole sentences, never cutting a [tag] or a number like 3.5 in two.
  function sentence(s) {
    var end = 0, re = /[.!?]+["')\]]*(?=\s)|\n/g, m; while ((m = re.exec(s))) { var h = s.slice(0, m.index + m[0].length); if (h.lastIndexOf('[') > h.lastIndexOf(']') || /\b(mr|mrs|ms|dr|st|vs|etc|e\.g|i\.e)\.$/i.test(h)) continue; if (h.replace(/\[[^\]]*\]/g, '').trim().length < 2) continue; end = h.length; } return end;
  }
  function guess(t) {
    if (/\b(haha|lol|lmao|joke|hilarious|funny)\b/i.test(t)) return 'laugh'; if (/\b(love|adorable|cute|aww+)\b/i.test(t)) return 'love';
    if (/\b(sorry|unfortunately|sad|can't|cannot|couldn't|unable)\b/i.test(t)) return 'sad'; if (/\b(awesome|amazing|incredible|congrat\w*|yes!|let's go)\b/i.test(t)) return 'excited';
    if (/\b(not sure|don't know|didn't (catch|understand)|unclear)\b/i.test(t)) return 'confused'; if (/\b(careful|danger\w*|warning|scary)\b/i.test(t)) return 'scared';
    if (/\b(wow|whoa|surpris\w*|no way)\b/i.test(t)) return 'surprised'; if (/\b(actually|obviously|genius|told you)\b/i.test(t)) return 'smug'; if (/\b(turned|done|okay|sure|got it|set)\b/i.test(t)) return 'happy'; return 'neutral';
  }
  var NO = /\b(nud\w*|naked|sex\w*|porn\w*|nsfw|genital\w*|penis\w*|vagina\w*|breasts?|boobs?|butts?|erotic\w*|fetish\w*|bdsm|topless|lingerie|gore|gory|corpses?|cadavers?|autops\w*|beheading\w*|suicide|self.?harm|mutilat\w*|execution|lynching\w*)\b/i;
  return { command: command, duration: duration, clock: clock, spell: spell, reply: reply, sentence: sentence, howLong: howLong, blocked: function (s) { return NO.test(s.replace(/_/g, ' ')); }, mood: mood };
})();
if (typeof module !== 'undefined') module.exports = Parse;
