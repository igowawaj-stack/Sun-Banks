// =====================================================================
// Menus: pause menu (Resume / Map / Settings / Title), settings with
// tabs (Graphics, Controls, Audio, Gameplay), key rebinding, map with
// fast travel, FPS counter, toasts.
// =====================================================================
(function () {
  const W = window.W, U = (W.UI = { tab: 'graphics' });
  const $ = (id) => document.getElementById(id), S = () => W.Settings;
  let resumeTo = 'play', binding = null;
  U.resumeTo = () => resumeTo;

  U.open = function (view) {
    if (W.state === 'play' || W.state === 'spectate') resumeTo = W.state;
    W.state = 'menu'; document.exitPointerLock && document.exitPointerLock();
    $('panel').classList.remove('hidden'); U.show(view || 'pause');
  };
  U.close = function () { binding = null; $('panel').classList.add('hidden'); W.state = resumeTo; if (resumeTo === 'play') W.tryLock(); };
  U.show = function (view) {
    U.view = view; const box = $('pbody');
    document.querySelectorAll('#pnav button').forEach(b => b.classList.toggle('on', b.dataset.v === view));
    if (view === 'pause') box.innerHTML = `<div class="pause"><h1>Paused</h1><p class="where">${W.regionAt(W.focus.x, W.focus.z)} · ${W.Sky.clock()}</p>
      <div class="col"><button data-a="resume" class="big">Resume</button><button data-a="newgame">↺ New Game (play intro)</button><button data-a="map">Map</button><button data-a="tanop">Go to Tanop City</button><button data-a="showroom">Go to Building Showroom</button><button data-a="roadlab">Go to Road Lab</button><button data-a="settings">Settings</button><button data-a="${resumeTo === 'spectate' ? 'play' : 'spectate'}">${resumeTo === 'spectate' ? 'Drop in and play here' : 'Switch to Spectate'}</button><button data-a="title">Quit to title</button></div></div>`;
    if (view === 'map') { W.MapUI.openMap(true); return; }
    if (view === 'settings') U.settings();
    box.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      const a = b.dataset.a;
      if (a === 'showroom') { const SR = W.Buildings.showroom, x = SR.x - SR.dir[0] * SR.len / 2 - SR.side[0] * 4, z = SR.z - SR.dir[1] * SR.len / 2 - SR.side[1] * 4; if (resumeTo === 'spectate') { W.Spec.jump(x, z); W.Spec.free.pos.y = SR.y + 30; W.Spec.free.yaw = Math.atan2(-SR.dir[0], -SR.dir[1]) + 0.35; W.Spec.free.pitch = 0.05; } else { W.Player.teleport(x, z); W.Player.yaw = Math.atan2(-SR.dir[0], -SR.dir[1]); } U.close(); W.toast('Building Showroom: walk along the street, every design is numbered'); }
      else if (a === 'tanop') { const T = W.CITIES.find(c => c.id === 'tanop'), p = (W.City.spots && W.City.spots.core) || [T.x, T.y, T.z]; if (resumeTo === 'spectate') { W.Spec.jump(p[0] - 250, p[2] + 250); W.Spec.free.pos.y = p[1] + 120; W.Spec.free.yaw = 2.4; W.Spec.free.pitch = -0.3; } else { W.Player.teleport(p[0] + 8, p[2] + 8); } U.close(); W.toast('Tanop City'); }
      else if (a === 'roadlab') { const RL = W.Roads.lab; if (resumeTo === 'spectate') { W.Spec.jump(RL.view.x, RL.view.z); W.Spec.free.pos.y = W.Terrain.height(RL.view.x, RL.view.z) + 40; W.Spec.free.yaw = Math.PI * 0.82; W.Spec.free.pitch = -0.35; } else { W.Player.teleport(RL.view.x, RL.view.z); W.Player.yaw = Math.PI; } U.close(); W.toast('Road Lab: 1 to 8 lanes, highway exit and a roundabout'); }
      else if (a === 'resume') U.close(); else if (a === 'map') U.show('map'); else if (a === 'settings') U.show('settings');
      else if (a === 'play') { resumeTo = 'play'; U.close(); W.startPlay(); } else if (a === 'spectate') { resumeTo = 'spectate'; U.close(); W.startSpectate(); }
      else if (a === 'newgame') { U.close(); W.Intro && W.Intro.newGame(); }
      else if (a === 'title') { $('panel').classList.add('hidden'); W.toTitle(); }
    });
  };

  // ---------------- settings ----------------
  const opt = (label, ctrl, help) => `<div class="row"><label>${label}${help ? `<small>${help}</small>` : ''}</label><div class="ctl">${ctrl}</div></div>`;
  const slider = (k, min, max, step, fmt) => `<input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${S().data[k]}"><span class="val" data-v="${k}">${fmt ? fmt(S().data[k]) : S().data[k]}</span>`;
  const select = (k, opts) => `<select data-k="${k}">${opts.map(([v, l]) => `<option value="${v}" ${String(S().data[k]) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const toggle = (k) => `<button class="tog ${S().data[k] ? 'on' : ''}" data-t="${k}">${S().data[k] ? 'On' : 'Off'}</button>`;
  const FMT = { bloom: v => Math.round(v * 100) + '%', renderScale: v => Math.round(v * 100) + '%', viewDist: v => (v / 1000).toFixed(1) + ' km', treeDist: v => v + ' m', grassR: v => v + ' m', grass: v => (v / 1000).toFixed(0) + 'k', fov: v => v + '°', mouseSens: v => (+v).toFixed(2) + '×', master: v => Math.round(v * 100) + '%', music: v => Math.round(v * 100) + '%', ambience: v => Math.round(v * 100) + '%', nightBright: v => Math.round(v * 100) + '%', dayMinutes: v => v + ' min', terrainDetail: v => (+v).toFixed(2) + '×' };
  U.settings = function () {
    const d = S().data, t = U.tab, box = $('pbody');
    const tabs = ['graphics', 'controls', 'audio', 'gameplay'].map(x => `<button data-tab="${x}" class="${x === t ? 'on' : ''}">${x[0].toUpperCase() + x.slice(1)}</button>`).join('');
    let body = '';
    if (t === 'graphics') body = `<div class="presets">${['potato', 'low', 'medium', 'high', 'ultra', 'extreme'].map(p => `<button data-p="${p}" class="${d.preset === p ? 'on' : ''}">${p[0].toUpperCase() + p.slice(1)}</button>`).join('')}${d.preset === 'custom' ? '<span class="custom">Custom</span>' : ''}</div>
      <p class="fps">Running at <b id="fpsnow">${Math.round(W.fps || 0)}</b> FPS. Start low, then step up while it stays smooth.</p>
      ${opt('Cinematic graphics', toggle('post'), 'HDR bloom, filmic tone mapping, colour grading, anti-aliasing. Needs a decent GPU')}
      ${opt('Bloom (neon glow)', slider('bloom', 0, 2, 0.05, FMT.bloom))}
      ${opt('Colour grading', toggle('grade'), 'Film-style contrast and warm/teal tones')}
      ${opt('Vignette + lens fringe', toggle('vignette'))}
      ${opt('Film grain', toggle('grain'))}
      ${opt('Render distance', slider('viewDist', 800, 20000, 200, FMT.viewDist), 'How far you can see. Also: [ and ] keys')}
      ${opt('Render resolution', slider('renderScale', 0.4, 1, 0.05, FMT.renderScale), 'Lower = faster, softer image')}
      ${opt('Shadows', select('shadows', [[0, 'Off'], [1, 'Low'], [2, 'High'], [3, 'Ultra']]))}
      ${opt('Tree distance', slider('treeDist', 300, 10000, 100, FMT.treeDist))}
      ${opt('Detailed trees within', slider('treeNear', 30, 1200, 10, FMT.treeDist))}
      ${opt('Grass amount', slider('grass', 0, 150000, 2000, FMT.grass))}
      ${opt('Grass distance', slider('grassR', 10, 160, 2, FMT.grassR))}
      ${opt('Realistic windows', toggle('windows'), 'Rooms you can see into (Ultra)')}
      ${opt('Detailed buildings within', slider('cityDetail', 200, 3000, 50, FMT.treeDist), 'Further away they become simple blocks')}
      ${opt('Terrain detail', slider('terrainDetail', 0.4, 4, 0.05, FMT.terrainDetail))}
      ${opt('Water quality', select('water', [[0, 'Simple'], [0.5, 'Medium'], [1, 'Full waves']]))}
      ${opt('Field of view', slider('fov', 50, 100, 1, FMT.fov))}
      ${opt('High-DPI sharpness', select('dpr', [[1, '1× (fast)'], [1.5, '1.5×'], [2, '2× (sharpest)']]))}
      ${opt('Anti-aliasing', toggle('aa'), 'Applies after reloading')}
      ${opt('Show FPS', toggle('showFps'))}`;
    if (t === 'controls') body = `${opt('Mouse sensitivity', slider('mouseSens', 0.2, 3, 0.05, FMT.mouseSens))}${opt('Invert mouse Y', toggle('invertY'))}${opt('Head bob', toggle('headBob'))}
      <h3>Keyboard</h3><p class="small">Click a key, then press the new one. Esc cancels.</p><div class="binds">${Object.keys(S().actions).map(a => `<div class="bind"><span>${S().actions[a][1]}</span><button data-bind="${a}" class="${binding === a ? 'wait' : ''}">${binding === a ? 'Press a key…' : W.keyName(S().keys[a])}</button></div>`).join('')}</div>
      <h3>Mouse</h3><p class="small">Look around: move the mouse (click the screen to capture it) or hold a mouse button and drag. Wheel: fly / camera speed. Esc: pause menu.</p>
      <button class="reset" data-reset="keys">Reset controls</button>`;
    if (t === 'audio') body = `${opt('Master volume', slider('master', 0, 1, 0.05, FMT.master))}${opt('Music', toggle('musicOn'))}${opt('Music volume', slider('music', 0, 1, 0.05, FMT.music))}${opt('World sounds', slider('ambience', 0, 1, 0.05, FMT.ambience), 'Wind, waves, birds, crickets, rain')}
      ${opt('Cutscene song', `<label class="file">${W.Intro && W.Intro.songName ? W.Intro.songName : 'Choose a song…'}<input type="file" id="cutsong" accept="audio/*"></label>`, 'Plays during the drive into Tanop City. Stays on this computer')}
      ${opt('Station', `<button class="tog" id="nexttrack">▶ Next</button><span class="val">${W.Audio.nowPlaying()}</span>`)}
      ${opt('Your own music', `<label class="file">Choose songs…<input type="file" id="musicfiles" accept="audio/*" multiple></label>${W.Audio.custom.length ? `<button class="tog" id="stopcustom">Use radio again</button>` : ''}`, 'MP3 / M4A / OGG files from your computer play as a playlist')}`;
    if (t === 'gameplay') body = `${opt('Weather', select('weather', [['auto', 'Automatic (by region)'], ['clear', 'Clear'], ['cloudy', 'Cloudy'], ['rain', 'Rain'], ['storm', 'Storm'], ['fog', 'Fog']]), 'Also: press the Weather key to cycle')}
      ${opt('Story intro', `<button class="tog" id="replayintro">↺ Play intro now</button>`, 'Starts over in Ashino: drive, cutscene, move-in. As many times as you like')}
      ${opt('Time of day', select('timeMode', [['cycle', 'Day/night cycle'], ['night', 'Always night'], ['sunset', 'Always sunset'], ['day', 'Always day']]))}
      ${opt('Length of a full day', slider('dayMinutes', 12, 120, 2, FMT.dayMinutes), 'Real minutes for 24 game hours')}${opt('Night brightness', slider('nightBright', 0.5, 2.5, 0.05, FMT.nightBright), 'Moonlight strength')}
      <button class="reset" data-reset="all">Reset all settings</button>`;
    box.innerHTML = `<div class="set"><div class="tabs">${tabs}</div><div class="tbody">${body}</div></div>`;
    box.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { U.tab = b.dataset.tab; binding = null; U.settings(); });
    box.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { S().applyPreset(b.dataset.p); U.settings(); });
    box.querySelectorAll('input[type=range]').forEach(i => i.oninput = () => { const k = i.dataset.k, v = parseFloat(i.value); S().set(k, v); const el = box.querySelector(`[data-v="${k}"]`); if (el) el.textContent = FMT[k] ? FMT[k](v) : v; const cu = box.querySelector('.presets'); if (cu && !cu.querySelector('.custom')) { cu.querySelectorAll('button').forEach(x => x.classList.remove('on')); cu.insertAdjacentHTML('beforeend', '<span class="custom">Custom</span>'); } });
    box.querySelectorAll('select').forEach(i => i.onchange = () => { const v = isNaN(+i.value) ? i.value : +i.value; S().set(i.dataset.k, v); });
    box.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { S().set(b.dataset.t, !S().data[b.dataset.t]); U.settings(); });
    box.querySelectorAll('[data-bind]').forEach(b => b.onclick = () => { binding = b.dataset.bind; U.settings(); });
    box.querySelectorAll('[data-reset]').forEach(b => b.onclick = () => { if (b.dataset.reset === 'all') S().resetAll(); else { for (const a in S().actions) S().keys[a] = S().actions[a][0]; S().save(); } U.settings(); });
    const cs = $('cutsong'); if (cs) cs.onchange = () => { if (cs.files[0]) { W.Intro.saveSong(cs.files[0]); setTimeout(() => U.settings(), 300); } }; const ri = $('replayintro'); if (ri) ri.onclick = () => { U.close(); W.Intro && W.Intro.newGame(); }; const nt = $('nexttrack'); if (nt) nt.onclick = () => { W.Audio.init(); W.Audio.next(); U.settings(); };
    const mf = $('musicfiles'); if (mf) mf.onchange = () => { W.Audio.loadFiles(mf.files); setTimeout(U.settings, 50); };
    const sc = $('stopcustom'); if (sc) sc.onclick = () => { W.Audio.stopCustom(); U.settings(); };
  };
  // key capture for rebinding
  addEventListener('keydown', (e) => {
    if (!binding) return; e.preventDefault(); e.stopImmediatePropagation();
    if (e.code !== 'Escape') S().bind(binding, e.code); binding = null; U.settings();
  }, true);

  // ---------------- map ----------------
  U.drawMap = function () {
    const cv = $('mapcv'), g = cv.getContext('2d'), Sz = cv.width = cv.height = Math.min(innerWidth - 40, innerHeight - 140);
    if (!W._mapImg) { const n = 320, c = document.createElement('canvas'); c.width = c.height = n; const gx = c.getContext('2d'), img = gx.createImageData(n, n);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = -W.HALF + (i + 0.5) / n * W.SIZE, z = -W.HALF + (j + 0.5) / n * W.SIZE, h = W.Terrain.height(x, z), k = (j * n + i) * 4; let col;
        if (h < 0) { const dd = W.clamp(-h / 30, 0, 1); col = [32 - dd * 16, 78 - dd * 34, 104 - dd * 32]; } else { const sl = W.Terrain.slope(x, z), s = W.Terrain.surface(x, z, h, sl), sh = W.clamp(1 + (W.Terrain.height(x - 30, z - 30) - h) * 0.03, 0.6, 1.4); col = [Math.sqrt(s.c[0]) * 230 * sh, Math.sqrt(s.c[1]) * 230 * sh, Math.sqrt(s.c[2]) * 230 * sh]; }
        img.data[k] = col[0]; img.data[k + 1] = col[1]; img.data[k + 2] = col[2]; img.data[k + 3] = 255; }
      gx.putImageData(img, 0, 0); W._mapImg = c; }
    g.drawImage(W._mapImg, 0, 0, Sz, Sz);
    const m = (x) => (x + W.HALF) / W.SIZE * Sz; g.font = '600 14px Inter, system-ui, sans-serif'; g.textAlign = 'center';
    for (const c of W.CITIES) { g.fillStyle = 'rgba(0,0,0,.6)'; g.fillText(c.name, m(c.x) + 1, m(c.z) + 1); g.fillStyle = '#fff'; g.fillText(c.name, m(c.x), m(c.z)); }
    const sp = resumeTo === 'spectate', fp = sp ? W.camera.position : W.Player.pos, fy = sp ? W.Spec.yaw() : W.Player.yaw;
    g.save(); g.translate(m(fp.x), m(fp.z)); g.rotate(-fy); g.fillStyle = '#ff2bd6'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 7); g.lineTo(-7, 7); g.closePath(); g.fill(); g.stroke(); g.restore();
    cv.onclick = (e) => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / Sz * W.SIZE - W.HALF, z = (e.clientY - r.top) / Sz * W.SIZE - W.HALF;
      if (sp) W.Spec.jump(x, z); else { if (W.Terrain.height(x, z) < 0 && !W.Player.fly) { W.toast('That is water. Turn on fly mode first.'); return; } W.Player.teleport(x, z); }
      U.close(); W.toast('Travelled to ' + W.regionAt(x, z)); };
  };

  // ---------------- per-frame HUD bits ----------------
  let ft = 0;
  U.update = function (dt) {
    const d = S().data, el = $('fps'); ft += dt;
    if (ft > 0.5) { ft = 0; el.classList.toggle('hidden', !d.showFps); if (d.showFps) el.textContent = Math.round(W.fps || 0) + ' FPS' + (W.renderer ? ' · ' + W.renderer.info.render.calls + ' draws · ' + Math.round(W.renderer.info.render.triangles / 1000) + 'k tris' : ''); const fn = $('fpsnow'); if (fn) fn.textContent = Math.round(W.fps || 0); }
  };
})();
