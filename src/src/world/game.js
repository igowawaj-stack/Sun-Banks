// =====================================================================
// Settings (start on the lowest preset), input, explorer controller
// (walk / swim / fly), HUD, full map with fast travel, settings panel,
// boot + main loop.
// =====================================================================
(function () {
  const W = window.W;

  // ---------------- input ----------------
  const keys = new Set(), pressed = new Set(); let mdx = 0, mdy = 0, wheel = 0;
  W.Input = { down: (k) => keys.has(k), hit: (k) => pressed.has(k), eat: (k) => pressed.delete(k), locked: false };
  addEventListener('keydown', (e) => { if (!keys.has(e.code)) pressed.add(e.code); keys.add(e.code); if (['Space', 'Tab', 'F3'].includes(e.code)) e.preventDefault(); });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  let drag = false;
  addEventListener('mousedown', (e) => { if (e.target.id === 'game') drag = true; });
  addEventListener('mouseup', () => { drag = false; });
  addEventListener('mousemove', (e) => { if (W.Input.locked || drag) { mdx += e.movementX; mdy += e.movementY; } });
  W.takeMouse = () => { const s = W.Settings.data, a = mdx * s.mouseSens, b = mdy * s.mouseSens * (s.invertY ? -1 : 1); mdx = mdy = 0; return [a, b]; };
  addEventListener('wheel', (e) => { wheel += Math.sign(e.deltaY); });
  document.addEventListener('pointerlockchange', () => { W.Input.locked = !!document.pointerLockElement; const h = document.getElementById('lockhint'); if (h) h.classList.toggle('hidden', W.Input.locked || W.state !== 'play'); });
  addEventListener('keydown', (e) => { if (e.code !== 'Escape') return; if (W.state === 'map') { W.MapUI.closeMap(); return; } if (W.state === 'play' || W.state === 'spectate') W.UI.open('pause'); else if (W.state === 'menu') W.UI.close(); });
  // ---------------- PS5 / any standard gamepad ----------------
  // Buttons are turned into the same key presses the keyboard makes (so every existing control just works);
  // the right stick drives the camera, the left stick walks (or steers with real analog in a car), R2/L2 are analog.
  //  X jump / handbrake / next shot · Square enter (cars, shops, doors, drop in) · Circle car camera · Triangle fly / tour
  //  R2 fire / gas · L2 aim / brake · R1 reload · L1 holster · L3 sprint · R3 fly down · D-pad ◀▶ weapons, ▲ map, ▼ next song
  //  Options menu · Create hide HUD
  const PADMAP = { 0: ['Space'], 2: ['KeyE', 'Enter'], 1: ['KeyV'], 3: ['KeyF', 'Tab'], 5: ['KeyR'], 4: ['KeyG'], 10: ['ShiftLeft'], 11: ['KeyC'], 12: ['KeyM'], 13: ['KeyN'], 9: ['Escape'], 8: ['KeyH'], 17: ['KeyK'] };
  const Pad = W.Pad = { connected: false, lx: 0, ly: 0, rx: 0, ry: 0, l2: 0, r2: 0, prev: [], held: new Set(), weapon: 0 };
  const key = (code, down) => { const ev = new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code, bubbles: true }); ev.fromPad = true; dispatchEvent(ev); };
  const mouse = (button, down) => { const ev = new MouseEvent(down ? 'mousedown' : 'mouseup', { button, bubbles: true }); ev.fromPad = true; dispatchEvent(ev); };
  const dz = (v, d) => Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d);
  const hold = (code, on) => { if (on && !Pad.held.has(code)) { Pad.held.add(code); key(code, true); } else if (!on && Pad.held.has(code)) { Pad.held.delete(code); key(code, false); } };
  addEventListener('gamepadconnected', (e) => { toast('🎮 ' + (/dualsense|ps5|054c/i.test(e.gamepad.id) ? 'PS5 controller' : 'Controller') + ' connected'); });
  addEventListener('gamepaddisconnected', () => { for (const c of [...Pad.held]) hold(c, false); Pad.connected = false; toast('Controller disconnected'); });
  Pad.poll = function (dt) {
    const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(g => g && g.connected); Pad.connected = !!gp; if (!gp) return;
    const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed), v = (i) => gp.buttons[i] ? gp.buttons[i].value : 0, was = (i) => !!Pad.prev[i];
    Pad.lx = dz(gp.axes[0] || 0, 0.15); Pad.ly = dz(gp.axes[1] || 0, 0.15); Pad.rx = dz(gp.axes[2] || 0, 0.12); Pad.ry = dz(gp.axes[3] || 0, 0.12); Pad.l2 = v(6) > 0.06 ? v(6) : 0; Pad.r2 = v(7) > 0.06 ? v(7) : 0;
    const inCar = W.Car && W.Car.active;
    for (const i in PADMAP) { const on = b(+i); if (on !== was(+i)) for (const c of PADMAP[i]) { if (c === 'Escape' || c === 'Enter' || c === 'Tab' || c === 'KeyK' || c === 'KeyF' && inCar) { if (on) { key(c, true); key(c, false); } } else hold(c, on); } }
    // left stick -> WASD on foot / in spectate (in a car it steers in analog instead, see car.js)
    hold('KeyW', !inCar && Pad.ly < -0.35); hold('KeyS', !inCar && Pad.ly > 0.35); hold('KeyA', !inCar && Pad.lx < -0.35); hold('KeyD', !inCar && Pad.lx > 0.35);
    // spectate free camera up/down on the triggers
    if (W.state === 'spectate') { hold('KeyQ', Pad.l2 > 0.4); hold('KeyE', Pad.r2 > 0.4 || b(2)); }
    // R2 fire / L2 aim on foot
    if (!inCar && W.state === 'play') { if (b(7) !== was(7)) mouse(0, b(7)); if (b(6) !== was(6)) mouse(2, b(6)); }
    // D-pad left/right: cycle weapons 1-9
    if (!inCar && (b(14) && !was(14) || b(15) && !was(15))) { Pad.weapon = ((Pad.weapon + (b(15) ? 1 : -1)) % 9 + 9) % 9; const c = 'Digit' + (Pad.weapon + 1); key(c, true); key(c, false); }
    // right stick -> camera (same path as the mouse, scaled by sensitivity)
    const look = 900 * dt; mdx += Math.sign(Pad.rx) * Pad.rx * Pad.rx * look; mdy += Math.sign(Pad.ry) * Pad.ry * Pad.ry * look * 0.7;
    // wheel equivalent while flying: hold L1 + stick up/down
    Pad.prev = gp.buttons.map(x => x.pressed);
  };
  // gentle rumble helper (DualSense supports it in Chrome / Edge)
  Pad.rumble = function (strong, weak, ms) { try { const gp = [...navigator.getGamepads()].find(g => g && g.connected); gp && gp.vibrationActuator && gp.vibrationActuator.playEffect('dual-rumble', { duration: ms || 120, strongMagnitude: strong, weakMagnitude: weak }); } catch (e) {} };
  W.tryLock = tryLock; function tryLock() { try { const p = document.getElementById('game').requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }

  // ---------------- explorer ----------------
  const P = (W.Player = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: -0.05, fly: false, flySpeed: 60, ground: true, bob: 0 });
  P.teleport = function (x, z) { P.pos.set(x, Math.max(W.groundAt ? W.groundAt(x, z) : W.Terrain.height(x, z), 0) + 1.8, z); P.vel.set(0, 0, 0); };
  P.update = function (dt, cam) {
    // benches: E next to one sits you down (look around freely), E / any move key stands you up
    if (P.seat) { const [ax2, ay2] = W.takeMouse(); P.yaw -= ax2 * 0.0022; P.pitch = W.clamp(P.pitch - ay2 * 0.0022, -1.2, 1.0);
      if (W.keyHit('interact') || W.key('forward') || W.key('back') || W.keyHit('jump')) { const st = P.seat; P.seat = null; P.pos.set(st.x - Math.sin(st.yaw) * 0.9, st.y + 1.8, st.z - Math.cos(st.yaw) * 0.9); W.Input.eat && W.Input.eat(W.Settings.keys.interact); return P.update(0, cam); }
      P.pos.set(P.seat.x, P.seat.y + 0.75, P.seat.z); P.vel.set(0, 0, 0); cam.position.copy(P.pos); cam.rotation.set(P.pitch, P.yaw, 0, 'YXZ'); return; }
    if (W.keyHit('interact') && W.City.benches && !(W.Car && W.Car.active)) { let b = null, bd = 1.6; for (const q of W.City.benches) { const d = Math.hypot(q.x - P.pos.x, q.z - P.pos.z); if (d < bd && Math.abs(q.y - (P.pos.y - 1.8)) < 1.5) { bd = d; b = q; } }
      const carNear = W.Car && W.Car.cars.some(c => Math.hypot(c.x - P.pos.x, c.z - P.pos.z) < 4);
      if (b && !carNear) { P.seat = b; P.yaw = b.yaw; P.pitch = -0.05; W.Input.eat && W.Input.eat(W.Settings.keys.interact); toast('Sitting · look around · E or W to stand up'); return; } }
    const [ax, ay] = W.takeMouse(); P.yaw -= ax * 0.0022; P.pitch = W.clamp(P.pitch - ay * 0.0022, -1.45, 1.45);
    if (W.keyHit('fly')) { P.fly = !P.fly; toast(P.fly ? 'Fly mode (wheel = speed)' : 'Walking'); }
    if (wheel) { P.flySpeed = W.clamp(P.flySpeed * (wheel < 0 ? 1.25 : 0.8), 8, 600); wheel = 0; }
    const f = (W.key('forward') ? 1 : 0) - (W.key('back') ? 1 : 0), s = (W.key('right') ? 1 : 0) - (W.key('left') ? 1 : 0);
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = -fz, rz = fx;
    const g = W.groundAt(P.pos.x, P.pos.z, P.pos.y - 1.7);
    if (P.fly) {
      const sp = P.flySpeed * (W.key('sprint') ? 3 : 1), cp = Math.cos(P.pitch);
      P.pos.x += (fx * cp * f + rx * s) * sp * dt; P.pos.z += (fz * cp * f + rz * s) * sp * dt; P.pos.y += (Math.sin(P.pitch) * f + (W.key('jump') ? 1 : 0) - (W.key('down') ? 1 : 0)) * sp * dt;
      P.pos.y = Math.max(P.pos.y, Math.max(g, -0.5) + 1.2);
    } else {
      const swim = g < -1.4 && P.pos.y < 0.5;
      const sp = swim ? 2.2 : W.key('sprint') ? 7.5 : 3.6, l = Math.hypot(f, s) || 1;
      const tx = (fx * f + rx * s) / l * sp, tz = (fz * f + rz * s) / l * sp;
      const acc = P.ground || swim ? 12 : 2; P.vel.x = W.damp(P.vel.x, tx, acc, dt); P.vel.z = W.damp(P.vel.z, tz, acc, dt);
      // slope limit
      const nx = P.pos.x + P.vel.x * dt, nz = P.pos.z + P.vel.z * dt, gn = W.groundAt(nx, nz, P.pos.y - 1.7);
      const curbStep = gn - g < 0.35 && gn - W.Terrain.height(nx, nz) > 0.04;
      if (!curbStep && gn - g > 0.9 * Math.hypot(P.vel.x, P.vel.z) * dt + 0.06 && !swim && gn > 0) { P.vel.x *= 0.2; P.vel.z *= 0.2; }
      P.pos.x += P.vel.x * dt; P.pos.z += P.vel.z * dt;
      // tree trunks / boulders
      const T = W.Veg.trunks; for (let i = 0; i < T.length; i += 3) { const dx = P.pos.x - T[i], dz = P.pos.z - T[i + 1], r = T[i + 2] + 0.35, d = Math.hypot(dx, dz); if (d < r && d > 1e-4) { P.pos.x = T[i] + dx / d * r; P.pos.z = T[i + 1] + dz / d * r; } }
      W.pushOut(P.pos, 0.35, P.pos.y - 1.7);
      const gg = W.groundAt(P.pos.x, P.pos.z, P.pos.y - 1.7), eye = 1.7;
      if (swim) { P.pos.y = W.damp(P.pos.y, -0.35, 4, dt); P.vel.y = 0; P.ground = false; }
      else {
        P.vel.y -= 22 * dt; P.pos.y += P.vel.y * dt;
        if (P.pos.y <= gg + eye) { P.pos.y = gg + eye; P.vel.y = 0; P.ground = true; } else P.ground = P.pos.y - (gg + eye) < 0.15;
        if (P.ground && W.keyHit('jump')) { P.vel.y = 7; P.ground = false; }
      }
      P.bob += Math.hypot(P.vel.x, P.vel.z) * dt * (P.ground ? 1.9 : 0);
    }
    P.pos.x = W.clamp(P.pos.x, -W.HALF + 5, W.HALF - 5); P.pos.z = W.clamp(P.pos.z, -W.HALF + 5, W.HALF - 5);
    const bob = P.fly || !W.Settings.data.headBob ? 0 : Math.sin(P.bob) * 0.04 * W.clamp(Math.hypot(P.vel.x, P.vel.z) / 4, 0, 1.5);
    cam.position.set(P.pos.x, P.pos.y + bob, P.pos.z);
    cam.rotation.set(P.pitch, P.yaw, Math.sin(P.bob * 0.5) * 0.004, 'YXZ');
  };

  // ---------------- HUD / panels ----------------
  const $ = (id) => document.getElementById(id);
  let toastT = 0; function toast(t) { const el = $('toast'); el.textContent = t; el.style.opacity = 1; toastT = 2.5; }
  W.toast = toast;
  let region = '';
  function hud(dt) {
    if ((toastT -= dt) < 0) $('toast').style.opacity = 0;
    const r = W.Interiors && W.Interiors.inside ? W.Interiors.inside.label : W.regionAt(W.focus.x, W.focus.z);
    if (r !== region) { region = r; const c = W.CITIES.find(c => c.name === r); $('region').innerHTML = '<i>' + (c ? 'Entering' : 'Now in') + '</i><b>' + r + '</b><em></em>' + (c ? '<span>' + c.tag + '</span>' : ''); $('region').classList.remove('show'); void $('region').offsetWidth; $('region').classList.add('show'); }
    $('clock').textContent = W.Sky.clock() + (W.Weather.rain > 0.3 ? '  · rain' : '');
  }
  const openPanel = (v) => W.UI.open(v), closePanel = () => W.UI.close();

  // ---------------- spectator: cinematic tour + free camera (no mouse capture needed) ----------------
  const Spec = (W.Spec = { auto: true, used: false, i: 0, t: 0, shots: [] });
  const tmpV = new THREE.Vector3();
  function makeShots() {
    const S = [], r = W.rng(2026), H = (x, z) => Math.max(W.Terrain.height(x, z), 0);
    for (const c of W.CITIES) {
      // orbit around the city, then a low glide across it
      S.push({ kind: 'orbit', x: c.x, z: c.z, rad: Math.max(c.rx, c.rz) * 0.9, alt: 260, a0: r() * 6.28, dur: 20, label: c.name });
      const a = r() * 6.28, L = Math.max(c.rx, c.rz) * 1.4;
      S.push({ kind: 'glide', x0: c.x - Math.cos(a) * L, z0: c.z - Math.sin(a) * L, x1: c.x + Math.cos(a) * L, z1: c.z + Math.sin(a) * L, alt: 45, dur: 18, label: c.name });
    }
    // landscapes: highest peak, forests, coastline, swamp
    let peak = [0, 0, -1]; for (let x = -6000; x < 6000; x += 150) for (let z = -6000; z < 6000; z += 150) { const h = W.Terrain.height(x, z); if (h > peak[2]) peak = [x, z, h]; }
    S.push({ kind: 'orbit', x: peak[0], z: peak[1], rad: 900, alt: peak[2] + 120, abs: true, a0: 0, dur: 24, label: 'The highest peak' });
    S.push({ kind: 'glide', x0: -1800, z0: -1400, x1: -400, z1: -300, alt: 22, dur: 20, label: 'Central Woodlands' });
    S.push({ kind: 'glide', x0: -4700, z0: 3300, x1: -3800, z1: 3900, alt: 18, dur: 18, label: 'Blackwater Swamp' });
    S.push({ kind: 'glide', x0: -4600, z0: 4700, x1: -2000, z1: 4900, alt: 35, dur: 22, label: 'Daggerberth coast' });
    S.push({ kind: 'glide', x0: -1500, z0: -3400, x1: 1500, z1: -2600, alt: 70, dur: 22, label: 'Tuski Highlands' });
    // interleave so the tour alternates city / nature
    const cities = S.slice(0, W.CITIES.length * 2), nat = S.slice(W.CITIES.length * 2), out = [];
    for (let i = 0; i < Math.max(cities.length, nat.length * 2); i++) { if (cities[i]) out.push(cities[i]); if (i % 2 === 1 && nat[(i - 1) / 2]) out.push(nat[(i - 1) / 2]); }
    const SR = W.Buildings.showroom, sx = (k) => SR.x + SR.dir[0] * k, sz = (k) => SR.z + SR.dir[1] * k;
    const show = { kind: 'glide', x0: sx(-SR.len / 2 - 80), z0: sz(-SR.len / 2 - 80), x1: sx(SR.len / 2 + 80), z1: sz(SR.len / 2 + 80), alt: 85, dur: 30, label: (W.Buildings.showroomCityName || 'City') + ' · Building Showroom', lookSide: SR.side };
    const ai = out.findIndex(s => s.label === 'Ashino City'); return [show].concat(out.slice(ai), out.slice(0, ai));
  }
  Spec.start = function (cam) { if (!Spec.shots.length) Spec.shots = makeShots(); Spec.auto = true; Spec.i = 0; Spec.t = 0; Spec.used = true; Spec.free = { pos: cam.position.clone(), yaw: 0, pitch: -0.2 }; announce(); };
  Spec.jump = function (x, z) { Spec.auto = false; Spec.free.pos.set(x, Math.max(W.Terrain.height(x, z), 0) + 60, z); };
  Spec.yaw = () => Spec.auto ? Spec._yaw || 0 : Spec.free.yaw;
  function announce() { const s = Spec.shots[Spec.i]; if (s) toast((Spec.auto ? '🎥 ' : '') + s.label); }
  function shotPose(s, f, out) {
    const H = (x, z) => Math.max(W.Terrain.height(x, z), 0), e = W.smooth(0, 1, f) * 0.15 + f * 0.85;
    if (s.kind === 'orbit') {
      const a = s.a0 + e * 1.1, x = s.x + Math.cos(a) * s.rad, z = s.z + Math.sin(a) * s.rad, y = s.abs ? s.alt : Math.max(H(x, z), H(s.x, s.z)) + s.alt;
      out.pos.set(x, y, z); out.look.set(s.x, (s.abs ? s.alt - 140 : H(s.x, s.z) + 10), s.z);
    } else {
      const x = W.lerp(s.x0, s.x1, e), z = W.lerp(s.z0, s.z1, e), dx = s.x1 - s.x0, dz = s.z1 - s.z0, L = Math.hypot(dx, dz);
      let g = 0; for (let k = 0; k <= 4; k++) g = Math.max(g, H(x + dx / L * k * 30, z + dz / L * k * 30));
      out.pos.set(x, g + s.alt, z); if (s.lookSide) out.look.set(x + dx / L * 90 + s.lookSide[0] * 220, g + s.alt * 0.9, z + dz / L * 90 + s.lookSide[1] * 220); else out.look.set(x + dx / L * 200, g + s.alt * 0.55, z + dz / L * 200);
    }
    return out;
  }
  const pose = { pos: new THREE.Vector3(), look: new THREE.Vector3() }, smoothPos = new THREE.Vector3(), smoothLook = new THREE.Vector3(); let primed = false;
  Spec.update = function (dt, cam) {
    const [ax, ay] = W.takeMouse(), mv = ['forward', 'back', 'left', 'right', 'camUp', 'camDown'].some(k => W.key(k));
    if (Spec.auto && (mv || Math.abs(ax) + Math.abs(ay) > 2)) { Spec.auto = false; Spec.free.pos.copy(cam.position); const d = tmpV.set(0, 0, -1).applyQuaternion(cam.quaternion); Spec.free.yaw = Math.atan2(-d.x, -d.z); Spec.free.pitch = Math.asin(W.clamp(d.y, -1, 1)); toast('Free camera · Tab = back to the tour'); }
    if (W.keyHit('tour')) { Spec.auto = true; primed = false; announce(); }
    if (W.keyHit('nextShot') && Spec.auto) { Spec.i = (Spec.i + 1) % Spec.shots.length; Spec.t = 0; primed = false; announce(); }
    if (W.Input.hit('KeyT')) {} // T is handled by the sky (hold to fast-forward)
    if (Spec.auto) {
      const s = Spec.shots[Spec.i]; Spec.t += dt;
      if (Spec.t > s.dur) { Spec.i = (Spec.i + 1) % Spec.shots.length; Spec.t = 0; primed = false; announce(); }
      const sh = Spec.shots[Spec.i]; shotPose(sh, Spec.t / sh.dur, pose);
      if (!primed) { smoothPos.copy(pose.pos); smoothLook.copy(pose.look); primed = true; }
      smoothPos.lerp(pose.pos, 1 - Math.exp(-3 * dt)); smoothLook.lerp(pose.look, 1 - Math.exp(-2.5 * dt));
      cam.position.copy(smoothPos); cam.lookAt(smoothLook);
      const d = tmpV.subVectors(smoothLook, smoothPos); Spec._yaw = Math.atan2(-d.x, -d.z);
    } else {
      const F = Spec.free; F.yaw -= ax * 0.0025; F.pitch = W.clamp(F.pitch - ay * 0.0025, -1.5, 1.5);
      if (wheel) { P.flySpeed = W.clamp(P.flySpeed * (wheel < 0 ? 1.25 : 0.8), 5, 800); wheel = 0; }
      const sp = P.flySpeed * (W.key('sprint') ? 3 : 1), cp = Math.cos(F.pitch), fx = -Math.sin(F.yaw) * cp, fz = -Math.cos(F.yaw) * cp, fy = Math.sin(F.pitch), rx = Math.cos(F.yaw), rz = -Math.sin(F.yaw);
      const f = (W.key('forward') ? 1 : 0) - (W.key('back') ? 1 : 0), st = (W.key('right') ? 1 : 0) - (W.key('left') ? 1 : 0), up = (W.key('camUp') ? 1 : 0) - (W.key('camDown') ? 1 : 0);
      F.pos.x += (fx * f + rx * st) * sp * dt; F.pos.z += (fz * f + rz * st) * sp * dt; F.pos.y += (fy * f + up) * sp * dt;
      F.pos.x = W.clamp(F.pos.x, -W.HALF, W.HALF); F.pos.z = W.clamp(F.pos.z, -W.HALF, W.HALF); F.pos.y = W.clamp(F.pos.y, Math.max(W.Terrain.height(F.pos.x, F.pos.z), 0) + 1.5, 3000);
      cam.position.copy(F.pos); cam.rotation.set(F.pitch, F.yaw, 0, 'YXZ');
    }
  };

  // ---------------- boot + loop ----------------
  let renderer, scene, cam;
  function resize() { const q = W.Settings.q; cam.fov = q.fov; cam.far = 45000; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q.dpr) * q.renderScale); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
  async function boot() {
    W.Settings.load();
    const bar = $('bar'), txt = $('loadtxt'), prog = (p, t) => { bar.style.width = Math.round(p * 100) + '%'; if (t) txt.textContent = t; };
    renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: W.Settings.q.aa, powerPreference: 'high-performance', logarithmicDepthBuffer: true });
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(68, 1, 0.15, 22000); W.camera = cam; W.renderer = renderer; W.scene = scene; renderer.info.autoReset = false;
    resize(); addEventListener('resize', resize); W.Post.init(renderer);
    prog(0.02, 'Shaping the islands');
    { W.loadTimes = {}; const wrap = (o, k, n) => { const f = o && o[k]; if (typeof f !== 'function') return; o[k] = function () { const t = performance.now(), r = f.apply(this, arguments), done = () => { W.loadTimes[n] = Math.round((W.loadTimes[n] || 0) + performance.now() - t); }; if (r && r.then) return r.then(v => { done(); return v; }); done(); return r; }; };
      [[W.Terrain, 'generate', 'terrain gen'], [W.Terrain, 'build', 'terrain mesh'], [W.Water, 'build', 'water'], [W.Veg, 'build', 'vegetation'], [W.Dyke, 'build', 'dyke'], [W.City, 'buildTanop', 'tanop'], [W.Peninsula, 'build', 'peninsula'], [W.City, 'bedRoads', 'roadbed'], [W.Fill, 'build', 'fill'], [W.Power, 'build', 'power'], [W.Buildings, 'finish', 'buildings finish'], [W.Roads, 'finishLights', 'lights'], [W.Signals, 'build', 'signals'], [W.Wildlife, 'build', 'wildlife'], [W.Ashino, 'build', 'ashino'], [W.Fireflies, 'build', 'fireflies']].forEach(a => wrap(...a)); W.loadT0 = performance.now(); }
    await W.Terrain.generate((p) => prog(0.02 + p * 0.6, 'Shaping the islands, hills and mountains'));
    prog(0.65, 'Laying down the land'); await new Promise(r => setTimeout(r, 0));
    W.Sky.build(scene); W.Weather.build(scene); W.Terrain.build(scene);
    prog(0.8, 'Filling the sea'); await new Promise(r => setTimeout(r, 0));
    W.Water.build(scene);
    prog(0.88, 'Growing forests and grass'); await new Promise(r => setTimeout(r, 0));
    W.Veg.build(scene);
    prog(0.93, 'Building the Tanop City showroom'); await new Promise(r => setTimeout(r, 0));
    W.Buildings.buildShowroom(scene);
    prog(0.96, 'Paving the Road Lab'); await new Promise(r => setTimeout(r, 0));
    W.Roads.buildLab(scene);
    prog(0.97, 'Walling the waterfront'); await new Promise(r => setTimeout(r, 0));
    W.Dyke.build(scene);
    prog(0.98, 'Laying out the streets'); await new Promise(r => setTimeout(r, 0));
    prog(0.985, 'Building Tanop City'); await new Promise(r => setTimeout(r, 0));
    W.City.buildTanop(scene); try { W.Peninsula.build(scene); } catch (e) { console.warn('peninsula', e); } try { W.City.bedN = W.City.bedRoads(); console.log('roadbed', W.City.bedN); } catch (e) { console.warn('roadbed', e); } try { W.City.railGaps = W.City.finishRails(scene); } catch (e) { console.warn('rails', e); } if (W.Planes) W.Planes.build(scene);
    W.Fill.build(scene); try { W.Power && W.Power.build(scene); } catch (e) { console.warn('power lines', e); } W.Buildings.finish(scene); W.Roads.finishLights(scene); W.Signals.build(scene); W.Wildlife.build(scene); try { W.Fireflies && W.Fireflies.build(scene); } catch (e) { console.warn('fireflies', e); } W.Weapons.build(scene); W.Interiors.build(scene); try { W.Garages.build(scene); } catch (e) { console.warn('garages', e); } try { if (W.Repair) W.Repair.build(scene); } catch (e) { console.warn('repair', e); } try { W.Ashino.build(scene); } catch (e) { console.warn('ashino', e); } W.MapUI.build(); try { W.Intro.build(scene, cam); } catch (e) { console.warn('intro', e); } try { W.Phone.build(); } catch (e) { console.warn('phone', e); }
    // spawn: Ashino City, a quiet back street at night
    { const sp = W.City.spots.mid || W.City.spots.core; P.teleport(sp[0] + 8, sp[2] + 8); P.yaw = 0.6; }
    // a car waiting on the nearest street, pointing along it
    { let best = null; for (let r = 0; r < 260 && !best; r += 6) for (let a = 0; a < 6.283 && !best; a += 0.3) { const x = P.pos.x + Math.cos(a) * r, z = P.pos.z + Math.sin(a) * r, hs = W.Net.hitsAt(x, z).filter(h => h.road && !h.elev && Math.abs(h.lat) < h.road.road - 2.2);
        if (hs.length) { const h = hs[0], Pp = h.road.P; let i = 0; while (i < Pp.length - 2 && Pp[i + 1].s < h.s) i++; best = { x, z, hd: Math.atan2(Pp[i + 1].x - Pp[i].x, Pp[i + 1].z - Pp[i].z) }; } }
      if (best) { W.Car.spawn(W.Fill.protos['car#7'], best.x, best.z, best.hd); P.teleport(best.x + Math.cos(best.hd) * 3, best.z - Math.sin(best.hd) * 3); } }
    W.on('settings', () => { resize(); W.Sky.applyShadows(); });
    W.toTitle = () => { W.state = null; $('hud').classList.add('hidden'); $('start').classList.remove('hidden'); document.exitPointerLock && document.exitPointerLock(); };
    W.Veg.warm(P.pos);
    // pre-warm terrain LOD near spawn
    { const t0 = performance.now(); while (W.Terrain.update(P.pos, 50) > 0 && performance.now() - t0 < 4000); }
    prog(1, 'Ready');
    $('loading').classList.add('hidden'); $('start').classList.remove('hidden');
    W.startPlay = () => { W.Audio.init(); $('start').classList.add('hidden'); $('hud').classList.remove('hidden'); $('spechint').classList.add('hidden'); if (W.state === 'spectate') { P.teleport(cam.position.x, cam.position.z); P.yaw = W.Spec.yaw(); } W.state = 'play'; tryLock(); if (!W.Spec.used && W.Intro && !W.Intro.done() && !W.Intro.stage && W.Intro.start()) { toast('Ashino. Nothing left for you here.'); return; } toast(W.Spec.used ? 'On foot in ' + W.regionAt(P.pos.x, P.pos.z) : 'Ashino City. You have nothing. Yet.'); };
    W.startSpectate = () => { W.Audio.init(); $('start').classList.add('hidden'); $('hud').classList.remove('hidden'); $('spechint').classList.remove('hidden'); document.exitPointerLock && document.exitPointerLock(); W.state = 'spectate'; W.Spec.start(cam); };
    $('btnplay').onclick = W.startPlay; $('btnnew').onclick = () => W.Intro.newGame(); $('btnspec').onclick = W.startSpectate;
    document.querySelectorAll('#pnav button').forEach(b => b.onclick = () => b.dataset.v === 'resume' ? W.UI.close() : W.UI.show(b.dataset.v));
    $('btnset').onclick = () => { W.UI.open('settings'); }; W.focus = P.pos;
    W.ready = true;
    requestAnimationFrame(frame);
  }
  // menu backdrop orbit: the smallest circle round the player whose whole path is clear of building footprints (it used to fly through towers)
  let mOrb = null;
  function menuOrbit() {
    const px = P.pos.x, pz = P.pos.z; if (mOrb && Math.hypot(mOrb.x - px, mOrb.z - pz) < 1) return mOrb;
    const blocked = (x, z) => { const q = { x, z }; W.pushOut(q, 3); return Math.hypot(q.x - x, q.z - z) > 0.01; };
    let best = { r: 60, h: 25 };
    for (const r of [60, 80, 110, 150, 200, 260, 340]) { let ok = true; for (let k = 0; k < 48 && ok; k++) { const a = k / 48 * 6.2832; if (blocked(px + Math.sin(a) * r, pz + Math.cos(a) * r)) ok = false; } if (ok) { best = { r, h: Math.max(25, r * 0.4) }; break; } best = { r: 340, h: 260 }; }
    return (mOrb = Object.assign(best, { x: px, z: pz }));
  }
  let last = performance.now(), fpsT = 0, fpsN = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    W.Pad.poll(dt);
    fpsT += dt; fpsN++; if (fpsT > 1) { W.fps = fpsN / fpsT; fpsT = 0; fpsN = 0; }
    if (W.state === 'play') {
      W.Intro.update(dt, cam); W.Interiors.update(dt); if (!W.Car.update(dt, cam)) P.update(dt, cam); W.Weapons.update(dt); if (W.Repair) W.Repair.update(dt);
      if (W.keyHit('map')) W.MapUI.openMap(true);
    } else if (W.state === 'spectate') {
      W.Spec.update(dt, cam);
      if (W.keyHit('map')) W.MapUI.openMap(true);
      if (W.keyHit('dropIn')) W.startPlay();
    } else if (W.state === 'cutscene' || W.state === 'decorate') { W.Intro.update(dt, cam); } else if (W.state === 'shop') { W.Interiors.update(dt); } else if (W.state === 'map') { if (W.keyHit('map') && W.MapUI.t > 0.3) W.MapUI.closeMap(); }
    else if (!W.state) { const t = now / 1000, c = W.CITIES.find(q => q.id === 'tanop'), cx = c.x, cz = c.z, cy = Math.max(W.Terrain.height(cx, cz), 0), a = t * 0.02, R = 1100;   // menu: slow, high circle round Tanop, well above every tower
      cam.position.set(cx + Math.sin(a) * R, cy + 380 + Math.sin(t * 0.07) * 30, cz + Math.cos(a) * R); cam.lookAt(cx, cy + 90, cz); }
    const focus = W.state === 'spectate' || !W.state ? cam.position : P.pos; W.focus = focus;
    if (W.Cull) W.Cull.update(cam, dt); if (W.Interiors && W.Interiors.vis) W.Interiors.vis();
    W.Sky.update(dt, cam.position, focus, renderer); W.Weather.update(dt, cam.position); W.Water.update(dt, cam.position);
    W.Terrain.update(cam.position); W.Veg.update(dt, cam.position); W.Wildlife.update(dt, focus); if (W.Fireflies) W.Fireflies.update(dt, cam.position);
    if (W.state === 'play' || W.state === 'spectate') {
      hud(dt);
      if (W.keyHit('music')) { if (W.Intro && !W.Intro.done()) toast('The radio unlocks once you move in'); else { W.Audio.init(); W.Audio.next(); W.Notify && W.Notify.push('radio', 'Now playing', W.Audio.nowPlaying()); } }
      if (W.keyHit('hud')) $('hud').classList.toggle('ghost');
      if (W.keyHit('fps')) W.Settings.set('showFps', !W.Settings.data.showFps);
      if (W.keyHit('weather')) { const L = ['auto', 'clear', 'cloudy', 'rain', 'storm', 'fog'], n = L[(L.indexOf(W.Settings.data.weather) + 1) % L.length]; W.Settings.set('weather', n); toast('Weather: ' + { auto: 'Automatic', clear: 'Clear', cloudy: 'Cloudy', rain: 'Rain', storm: 'Storm', fog: 'Fog' }[n]); }
      if (W.keyHit('viewMore') || W.keyHit('viewLess')) { const v = W.clamp(W.Settings.data.viewDist + (W.keyHit('viewMore') ? 1000 : -1000), 800, 20000); W.Settings.set('viewDist', v); toast('Render distance ' + (v / 1000).toFixed(1) + ' km'); }
    }
    W.Audio.update(dt, cam.position); W.UI.update(dt); W.MapUI.update(dt); W.Buildings.update(dt, now / 1000); W.Roads.update(); W.Signals.update(); W.Dyke.update(cam.position, Math.min(2600, W.Settings.data.viewDist || 2600)); W.Fill.update(cam.position); W.City.update(cam.position); W.Peninsula.update(); if (W.Planes) W.Planes.update(dt, now / 1000); if (W.Places) W.Places.update(dt, P.pos);
    pressed.clear();
    W.Notify && W.Notify.update();
    renderer.info.reset(); W.Post.render(scene, cam, dt);
  }
  addEventListener('load', () => boot().catch(e => { console.error(e); $('loadtxt').textContent = 'Error: ' + e.message; window.W_ERROR = String(e.stack || e); }));
})();
