// =====================================================================
// Notifications panel (top right): your current quest pinned on top,
// then the latest notifications (texts, calls, radio, places) sliding in.
// Phone (P): home screen with apps — Messages, Contacts (calls),
// Radio, Map, GPS Home, Quests, Camera (hide HUD), Settings.
// =====================================================================
(function () {
  const W = window.W, N = (W.Notify = { list: [] }), PH = (W.Phone = { open: false });
  let box, phone, screen;
  const esc = (t) => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  const ICON = { quest: '★', msg: '💬', call: '📞', radio: '♪', map: '📍', info: 'ℹ', money: '$' };
  const COL = { quest: '#ffcf3a', msg: '#3cff8a', call: '#39d7ff', radio: '#ff2bd6', map: '#ff8a3c', info: '#b9c2cc', money: '#4cff8a' };
  function css() {
    const s = document.createElement('style'); s.textContent = `
    #notif{position:fixed;right:16px;top:58px;width:280px;z-index:28;font-family:Arial,sans-serif;pointer-events:none;display:flex;flex-direction:column;align-items:flex-end;gap:6px}
    #notif .q{display:flex;gap:8px;align-items:baseline;max-width:100%;background:rgba(8,10,18,.55);backdrop-filter:blur(6px);border-left:2px solid #ffcf3a;padding:6px 10px;border-radius:6px;opacity:.92}
    #notif .q small{color:#ffcf3a;font:700 9px Arial;letter-spacing:.2em;flex:none}#notif .q b{color:#e9edf2;font:600 12px Arial;line-height:1.35}
    #notif .it{display:flex;gap:8px;align-items:center;max-width:100%;background:rgba(8,10,18,.55);backdrop-filter:blur(6px);padding:6px 10px 6px 8px;border-radius:6px;opacity:0;transition:opacity .5s ease,transform .5s ease;transform:translateY(-4px)}
    #notif .it.in{opacity:.92;transform:none}#notif .it.out{opacity:0}
    #notif .dot{width:6px;height:6px;border-radius:50%;flex:none}
    #notif .tx{min-width:0}#notif .tx b{color:#e9edf2;font:600 12px Arial}#notif .tx span{display:block;color:#9aa4b0;font:11px Arial;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    #notif .tx i{color:#6c7684;font:normal 10px Arial;margin-left:6px}
    #phone{position:fixed;right:40px;bottom:-640px;width:300px;height:600px;z-index:45;border-radius:42px;background:#0b0c10;border:3px solid #2a2d34;box-shadow:0 30px 80px #000c,inset 0 0 0 6px #000;transition:bottom .45s cubic-bezier(.2,.9,.3,1.1);font-family:Arial,sans-serif;overflow:hidden}
    #phone.on{bottom:30px}#phone .notch{position:absolute;left:50%;top:10px;transform:translateX(-50%);width:90px;height:22px;background:#000;border-radius:14px;z-index:3}
    #phone .scr{position:absolute;inset:8px;border-radius:34px;overflow:hidden;background:radial-gradient(circle at 30% 20%,#ff2bd6 0,#5a1a7a 35%,#0d1030 75%);color:#fff}
    #phone .bar{display:flex;justify-content:space-between;padding:14px 24px 0;font:700 13px Arial}#phone .big{text-align:center;font:200 58px Arial;margin-top:26px}#phone .date{text-align:center;font:13px Arial;opacity:.8}
    #phone .apps{display:grid;grid-template-columns:repeat(4,1fr);gap:16px 6px;padding:34px 16px 0}#phone .app{display:flex;flex-direction:column;align-items:center;gap:5px;cursor:pointer;font:11px Arial}
    #phone .app i{width:50px;height:50px;border-radius:14px;display:grid;place-items:center;font-style:normal;font-size:24px;box-shadow:0 4px 10px #0006;transition:transform .15s}#phone .app:hover i{transform:scale(1.1)}
    #phone .pg{position:absolute;inset:0;background:#0f1117;display:flex;flex-direction:column}#phone .pg h3{margin:44px 18px 8px;font:800 24px Arial}#phone .back{position:absolute;top:40px;right:16px;cursor:pointer;color:#39d7ff;font:700 13px Arial}
    #phone .ls{overflow:auto;flex:1;padding:0 12px 20px}#phone .row{display:flex;gap:10px;align-items:center;padding:10px 8px;border-radius:12px;cursor:pointer}#phone .row:hover{background:#1b1e27}
    #phone .av{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font:800 16px Arial;flex:none}#phone .row b{display:block;font:700 14px Arial}#phone .row span{color:#8a93a0;font:12px Arial}
    #phone .bub{background:#1f6fff;color:#fff;padding:9px 12px;border-radius:16px 16px 16px 4px;margin:6px 40px 6px 0;font:13px Arial;line-height:1.4;background:#262a35}
    #phone .call{position:absolute;inset:0;background:linear-gradient(#0d3a4a,#05080d);display:flex;flex-direction:column;align-items:center;padding-top:90px;gap:10px}#phone .call .av{width:90px;height:90px;font-size:36px}
    #phone .end{margin-top:auto;margin-bottom:60px;width:64px;height:64px;border-radius:50%;background:#e8352c;display:grid;place-items:center;font-size:26px;cursor:pointer}
    #phone .st{display:flex;justify-content:space-between;align-items:center}#phone .st.on b{color:#ff2bd6}#phone .np{margin:4px 18px 10px;padding:12px;border-radius:14px;background:linear-gradient(135deg,#ff2bd6,#39d7ff);font:700 13px Arial}
    #phone .ctl{display:flex;gap:10px;justify-content:center;margin:6px}#phone .ctl button{background:#1b1e27;color:#fff;border:none;border-radius:20px;padding:8px 16px;cursor:pointer;font:700 13px Arial}
    #phone .hint{position:absolute;bottom:12px;left:0;right:0;text-align:center;font:11px Arial;color:#ffffff99}`;
    document.head.appendChild(s);
  }
  // ---------------- notifications ----------------
  // subtle stack: each notification gets its own element that fades in once and fades out on its own
  // (the old version rebuilt the whole panel on every push, so every item replayed its slide-in and the panel looked like it crept inward)
  const LIFE = 8000, MAX = 3; let seq = 0, qEl = null;
  const ready = () => !W.Intro || !W.Intro.done || W.Intro.done();
  N.quest = (text) => { N.q = text; renderQuest(); };
  N.push = function (kind, title, text) {
    N.list.unshift({ id: ++seq, kind, title, text, t: W.Sky ? W.Sky.clock() : '', born: null }); if (N.list.length > 12) N.list.splice(12).forEach(hide);
    if (kind === 'msg' || kind === 'call') { (PH.inbox = PH.inbox || []).push({ from: title, text }); }
  };
  function renderQuest() {
    if (!box) return; if (!N.q) { if (qEl) { qEl.remove(); qEl = null; } return; }
    if (!qEl) { qEl = document.createElement('div'); qEl.className = 'q'; box.prepend(qEl); }
    qEl.innerHTML = `<small>QUEST</small><b>${esc(N.q)}</b>`;
  }
  function show(n) {
    n.born = performance.now(); const el = n.el = document.createElement('div'); el.className = 'it';
    el.innerHTML = `<div class="dot" style="background:${COL[n.kind] || '#fff'}"></div><div class="tx"><b>${esc(n.title)}<i>${n.t}</i></b>${n.text ? `<span>${esc(n.text)}</span>` : ''}</div>`;
    (qEl ? qEl.after(el) : box.prepend(el)); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
  }
  function hide(n) { if (!n.el || n.gone) return; n.gone = true; const el = n.el; el.classList.add('out'); setTimeout(() => el.remove(), 600); }
  N.update = () => {
    if (!box) return; const vis = (W.state === 'play' || W.state === 'phone') && !document.getElementById('hud').classList.contains('ghost');
    box.style.display = vis ? '' : 'none'; if (!vis) return;
    const now = performance.now();
    // nothing but the quest line until the intro is over; queued notifications show up afterwards (only the newest few)
    if (ready()) { const pending = N.list.filter(n => !n.born && !n.gone); pending.slice(MAX).forEach(n => n.gone = true); pending.slice(0, MAX).reverse().forEach(show); }
    const live = N.list.filter(n => n.el && !n.gone); live.forEach((n, i) => { if (now - n.born > LIFE || i >= MAX) hide(n); });
  };

  // ---------------- phone ----------------
  const CONTACTS = [
    { n: 'Jen (Realtor)', c: '#ffcf3a', lines: ['Hey! Settling in okay? The keys are yours, the place is yours. Welcome to Tanop!', 'Neighbours say the coffee on Main is the best in the city.'] },
    { n: 'Marco', c: '#39d7ff', lines: ["Yo, you made it out of Ashino! Come find me downtown when you're ready to make some real money.", "Can't talk now, I'm at the garage. Later."] },
    { n: 'Mom', c: '#ff8ab4', lines: ['Did you eat today? Call me when you have the furniture set up, I want pictures!', 'I love you. Be safe in that big city.'] },
    { n: 'Tanop Taxi', c: '#f2c200', lines: ['Tanop Taxi, where to? ... Sorry, all our drivers are busy right now.'] },
    { n: 'Tanop FC Tickets', c: '#4cff8a', lines: ['Next home match: Saturday 7:30 PM at the stadium. Tickets at the gate!'] }
  ];
  PH.inbox = [{ from: 'Mom', text: 'Text me when you get to Tanop safe.' }];
  const APPS = [
    ['msg', 'Messages', '💬', '#3cff8a'], ['contacts', 'Contacts', '📞', '#39d7ff'], ['radio', 'Radio', '📻', '#ff2bd6'], ['map', 'Map', '🗺️', '#ff8a3c'],
    ['home', 'GPS Home', '🏠', '#4cff8a'], ['quests', 'Quests', '★', '#ffcf3a'], ['camera', 'Camera', '📷', '#b9c2cc'], ['settings', 'Settings', '⚙️', '#8a93a0']
  ];
  function homeScr() {
    const d = new Date(); screen.innerHTML = `<div class="bar"><span>${W.Sky.clock()}</span><span>5G ▮▮▮ 87%</span></div><div class="big">${W.Sky.clock()}</div><div class="date">${d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} · Tanop City</div>
      <div class="apps">${APPS.map(([id, n, ic, c]) => `<div class="app" data-a="${id}"><i style="background:${c}">${ic}</i>${n}</div>`).join('')}</div><div class="hint">P or Esc to put the phone away</div>`;
    screen.querySelectorAll('.app').forEach(a => a.onclick = () => openApp(a.dataset.a));
  }
  const page = (title, body) => { screen.innerHTML = `<div class="pg"><span class="back">‹ Home</span><h3>${title}</h3><div class="ls">${body}</div></div>`; screen.querySelector('.back').onclick = homeScr; };
  function openApp(id) {
    if (id === 'msg') { page('Messages', PH.inbox.slice().reverse().map(m => `<div class="row" style="flex-direction:column;align-items:flex-start"><b>${esc(m.from)}</b><div class="bub">${esc(m.text)}</div></div>`).join('')); }
    else if (id === 'contacts') { page('Contacts', CONTACTS.map((c, i) => `<div class="row" data-c="${i}"><div class="av" style="background:${c.c};color:#111">${c.n[0]}</div><div><b>${esc(c.n)}</b><span>mobile</span></div></div>`).join('')); screen.querySelectorAll('[data-c]').forEach(r => r.onclick = () => call(CONTACTS[+r.dataset.c])); }
    else if (id === 'radio') { if (W.Intro && !W.Intro.done()) page('Radio', '<div class="row"><div><b>Locked</b><span>The radio unlocks once you have moved in to your new place.</span></div></div>'); else radioScr(); }
    else if (id === 'map') { close(); W.MapUI.openMap(true); }
    else if (id === 'home') { const h = W.Intro && W.Intro.homeAt && W.Intro.homeAt(); if (h) { W.GPS.set(h.x, h.z); N.push('map', 'GPS', 'Route set to Home'); } close(); }
    else if (id === 'quests') { page('Quests', `<div class="row" style="flex-direction:column;align-items:flex-start"><b>${esc(N.q || 'Free roam')}</b><span>${N.q ? 'In progress' : 'No active quest. Explore Tanop City, and keep your phone on: people will reach out.'}</span></div>`); }
    else if (id === 'camera') { close(); document.getElementById('hud').classList.add('ghost'); N.push('info', 'Camera', 'Photo mode · HUD hidden · press H to bring it back'); }
    else if (id === 'settings') { close(); W.UI && W.UI.open('settings'); }
  }
  let callT = null;
  function call(c) {
    screen.innerHTML = `<div class="call"><div class="av" style="background:${c.c};color:#111">${c.n[0]}</div><b style="font:700 22px Arial">${esc(c.n)}</b><span id="cst" style="color:#9ab">Calling…</span><div id="cline" style="margin:16px 22px;text-align:center;font:14px Arial;line-height:1.5;min-height:60px"></div><div class="end">✆</div></div>`;
    screen.querySelector('.end').onclick = () => { clearTimeout(callT); homeScr(); };
    callT = setTimeout(() => { const st = document.getElementById('cst'); if (!st) return; st.textContent = '00:0' + (1 + Math.floor(Math.random() * 8)); document.getElementById('cline').textContent = '“' + c.lines[Math.floor(Math.random() * c.lines.length)] + '”'; }, 1600 + Math.random() * 1200);
  }
  function radioScr() {
    const A = W.Audio, T = A.TRACKS; W.Audio.init && W.Audio.init();
    page('Radio', `<div class="np">♪ ${esc(A.nowPlaying())}</div><div class="ctl"><button id="rprev">⏮</button><button id="rtog">${W.Settings.data.musicOn ? 'Pause' : 'Play'}</button><button id="rnext">⏭</button></div>` + T.map((t, i) => `<div class="row st ${i === A.track ? 'on' : ''}" data-s="${i}"><div class="av" style="background:${['#ff2bd6', '#ffcf3a', '#39d7ff', '#ff8a3c', '#e8352c', '#8ab4e0', '#4cff8a'][i % 7]};color:#111">${t.name[0]}</div><div><b>${esc(t.name)}</b><span>${t.songs.map(esc).join(' · ')}</span></div></div>`).join(''));
    screen.querySelectorAll('[data-s]').forEach(r => r.onclick = () => { A.setStation(+r.dataset.s); if (!W.Settings.data.musicOn) W.Settings.set('musicOn', true); radioScr(); });
    document.getElementById('rprev').onclick = () => { A.setStation(A.track - 1); radioScr(); }; document.getElementById('rnext').onclick = () => { A.setStation(A.track + 1); radioScr(); };
    document.getElementById('rtog').onclick = () => { W.Settings.set('musicOn', !W.Settings.data.musicOn); radioScr(); };
  }
  function open() { if (W.state !== 'play') return; PH.open = true; PH.prev = W.state; W.state = 'phone'; document.exitPointerLock && document.exitPointerLock(); homeScr(); phone.classList.add('on'); }
  function close() { if (!PH.open) return; PH.open = false; phone.classList.remove('on'); clearTimeout(callT); if (W.state === 'phone') { W.state = 'play'; W.tryLock && W.tryLock(); } }
  PH.toggle = () => PH.open ? close() : open(); PH.close = close;
  addEventListener('keydown', (e) => {
    if (e.code === ((W.Settings.keys && W.Settings.keys.phone) || 'KeyP') && (W.state === 'play' || W.state === 'phone')) { e.preventDefault(); PH.toggle(); }
    else if (e.code === 'Escape' && PH.open) { e.stopImmediatePropagation(); close(); }
  }, true);
  // ---------------- radio wheel: hold Y, move the mouse toward a station, let go ----------------
  let wheel = null, wx = 0, wy = 0, wSel = -1, wPrev = null;
  function wheelOpen() {
    if (W.Intro && !W.Intro.done()) { N.push('radio', 'Radio', 'Unlocks once you move in to your new place'); return; }
    W.Audio.init(); const T = W.Audio.TRACKS, n = T.length; wx = wy = 0; wSel = W.Audio.track; wPrev = W.state; W.state = 'radio';
    if (!wheel) { wheel = document.createElement('div'); wheel.id = 'rwheel'; document.body.appendChild(wheel); const st = document.createElement('style'); st.textContent = `#rwheel{position:fixed;inset:0;z-index:44;display:grid;place-items:center;background:radial-gradient(circle,rgba(0,0,0,.35),rgba(0,0,0,.65));pointer-events:none;font-family:Arial}
      #rwheel svg{width:min(78vh,640px);height:min(78vh,640px);filter:drop-shadow(0 10px 40px #000)}#rwheel .sl{fill:rgba(12,14,22,.82);stroke:rgba(255,255,255,.14);stroke-width:2;transition:fill .12s}#rwheel .sl.on{fill:url(#rg)}#rwheel text{fill:#fff;font:800 15px Arial;text-anchor:middle;dominant-baseline:middle}#rwheel .sm{font:11px Arial;fill:#c9d0da}`; document.head.appendChild(st); }
    const R = 300, r0 = 110, C = 320; let svg = `<svg viewBox="0 0 640 640"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff2bd6"/><stop offset="1" stop-color="#39d7ff"/></linearGradient></defs>`;
    for (let i = 0; i < n; i++) { const a0 = (i / n) * 6.283 - 1.5708 - 3.14159 / n, a1 = a0 + 6.283 / n, P = (a, rr) => [C + Math.cos(a) * rr, C + Math.sin(a) * rr], A = P(a0, R), B = P(a1, R), c1 = P(a1, r0), d1 = P(a0, r0), m = P((a0 + a1) / 2, (R + r0) / 2);
      const nm = T[i].name.split(' — ')[0].replace(/ \d.*$/, '') || T[i].name, sub = T[i].name.includes('—') ? T[i].name.split('— ')[1] : '';
      svg += `<path class="sl" data-i="${i}" d="M${A} A${R},${R} 0 0 1 ${B} L${c1} A${r0},${r0} 0 0 0 ${d1} Z"/><text x="${m[0]}" y="${m[1] - 7}">${nm.slice(0, 14)}</text><text class="sm" x="${m[0]}" y="${m[1] + 11}">${sub.slice(0, 18)}</text>`; }
    svg += `<circle cx="${C}" cy="${C}" r="${r0 - 8}" fill="rgba(8,10,18,.9)" stroke="rgba(255,255,255,.2)"/><text id="rwc" x="${C}" y="${C - 10}" style="font:800 16px Arial">RADIO</text><text id="rws" class="sm" x="${C}" y="${C + 14}"></text><circle id="rwd" cx="${C}" cy="${C}" r="7" fill="#fff"/></svg>`;
    wheel.innerHTML = svg; wheel.style.display = ''; wheelPaint();
  }
  function wheelPaint() { const n = W.Audio.TRACKS.length; wheel.querySelectorAll('.sl').forEach(p => p.classList.toggle('on', +p.dataset.i === wSel)); const t = W.Audio.TRACKS[wSel]; wheel.querySelector('#rws').textContent = t ? (t.songs[0] || '') : ''; wheel.querySelector('#rwc').textContent = t ? t.name.split(' — ')[0].slice(0, 16) : 'RADIO OFF'; const d = Math.min(1, Math.hypot(wx, wy) / 120), a = Math.atan2(wy, wx); wheel.querySelector('#rwd').setAttribute('cx', 320 + Math.cos(a) * d * 90); wheel.querySelector('#rwd').setAttribute('cy', 320 + Math.sin(a) * d * 90); }
  function wheelClose() { if (!wheel || wheel.style.display === 'none') return; wheel.style.display = 'none'; if (W.state === 'radio') W.state = wPrev || 'play';
    if (wSel !== W.Audio.track) { W.Audio.setStation(wSel); if (!W.Settings.data.musicOn) W.Settings.set('musicOn', true); N.push('radio', 'Now playing', W.Audio.nowPlaying()); } }
  addEventListener('mousemove', (e) => { if (W.state !== 'radio') return; wx += e.movementX; wy += e.movementY; const L = Math.hypot(wx, wy); if (L > 160) { wx *= 160 / L; wy *= 160 / L; } if (L > 40) { const n = W.Audio.TRACKS.length; let a = Math.atan2(wy, wx) + 1.5708 + 3.14159 / n; a = (a % 6.283 + 6.283) % 6.283; wSel = Math.floor(a / 6.283 * n) % n; } wheelPaint(); });
  addEventListener('keydown', (e) => { if (e.repeat) return; if (e.code === ((W.Settings.keys && W.Settings.keys.radio) || 'KeyY') && W.state === 'play') { e.preventDefault(); wheelOpen(); } });
  addEventListener('keyup', (e) => { if (e.code === ((W.Settings.keys && W.Settings.keys.radio) || 'KeyY')) wheelClose(); });
  addEventListener('blur', wheelClose);
  PH.build = function () {
    css(); box = document.createElement('div'); box.id = 'notif'; document.body.appendChild(box); renderQuest();
    phone = document.createElement('div'); phone.id = 'phone'; phone.innerHTML = '<div class="notch"></div><div class="scr"></div>'; document.body.appendChild(phone); screen = phone.querySelector('.scr');
    W.Audio.onSong = () => { if (W.Settings.data.musicOn && W.ready) N.push('radio', 'Now playing', W.Audio.nowPlaying()); };
    // a couple of texts after you get settled, so the phone feels alive
    let fired = 0; setInterval(() => { if (W.state !== 'play' || !(W.Intro && W.Intro.done())) return; fired++; if (fired === 3) N.push('msg', 'Jen (Realtor)', 'Congrats on the new place! Everything is ready for you.'); if (fired === 8) N.push('msg', 'Marco', "Heard you made it to Tanop. Come find me downtown sometime."); if (fired === 14) N.push('msg', 'Mom', 'Did you eat today? Send me pictures of the house!'); }, 10000);
  };
})();
