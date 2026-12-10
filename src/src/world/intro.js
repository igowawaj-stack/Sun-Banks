// =====================================================================
// The story intro + tutorial.
//  1. Ashino (bayou town): you start by your car. "Get in" -> "Take the
//     highway to Tanop City" (GPS on).
//  2. Part way along the highway a cutscene takes over: letterbox bars,
//     the car keeps cruising on its own, the camera swings round it and up to
//     the skyline, night falls, the city lights flare and fireworks go up,
//     "TANOP CITY" title card.
//  3. Fade to black -> you step out of the car in front of your new house in
//     the suburbs. Walk up the porch steps, press E at the door.
//  4. Move in: an empty room and a furniture panel. Place the essentials
//     (bed, desk, photos) and anything else, then "Done" -> free roam.
//  Your layout is saved; press E at your front door any time to go home,
//  B inside to rearrange. Skip button during the intro, "Replay intro" in
//  Settings > Gameplay.
// =====================================================================
(function () {
  const W = window.W, IT = (W.Intro = { stage: null });
  const KEY = 'neonbay_intro_v1', HOME = 'neonbay_home_v1';
  let cam, scene, ui, bars, title, panel, fade, objective, car = null, hw = null;
  const $ = (id) => document.getElementById(id);
  IT.done = () => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } };
  const setDone = (v) => { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { } };

  // ---------------- UI ----------------
  function buildUI() {
    ui = document.createElement('div'); ui.id = 'intro';
    ui.innerHTML = `<div id="ibars"><i></i><i></i></div><div id="ititle"><b>TANOP CITY</b><span>a new life starts tonight</span></div><div id="ifade"></div>
      <div id="iobj" class="hidden"><small>OBJECTIVE</small><span></span></div><button id="iskip" class="hidden">Skip intro ▸</button>
      <div id="idec" class="hidden"><h3>Move in</h3><p>Click an item, move the mouse to place it, <b>R</b> to rotate, click to drop. Right-click cancels. Point at a placed item and press <b>Delete</b> to remove it.</p><div id="iitems"></div><div id="ineed"></div><button id="idone" disabled>Done · start free roam</button></div>`;
    document.body.appendChild(ui);
    const css = document.createElement('style'); css.textContent = `
      #ibars i{position:fixed;left:0;right:0;height:0;background:#000;z-index:40;transition:height .9s ease}#ibars i:first-child{top:0}#ibars i:last-child{bottom:0}#ibars.on i{height:11vh}
      #ititle{position:fixed;left:0;right:0;top:38%;text-align:center;z-index:41;opacity:0;transition:opacity 1.2s;pointer-events:none;font-family:Impact,Arial Black,sans-serif;color:#fff;text-shadow:0 0 30px #ff2bd6,0 0 60px #39d7ff}
      #ititle b{display:block;font-size:min(13vw,120px);letter-spacing:.12em}#ititle span{font:600 18px Arial,sans-serif;letter-spacing:.5em;color:#ffd6f4;text-transform:uppercase}#ititle.on{opacity:1}
      #ifade{position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:42;transition:opacity .9s}#ifade.on{opacity:1}
      #iobj{position:fixed;left:24px;top:84px;z-index:30;background:rgba(8,10,16,.72);border-left:4px solid #ff2bd6;padding:10px 14px;color:#fff;font:600 15px Arial,sans-serif;max-width:340px}#iobj small{display:block;color:#ff8be8;font-size:11px;letter-spacing:.2em;margin-bottom:3px}
      #iskip{position:fixed;right:22px;bottom:72px;z-index:43;background:rgba(0,0,0,.6);color:#fff;border:1px solid #555;border-radius:8px;padding:8px 14px;font:600 13px Arial;cursor:pointer}
      #idec{position:fixed;right:18px;top:18px;bottom:18px;width:300px;z-index:35;background:rgba(10,12,18,.9);color:#e9edf3;border-radius:14px;padding:16px;font:14px Arial,sans-serif;overflow:auto}
      #idec h3{margin:0 0 6px;font-size:20px}#idec p{color:#9aa3ae;font-size:12px;line-height:1.5}#iitems{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0}
      #iitems button{background:#1d212a;color:#fff;border:1px solid #2e3440;border-radius:10px;padding:10px 6px;cursor:pointer;font:600 13px Arial}#iitems button:hover,#iitems button.on{border-color:#ff2bd6;background:#2a1830}
      #ineed{font-size:13px;margin:8px 0 12px;line-height:1.7}#ineed .ok{color:#4cff8a}#idone{width:100%;padding:12px;border:none;border-radius:10px;background:#ff2bd6;color:#fff;font:700 15px Arial;cursor:pointer}#idone:disabled{background:#3a3f4a;color:#888;cursor:default}
      .hidden{display:none!important}`;
    document.head.appendChild(css);
    bars = $('ibars'); title = $('ititle'); fade = $('ifade'); objective = $('iobj'); panel = $('idec');
    $('iskip').onclick = () => skip();
  }
  const obj = (t) => { objective.classList.add('hidden'); if (W.Notify) W.Notify.quest(t || null); };

  // ---------------- fireworks ----------------
  const FW = { list: [], pts: null, pos: null, col: null, N: 6000, i: 0 };
  function fwInit() {
    const g = new THREE.BufferGeometry(); FW.pos = new Float32Array(FW.N * 3); FW.col = new Float32Array(FW.N * 3); FW.vel = new Float32Array(FW.N * 3); FW.life = new Float32Array(FW.N);
    g.setAttribute('position', new THREE.BufferAttribute(FW.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(FW.col, 3));
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(0.3, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    FW.pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 6, map: new THREE.CanvasTexture(c), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, sizeAttenuation: true }));
    FW.pts.frustumCulled = false; FW.pts.visible = false; scene.add(FW.pts);
  }
  const PAL = [[1, 0.2, 0.7], [0.2, 0.9, 1], [1, 0.85, 0.3], [0.5, 1, 0.4], [0.8, 0.4, 1], [1, 0.45, 0.2], [1, 1, 1]];
  function burst(x, y, z) {
    const c = PAL[Math.floor(Math.random() * PAL.length)], n = 260, sp = 26 + Math.random() * 16;
    for (let k = 0; k < n; k++) { const i = FW.i = (FW.i + 1) % FW.N, u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u), s = sp * (0.85 + Math.random() * 0.3);
      FW.pos[i * 3] = x; FW.pos[i * 3 + 1] = y; FW.pos[i * 3 + 2] = z; FW.vel[i * 3] = Math.cos(a) * r * s; FW.vel[i * 3 + 1] = u * s; FW.vel[i * 3 + 2] = Math.sin(a) * r * s; FW.life[i] = 1.6 + Math.random() * 0.8;
      FW.col[i * 3] = c[0]; FW.col[i * 3 + 1] = c[1]; FW.col[i * 3 + 2] = c[2]; }
  }
  function fwUpdate(dt) {
    if (!FW.pts || !FW.pts.visible) return;
    for (let i = 0; i < FW.N; i++) { if (FW.life[i] <= 0) { FW.pos[i * 3 + 1] = -9999; continue; } FW.life[i] -= dt; const k = i * 3; FW.vel[k + 1] -= 9 * dt; FW.vel[k] *= 0.985; FW.vel[k + 1] *= 0.985; FW.vel[k + 2] *= 0.985; FW.pos[k] += FW.vel[k] * dt; FW.pos[k + 1] += FW.vel[k + 1] * dt; FW.pos[k + 2] += FW.vel[k + 2] * dt; const f = Math.min(1, FW.life[i]); FW.col[k] *= 0.995; FW.col[k + 1] *= 0.995; FW.col[k + 2] *= 0.995; if (FW.life[i] < 0.4) { FW.col[k] *= 0.9; FW.col[k + 1] *= 0.9; FW.col[k + 2] *= 0.9; } }
    FW.pts.geometry.attributes.position.needsUpdate = true; FW.pts.geometry.attributes.color.needsUpdate = true;
  }

  // ---------------- the house ----------------
  const RX = 5650, RZ = 5650, RY = 420, RW = 14, RD = 11, RH = 3.2;   // interior room, high above the far corner
  let house = null, roomBuilt = false, roomGroup = null, wallHits = [];
  function pickHouse() {
    const P = W.City._protos, D = W.Buildings.DESIGNS, sp = W.City.spots.outer || W.City.spots.mid; let best = null;
    for (const [di, p] of P) { const d = D[di]; if (!d || !d.setback || !/Family|Vancouver|Bungalow|Modern/.test(d.name)) continue;
      for (const it of p.inst) { const dd = Math.hypot(it.x - sp[0], it.z - sp[2]); if (!best || dd < best.d) best = { d: dd, it, p, name: d.name }; } }
    if (!best) return null;
    const e = best.it.m.elements, rot = Math.atan2(e[8], e[0]), ox = e[12], oy = e[13], oz = e[14], L = (lx, lz) => [ox + lx * Math.cos(rot) + lz * Math.sin(rot), oz - lx * Math.sin(rot) + lz * Math.cos(rot)];
    const s = best.p.solid, door = L(0, s.z1 + 1.6), car = L(-4, s.z1 + 16), walk = L(2.5, s.z1 + 11);
    return { x: ox, y: oy, z: oz, rot, door, car, walk, name: best.name };
  }
  function buildRoom() {
    if (roomBuilt) return; roomBuilt = true; const BX = W.Buildings._, G = new BX.Geo(0, 0, 0, 0), m = BX.M();
    const floor = BX.solid('homefloor', 0x8a6a4a, 0.55), wall = BX.solid('homewall', 0xe9e4da, 0.9), base = BX.solid('homebase', 0xffffff, 0.6);
    G.box(floor, RX, RY - 0.2, RZ, RW, 0.2, RD); G.box(BX.solid('homeceil', 0xf4f2ec, 0.95), RX, RY + RH, RZ, RW, 0.2, RD);
    for (const [cx, cz, w, d] of [[0, -RD / 2, RW, 0.25], [0, RD / 2, RW, 0.25], [-RW / 2, 0, 0.25, RD], [RW / 2, 0, 0.25, RD]]) { G.box(wall, RX + cx, RY, RZ + cz, w, RH, d); G.box(base, RX + cx * 0.985, RY, RZ + cz * 0.985, w ? w : 0.3, 0.12, d ? d : 0.3); W.addSolid({ x: RX + cx, z: RZ + cz, c: 1, s: 0, x0: -w / 2, x1: w / 2, z0: -d / 2, z1: d / 2, y0: RY - 1, y1: RY + RH + 1 }); }
    W.addSurface({ x: RX, z: RZ, c: 1, s: 0, x0: -RW / 2, x1: RW / 2, z0: -RD / 2, z1: RD / 2, y: RY, flat: 0, elev: true });
    // windows with an evening view, door, ceiling lights
    for (const sx of [-4, 0, 4]) G.box(m.glow, RX + sx, RY + 0.9, RZ - RD / 2 + 0.14, 2.2, 1.5, 0.04, 0, [0.35, 0.45, 0.75]);
    G.box(BX.solid('homedoor', 0x6b4a33, 0.6), RX + RW / 2 - 2, RY, RZ + RD / 2 - 0.16, 1.0, 2.2, 0.06); G.box(m.glow, RX + RW / 2 - 2, RY + 2.35, RZ + RD / 2 - 0.2, 0.6, 0.15, 0.04, 0, [0.3, 2, 0.6]);
    for (const sx of [-3.5, 3.5]) G.box(m.glow, RX + sx, RY + RH - 0.05, RZ, 1.2, 0.04, 1.2, 0, [1.6, 1.5, 1.3]);
    G.build(scene, false);
    const l = new THREE.PointLight(0xfff1dc, 0, 22, 2); l.position.set(RX, RY + RH - 0.5, RZ); scene.add(l); IT.homeLight = l;
    // invisible planes for placing things on the floor / walls
    const inv = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), inv); fl.rotation.x = -Math.PI / 2; fl.position.set(RX, RY, RZ); fl.userData.floor = true; scene.add(fl); wallHits.push(fl);
    for (const [cx, cz, ry, w] of [[0, -RD / 2 + 0.13, 0, RW], [0, RD / 2 - 0.13, Math.PI, RW], [-RW / 2 + 0.13, 0, Math.PI / 2, RD], [RW / 2 - 0.13, 0, -Math.PI / 2, RD]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, RH), inv); p.position.set(RX + cx, RY + RH / 2, RZ + cz); p.rotation.y = ry; p.userData.wall = ry; scene.add(p); wallHits.push(p); }
    roomGroup = new THREE.Group(); scene.add(roomGroup);
    IT.exit = { x: RX + RW / 2 - 2, z: RZ + RD / 2 - 1.2 };
  }
  // furniture models (simple, chunky, readable)
  const mats = {}; const mm = (c, r, me) => mats[c] || (mats[c] = new THREE.MeshStandardMaterial({ color: c, roughness: r === undefined ? 0.7 : r, metalness: me || 0 }));
  const bx = (g, w, h, d, x, y, z, c, r, me) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mm(c, r, me)); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  function photoTex(seed) { const c = document.createElement('canvas'); c.width = 128; c.height = 96; const x = c.getContext('2d'), r = W.rng(seed); const gr = x.createLinearGradient(0, 0, 0, 96); const sk = [['#ff9a6b', '#5b3c8f'], ['#7fd0ff', '#e9f6ff'], ['#ffcf6b', '#ff5e7d'], ['#1c2a5a', '#ff7bd5']][seed % 4]; gr.addColorStop(0, sk[0]); gr.addColorStop(1, sk[1]); x.fillStyle = gr; x.fillRect(0, 0, 128, 96); x.fillStyle = 'rgba(20,30,40,.85)'; x.beginPath(); x.moveTo(0, 96); for (let i = 0; i <= 128; i += 8) x.lineTo(i, 60 + Math.sin(i / 14 + seed) * 10 + r() * 6); x.lineTo(128, 96); x.fill(); x.fillStyle = '#fff6'; x.beginPath(); x.arc(30 + r() * 60, 30, 10, 0, 6.3); x.fill(); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t; }
  const ITEMS = {
    bed: { name: 'Bed', need: 1, make: (g) => { bx(g, 2.2, 0.35, 1.7, 0, 0, 0, 0x4a3a2c); bx(g, 2.1, 0.25, 1.6, 0, 0.35, 0, 0xf3f1ec); bx(g, 1.5, 0.08, 1.62, 0.3, 0.6, 0, 0x2f5f8f); bx(g, 0.5, 0.18, 0.6, -0.8, 0.6, -0.4, 0xffffff); bx(g, 0.5, 0.18, 0.6, -0.8, 0.6, 0.4, 0xffffff); bx(g, 0.12, 1.1, 1.7, -1.1, 0, 0, 0x3a2c20); }, size: [2.2, 1.7] },
    desk: { name: 'Desk + PC', need: 1, make: (g) => { bx(g, 1.5, 0.06, 0.7, 0, 0.72, 0, 0x8a6a4a); for (const [a, b] of [[-0.7, -0.3], [0.7, -0.3], [-0.7, 0.3], [0.7, 0.3]]) bx(g, 0.05, 0.72, 0.05, a, 0, b, 0x222222, 0.4, 0.6); bx(g, 0.6, 0.36, 0.04, 0, 0.82, -0.2, 0x111111, 0.3); const s = bx(g, 0.56, 0.31, 0.02, 0, 0.845, -0.175, 0x39d7ff); s.material = new THREE.MeshBasicMaterial({ color: 0x5fd0ff }); bx(g, 0.45, 0.02, 0.15, 0, 0.78, 0.1, 0x222222); bx(g, 0.2, 0.45, 0.45, 0.6, 0.75, -0.1, 0x1a1a1a); bx(g, 0.5, 0.08, 0.5, 0, 0.45, 0.65, 0x222831); bx(g, 0.5, 0.6, 0.06, 0, 0.5, 0.9, 0x222831); }, size: [1.5, 1.4] },
    photos: { name: 'Photos', need: 1, wall: true, make: (g) => { for (let k = 0; k < 3; k++) { const f = bx(g, 0.55, 0.42, 0.04, (k - 1) * 0.65, 0, 0, 0x1a1a1a); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.47, 0.34), new THREE.MeshBasicMaterial({ map: photoTex(k + Math.floor(Math.random() * 40)) })); p.position.set((k - 1) * 0.65, 0.21, 0.025); g.add(p); } }, size: [2, 0.2] },
    couch: { name: 'Couch', make: (g) => { bx(g, 2.2, 0.42, 0.9, 0, 0, 0, 0x55606e); bx(g, 2.2, 0.55, 0.22, 0, 0.42, -0.34, 0x55606e); bx(g, 0.22, 0.3, 0.9, -1.0, 0.42, 0, 0x4a5462); bx(g, 0.22, 0.3, 0.9, 1.0, 0.42, 0, 0x4a5462); }, size: [2.2, 0.9] },
    tv: { name: 'TV + stand', make: (g) => { bx(g, 1.8, 0.5, 0.45, 0, 0, 0, 0x2a2a2a); bx(g, 1.6, 0.92, 0.05, 0, 0.75, 0, 0x0c0c0c, 0.2); const s = bx(g, 1.52, 0.84, 0.01, 0, 0.79, 0.03, 0x000000); s.material = new THREE.MeshBasicMaterial({ color: 0x1b2a4a }); }, size: [1.8, 0.45] },
    lamp: { name: 'Floor lamp', make: (g) => { bx(g, 0.3, 0.04, 0.3, 0, 0, 0, 0x222222); bx(g, 0.04, 1.5, 0.04, 0, 0.04, 0, 0x222222, 0.4, 0.6); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.32, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe2b0, side: THREE.DoubleSide })); sh.position.y = 1.62; g.add(sh); const l = new THREE.PointLight(0xffd9a0, 0.6, 6, 2); l.position.y = 1.5; g.add(l); }, size: [0.4, 0.4] },
    plant: { name: 'Plant', make: (g) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.35, 12), mm(0xb5651d)); p.position.y = 0.175; g.add(p); for (let k = 0; k < 7; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), mm(0x3f8a3a)); l.position.set(Math.cos(k) * 0.15, 0.55 + (k % 3) * 0.15, Math.sin(k) * 0.15); g.add(l); } }, size: [0.5, 0.5] },
    rug: { name: 'Rug', make: (g) => { bx(g, 2.6, 0.015, 1.8, 0, 0, 0, 0x8f2e3a, 0.95); bx(g, 2.2, 0.017, 1.4, 0, 0, 0, 0xd8b56a, 0.95); }, size: [2.6, 1.8] },
    shelf: { name: 'Bookshelf', make: (g) => { bx(g, 1.0, 1.9, 0.35, 0, 0, 0, 0x6b4a33); for (let s = 0; s < 4; s++) for (let b = 0; b < 6; b++) bx(g, 0.1, 0.32, 0.25, -0.38 + b * 0.15, 0.1 + s * 0.45, 0.02, [0x8f2e3a, 0x2f5f8f, 0xd8b56a, 0x3f8a3a, 0x55606e][(s + b) % 5]); }, size: [1.0, 0.35] },
    dresser: { name: 'Dresser', make: (g) => { bx(g, 1.2, 0.9, 0.5, 0, 0, 0, 0xd9d2c3); for (let k = 0; k < 3; k++) bx(g, 0.2, 0.03, 0.02, 0, 0.2 + k * 0.28, 0.26, 0x8a8a8a, 0.3, 0.7); }, size: [1.2, 0.5] }
  };
  let placed = [], ghost = null, ghostId = null, ghostRot = 0, hover = null;
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  function makeItem(id) { const g = new THREE.Group(); ITEMS[id].make(g); g.userData.id = id; return g; }
  function loadHome() { let L = []; try { L = JSON.parse(localStorage.getItem(HOME) || '[]'); } catch (e) { } for (const it of L) { if (!ITEMS[it.id]) continue; const g = makeItem(it.id); g.position.set(it.x, it.y, it.z); g.rotation.y = it.r; roomGroup.add(g); placed.push(g); } }
  function saveHome() { try { localStorage.setItem(HOME, JSON.stringify(placed.map(g => ({ id: g.userData.id, x: g.position.x, y: g.position.y, z: g.position.z, r: g.rotation.y })))); } catch (e) { } }
  function needList() { const have = (id) => placed.some(g => g.userData.id === id); let all = true; const html = Object.entries(ITEMS).filter(([, v]) => v.need).map(([id, v]) => { const ok = have(id); if (!ok) all = false; return `<div class="${ok ? 'ok' : ''}">${ok ? '✔' : '○'} ${v.name}</div>`; }).join(''); $('ineed').innerHTML = '<b>Essentials</b>' + html; $('idone').disabled = !all; return all; }
  function openDecorate() {
    W.state = 'decorate'; document.exitPointerLock && document.exitPointerLock(); panel.classList.remove('hidden'); obj('Make it yours: place a bed, a desk and your photos');
    const box = $('iitems'); box.innerHTML = Object.entries(ITEMS).map(([id, v]) => `<button data-id="${id}">${v.name}</button>`).join('');
    box.querySelectorAll('button').forEach(b => b.onclick = () => { setGhost(b.dataset.id); box.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); });
    $('idone').onclick = () => finishDecorate(); needList();
    IT.decCam = { yaw: 0.6, t: 0 };
  }
  function setGhost(id) { if (ghost) roomGroup.remove(ghost); ghostId = id; ghost = makeItem(id); ghost.traverse(o => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.55; } }); roomGroup.add(ghost); }
  function clearGhost() { if (ghost) roomGroup.remove(ghost); ghost = null; ghostId = null; $('iitems').querySelectorAll('button').forEach(x => x.classList.remove('on')); }
  function finishDecorate() {
    if (!needList()) return; clearGhost(); saveHome(); panel.classList.add('hidden'); obj(null);
    if (!IT.done()) { setDone(true); W.toast('Home sweet home. Tanop City is yours. Free roam!'); }
    W.state = 'play'; IT.stage = null; leaveHome(); W.tryLock && W.tryLock(); $('iskip').classList.add('hidden');
  }
  function onMouse(e) { if (W.state !== 'decorate') return; const r = W.renderer.domElement.getBoundingClientRect(); mouse.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); }
  function onClick(e) {
    if (W.state !== 'decorate' || e.target !== W.renderer.domElement) return;
    if (e.button === 2) { clearGhost(); return; }
    if (ghost && ghost.visible) { const g = makeItem(ghostId); g.position.copy(ghost.position); g.rotation.y = ghost.rotation.y; roomGroup.add(g); placed.push(g); saveHome(); needList(); if (ITEMS[ghostId].wall || ghostId === 'bed' || ghostId === 'desk') clearGhost(); }
  }
  addEventListener('mousemove', onMouse); addEventListener('mousedown', onClick); addEventListener('contextmenu', (e) => { if (W.state === 'decorate') e.preventDefault(); });
  addEventListener('keydown', (e) => {
    if (W.state !== 'decorate') return; e.stopImmediatePropagation();
    if (e.code === 'KeyR' && ghost) ghostRot += Math.PI / 2;
    if ((e.code === 'Delete' || e.code === 'Backspace' || e.code === 'KeyX') && hover) { roomGroup.remove(hover); placed = placed.filter(g => g !== hover); hover = null; saveHome(); needList(); }
    if (e.code === 'Escape') { if (ghost) clearGhost(); else if (needList()) finishDecorate(); }
  }, true);
  function decorateUpdate(dt) {
    // camera: high corner view of the room, slowly drifting
    IT.decCam.t += dt; const a = Math.sin(IT.decCam.t * 0.12) * 0.6; cam.position.set(RX + RW / 2 - 0.6 + Math.min(0, a), RY + 2.85, RZ + RD / 2 - 0.6 - Math.max(0, a)); cam.lookAt(RX - 1.2, RY + 0.3, RZ - 0.8);
    ray.setFromCamera(mouse, cam);
    if (ghost) {
      const h = ray.intersectObjects(wallHits, false)[0], it = ITEMS[ghostId]; ghost.visible = false;
      if (h) {
        if (it.wall && h.object.userData.wall !== undefined) { ghost.visible = true; ghost.position.set(h.point.x, W.clamp(h.point.y, RY + 0.9, RY + RH - 0.6), h.point.z); ghost.rotation.y = h.object.userData.wall + Math.PI * 0; ghost.position.x += Math.sin(ghost.rotation.y) * 0.03; ghost.position.z += Math.cos(ghost.rotation.y) * 0.03; }
        else if (!it.wall) { const p = h.object.userData.floor ? h.point : null; if (p) { ghost.visible = true; const snap = (v) => Math.round(v * 4) / 4; const hw = (it.size[0] / 2), hd = (it.size[1] / 2), ex = Math.abs(Math.cos(ghostRot)) * hw + Math.abs(Math.sin(ghostRot)) * hd, ez = Math.abs(Math.sin(ghostRot)) * hw + Math.abs(Math.cos(ghostRot)) * hd; ghost.position.set(W.clamp(snap(p.x), RX - RW / 2 + ex + 0.15, RX + RW / 2 - ex - 0.15), RY, W.clamp(snap(p.z), RZ - RD / 2 + ez + 0.15, RZ + RD / 2 - ez - 0.15)); ghost.rotation.y = ghostRot; } }
      }
    }
    // hover highlight for removal
    const hs = ray.intersectObjects(placed, true)[0]; let top = null; if (hs) { top = hs.object; while (top.parent && top.parent !== roomGroup) top = top.parent; }
    if (hover !== top) { if (hover) hover.traverse(o => { if (o.material && o.material.emissive) o.material.emissive.setHex(0); }); hover = top; if (hover) hover.traverse(o => { if (o.material && o.material.emissive) { o.material = o.material.clone(); o.material.emissive.setHex(0x442200); } }); }
  }
  function enterHome(decorate) {
    bars.classList.remove('on'); title.classList.remove('on'); fade.classList.remove('on'); if (FW.pts) FW.pts.visible = false; try { W.GPS.clear(); } catch (e) { } if (IT.stage === 'walk' || IT.stage === 'cut') IT.stage = null;
    { const te = document.getElementById('toast'); if (te) te.style.opacity = 0; } if (!IT.stage) $('iskip').classList.add('hidden');
    buildRoom(); if (!placed.length) loadHome(); IT.inside = true; IT.homeLight.intensity = 0.9;
    if (W.Car && W.Car.active) W.Car.exit();
    W.Player.pos.set(IT.exit.x - 1.5, RY + 1.8, IT.exit.z - 1.2); W.Player.vel && W.Player.vel.set(0, 0, 0); W.Player.yaw = Math.PI * 0.75;
    if (decorate) openDecorate(); else W.toast('Home · B to rearrange · E at the door to leave');
  }
  function leaveHome() { IT.inside = false; if (IT.homeLight) IT.homeLight.intensity = 0; if (house) { W.Player.teleport(house.door[0] + Math.sin(house.rot) * 1.5, house.door[1] + Math.cos(house.rot) * 1.5); W.Player.yaw = house.rot; } }

  // ---------------- flow ----------------
  IT.build = function (sc, c) {
    scene = sc; cam = c; buildUI(); fwInit(); house = pickHouse(); hw = W.Ashino && W.Ashino.highway;
    if (house && W.Interiors) W.Interiors.doors.unshift({ x: house.door[0], z: house.door[1], label: 'Go home', go: () => enterHome(!IT.done()) });
    if (house && W.MapUI && W.MapUI.addPoi) W.MapUI.addPoi({ x: house.x, z: house.z, col: '#4cff8a', iconTxt: '⌂', icon: '⌂', name: 'Home' });
  };
  // called by Play when the intro hasn't been finished yet
  IT.start = function () {
    const A = W.Ashino; if (!A || !A.built || !hw) { setDone(true); return false; }
    IT.stage = 'getin'; $('iskip').classList.remove('hidden');
    const s = A.spawn; car = W.Car.spawn(W.Fill.protos['car#7'], s.x, s.z, s.hd); W.Player.teleport(s.x + Math.cos(s.hd) * 3, s.z - Math.sin(s.hd) * 3); W.Player.yaw = s.hd;
    obj('You have nothing in Ashino. A house is waiting in Tanop City. Get in the car (E)');
    W.Sky.hour = 19.2; return true;
  };
  function skip() {
    try { if (song) song.pause(); } catch (e) { } if (FIRE.pts) { FIRE.pts.p.visible = FIRE.smoke.p.visible = FIRE.ash.p.visible = false; } W.Post && (W.Post.tint = null); if (IT.radioWas !== undefined) W.Settings.data.musicOn = IT.radioWas;
    setDone(true); IT.stage = null; bars.classList.remove('on'); title.classList.remove('on'); fade.classList.remove('on'); FW.pts.visible = false; obj(null); $('iskip').classList.add('hidden');
    if (W.state === 'cutscene' || W.state === 'decorate') { panel.classList.add('hidden'); W.state = 'play'; }
    if (W.Car.active) W.Car.exit(); if (house) { W.Player.teleport(house.walk[0], house.walk[1]); W.Player.yaw = house.rot + Math.PI; } W.toast('Intro skipped · free roam');
  }
  let t = 0, cutCar = null, hwIdx = 0, shots = 0;
  function nearestHw(x, z) { let bi = 0, bd = 1e9; for (let i = 0; i < hw.P.length; i += 2) { const d = Math.hypot(hw.P[i].x - x, hw.P[i].z - z); if (d < bd) { bd = d; bi = i; } } return { i: bi, d: bd }; }
  // autopilot that keeps the car in the right-hand lanes of the highway
  const auto = (c) => { const n = nearestHw(c.x, c.z), q = hw.P[Math.min(hw.P.length - 1, n.i + 12)], tx = q.x + q.rx * 5.5, tz = q.z + q.rz * 5.5; let dh = Math.atan2(tx - c.x, tz - c.z) - c.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); return { thr: c.v < 30 ? 0.8 : 0.1, brk: 0, str: W.clamp(dh * 3, -1, 1), hb: 0 }; };
  // quiet instrumental under the opening (get in the car + drive), fades out when the cutscene starts
  let introMus = null;
  function introMusic(on, dt) {
    if (on && !introMus) { introMus = new Audio('assets/intro_instrumental.mp3'); introMus.loop = true; introMus.volume = 0; introMus.onerror = () => { introMus = false; }; }
    if (!introMus) return;
    const want = on ? 0.3 * (W.Settings.data.master ?? 1) : 0; introMus.volume = W.clamp(introMus.volume + Math.sign(want - introMus.volume) * Math.min(Math.abs(want - introMus.volume), dt * 0.6), 0, 1);
    if (on && introMus.paused) introMus.play().catch(() => {}); if (!on && introMus.volume <= 0.001 && !introMus.paused) introMus.pause();
  }
  IT.update = function (dt, c) {
    introMusic(IT.stage === 'getin' || IT.stage === 'drive', dt);
    fwUpdate(dt);
    if (W.state === 'decorate') { decorateUpdate(dt); return; }
    if (IT.inside && W.state === 'play') { const P = W.Player.pos; if (W.keyHit && W.Input.hit('KeyB')) { W.Input.eat('KeyB'); openDecorate(); } if (Math.hypot(P.x - IT.exit.x, P.z - IT.exit.z) < 1.8 && W.Input.hit('KeyE')) { W.Input.eat('KeyE'); leaveHome(); } }
    if (!IT.stage) return;
    if (IT.stage === 'getin' && W.Car.active) { IT.stage = 'drive'; obj('Take the highway to Tanop City'); try { W.GPS.set(hw.end.x, hw.end.z); } catch (e) { } }
    if (IT.stage === 'drive' && W.Car.active) { const n = nearestHw(W.Car.active.x, W.Car.active.z); if (n.d < 14 && n.i > hw.P.length * 0.2) startCut(); }
    if (IT.stage === 'cut') cutUpdate(dt);
    if (IT.stage === 'walk' && house) { const P = W.Player.pos; if (Math.hypot(P.x - house.door[0], P.z - house.door[1]) < 3) obj('Press E to go inside'); }
  };
  // ---------------- the cutscene: a shot list timed to the song (cars + people can slot in as more shots later) ----------------
  // Song: assets/cutscene_song.mp3 if it ships with the game, otherwise one the player picked in Settings > Audio, otherwise the radio.
  // BEAT = 1 s, the drop hits at 1.0 s into the clip. Times below are in seconds of the song.
  const BEAT = 1.0, DROP = 1.0, SONG_LEN = 40;
  let song = null, songURL = null;
  IT.setSongBlob = (blob) => { songURL = blob ? URL.createObjectURL(blob) : null; };
  // the picked song lives in this browser only (IndexedDB), never uploaded anywhere
  const idb = (fn) => { try { const rq = indexedDB.open('neonbay', 1); rq.onupgradeneeded = () => rq.result.createObjectStore('files'); rq.onsuccess = () => fn(rq.result); } catch (e) { } };
  IT.saveSong = (file) => idb(db => { const tx = db.transaction('files', 'readwrite'); if (file) tx.objectStore('files').put(file, 'cutsong'); else tx.objectStore('files').delete('cutsong'); IT.setSongBlob(file || null); IT.songName = file ? file.name : null; });
  idb(db => { const g = db.transaction('files').objectStore('files').get('cutsong'); g.onsuccess = () => { if (g.result) { IT.setSongBlob(g.result); IT.songName = g.result.name || 'your song'; } }; });
  function loadSong() { song = new Audio(); song.preload = 'auto'; song.volume = 0.9; song.src = songURL || 'assets/cutscene_song.mp3'; song.onerror = () => { song = null; }; }
  const sp = () => W.City.spots.core;
  // shot helpers: the boulevard nearest downtown (street-level glide lane), and a point out on the water facing the skyline
  let _blvd = null, _harb = null;
  const blvd = () => { if (_blvd) return _blvd; const c = sp(), L = (W.City.streetList || []).filter(s => /blvd/.test(s.k)); let best = null, bd = 1e9;
    for (const s of L) { const d = Math.hypot((s.x0 + s.x1) / 2 - c[0], (s.z0 + s.z1) / 2 - c[2]); if (d < bd && Math.hypot(s.x1 - s.x0, s.z1 - s.z0) > 60) { bd = d; best = s; } }
    const s = best || { x0: c[0] - 200, z0: c[2], x1: c[0] + 200, z1: c[2], y: c[1], half: 12 }, l = Math.hypot(s.x1 - s.x0, s.z1 - s.z0);
    return (_blvd = { x0: s.x0, z0: s.z0, x1: s.x1, z1: s.z1, y: s.y, half: s.half || 12, dx: (s.x1 - s.x0) / l, dz: (s.z1 - s.z0) / l }); };
  const harbour = () => { if (_harb) return _harb; const c = sp(); for (let r = 600; r < 2600 && !_harb; r += 100) for (let k = 0; k < 24; k++) { const a = k / 24 * 6.2832, x = c[0] + Math.sin(a) * r, z = c[2] + Math.cos(a) * r; if (W.Terrain.height(x, z) < -3 && W.Terrain.height(x * 0.8 + c[0] * 0.2, z * 0.8 + c[2] * 0.2) < 0) { _harb = [x, z]; break; } } return (_harb = _harb || [c[0] + 900, c[2]]); };
  const SHOTS = [
    { t: 0, name: 'black', fn: () => { cam.position.set(cutCar.x, cutCar.y + 400, cutCar.z); cam.lookAt(cutCar.x, cutCar.y + 400, cutCar.z + 1); } },
    { t: DROP, name: 'wheel', fn: (cc, fx, fz, u) => { cam.position.set(cc.x - fz * 4.2 + fx * (2.5 - u * 3), cc.y + 0.8, cc.z + fx * 4.2 + fz * (2.5 - u * 3)); cam.lookAt(cc.x + fx * 6, cc.y + 0.8, cc.z + fz * 6); } },
    { t: 6, name: 'front', fn: (cc, fx, fz, u) => { cam.position.set(cc.x + fx * (14 - u * 4), cc.y + 1.4, cc.z + fz * (14 - u * 4)); cam.lookAt(cc.x, cc.y + 0.9, cc.z); } },
    { t: 10, name: 'heli', fn: (cc, fx, fz, u) => { cam.position.set(cc.x - fz * 40 - fx * 20, cc.y + 22 + u * 10, cc.z + fx * 40 - fz * 20); cam.lookAt(cc.x + fx * 30, cc.y, cc.z + fz * 30); } },
    // (future) { t: 13, name: 'traffic', fn: ... } — pass cars on the highway; { name: 'crowd' } — people on the sidewalks
    { t: 14, name: 'crane', fn: (cc, fx, fz, u) => { const k = W.smooth(0, 1, u), c = sp(); cam.position.set(cc.x - fx * (10 + k * 40), cc.y + 3 + k * 60, cc.z - fz * (10 + k * 40)); cam.lookAt(W.lerp(cc.x, c[0], k), W.lerp(cc.y, c[1] + 120, k), W.lerp(cc.z, c[2], k)); } },
    { t: 18, name: 'skyline', fn: (cc, fx, fz, u, tt) => { const c = sp(), ang = Math.atan2(cc.x - c[0], cc.z - c[2]) + tt * 0.025; cam.position.set(c[0] + Math.sin(ang) * 950, c[1] + 170, c[2] + Math.cos(ang) * 950); cam.lookAt(c[0], c[1] + 140, c[2]); } },
    // --- downtown sequence: down the boulevard at street level, up a tower face, a drone dive over the core, then the harbour ---
    { t: 22, name: 'avenue', fn: (cc, fx, fz, u) => { const b = blvd(), s = W.lerp(0.15, 0.75, u), x = W.lerp(b.x0, b.x1, s), z = W.lerp(b.z0, b.z1, s); cam.position.set(x, b.y + 9, z); cam.lookAt(x + b.dx * 120, b.y + 30, z + b.dz * 120); } },
    { t: 25.5, name: 'climb', fn: (cc, fx, fz, u) => { const b = blvd(), k = W.smooth(0, 1, u), x = W.lerp(b.x0, b.x1, 0.8) - b.dz * (b.half + 6), z = W.lerp(b.z0, b.z1, 0.8) + b.dx * (b.half + 6); cam.position.set(x, b.y + 4 + k * 190, z); cam.lookAt(x + b.dx * 60 - b.dz * 30, b.y + 30 + k * 220, z + b.dz * 60 + b.dx * 30); } },
    { t: 29, name: 'dive', fn: (cc, fx, fz, u, tt) => { const c = sp(), k = W.smooth(0, 1, u), a = 0.7 + u * 0.4; cam.position.set(c[0] + Math.sin(a) * (520 - k * 200), c[1] + 520 - k * 260, c[2] + Math.cos(a) * (520 - k * 200)); cam.lookAt(c[0], c[1] + 40, c[2]); } },
    { t: 32, name: 'harbour', fn: (cc, fx, fz, u) => { const c = sp(), h = harbour(), x = W.lerp(h[0], c[0], u * 0.25), z = W.lerp(h[1], c[2], u * 0.25); cam.position.set(x, 6 + u * 4, z); cam.lookAt(c[0], c[1] + 120, c[2]); } },
    { t: 34, name: 'title', fn: (cc, fx, fz, u, tt) => { const c = sp(), ang = Math.atan2(cc.x - c[0], cc.z - c[2]) + tt * 0.025; cam.position.set(c[0] + Math.sin(ang) * (950 - u * 150), c[1] + 170 + u * 40, c[2] + Math.cos(ang) * (950 - u * 150)); cam.lookAt(c[0], c[1] + 160, c[2]); } },
    { t: SONG_LEN - 1.5, name: 'end' }
  ];
  IT.SHOTS = SHOTS;
  // fire: flames + smoke over the towers, orange sky, flipping with normal neon night every 2 beats from 22 s to 34 s
  const FIRE = { pts: null, smoke: null, N: 5000, on: 0 };
  function fireInit() {
    const towers = []; for (const [di, p] of W.City._protos) { const d = W.Buildings.DESIGNS[di]; if (!d || !/Skyscraper|Supertall|Office|Mixed/.test(d.kind || '')) continue; for (const it of p.inst) towers.push([it.m.elements[12], it.m.elements[13], it.m.elements[14], (d.kind.match(/(\d+) floors/) || [0, 40])[1] * 3.6]); }
    towers.sort((a, b) => b[3] - a[3]); FIRE.towers = towers.slice(0, 90); FIRE.hero = towers[0]; const mk = (N, col, size, blend) => { const g = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), c = new Float32Array(N * 3); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ size, map: FW.pts.material.map, vertexColors: true, transparent: true, depthWrite: false, blending: blend, toneMapped: false })); p.frustumCulled = false; p.visible = false; scene.add(p); return { p, pos, c, life: new Float32Array(N), vel: new Float32Array(N * 3), N }; };
    FIRE.N = 9000; FIRE.pts = mk(FIRE.N, 0, 22, THREE.AdditiveBlending); FIRE.smoke = mk(2500, 0, 160, THREE.NormalBlending); FIRE.ash = mk(3000, 0, 3, THREE.AdditiveBlending);
  }
  // hell: every tower burning from many floors, black smoke, embers raining, blood-red sky; peace: all of it gone, cool calm night
  function fireUpdate(dt, on) {
    if (!FIRE.pts || !FIRE.towers.length) return; FIRE.on = on ? 1 : Math.max(0, FIRE.on - dt * 6); const vis = FIRE.on > 0.02; FIRE.pts.p.visible = FIRE.smoke.p.visible = FIRE.ash.p.visible = vis;
    const c = sp();
    if (vis) for (const [S, n, kind] of [[FIRE.pts, 280, 'fire'], [FIRE.smoke, 18, 'smoke'], [FIRE.ash, 40, 'ash']]) {
      for (let k = 0; k < n * dt * 60 * FIRE.on; k++) { const i = Math.floor(Math.random() * S.N);
        if (kind === 'ash') { S.pos.set([c[0] + (Math.random() - 0.5) * 900, c[1] + Math.random() * 120, c[2] + (Math.random() - 0.5) * 900], i * 3); S.vel.set([(Math.random() - 0.5) * 8, 14 + Math.random() * 18, (Math.random() - 0.5) * 8], i * 3); S.life[i] = 6 + Math.random() * 4; S.c.set([2.6, 0.6 + Math.random() * 0.5, 0.1], i * 3); continue; }
        const T = FIRE.towers[Math.floor(Math.pow(Math.random(), 1.6) * FIRE.towers.length)], r = 2 + Math.random() * 12, a = Math.random() * 6.283, h = T[1] + Math.pow(Math.random(), 0.7) * T[3];
        S.pos.set([T[0] + Math.cos(a) * r, h, T[2] + Math.sin(a) * r], i * 3);
        if (kind === 'smoke') { S.vel.set([2 + Math.random() * 4, 9 + Math.random() * 9, (Math.random() - 0.5) * 3], i * 3); S.life[i] = 6 + Math.random() * 4; S.c.set([0.09, 0.07, 0.065], i * 3); }
        else { S.vel.set([(Math.random() - 0.5) * 3, 5 + Math.random() * 11, (Math.random() - 0.5) * 3], i * 3); S.life[i] = 0.5 + Math.random() * 0.7; const y = Math.random(); S.c.set([3.0, 0.55 + y * 0.9, 0.08 * y], i * 3); } }
    }
    for (const S of [FIRE.pts, FIRE.smoke, FIRE.ash]) { if (!S.p.visible) continue; for (let i = 0; i < S.N; i++) { if (S.life[i] <= 0) { S.pos[i * 3 + 1] = -9999; continue; } S.life[i] -= dt; const k = i * 3; S.pos[k] += S.vel[k] * dt; S.pos[k + 1] += S.vel[k + 1] * dt; S.pos[k + 2] += S.vel[k + 2] * dt; if (S === FIRE.pts) { S.c[k] *= 0.97; S.c[k + 1] *= 0.93; S.c[k + 2] *= 0.85; } }
      S.p.geometry.attributes.position.needsUpdate = true; S.p.geometry.attributes.color.needsUpdate = true; }
    // grade: hell = blood red, crushed blacks; peace = cool blue calm
    const peace = IT.peace ? 1 : 0; if (W.Post) W.Post.tint = FIRE.on > 0.02 ? [1 + FIRE.on * 0.45, 1 - FIRE.on * 0.22, 1 - FIRE.on * 0.32] : peace ? [0.86, 0.96, 1.18] : null;
    if (scene.fog) { if (!FIRE.fog0) { FIRE.fog0 = scene.fog.color.clone(); FIRE.fd0 = scene.fog.density; } scene.fog.color.copy(FIRE.fog0).lerp(new THREE.Color(0x6a2010), FIRE.on * 0.5); if (scene.fog.density !== undefined && FIRE.fd0 !== undefined) scene.fog.density = FIRE.fd0 * (1 + FIRE.on * 0.4); }
  }
  function startCut() {
    IT.stage = 'cut'; W.state = 'cutscene'; t = 0; shots = 0; cutCar = W.Car.active; bars.classList.add('on'); obj(null); const te = document.getElementById('toast'); if (te) te.style.opacity = 0; document.exitPointerLock && document.exitPointerLock();
    IT.hour0 = W.Sky.hour; IT.mode0 = W.Settings.data.timeMode; if (!FIRE.pts) fireInit(); IT.t0 = performance.now();
    IT.radioWas = W.Settings.data.musicOn; loadSong(); if (song) { W.Settings.data.musicOn = false; song.play().catch(() => { song = null; W.Settings.data.musicOn = IT.radioWas; }); }
  }
  function cutUpdate(dt) {
    t = IT.freezeT !== undefined ? IT.freezeT : (performance.now() - IT.t0) / 1000; IT.t = t; const cc = cutCar; W.Car.simulate(cc, dt, auto); W.Player.pos.set(cc.x, cc.y + 1.8, cc.z);
    const fx = Math.sin(cc.heading), fz = Math.cos(cc.heading); W.Sky.hour = W.lerp(IT.hour0 || 19.5, 21.8, W.smooth(DROP, 16, t));
    let si = 0; while (si < SHOTS.length - 1 && t >= SHOTS[si + 1].t) si++; const S = SHOTS[si], N = SHOTS[si + 1] || S, u = N === S ? 1 : W.clamp((t - S.t) / (N.t - S.t), 0, 1);
    if (S.fn) S.fn(cc, fx, fz, u, t);
    // beat flash on the cuts
    if (si !== shots) { shots = si; let fl = document.getElementById('iflash'); if (!fl) { fl = document.createElement('div'); fl.id = 'iflash'; document.body.appendChild(fl); const st = document.createElement('style'); st.textContent = '#iflash{position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:43}#iflash.go{animation:ifl .4s ease-out}@keyframes ifl{0%{opacity:.85}100%{opacity:0}}'; document.head.appendChild(st); } fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go'); }
    // fireworks from the skyline shot on; city on fire <-> normal every 2 beats between 22 s and 34 s
    if (t >= 18 && t < SONG_LEN - 2) { FW.pts.visible = true; const c = sp(); if (Math.random() < dt * (t > 22 ? 8 : 4)) { const a = Math.random() * 6.283, r = Math.random() * 380; burst(c[0] + Math.cos(a) * r, c[1] + 160 + Math.random() * 180, c[2] + Math.sin(a) * r); } }
    const inHP = false, fireOn = inHP && Math.floor((t - 22) / (2 * BEAT)) % 2 === 0; IT.peace = inHP && !fireOn; fireUpdate(dt, fireOn);
    if (inHP) { const c = sp(), H = FIRE.hero || [c[0], c[1], c[2], 300], k = (t - 22) / 12;
      if (fireOn) { FW.pts.visible = false; const ang = 0.6 + (t - 22) * 0.04; cam.position.set(c[0] + Math.sin(ang) * 1150, c[1] + 260, c[2] + Math.cos(ang) * 1150); cam.lookAt(c[0], c[1] + 120, c[2]); }
      else { // peaceful: slow push in on one tower, a little closer every time we come back
        const ang = 2.2, dist = W.lerp(700, 90, W.smooth(0, 1, k)), hh = H[1] + H[3] * W.lerp(0.55, 0.75, k); cam.position.set(H[0] + Math.sin(ang) * dist, hh + dist * 0.12, H[2] + Math.cos(ang) * dist); cam.lookAt(H[0], hh, H[2]); FW.pts.visible = false; } }
    if (t > 34) title.classList.add('on');
    if (t > SONG_LEN - 1.5 && !fade.classList.contains('on')) { fade.style.background = '#000'; fade.classList.add('on'); }
    if (t > SONG_LEN) loadingThenArrive();
  }
  // loading screen between the city and the new house
  function loadingThenArrive() {
    IT.stage = 'loading'; fireUpdate(1, false); FIRE.pts && (FIRE.pts.p.visible = FIRE.smoke.p.visible = FIRE.ash.p.visible = false); W.Post && (W.Post.tint = null); if (FIRE.fog0 && scene.fog) scene.fog.color.copy(FIRE.fog0);
    title.classList.remove('on'); bars.classList.remove('on'); FW.pts.visible = false; if (song) { const s0 = song; let v = s0.volume; const iv = setInterval(() => { v -= 0.08; if (v <= 0) { s0.pause(); clearInterval(iv); } else s0.volume = v; }, 80); }
    W.Settings.data.musicOn = IT.radioWas;
    const L = document.createElement('div'); L.id = 'iload'; L.innerHTML = `<div class="lg">NEON BAY</div><div class="lt">TANOP CITY · YOUR NEW HOME</div><div class="lb"><i></i></div><div class="tip"></div>`;
    const tips = ['Press P for your phone: texts, calls, radio and GPS home.', 'Every building has a door. Walk up and press E.', 'Your home layout is saved. B inside to rearrange.', 'The radio follows you: N to change station.'];
    const st = document.createElement('style'); st.textContent = `#iload{position:fixed;inset:0;z-index:60;background:radial-gradient(circle at 50% 40%,#2a0d3a,#05060a 70%);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;font-family:Arial}
      #iload .lg{font:900 min(14vw,110px) Impact,Arial Black;letter-spacing:.08em;text-shadow:0 0 30px #ff2bd6,0 0 70px #39d7ff}#iload .lt{letter-spacing:.5em;font-size:14px;color:#ffb3ee;margin:6px 0 40px}
      #iload .lb{width:min(60vw,520px);height:6px;background:#ffffff1a;border-radius:6px;overflow:hidden}#iload .lb i{display:block;height:100%;width:0;background:linear-gradient(90deg,#ff2bd6,#39d7ff);transition:width .2s}#iload .tip{margin-top:22px;color:#9aa3ae;font-size:14px}`;
    document.head.appendChild(st); document.body.appendChild(L); L.querySelector('.tip').textContent = tips[Math.floor(Math.random() * tips.length)];
    arrive(true); let p = 0; const iv = setInterval(() => { p += 4 + Math.random() * 9; L.querySelector('i').style.width = Math.min(100, p) + '%'; if (p >= 100) { clearInterval(iv); setTimeout(() => { L.remove(); fade.classList.remove('on'); }, 350); } }, 140);
  }
  function arrive(silent) {
    IT.stage = 'walk'; title.classList.remove('on'); bars.classList.remove('on'); FW.pts.visible = false;
    if (house) { const cc = cutCar; cc.x = house.car[0]; cc.z = house.car[1]; cc.y = W.groundAt(cc.x, cc.z) + 0.02; cc.heading = house.rot + Math.PI / 2; cc.vx = cc.vy = cc.r = 0; W.Car.simulate(cc, 0.02); W.Car.exit(); W.Player.teleport(house.walk[0], house.walk[1]); W.Player.yaw = house.rot + Math.PI; }
    try { W.GPS.clear(); } catch (e) { }
    W.state = 'play'; W.tryLock && W.tryLock(); if (!silent) setTimeout(() => fade.classList.remove('on'), 300);
    obj('Your new place. Walk up the porch steps to the front door');
  }
  // New Game: wipe intro progress + the move-in layout and drop you back in Ashino by the car, right now
  IT.newGame = function () {
    try { if (song) song.pause(); } catch (e) { } if (FIRE.pts) { FIRE.pts.p.visible = FIRE.smoke.p.visible = FIRE.ash.p.visible = false; } W.Post && (W.Post.tint = null); if (FIRE.fog0 && scene.fog) scene.fog.color.copy(FIRE.fog0);
    document.getElementById('iload') && document.getElementById('iload').remove(); bars.classList.remove('on'); title.classList.remove('on'); fade.classList.remove('on'); panel.classList.add('hidden'); FW.pts.visible = false; clearGhost && ghost && clearGhost();
    if (W.Phone && W.Phone.open) W.Phone.close(); if (W.Car.active) W.Car.exit(); if (car && car !== cutCar) { } IT.inside = false; if (IT.homeLight) IT.homeLight.intensity = 0; if (W.Interiors && W.Interiors.inside) W.Interiors.inside = null;
    IT.replay(); IT.stage = null; if (IT.radioWas !== undefined) W.Settings.data.musicOn = IT.radioWas;
    if (!W.state || W.state === 'spectate' || W.state === 'map' || W.state === 'decorate' || W.state === 'cutscene') { W.Audio.init(); ['start', 'spechint'].forEach(id => document.getElementById(id) && document.getElementById(id).classList.add('hidden')); document.getElementById('hud').classList.remove('hidden'); }
    W.state = 'play'; W.Spec && (W.Spec.used = false); W.tryLock && W.tryLock();
    if (IT.start()) W.toast('New game · Ashino. Nothing left for you here.');
  };
  IT.homeAt = () => house && { x: house.door[0], z: house.door[1] };
  IT.replay = () => { setDone(false); try { localStorage.removeItem(HOME); } catch (e) { } placed.forEach(g => roomGroup && roomGroup.remove(g)); placed = []; W.toast('The intro will play next time you press Play'); };
})();
