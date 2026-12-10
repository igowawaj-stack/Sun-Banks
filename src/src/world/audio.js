// =====================================================================
// Audio: original procedural music (3 stations generated live with
// WebAudio, no files needed), your own music files as a playlist, and
// world ambience: wind by altitude, ocean surf near the coast, birds by
// day, crickets at night, frogs in swamps, rain.
// =====================================================================
(function () {
  const W = window.W, A = (W.Audio = { ready: false, track: 0, custom: [], customIdx: 0 });
  let ctx, master, musicBus, ambBus, noiseBuf;
  const TRACKS = [
    { name: 'Neon Bay FM — Night Drive', bpm: 96, root: 45, prog: [[0, 3, 7, 10], [-4, 0, 3, 7], [-7, -3, 0, 5], [-2, 2, 5, 9]], wave: 'sawtooth', cut: 1400, drums: 1, arp: true },
    { name: 'Coastline — Lo-Fi', bpm: 78, root: 50, prog: [[0, 4, 7, 11], [-3, 0, 4, 9], [2, 5, 9, 12], [-5, -1, 2, 7]], wave: 'triangle', cut: 1100, drums: 0.6, arp: false },
    { name: 'Highlands — Ambient', bpm: 60, root: 43, prog: [[0, 7, 12, 16], [-5, 2, 7, 11], [-3, 4, 9, 12], [-7, 0, 5, 9]], wave: 'sine', cut: 900, drums: 0, arp: true }
  ];
  TRACKS.push(
    { name: 'Neon Bay FM — Downtown Pulse', bpm: 110, root: 47, prog: [[0, 3, 7, 10], [-2, 2, 5, 9], [-5, -2, 2, 5], [-4, 0, 3, 7]], wave: 'sawtooth', cut: 1700, drums: 1, arp: true },
    { name: 'Harbour Heat — After Hours', bpm: 88, root: 43, prog: [[0, 3, 7, 10], [-4, 0, 3, 7], [-2, 1, 5, 8], [-5, -2, 2, 5]], wave: 'sawtooth', cut: 1200, drums: 0.9, arp: false },
    { name: 'Skyline 99 — Late Night Drive', bpm: 100, root: 44, prog: [[0, 4, 7, 11], [-5, -1, 2, 7], [-3, 0, 4, 9], [-7, -3, 0, 4]], wave: 'sawtooth', cut: 1500, drums: 1, arp: true },
    { name: 'Underground — Bass', bpm: 128, root: 40, prog: [[0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-5, -2, 2]], wave: 'square', cut: 1900, drums: 1, arp: true },
    { name: 'Bayside Soul — Slow Jams', bpm: 72, root: 48, prog: [[0, 4, 7, 11], [-3, 0, 4, 9], [-5, -1, 2, 5], [-1, 2, 5, 9]], wave: 'triangle', cut: 1000, drums: 0.7, arp: false },
    { name: 'Arcade FM — Chiptune', bpm: 140, root: 52, prog: [[0, 4, 7], [-3, 0, 4], [-5, -1, 2], [-7, -3, 0]], wave: 'square', cut: 3000, drums: 0.8, arp: true },
    { name: 'Sunset Strip — Retro Pop', bpm: 118, root: 49, prog: [[0, 4, 7, 11], [-5, -1, 2, 7], [-3, 0, 4, 7], [-7, -3, 0, 4]], wave: 'sawtooth', cut: 2200, drums: 1, arp: true },
    { name: 'Midnight Rain — Dream Wave', bpm: 84, root: 41, prog: [[0, 7, 10, 15], [-4, 3, 7, 12], [-7, 0, 3, 8], [-2, 5, 9, 14]], wave: 'triangle', cut: 1300, drums: 0.5, arp: true }
  );
  TRACKS.forEach(t => { t.songs = [t.name.split(' — ')[1] || t.name]; });
  // Real-song stations (free tracks, CC BY; credits in each entry). More get added here.
  const M = (f, name, by) => ({ name, by, url: 'music/' + f + '.mp3' });
  const FILE_STATIONS = [
    { name: 'Bay Street — Hip-Hop', files: [M('alex-productions-hot-pepper', 'Hot Pepper', 'Alex-Productions'), M('alex-productions-new-one', 'New One', 'Alex-Productions'), M('friendzoned-antidepresseur', 'Antidepresseur', 'Patchworker')] },
    { name: 'Trap House FM', files: [M('barradeen-onnnn', 'Onnnn', 'ikkun'), M('mehul-choudhary-phxntxm', 'Phxntxm', 'Mehul Choudhary'), M('alex-productions-dark-trap-darkness', 'DARKNESS', 'Alex-Productions')] },
    { name: 'Drift Phonk 808', files: [M('alex-productions-night-drive-slowed', 'Night Drive (Slowed)', 'Alex-Productions'), M('alex-productions-phonk-execution', 'Phonk Execution', 'Alex-Productions'), M('alex-productions-last-call', 'Last Call', 'Alex-Productions')] },
    { name: 'Velvet — R&B & Soul', files: [M('artificial-music-city-life', 'City Life', 'Artificial.Music'), M('le-gang-night-jamz', 'Night Jamz', 'Le Gang'), M('le-gang-i-dont-need-u-2-say-anything', 'I Don\u2019t Need U 2 Say Anything', 'Le Gang')] },
    { name: 'Neon Pop 101', files: [M('2tech-audio-motivate', 'Motivate', '2TECH-AUDIO'), M('alex-productions-emotional-chill-electronic-vlog-music-sunset', 'Sunset', 'Alex-Productions'), M('roa-music-sakura-breeze', 'Sakura Breeze', 'Roa Music')] },
    { name: 'Club Tanop — House', files: [M('tubebackr-hold-on', 'Hold On', 'tubebackr'), M('alex-productions-tropical-house-music-sea', 'SEA', 'Alex-Productions'), M('punch-deck-miss-you', 'Miss You', 'Punch Deck')] },
    { name: 'Night Drive — Synthwave', files: [M('helkimer-80s-love', '80s Love', 'Helkimer'), M('jiglr-miami-life', 'Miami Life', 'jiglr'), M('the-loyalist-eastridge-turnstile', 'Eastridge Turnstile', 'The Loyalist')] },
    { name: 'Rust & Riot — Rock', files: [M('alex-productions-efficsounds-energetic-rock-hiking-free-music', 'Hiking', 'Alex-Productions & Efficsounds'), M('alex-productions-hard-as-steel', 'Hard As Steel', 'Alex-Productions'), M('alex-productions-burn-it-down', 'Burn It Down', 'Alex-Productions')] },
    { name: 'Calle Caliente — Reggaeton', files: [M('zimpl-dont-worry', 'Don\u2019t Worry', 'ZiMPL'), M('ashutosh-cuba', 'Cuba', 'ASHUTOSH'), M('mike-leite-summer-vibes', 'Summer Vibes', 'Mike Leite')] },
    { name: 'Wobble Zone — Dubstep', files: [M('alex-productions-epic-cinematic-gaming-cyberpunk-reset', 'Reset', 'Alex-Productions'), M('punch-deck-vivid', 'Vivid', 'Punch Deck'), M('maxkomusic-heroism', 'Heroism', 'MaxKoMusic')] },
    { name: 'Skyline — Future Bass', files: [M('alex-productions-burn-up', 'Burn Up', 'Alex-Productions'), M('luke-bergs-dreamcatcher', 'Dreamcatcher', 'Luke Bergs'), M('alex-productions-digital-world', 'Digital World', 'Alex-Productions')] },
    { name: 'Rainy Window — Lo-Fi', files: [M('purrple-cat-shelter', 'Shelter', 'Purrple Cat'), M('purrple-cat-wonderland', 'Wonderland', 'Purrple Cat'), M('scandinavianz-bicycles', 'Bicycles', 'Scandinavianz')] }
  ];
  FILE_STATIONS.forEach(st => { st.songs = st.files.map(x => x.name + ' — ' + x.by); });
  TRACKS.unshift(...FILE_STATIONS);
  TRACKS.push({ name: 'MY HITS — your own songs', songs: ['Load songs in Settings → Audio'], mine: true });
  A.TRACKS = TRACKS; const MINE = TRACKS.length - 1; A.MINE = MINE; A.onMine = () => A.track === MINE; A.songIdx = 0;
  A.onFiles = () => !!(TRACKS[A.track] && (TRACKS[A.track].mine || TRACKS[A.track].files));
  // Songs bundled with the game: always in MY HITS, no loading needed. Add more by dropping files in music/ and listing them here.
  const BUILTIN = [{ name: 'Burn It Down', url: 'music/burn_it_down.mp3' }];
  A.mine = BUILTIN.slice(); A.custom = A.mine; A.customIdx = -1; A.track = MINE;
  const f = (m) => 440 * Math.pow(2, (m - 69) / 12);
  A.init = function () {
    if (A.ready) { if (ctx.state !== 'running') ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ctx.createGain(); master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.connect(master);
    musicBus = ctx.createGain(); musicBus.connect(comp); ambBus = ctx.createGain(); ambBus.connect(comp);
    // reverb for music
    const conv = ctx.createConvolver(), len = ctx.sampleRate * 2.4, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    conv.buffer = ir; A.verb = ctx.createGain(); A.verb.gain.value = 0.35; A.verb.connect(conv); conv.connect(musicBus);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    // ambience beds (looping noise through filters)
    const bed = (type, freq, q) => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = freq; fl.Q.value = q || 0.7; const g = ctx.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(ambBus); s.start(); return { g, fl }; };
    A.wind = bed('lowpass', 500); A.surf = bed('lowpass', 800); A.rain = bed('highpass', 1800);
    A.chorus = bed('bandpass', 4600, 9); A.leaves = bed('bandpass', 2600, 0.9); A.hum = bed('lowpass', 140); A.gust = 0;
    A.custEl = new Audio(); A.custEl.addEventListener('ended', () => A.nextCustom());
    const ms = ctx.createMediaElementSource(A.custEl); ms.connect(musicBus);
    A.ready = true; A.apply(); A.nextBar = ctx.currentTime + 0.1; A.bar = 0;
  };
  A.apply = function () {
    if (!A.ready) return; const s = W.Settings.data;
    master.gain.value = s.master; musicBus.gain.value = s.musicOn ? s.music : 0; ambBus.gain.value = s.ambience;
    if (A.custEl) A.custEl.volume = 1;
  };
  W.on('settings', () => A.apply());
  A.next = function () {
    if (A.onFiles() && A.custom.length > 1) return A.nextCustom();
    A.setStation(A.track + 1);
  };
  A.loadFiles = function (files) {
    A.mine = A.custom = BUILTIN.concat([...files].filter(f => f.type.startsWith('audio')).map(f => ({ name: f.name.replace(/\.[^.]+$/, ''), url: URL.createObjectURL(f) })));
    A.customIdx = -1; if (A.custom.length) { A.init(); A.track = MINE; A.nextCustom(); } A.saveMine(files);
  };
  A.nextCustom = function () { if (!A.custom.length) return; A.customIdx = (A.customIdx + 1) % A.custom.length; const t = A.custom[A.customIdx]; A.custEl.src = t.url; A.custEl.play().catch(() => {}); A.onSong && A.onSong(); };
  A.stopCustom = function () { A.mine = BUILTIN.slice(); if (A.onMine()) A.custom = A.mine; if (A.custEl) A.custEl.pause(); };
  A.nowPlaying = () => (A.onFiles() && !A.onMine()) ? TRACKS[A.track].name + ' · ' + (A.custom[A.customIdx] ? A.custom[A.customIdx].name + ' — ' + A.custom[A.customIdx].by : '') : A.onMine() ? (A.custom.length && A.custom[A.customIdx] ? 'MY HITS · ' + A.custom[A.customIdx].name : 'MY HITS · load your songs in Settings → Audio') : TRACKS[A.track].name;
  A.setStation = function (i) { A.track = ((i % TRACKS.length) + TRACKS.length) % TRACKS.length; const T = TRACKS[A.track]; if (A.custEl) { A.custEl.pause(); A.custEl.removeAttribute('src'); } A.custom = T.files ? T.files.slice().sort(() => Math.random() - 0.5) : A.mine; A.customIdx = -1; if (A.onFiles() && A.custom.length && A.custEl) A.nextCustom(); A.onSong && A.onSong(); };
  const idb = (fn) => { try { const rq = indexedDB.open('neonbay_music', 1); rq.onupgradeneeded = () => rq.result.createObjectStore('f'); rq.onsuccess = () => fn(rq.result); } catch (e) { } };
  A.saveMine = (files) => idb(db => { db.transaction('f', 'readwrite').objectStore('f').put([...files].filter(f => f.type.startsWith('audio')), 'mine'); });
  idb(db => { const g = db.transaction('f').objectStore('f').get('mine'); g.onsuccess = () => { const L = g.result || []; if (L.length && A.mine.length <= BUILTIN.length) { A.mine = BUILTIN.concat(L.map(f => ({ name: (f.name || 'song').replace(/\.[^.]+$/, ''), url: URL.createObjectURL(f) }))); if (A.onMine()) { A.custom = A.mine; A.customIdx = -1; } } }; });

  // ---------------- generative music scheduler ----------------
  function note(freq, t, dur, wave, cut, vol, dest) {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = o2.type = wave; o.frequency.value = freq; o2.frequency.value = freq * 1.004; fl.type = 'lowpass'; fl.frequency.setValueAtTime(cut, t); fl.frequency.linearRampToValueAtTime(cut * 0.5, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.4, dur * 0.3)); g.gain.setValueAtTime(vol, t + dur * 0.7); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(fl); o2.connect(fl); fl.connect(g); g.connect(dest || musicBus); g.connect(A.verb); o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }
  function kick(t, v) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3); o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.32); }
  function hat(t, v, open) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; const fl = ctx.createBiquadFilter(); fl.type = 'highpass'; fl.frequency.value = 7000; const g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + (open ? 0.25 : 0.05)); s.connect(fl); fl.connect(g); g.connect(musicBus); s.start(t, Math.random()); s.stop(t + 0.3); }
  function snare(t, v) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; const fl = ctx.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = 1800; const g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); s.connect(fl); fl.connect(g); g.connect(musicBus); g.connect(A.verb); s.start(t, Math.random()); s.stop(t + 0.2); }
  function scheduleBar(t) {
    const T = TRACKS[A.track], beat = 60 / T.bpm, bar = beat * 4, ch = T.prog[A.bar % T.prog.length], r = Math.random;
    for (const n of ch) note(f(T.root + 12 + n), t, bar * 0.98, T.wave, T.cut, 0.035);
    note(f(T.root - 12 + ch[0]), t, beat * 1.9, 'sine', 400, 0.16); note(f(T.root - 12 + ch[0]), t + beat * 2, beat * 1.9, 'sine', 400, 0.14);
    if (T.arp) for (let i = 0; i < 8; i++) if (r() < 0.8) note(f(T.root + 24 + ch[(i * 3 + A.bar) % 4] + (r() < 0.2 ? 12 : 0)), t + i * beat / 2, beat * 0.45, 'square', 2200, 0.012);
    if (T.drums) for (let i = 0; i < 4; i++) { const bt = t + i * beat; if (i % 2 === 0) kick(bt, 0.5 * T.drums); else snare(bt, 0.12 * T.drums); hat(bt + beat / 2, 0.05 * T.drums); if (r() < 0.3) hat(bt, 0.03 * T.drums); }
    A.bar++; return bar;
  }
  // ---------------- nature voices (all synthesised) ----------------
  // tone(f0, f1, t0, dur, vol, pan, type): one gliding note with a soft attack/release
  function tone(f0, f1, t0, dur, vol, pan, type, out) {
    const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner(); p.pan.value = W.clamp(pan, -1, 1); o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.02, dur * 0.25)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(p); p.connect(out || ambBus); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  const R = Math.random;
  function chirp(kind, pan) {
    const t = ctx.currentTime + 0.01, far = 0.35 + R() * 0.65;   // distance: quieter + duller further away
    if (kind === 'bird') {
      // a short phrase of 2-6 notes: warbles, rising whistles, falling trills
      const style = Math.floor(R() * 4), base = 1800 + R() * 2600, n = 2 + Math.floor(R() * 5); let tt = t;
      for (let i = 0; i < n; i++) { const d = style === 2 ? 0.045 : 0.07 + R() * 0.09, f = base * (style === 0 ? 1 + i * 0.08 : style === 1 ? 1.25 - i * 0.07 : 1 + (R() - 0.5) * 0.25);
        tone(f, f * (style === 3 ? 1.6 : 0.85 + R() * 0.4), tt, d, 0.035 * far, pan); tt += d + (style === 2 ? 0.01 : 0.03 + R() * 0.05); }
    } else if (kind === 'cricket') {
      // real crickets: a pure ~4.5 kHz carrier gated into 3-4 quick pulses, repeated a couple of times
      const f = 4300 + R() * 500, reps = 1 + Math.floor(R() * 3);
      for (let k = 0; k < reps; k++) for (let i = 0; i < 4; i++) tone(f, f * 0.99, t + k * 0.45 + i * 0.032, 0.022, 0.012 * far, pan);
    } else if (kind === 'frog') {
      // ribbit: two throaty pulses through a resonant band
      const f = 260 + R() * 140, o = ctx.createOscillator(), bp = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
      o.type = 'sawtooth'; o.frequency.value = f; bp.type = 'bandpass'; bp.frequency.value = f * 3; bp.Q.value = 6; p.pan.value = pan;
      g.gain.setValueAtTime(0.0001, t); for (const s of [0, 0.13]) { g.gain.exponentialRampToValueAtTime(0.06 * far, t + s + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + s + 0.1); }
      o.connect(bp); bp.connect(g); g.connect(p); p.connect(ambBus); o.start(t); o.stop(t + 0.3);
    } else if (kind === 'owl') {
      // great horned owl: hoo, hoo-hoo, hooo
      let tt = t; for (const d of [0.32, 0.16, 0.16, 0.5]) { tone(390, 360, tt, d, 0.05 * far, pan); tt += d + 0.12; }
    }
  }
  A.update = function (dt, cam) {
    if (!A.ready || ctx.state !== 'running') return;
    const s = W.Settings.data;
    const locked = W.Intro && !W.Intro.done(); if (s.musicOn && !locked && !A.onFiles()) while (A.nextBar < ctx.currentTime + 0.6) A.nextBar += scheduleBar(A.nextBar);
    else A.nextBar = Math.max(A.nextBar, ctx.currentTime + 0.1);
    if (A.custEl) { if (!A.onFiles() && !A.custEl.paused) A.custEl.pause(); if (locked && !A.custEl.paused) A.custEl.pause(); if (s.musicOn && !locked && A.onFiles() && A.custom.length && !A.custEl.src) A.nextCustom(); if (s.musicOn && !locked && A.onFiles() && A.custom.length && A.custEl.paused && A.custEl.src) A.custEl.play().catch(() => {}); if (!s.musicOn && !A.custEl.paused) A.custEl.pause(); }
    // ambience mix from where the camera is
    const g = Math.max(W.Terrain.height(cam.x, cam.z), 0), alt = cam.y - g, d = W.coastDist(cam.x, cam.z), day = W.Sky.isDay && W.Sky.cur.stars < 0.5, b = W.biomeAt(cam.x, cam.z), rain = W.Weather.rain;
    // a NaN anywhere (camera altitude, rain, dt) used to reach an AudioParam, which throws every frame and aborts the rest of the frame
    const k = 1 - Math.exp(-(Number.isFinite(dt) ? dt : 0) * 2), fin = (v, f) => Number.isFinite(v) ? v : f, ease = (prm, to) => { const cur = fin(prm.value, 0); prm.value = fin(cur + (fin(to, 0) - cur) * k, 0); };
    const altC = fin(alt, 0);
    ease(A.wind.g.gain, 0.05 + W.clamp(altC / 300, 0, 1) * 0.25); A.wind.fl.frequency.value = 350 + W.clamp(altC / 300, 0, 1) * 500;
    ease(A.surf.g.gain, W.clamp(1 - Math.abs(fin(d, 999)) / 250, 0, 1) * (0.16 + 0.1 * Math.sin(ctx.currentTime * 0.6)) * (1 - W.clamp(altC / 200, 0, 1)));
    ease(A.rain.g.gain, fin(rain, 0) * 0.22);
    // night insect chorus (distant crickets) away from downtown; leaves rustle with wind gusts where there are trees; low hum in the city
    const city = W.cityWeight ? W.clamp(W.cityWeight(cam.x, cam.z, 150), 0, 1) : 0, low = 1 - W.clamp(altC / 80, 0, 1), dryRain = 1 - fin(rain, 0);
    A.gust = W.clamp(A.gust + (Math.random() - 0.5) * dt * 1.5, 0, 1);
    ease(A.chorus.g.gain, (day ? 0 : 0.05) * low * (1 - city * 0.8) * dryRain);
    ease(A.leaves.g.gain, (0.012 + A.gust * 0.05) * low * (1 - city * 0.7) * (1 - W.clamp(fin(d, 999) < 60 ? 1 - fin(d, 999) / 60 : 0, 0, 1)));
    ease(A.hum.g.gain, city * 0.09 * (1 - W.clamp(altC / 400, 0, 1)));
    if (alt < 60 && Math.random() < dt * (day ? (1 - rain) * (0.5 + 0.8 * (1 - city)) : 0.05)) chirp('bird', Math.random() * 2 - 1);
    if (alt < 60 && !day && city < 0.4 && Math.random() < dt * 0.03 * dryRain) chirp('owl', Math.random() * 2 - 1);
    if (alt < 60 && !day && Math.random() < dt * 2.5 * (1 - rain) * (1 - city * 0.7)) chirp('cricket', Math.random() * 2 - 1);
    if (alt < 40 && b.sw > 0.4 && Math.random() < dt * 1.5) chirp('frog', Math.random() * 2 - 1);
  };
})();