// =====================================================================
// Settings: graphics presets (start on Potato), every option on its own,
// rebindable controls, audio, gameplay. Saved in this browser/app.
// =====================================================================
(function () {
  const W = window.W, KEY = 'tanop_settings_v2';
  const PRESETS = {
    potato: { renderScale: 0.6, dpr: 1, shadows: 0, grass: 5000, grassR: 26, treeDist: 700, treeNear: 60, terrainDetail: 0.55, water: 0, viewDist: 1600, aa: false, cityDetail: 450, windows: 0, post: 0, bloom: 0.6, grade: 1, vignette: 1, grain: 0 },
    low: { renderScale: 0.75, dpr: 1, shadows: 0, grass: 12000, grassR: 36, treeDist: 1000, treeNear: 100, terrainDetail: 0.75, water: 0.5, viewDist: 2600, aa: false, cityDetail: 650, windows: 0, post: 0, bloom: 0.6, grade: 1, vignette: 1, grain: 0 },
    medium: { renderScale: 1, dpr: 1, shadows: 1, grass: 28000, grassR: 50, treeDist: 1500, treeNear: 240, terrainDetail: 1, water: 1, viewDist: 4000, aa: true, cityDetail: 900, windows: 0, post: 1, bloom: 0.6, grade: 1, vignette: 1, grain: 0 },
    high: { renderScale: 1, dpr: 1.5, shadows: 2, grass: 45000, grassR: 70, treeDist: 2200, treeNear: 380, terrainDetail: 1.4, water: 1, viewDist: 6000, aa: true, cityDetail: 1300, windows: 0, post: 1, bloom: 0.8, grade: 1, vignette: 1, grain: 1 },
    ultra: { renderScale: 1, dpr: 2, shadows: 3, grass: 70000, grassR: 100, treeDist: 4500, treeNear: 450, terrainDetail: 2.2, water: 1, viewDist: 12000, aa: true, cityDetail: 1800, windows: 1, post: 1, bloom: 0.9, grade: 1, vignette: 1, grain: 1 },
    extreme: { renderScale: 1, dpr: 2, shadows: 3, grass: 140000, grassR: 150, treeDist: 9000, treeNear: 800, terrainDetail: 3.5, water: 1, viewDist: 20000, aa: true, cityDetail: 2600, windows: 1, post: 1, bloom: 1.0, grade: 1, vignette: 1, grain: 1 }
  };
  const ACTIONS = {
    forward: ['KeyW', 'Move forward'], back: ['KeyS', 'Move back'], left: ['KeyA', 'Move left'], right: ['KeyD', 'Move right'],
    sprint: ['ShiftLeft', 'Sprint / fast camera'], jump: ['Space', 'Jump / up (fly)'], down: ['KeyC', 'Down (fly)'],
    fly: ['KeyF', 'Toggle fly mode'], interact: ['KeyE', 'Interact (keypads, doors)'], map: ['KeyM', 'Map'], timelapse: ['KeyT', 'Time-lapse (hold)'],
    camUp: ['KeyE', 'Spectate: camera up'], camDown: ['KeyQ', 'Spectate: camera down'],
    nextShot: ['Space', 'Spectate: next shot'], tour: ['Tab', 'Spectate: back to tour'], dropIn: ['Enter', 'Spectate: drop in and play'],
    music: ['KeyN', 'Next radio station'], phone: ['KeyP', 'Phone'], weather: ['KeyU', 'Cycle weather'], radio: ['KeyY', 'Radio wheel (hold)'], viewMore: ['BracketRight', 'Render distance +'], viewLess: ['BracketLeft', 'Render distance −'], hud: ['KeyH', 'Hide / show HUD'], fps: ['F3', 'Show FPS']
  };
  const DEFAULTS = Object.assign({
    preset: 'potato', fov: 70, showFps: false, nightBright: 1.0,
    mouseSens: 1.0, invertY: false, headBob: true,
    master: 0.8, music: 0.55, ambience: 0.7, musicOn: true,
    timeMode: 'cycle', introReplay: 0, dayMinutes: 48, weather: 'auto', subtitles: true
  }, PRESETS.potato);
  W.Settings = {
    presets: PRESETS, actions: ACTIONS, defaults: DEFAULTS,
    load() {
      let s = {}; try { s = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
      this.data = Object.assign({}, DEFAULTS, s.data || {}); this.keys = {};
      for (const a in ACTIONS) this.keys[a] = (s.keys && s.keys[a]) || ACTIONS[a][0]; if (this.keys.weather === 'KeyY') this.keys.weather = 'KeyU';
      this.q = this.data; this.name = this.data.preset;
    },
    save() { try { localStorage.setItem(KEY, JSON.stringify({ data: this.data, keys: this.keys })); } catch (e) {} },
    set(k, v) { this.data[k] = v; if (k in PRESETS.potato) this.data.preset = 'custom'; this.name = this.data.preset; this.save(); W.emit('settings', k); },
    applyPreset(name) { Object.assign(this.data, PRESETS[name]); this.data.preset = name; this.name = name; this.save(); W.emit('settings', 'preset'); },
    bind(action, code) { this.keys[action] = code; this.save(); },
    resetAll() { this.data = Object.assign({}, DEFAULTS); this.q = this.data; for (const a in ACTIONS) this.keys[a] = ACTIONS[a][0]; this.save(); W.emit('settings', 'preset'); }
  };
  // action helpers (used everywhere instead of raw key codes)
  W.key = (a) => W.Input.down(W.Settings.keys[a]);
  W.keyHit = (a) => W.Input.hit(W.Settings.keys[a]);
  W.keyName = (code) => (code || '').replace(/^Key/, '').replace(/^Digit/, '').replace('ShiftLeft', 'Left Shift').replace('ShiftRight', 'Right Shift').replace('ControlLeft', 'Left Ctrl').replace('AltLeft', 'Left Alt').replace(/^Arrow/, 'Arrow ');
})();
