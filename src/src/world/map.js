// =====================================================================
// Map + minimap.
//  * One renderer draws both: a terrain base image (refined in the
//    background after loading), then every road, junction, alley and
//    building footprint straight from the world's own data (W.Net roads +
//    pads, W.solids), tiled so only what's on screen is drawn.
//  * Minimap (bottom-left) only while walking or driving: heading-up,
//    zooms out as the car speeds up.
//  * M: the minimap grows into the full map with an animated zoom-out
//    (rotation unwinds to north-up, the frame expands, the view pulls out
//    over the whole island). M again shrinks it back. On the full map:
//    drag to pan, wheel to zoom, click to travel.
// =====================================================================
(function () {
  const W = window.W, MU = (W.MapUI = { open: false, t: 0, dir: 0 });
  const $ = (id) => document.getElementById(id);
  const TILE = 512;
  let L = null;   // vector layers: Map tileKey -> { roads:[Path2D by class], pads:Path2D, blds:Path2D }

  // ---------------- terrain base (coarse at once, refined in the background) ----------------
  const BASE_N = 1280; let base = null, baseRow = 0, baseImg = null, baseCtx = null;
  // GTA-style grey palette: dark slate water, grey land with soft hill shading, a faint green tint in woods
  function terrainCol(x, z) {
    const h = W.Terrain.height(x, z);
    if (h < 0) { const dd = W.clamp(-h / 30, 0, 1); return [38 - dd * 10, 52 - dd * 12, 66 - dd * 12]; }
    const sh = W.clamp(1 + (W.Terrain.height(x - 30, z - 30) - h) * 0.025, 0.75, 1.25), city = W.cityWeight ? W.cityWeight(x, z, 200) : 0, g = 72 + Math.min(40, h * 0.12);
    const wood = city < 0.3 ? 1 : 0; return [(g - wood * 6) * sh, (g + wood * 4) * sh, (g - wood * 2) * sh];
  }
  function startBase() {
    // quick 192 px version so the map works right away
    const q = document.createElement('canvas'); q.width = q.height = 192; const g = q.getContext('2d'), im = g.createImageData(192, 192);
    for (let j = 0; j < 192; j++) for (let i = 0; i < 192; i++) { const c = terrainCol(-W.HALF + (i + 0.5) / 192 * W.SIZE, -W.HALF + (j + 0.5) / 192 * W.SIZE), k = (j * 192 + i) * 4; im.data[k] = c[0]; im.data[k + 1] = c[1]; im.data[k + 2] = c[2]; im.data[k + 3] = 255; }
    g.putImageData(im, 0, 0); base = q;
    baseImg = document.createElement('canvas'); baseImg.width = baseImg.height = BASE_N; baseCtx = baseImg.getContext('2d'); baseCtx.drawImage(q, 0, 0, BASE_N, BASE_N); baseRow = 0;
  }
  function refineBase(budgetMs) {
    if (!baseImg || baseRow >= BASE_N) return; const t0 = performance.now(), row = baseCtx.createImageData(BASE_N, 1);
    while (baseRow < BASE_N && performance.now() - t0 < budgetMs) {
      const z = -W.HALF + (baseRow + 0.5) / BASE_N * W.SIZE;
      for (let i = 0; i < BASE_N; i++) { const c = terrainCol(-W.HALF + (i + 0.5) / BASE_N * W.SIZE, z), k = i * 4; row.data[k] = c[0]; row.data[k + 1] = c[1]; row.data[k + 2] = c[2]; row.data[k + 3] = 255; }
      baseCtx.putImageData(row, 0, baseRow); baseRow++;
    }
    if (baseRow >= BASE_N) base = baseImg;
  }

  // ---------------- vector layers from the world data ----------------
  const CLS = [{ min: 13, col: '#f2c14e', name: 'hwy' }, { min: 6.5, col: '#e8eaee', name: 'major' }, { min: 0, col: '#c4c8cf', name: 'street' }];
  const BCOL = [['home', '#b99a6e'], ['other', '#8f949c'], ['mid', '#7d8db8'], ['core', '#4f78d8']];
  let coast = null;
  function tileOf(x, z) { return Math.floor(x / TILE) + ',' + Math.floor(z / TILE); }
  function T(x, z) { const k = tileOf(x, z); let t = L.get(k); if (!t) L.set(k, t = { list: [], pads: new Path2D(), blds: new Path2D(), bc: {}, n: 0 }); return t; }
  function buildLayers() {
    L = new Map();
    for (const r of (W.Net && W.Net.roads) || []) {
      const P = r.P; if (!P || P.length < 2) continue; const half = r.road || 4, ci = half >= 13 || r.elev && half > 9 ? 0 : half >= 6.5 ? 1 : 2;
      // group consecutive segments by the tile of their midpoint
      let cur = null, curK = null;
      for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], k = tileOf((a.x + b.x) / 2, (a.z + b.z) / 2);
        if (k !== curK) { const t = T((a.x + b.x) / 2, (a.z + b.z) / 2); cur = new Path2D(); cur.moveTo(a.x, a.z); t.list.push({ path: cur, ci, w: half * 2 }); curK = k; }
        cur.lineTo(b.x, b.z); }
    }
    for (const pd of (W.Net && W.Net.pads) || []) { const R = pd.ring; if (!R || R.length < 3) continue; let cx = 0, cz = 0; for (const q of R) { cx += q[0]; cz += q[1]; } const t = T(cx / R.length, cz / R.length); t.pads.moveTo(R[0][0], R[0][1]); for (let i = 1; i < R.length; i++) t.pads.lineTo(R[i][0], R[i][1]); t.pads.closePath(); }
    for (const s of W.solids || []) { const b = s._p || [s.x0, s.x1, s.z0, s.z1], area = (b[1] - b[0]) * (b[3] - b[2]); if (area < 28 || (b[1] - b[0]) < 1.5 || (b[3] - b[2]) < 1.5) continue; if (s.y0 !== undefined && s.y0 > 500) continue; const t = T(s.x, s.z), c = s.c, sn = s.s;
      const w = (lx, lz) => [s.x + lx * c + lz * sn, s.z - lx * sn + lz * c], a = w(b[0], b[2]), bb = w(b[1], b[2]), cc = w(b[1], b[3]), d = w(b[0], b[3]);
      const z = W.City && W.City.zone && W.builtCity && W.builtCity(s.x, s.z) && W.regionAt(s.x, s.z) === 'Tanop City' ? W.City.zone(s.x, s.z) : -1, k = area < 260 ? 'home' : z === 0 ? 'core' : z === 1 ? 'mid' : z === 2 ? 'home' : 'other';
      const P = t.bc[k] || (t.bc[k] = new Path2D()); P.moveTo(a[0], a[1]); P.lineTo(bb[0], bb[1]); P.lineTo(cc[0], cc[1]); P.lineTo(d[0], d[1]); P.closePath(); t.blds.moveTo(a[0], a[1]); t.blds.lineTo(bb[0], bb[1]); t.blds.lineTo(cc[0], cc[1]); t.blds.lineTo(d[0], d[1]); t.blds.closePath(); t.n++; }
    MU.layerStats = { tiles: L.size, roads: ((W.Net && W.Net.roads) || []).length, pads: ((W.Net && W.Net.pads) || []).length };
  }

  // ---------------- one renderer for both views ----------------
  // view: { cx, cz, s (px per m), rot (rad, canvas rotation), w, h } drawn into ctx clipped by the caller
  function drawWorld(g, v, detail) {
    g.save(); g.translate(v.w / 2, v.h / 2); g.rotate(v.rot); g.scale(v.s, v.s); g.translate(-v.cx, -v.cz);
    g.imageSmoothingEnabled = true; if (base) g.drawImage(base, -W.HALF, -W.HALF, W.SIZE, W.SIZE);
    // dim the land a touch so roads pop (GTA-ish)
    g.fillStyle = 'rgba(8,10,18,0.12)'; g.fillRect(-W.HALF, -W.HALF, W.SIZE, W.SIZE);
    if (L) {
      const R = Math.hypot(v.w, v.h) / 2 / v.s + 40, i0 = Math.floor((v.cx - R) / TILE), i1 = Math.floor((v.cx + R) / TILE), j0 = Math.floor((v.cz - R) / TILE), j1 = Math.floor((v.cz + R) / TILE), tiles = [];
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const t = L.get(i + ',' + j); if (t) tiles.push(t); }
      const px = 1 / v.s;   // one screen pixel in metres
      if (coast) { g.strokeStyle = 'rgba(150,165,180,0.55)'; g.lineWidth = Math.max(1.2 * px, 1); g.stroke(coast); }
      if (v.s > 0.1) { for (const [k, col] of BCOL) { g.fillStyle = col; for (const t of tiles) if (t.bc[k]) g.fill(t.bc[k]); } if (v.s > 0.5) { g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = px; for (const t of tiles) g.stroke(t.blds); } }
      g.fillStyle = '#c9ccd2'; for (const t of tiles) g.fill(t.pads);
      g.lineCap = 'round'; g.lineJoin = 'round';
      // dark casing under every road, then the road colour on top (crisper, more like a real nav map)
      g.strokeStyle = 'rgba(10,12,20,0.85)'; for (const t of tiles) for (const it of t.list) { g.lineWidth = Math.max(it.w + 2.5, (it.ci === 0 ? 4.2 : it.ci === 1 ? 3.2 : 2.3) * px); g.stroke(it.path); }
      for (let ci = 2; ci >= 0; ci--) { g.strokeStyle = CLS[ci].col; for (const t of tiles) for (const it of t.list) if (it.ci === ci) { g.lineWidth = Math.max(it.w, ci === 0 ? 2.6 * px : ci === 1 ? 1.8 * px : 1.1 * px); g.stroke(it.path); } }
      // centre lines on highways when zoomed in
      if (v.s > 0.7) { g.setLineDash([3, 5]); g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 0.25; for (const t of tiles) for (const it of t.list) if (it.ci === 0) g.stroke(it.path); g.setLineDash([]); }
    }
    // fog of war: places you haven't been are shaded over (soft edges)
    if (FOG.cv && !MU.reveal) { g.imageSmoothingEnabled = true; g.globalAlpha = 0.8; g.drawImage(FOG.cv, -W.HALF, -W.HALF, W.SIZE, W.SIZE); g.globalAlpha = 1; if (coast) { g.strokeStyle = 'rgba(150,165,180,0.35)'; g.lineWidth = Math.max(1 / v.s, 1); g.stroke(coast); } }
    // GPS route
    const GP = W.GPS; if (GP && GP.path && GP.path.length > 1) { const px = 1 / v.s; g.lineCap = 'round'; g.lineJoin = 'round';
      for (const [w, col] of [[9 * px, 'rgba(20,0,30,0.7)'], [5.5 * px, '#ff2bd6'], [1.6 * px, '#ffd1f4']]) { g.strokeStyle = col; g.lineWidth = Math.max(w, 2); g.beginPath(); g.moveTo(GP.path[0][0], GP.path[0][1]); for (const q of GP.path) g.lineTo(q[0], q[1]); g.stroke(); } }
    g.restore();
  }
  const toScreen = (v, x, z) => { const dx = (x - v.cx) * v.s, dz = (z - v.cz) * v.s, c = Math.cos(v.rot), s = Math.sin(v.rot); return [v.w / 2 + dx * c - dz * s, v.h / 2 + dx * s + dz * c]; };
  const toWorld = (v, sx, sy) => { const dx = sx - v.w / 2, dy = sy - v.h / 2, c = Math.cos(-v.rot), s = Math.sin(-v.rot); return [v.cx + (dx * c - dy * s) / v.s, v.cz + (dx * s + dy * c) / v.s]; };
  function labels(g, v, big) {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const c of W.CITIES) { const [x, y] = toScreen(v, c.x, c.z); if (x < -80 || y < -40 || x > v.w + 80 || y > v.h + 40) continue; g.font = (big ? '800 15px' : '700 11px') + ' Inter, system-ui, sans-serif'; g.fillStyle = 'rgba(0,0,0,.7)'; g.fillText(c.name.toUpperCase(), x + 1, y + 1); g.fillStyle = '#fff'; g.fillText(c.name.toUpperCase(), x, y); }
    for (const p of MU.pois) { const [x, y] = toScreen(v, p.x, p.z); if (x < -20 || y < -20 || x > v.w + 20 || y > v.h + 20) continue; g.fillStyle = p.col || '#26f7ff'; g.beginPath(); g.arc(x, y, big ? 6 : 4.5, 0, 6.283); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1.5; g.stroke(); if (p.icon) { g.font = (big ? '700 9px' : '700 7px') + ' Inter,system-ui,sans-serif'; g.fillStyle = '#000'; g.fillText(p.icon, x, y + 0.5); }
      if (big && v.s > 0.25 && p.name) { g.font = '600 11px Inter,system-ui,sans-serif'; g.fillStyle = 'rgba(0,0,0,.7)'; g.fillText(p.name, x + 1, y + 13); g.fillStyle = '#e9ecf5'; g.fillText(p.name, x, y + 12); } }
  }
  function waypoint(g, v) { const GP = W.GPS; if (!GP || !GP.target) return; let [x, y] = toScreen(v, GP.target[0], GP.target[1]); const cx = W.clamp(x, 14, v.w - 14), cy = W.clamp(y, 14, v.h - 14);
    g.save(); g.translate(cx, cy); g.fillStyle = '#ffd23f'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(-7, -12); g.arc(0, -14, 7, Math.PI * 0.85, Math.PI * 0.15); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#000'; g.beginPath(); g.arc(0, -14, 2.5, 0, 6.3); g.fill(); g.restore(); }
  function playerMarker(g, v, x, z, headingRot) {
    const [sx, sy] = toScreen(v, x, z); g.save(); g.translate(sx, sy); g.rotate(headingRot); g.shadowColor = '#000'; g.shadowBlur = 6;
    g.fillStyle = '#ff2bd6'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
  MU.pois = [];
  MU.addPoi = (p) => MU.pois.push(p);

  // camera / player heading as a canvas rotation (forward -> screen up)
  const camFwd = new THREE.Vector3();
  // the map turns with what you are FACING: the car's nose when driving, your body when walking (not the free-look camera)
  function heading() { const car = W.Car && W.Car.active; if (car) return Math.atan2(Math.cos(car.heading), Math.sin(car.heading));
    if (W.state === 'play' && W.Player) return Math.atan2(-Math.cos(W.Player.yaw), -Math.sin(W.Player.yaw));
    const cam = W.camera; camFwd.set(0, 0, -1).applyQuaternion(cam.quaternion); return Math.atan2(camFwd.z, camFwd.x); }
  const fwdRot = () => -Math.PI / 2 - heading();     // canvas rotation that puts forward at the top
  function who() { const car = W.Car && W.Car.active; return car ? { x: car.x, z: car.z, v: Math.abs(car.vx) } : { x: W.Player.pos.x, z: W.Player.pos.z, v: Math.hypot(W.Player.vel.x, W.Player.vel.z) }; }

  // ---------------- minimap ----------------
  let mm, mg, mmZoom = 0.9, mmT = 0;
  let lastMiniRect = null;
  function mmRect() { const r = mm.getBoundingClientRect(); if (r.width > 0) lastMiniRect = { x: r.left, y: r.top, w: r.width, h: r.height }; return lastMiniRect; }
  const centreRect = () => ({ x: innerWidth / 2 - 120, y: innerHeight / 2 - 80, w: 240, h: 160 });
  function mmView() { const p = who(), w = mm.width, h = mm.height, target = W.clamp(1.05 - p.v / 60, 0.38, 1.05) * (W.Car && W.Car.active ? 0.85 : 1); return { cx: p.x, cz: p.z, s: target, rot: fwdRot(), w, h }; }
  function drawMini(dt) {
    mmRect(); const p = who(); mmZoom = W.damp(mmZoom, W.clamp(1.05 - p.v / 60, 0.38, 1.05) * (W.Car && W.Car.active ? 0.85 : 1), 1.5, dt);
    const v = { cx: p.x, cz: p.z, s: mmZoom * (window.devicePixelRatio > 1 ? 1.4 : 1), rot: fwdRot(), w: mm.width, h: mm.height };
    // show more ahead than behind: shift the centre forward a little
    const ahead = 0.18 * v.h / v.s, f = heading(); v.cx += Math.cos(f) * ahead; v.cz += Math.sin(f) * ahead;
    mg.clearRect(0, 0, v.w, v.h); mg.fillStyle = '#0d1a26'; mg.fillRect(0, 0, v.w, v.h); drawWorld(mg, v); labels(mg, v, false);
    waypoint(mg, v); playerMarker(mg, v, p.x, p.z, 0);
    if (W.GPS && W.GPS.target) { const t = W.GPS.label(); mg.font = '800 ' + Math.round(v.h / 16) + 'px Inter,system-ui,sans-serif'; mg.textAlign = 'right'; mg.textBaseline = 'top'; const tw = mg.measureText(t).width; mg.fillStyle = 'rgba(0,0,0,.65)'; mg.fillRect(v.w - tw - 22, 8, tw + 14, v.h / 16 + 10); mg.fillStyle = '#ff7be3'; mg.fillText(t, v.w - 15, 13); }
    // north pointer on the rim
    const nr = v.rot - Math.PI / 2, rx = v.w / 2 + Math.cos(nr) * (v.w / 2 - 12), ry = v.h / 2 + Math.sin(nr) * (v.h / 2 - 12); mg.font = '800 12px Inter,system-ui,sans-serif'; mg.textAlign = 'center'; mg.textBaseline = 'middle';
    mg.fillStyle = 'rgba(0,0,0,.65)'; mg.beginPath(); mg.arc(W.clamp(rx, 12, v.w - 12), W.clamp(ry, 12, v.h - 12), 9, 0, 6.283); mg.fill(); mg.fillStyle = '#fff'; mg.fillText('N', W.clamp(rx, 12, v.w - 12), W.clamp(ry, 12, v.h - 12) + 0.5);
    MU.lastMini = v;
  }

  // ---------------- full map with the zoom-out transition ----------------
  let ov, og, full = null, drag = null, hover = null;
  const ease = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function fullRect() { const m = 28; return { x: m, y: m + 8, w: innerWidth - m * 2, h: innerHeight - m * 2 - 30 }; }
  function fitView(r) { return { cx: 0, cz: 0, s: Math.min(r.w, r.h) / W.SIZE * 1.02, rot: 0 }; }
  MU.openMap = function (anim) {
    if (MU.open && MU.dir >= 0) return;
    MU.resume = W.state === 'menu' ? W.UI.resumeTo() : W.state; if (W.state === 'menu') $('panel').classList.add('hidden');
    W.state = 'map'; document.exitPointerLock && document.exitPointerLock(); MU.open = true; MU.dir = 1; if (!anim) MU.t = 0.999;
    ov.width = innerWidth * Math.min(2, devicePixelRatio || 1); ov.height = innerHeight * Math.min(2, devicePixelRatio || 1); ov.classList.remove('hidden');
    const r = fullRect(), fv = fitView(r), p = who();
    // start = the minimap (or a small window round the player when there's no minimap)
    const showMini = !mm.classList.contains('hidden') && MU.lastMini, r0 = showMini ? mmRect() : centreRect(), v0 = showMini ? MU.lastMini : { cx: p.x, cz: p.z, s: 0.9, rot: 0 };
    const pr = Math.min(2, devicePixelRatio || 1), s0 = v0.s * (r0.w / (mm.width || r0.w));
    full = { r0, r1: r, v0: { cx: v0.cx, cz: v0.cz, s: showMini ? s0 : 0.9, rot: v0.rot || 0 }, v1: { cx: p.x * 0.35, cz: p.z * 0.35, s: fv.s * 1.15, rot: 0 }, pr };
    let d = full.v0.rot; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; full.v0.rot = d;
    full.view = Object.assign({}, full.v1);
  };
  function closeTo(x, z) {
    const toMini = MU.resume === 'play' && !W.Player.fly && lastMiniRect; MU.dir = -1; full.v1 = Object.assign({}, full.view);
    full.r0 = toMini ? lastMiniRect : centreRect(); let d = toMini ? fwdRot() : 0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    full.v0 = { cx: x, cz: z, s: toMini ? mmZoom * (full.r0.w > 0 ? 1 : 1) * (mm.width ? (window.devicePixelRatio > 1 ? 1.4 : 1) * full.r0.w / mm.width : 1) : 0.9, rot: d };
  }
  MU.closeMap = function () { if (!MU.open) return; if (V3.on) MU.toggle3D(); const p = who(); closeTo(p.x, p.z); };
  function finishClose() { MU.open = false; MU.t = 0; MU.dir = 0; ov.classList.add('hidden'); W.state = MU.resume || 'play'; if (W.state === 'play') W.tryLock(); }
  function drawFull(dt) {
    MU.t = W.clamp(MU.t + MU.dir * dt / 0.75, 0, 1); if (MU.dir < 0 && MU.t <= 0) return finishClose(); if (MU.dir > 0 && MU.t >= 1) MU.dir = 0;
    const e = ease(MU.t), pr = full.pr, a = full.r0, b = full.r1, lerp = W.lerp;
    const R = { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), w: lerp(a.w, b.w, e), h: lerp(a.h, b.h, e) };
    const vA = full.v0, vB = MU.t >= 1 || MU.dir === 0 ? full.view : full.v1;
    // scale zooms out logarithmically (feels like pulling the camera up), centre drifts, rotation unwinds
    const v = { cx: lerp(vA.cx, vB.cx, e), cz: lerp(vA.cz, vB.cz, e), s: Math.exp(lerp(Math.log(vA.s), Math.log(vB.s), e)), rot: lerp(vA.rot, vB.rot, e), w: R.w * pr, h: R.h * pr };
    v.s *= pr;
    og.setTransform(1, 0, 0, 1, 0, 0); og.clearRect(0, 0, ov.width, ov.height);
    og.fillStyle = `rgba(3,4,10,${0.78 * e})`; og.fillRect(0, 0, ov.width, ov.height);
    const rad = lerp(18, 14, e) * pr; og.save(); og.translate(R.x * pr, R.y * pr);
    og.beginPath(); og.roundRect ? og.roundRect(0, 0, v.w, v.h, rad) : og.rect(0, 0, v.w, v.h); og.clip(); og.fillStyle = '#0d1a26'; og.fillRect(0, 0, v.w, v.h);
    drawWorld(og, v); og.setTransform(pr, 0, 0, pr, R.x * pr, R.y * pr); const vl = Object.assign({}, v, { w: R.w, h: R.h, s: v.s / pr }); labels(og, vl, true);
    const p = who(); waypoint(og, vl); playerMarker(og, vl, p.x, p.z, v.rot - fwdRot());
    // transition sheen: a bright edge sweeping across while it opens/closes
    if (MU.t < 1) { const sw = og.createLinearGradient(0, 0, R.w, R.h), k = e; sw.addColorStop(Math.max(0, k - 0.12), 'rgba(38,247,255,0)'); sw.addColorStop(k, 'rgba(38,247,255,0.22)'); sw.addColorStop(Math.min(1, k + 0.04), 'rgba(255,43,214,0)'); og.fillStyle = sw; og.fillRect(0, 0, R.w, R.h); }
    // scale bar + hover readout
    if (MU.t >= 1) { const m = niceLen(120 / vl.s); og.fillStyle = 'rgba(0,0,0,.55)'; og.fillRect(14, R.h - 34, m * vl.s + 16, 22); og.fillStyle = '#fff'; og.fillRect(22, R.h - 20, m * vl.s, 3); og.font = '600 11px Inter,system-ui,sans-serif'; og.textAlign = 'left'; og.fillText(m >= 1000 ? m / 1000 + ' km' : m + ' m', 22, R.h - 27);
      if (hover) { const w = toWorld(vl, hover[0] - R.x, hover[1] - R.y), name = W.regionAt(w[0], w[1]); og.font = '700 13px Inter,system-ui,sans-serif'; const tw = og.measureText(name).width; og.fillStyle = 'rgba(0,0,0,.7)'; og.fillRect(hover[0] - R.x + 14, hover[1] - R.y - 26, tw + 14, 22); og.fillStyle = '#fff'; og.fillText(name, hover[0] - R.x + 21, hover[1] - R.y - 15); } }
    if (MU.t >= 1) { const items = [['#f2c14e', 'Highway'], ['#e8eaee', 'Main road'], ['#c4c8cf', 'Street'], ['#4f78d8', 'Downtown tower'], ['#7d8db8', 'Mid-rise'], ['#b99a6e', 'Home'], ['#8f949c', 'Other building'], ['#ff2bd6', 'GPS route'], ['#26f7ff', 'Place'], ['#ffd23f', 'Waypoint'], ['#0e1016', 'Unexplored']]; og.font = '600 11px Inter,system-ui,sans-serif'; og.textAlign = 'left';
      og.fillStyle = 'rgba(0,0,0,.6)'; og.fillRect(R.w - 128, 12, 116, items.length * 17 + 10); items.forEach(([c, n], k) => { og.fillStyle = c; og.fillRect(R.w - 118, 22 + k * 17, 14, 5); og.fillStyle = '#e9ecf5'; og.fillText(n, R.w - 98, 25 + k * 17); }); }
    og.restore();
    // frame glow
    og.setTransform(pr, 0, 0, pr, 0, 0); og.strokeStyle = `rgba(38,247,255,${0.25 + 0.5 * (1 - e)})`; og.lineWidth = 2; og.beginPath(); og.roundRect ? og.roundRect(R.x, R.y, R.w, R.h, rad / pr) : og.rect(R.x, R.y, R.w, R.h); og.stroke();
    if (MU.t >= 1) { og.font = '600 12px Inter,system-ui,sans-serif'; og.textAlign = 'center'; og.fillStyle = '#c7cbe0'; og.fillText((W.GPS && W.GPS.target ? 'GPS ' + W.GPS.label() + ' · right-click clears · ' : '') + 'Click to set GPS route · Shift+click teleport (beta) · Drag to pan · Wheel to zoom · M or Esc to close', innerWidth / 2, innerHeight - 20); }
    if (MU.t >= 1) { og.setTransform(pr, 0, 0, pr, 0, 0); drawToggle(og); }
    MU.cur = vl; MU.curR = R;
  }
  const BTN = () => { const R = fullRect(); return { x: R.x + 14, y: R.y + 14, w: 120, h: 32 }; };
  function drawToggle(g) { const b = BTN(); g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(b.x, b.y, b.w, b.h); g.strokeStyle = '#26f7ff'; g.lineWidth = 1.5; g.strokeRect(b.x, b.y, b.w, b.h);
    g.font = '800 13px Inter,system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [k, lbl] of [[0, '2D'], [1, '3D']]) { const on = V3.on === !!k; g.fillStyle = on ? '#26f7ff' : 'rgba(255,255,255,.08)'; g.fillRect(b.x + 3 + k * 58, b.y + 3, 56, b.h - 6); g.fillStyle = on ? '#000' : '#cfd3e0'; g.fillText(lbl, b.x + 31 + k * 58, b.y + b.h / 2 + 1); } }
  function draw3D(dt) {
    camera3D(); const pr = full.pr; og.setTransform(1, 0, 0, 1, 0, 0); og.clearRect(0, 0, ov.width, ov.height); og.setTransform(pr, 0, 0, pr, 0, 0);
    drawToggle(og); og.font = '600 12px Inter,system-ui,sans-serif'; og.textAlign = 'center'; og.fillStyle = '#e9ecf5'; og.shadowColor = '#000'; og.shadowBlur = 4;
    og.fillText((W.GPS && W.GPS.target ? 'GPS ' + W.GPS.label() + ' · ' : '') + '3D MAP · drag to pan · right-drag to orbit · wheel to zoom · click to set GPS · 2D/3D button or B to switch · M to close', innerWidth / 2, innerHeight - 20); og.shadowBlur = 0;
    // waypoint + you, projected onto the screen
    const proj = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(W.camera); return v.z < 1 ? [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight] : null; };
    const p = who(), me = proj(p.x, W.groundAt(p.x, p.z, 1e4) + 4, p.z); if (me) { og.fillStyle = '#ff2bd6'; og.strokeStyle = '#fff'; og.lineWidth = 2; og.beginPath(); og.arc(me[0], me[1], 8, 0, 6.3); og.fill(); og.stroke(); }
    if (W.GPS && W.GPS.target) { const t = W.GPS.target, q = proj(t[0], W.groundAt(t[0], t[1], 1e4) + 6, t[1]); if (q) { og.fillStyle = '#ffd23f'; og.beginPath(); og.arc(q[0], q[1], 9, 0, 6.3); og.fill(); og.strokeStyle = '#000'; og.stroke(); } }
    MU.t = 1; MU.cur = null; }
  const niceLen = (m) => { const p = Math.pow(10, Math.floor(Math.log10(m))), n = m / p; return (n < 2 ? 1 : n < 5 ? 2 : 5) * p; };

  // ---------------- input on the full map ----------------
  function bindInput() {
    const onBtn = (e) => { const b = BTN(); return e.clientX >= b.x && e.clientX <= b.x + b.w && e.clientY >= b.y && e.clientY <= b.y + b.h; };
    ov.addEventListener('mousedown', (e) => { if (MU.t < 1) return; if (onBtn(e)) { const b = BTN(), want3 = e.clientX > b.x + 60; if (want3 !== V3.on) MU.toggle3D(); return; }
      if (V3.on) { drag = { x: e.clientX, y: e.clientY, moved: 0, btn: e.button, cx: V3.cx, cz: V3.cz, yaw: V3.yaw, pitch: V3.pitch, v3: true }; return; }
      drag = { x: e.clientX, y: e.clientY, cx: full.view.cx, cz: full.view.cz, moved: 0 }; });
    addEventListener('keydown', (e) => { if (MU.open && MU.t >= 1 && (e.code === 'KeyB' || e.code === 'Digit3')) MU.toggle3D(); });
    addEventListener('mousemove', (e) => { hover = [e.clientX, e.clientY]; if (drag && drag.v3 && MU.open) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
        if (drag.btn === 2) { V3.yaw = drag.yaw - dx * 0.006; V3.pitch = W.clamp(drag.pitch + dy * 0.004, 0.25, 1.5); } else { const k = V3.dist / 700, c = Math.cos(V3.yaw), sn = Math.sin(V3.yaw); V3.cx = drag.cx - (dx * c + dy * sn) * k; V3.cz = drag.cz - (-dx * sn + dy * c) * k; } return; }
      if (!drag || !MU.open) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.hypot(dx, dy)); full.view.cx = drag.cx - dx / MU.cur.s; full.view.cz = drag.cz - dy / MU.cur.s; });
    addEventListener('mouseup', (e) => { if (drag && drag.v3 && MU.open) { const d = drag; drag = null; if (d.moved < 5 && d.btn === 0) { const w = pick3D(e.clientX, e.clientY); if (w) { if (e.shiftKey) { MU.toggle3D(); travel(w[0], w[1]); } else { W.GPS.set(w[0], w[1]); routeLine(); } } } return; }
      if (!drag || !MU.open) { drag = null; return; } const d = drag; drag = null; if (d.moved > 4 || MU.t < 1) return; const R = MU.curR, w = toWorld(MU.cur, e.clientX - R.x, e.clientY - R.y); if (e.button === 2) { W.GPS.clear(); return; } if (e.shiftKey || MU.resume === 'spectate') travel(w[0], w[1]); else W.GPS.set(w[0], w[1]); });
    ov.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!V3.on) { W.GPS && W.GPS.clear(); } });
    ov.addEventListener('wheel', (e) => { if (MU.t < 1) return; e.preventDefault(); if (V3.on) { V3.dist = W.clamp(V3.dist * (e.deltaY < 0 ? 0.85 : 1.18), 120, 7000); return; } const R = MU.curR, before = toWorld(MU.cur, e.clientX - R.x, e.clientY - R.y), k = e.deltaY < 0 ? 1.25 : 0.8; full.view.s = W.clamp(full.view.s * k, 0.04, 3);
      // keep the point under the cursor fixed
      const v2 = Object.assign({}, MU.cur, { s: full.view.s }), after = toWorld(Object.assign(v2, { cx: full.view.cx, cz: full.view.cz }), e.clientX - R.x, e.clientY - R.y); full.view.cx += before[0] - after[0]; full.view.cz += before[1] - after[1]; }, { passive: false });
  }
  function travel(x, z) {
    if (MU.resume === 'spectate') W.Spec.jump(x, z);
    else { if (W.Terrain.height(x, z) < 0 && !W.Player.fly) { W.toast('That is water. Turn on fly mode first.'); return; } if (W.Car && W.Car.active) W.Car.exit(); W.Player.teleport(x, z); }
    W.toast('Travelled to ' + W.regionAt(x, z)); MU.t = 1; closeTo(x, z);
  }

  // ---------------- fog of war (explored cells, saved between sessions) ----------------
  const FOG = { N: 256, cell: W.SIZE / 256, grid: null, cv: null, ctx: null, dirty: false, saveT: 0 };
  function fogInit() { const N = FOG.N; FOG.grid = new Uint8Array(N * N); try { const s = localStorage.getItem('neonbay.fog.v1'); if (s) { const b = atob(s); for (let i = 0; i < Math.min(b.length, N * N); i++) FOG.grid[i] = b.charCodeAt(i); } } catch (e) {}
    FOG.cv = document.createElement('canvas'); FOG.cv.width = FOG.cv.height = N; FOG.ctx = FOG.cv.getContext('2d'); const im = FOG.ctx.createImageData(N, N);
    for (let i = 0; i < N * N; i++) { im.data[i * 4] = 14; im.data[i * 4 + 1] = 16; im.data[i * 4 + 2] = 22; im.data[i * 4 + 3] = FOG.grid[i] ? 0 : 255; } FOG.ctx.putImageData(im, 0, 0); }
  function fogReveal(x, z, r) { const N = FOG.N, c = FOG.cell, i0 = Math.floor((x - r + W.HALF) / c), i1 = Math.floor((x + r + W.HALF) / c), j0 = Math.floor((z - r + W.HALF) / c), j1 = Math.floor((z + r + W.HALF) / c);
    for (let j = Math.max(0, j0); j <= Math.min(N - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(N - 1, i1); i++) { const k = j * N + i; if (FOG.grid[k]) continue; const cx = -W.HALF + (i + 0.5) * c, cz = -W.HALF + (j + 0.5) * c; if (Math.hypot(cx - x, cz - z) > r) continue; FOG.grid[k] = 1; FOG.ctx.clearRect(i, j, 1, 1); FOG.dirty = true; } }
  function fogTick(dt) { if (!FOG.grid) return; const p = who(); fogReveal(p.x, p.z, W.Car && W.Car.active ? 300 : 230);
    if (FOG.dirty && (FOG.saveT += dt) > 4) { FOG.saveT = 0; FOG.dirty = false; try { let s = ''; for (let i = 0; i < FOG.grid.length; i++) s += String.fromCharCode(FOG.grid[i]); localStorage.setItem('neonbay.fog.v1', btoa(s)); } catch (e) {} } }
  // crisp vector coastline (marching squares on the height field) so the map stays sharp when zoomed in
  function buildCoast() { const S = 24, n = Math.ceil(W.SIZE / S), H = new Float32Array((n + 1) * (n + 1)), path = new Path2D();
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) H[j * (n + 1) + i] = W.Terrain.height(-W.HALF + i * S, -W.HALF + j * S);
    const pt = (i, j, i2, j2) => { const a = H[j * (n + 1) + i], b = H[j2 * (n + 1) + i2], t = a / ((a - b) || 1e-6); return [-W.HALF + (i + (i2 - i) * t) * S, -W.HALF + (j + (j2 - j) * t) * S]; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = H[j * (n + 1) + i] > 0, b = H[j * (n + 1) + i + 1] > 0, c = H[(j + 1) * (n + 1) + i + 1] > 0, d = H[(j + 1) * (n + 1) + i] > 0, E = [];
      if (a !== b) E.push(pt(i, j, i + 1, j)); if (b !== c) E.push(pt(i + 1, j, i + 1, j + 1)); if (c !== d) E.push(pt(i + 1, j + 1, i, j + 1)); if (d !== a) E.push(pt(i, j + 1, i, j));
      for (let k = 0; k + 1 < E.length; k += 2) { path.moveTo(E[k][0], E[k][1]); path.lineTo(E[k + 1][0], E[k + 1][1]); } }
    coast = path; }
  // ---------------- 3D map: a live camera over the real world ----------------
  const V3 = { on: false, cx: 0, cz: 0, dist: 1800, yaw: 0.6, pitch: 0.95, line: null };
  MU.toggle3D = function () { V3.on = !V3.on; if (V3.on) { const p = who(); V3.cx = full ? full.view.cx : p.x; V3.cz = full ? full.view.cz : p.z; V3.dist = W.clamp(900 / Math.max(0.05, (full && full.view.s) || 0.2), 300, 5000); V3.saved = { pos: W.camera.position.clone(), q: W.camera.quaternion.clone(), far: W.camera.far }; routeLine(); }
    else if (V3.saved) { W.camera.position.copy(V3.saved.pos); W.camera.quaternion.copy(V3.saved.q); if (V3.line) V3.line.visible = false; } };
  function routeLine() { const GP = W.GPS; if (V3.line) { W.scene.remove(V3.line); V3.line = null; } if (!GP || !GP.path) return; const pts = GP.path.map(q => new THREE.Vector3(q[0], W.groundAt(q[0], q[1], 1e4) + 3, q[1]));
    V3.line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.min(2000, pts.length * 2), 2.2, 6, false), new THREE.MeshBasicMaterial({ color: 0xff2bd6, toneMapped: false })); W.scene.add(V3.line); }
  function camera3D() { const cam = W.camera, gy = Math.max(0, W.Terrain.height(V3.cx, V3.cz)); cam.position.set(V3.cx + Math.sin(V3.yaw) * Math.cos(V3.pitch) * V3.dist, gy + Math.sin(V3.pitch) * V3.dist, V3.cz + Math.cos(V3.yaw) * Math.cos(V3.pitch) * V3.dist); cam.lookAt(V3.cx, gy, V3.cz); W.focus = cam.position; }
  function pick3D(sx, sy) { const cam = W.camera, rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(sx / innerWidth * 2 - 1, -(sy / innerHeight) * 2 + 1), cam); const o = rc.ray.origin, d = rc.ray.direction;
    for (let t = 0; t < 30000; t += 6) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y <= Math.max(0, W.Terrain.height(x, z))) return [x, z]; } return null; }
  // ---------------- lifecycle ----------------
  MU.build = function () {
    mm = $('minimap'); mg = mm.getContext('2d'); ov = $('mapov'); og = ov.getContext('2d');
    const pr = Math.min(2, devicePixelRatio || 1); mm.width = Math.round(mm.clientWidth * pr) || 520; mm.height = Math.round(mm.clientHeight * pr) || 340;
    startBase(); buildLayers(); bindInput(); fogInit(); try { buildCoast(); } catch (e) { console.warn('coast', e); } { const p = who(); fogReveal(p.x, p.z, 400); } for (const p of (W.City && W.City.extraPOI) || []) MU.addPoi({ name: p.name, x: p.x, z: p.z, icon: p.icon || '', col: p.icon === 'P' ? '#3b8cff' : '#26f7ff' }); try { W.GPS.build(); } catch (e) { console.warn('gps', e); }
    addEventListener('resize', () => { const pr2 = Math.min(2, devicePixelRatio || 1); mm.width = Math.round(mm.clientWidth * pr2) || 520; mm.height = Math.round(mm.clientHeight * pr2) || 340; if (MU.open) { ov.width = innerWidth * pr2; ov.height = innerHeight * pr2; full.r1 = fullRect(); full.pr = pr2; } });
  };
  MU.update = function (dt) {
    if (!mm) return; refineBase(MU.open ? 3 : 1.5);
    const show = W.state === 'play' && !W.Player.fly && !(W.Interiors && W.Interiors.inside) && !$('hud').classList.contains('ghost');
    mm.classList.toggle('hidden', !show); document.body.classList.toggle('hasmini', show);
    if (show && (mmT += dt) > 1 / 30) { drawMini(mmT); mmT = 0; }
    if (MU.open) { if (V3.on && MU.t >= 1) draw3D(dt); else drawFull(dt); }
    if (W.GPS) W.GPS.update(dt);
    if (W.state === 'play') fogTick(dt);
  };
})();
