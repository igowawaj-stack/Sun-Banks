// =====================================================================
// Ashino: a small bayou town on the swamp edge (think Louisiana delta towns:
// raised wooden houses on piers, tin roofs, deep porches, a gas & bait store,
// a diner, a church, a motel, docks and boardwalks out over the marsh).
// Worn but lived-in, not a ruin. Plus the highway that links it to Tanop City:
// draped on the ground (clearance checked across its full width), bridging
// water on piers, grade kept under 4 %.
// =====================================================================
(function () {
  const W = window.W, AS = (W.Ashino = { built: false });
  const rng = () => W.rng(424242);
  let BX, rnd;
  const sol = (k, c, r, m) => BX.solid(k, c, r, m);

  function gable(G, x, y, z, w, d, h, rot, mat, gableMat) {
    const L = (lx, ly, lz) => { const p = BX.rotp([lx, lz], rot, x, z); return [p[0], y + ly, p[1]]; };
    const ov = 0.5, a = L(-w / 2 - ov, 0, -d / 2 - ov), b = L(w / 2 + ov, 0, -d / 2 - ov), c = L(w / 2 + ov, 0, d / 2 + ov), e = L(-w / 2 - ov, 0, d / 2 + ov), r0 = L(-w / 2 - ov, h, 0), r1 = L(w / 2 + ov, h, 0);
    G.quad(mat, a, b, r1, r0, [0, 1, 0], [0, 0, w / 2, 1.5]); G.quad(mat, c, e, r0, r1, [0, 1, 0], [0, 0, w / 2, 1.5]);
    const ga = L(-w / 2, 0, -d / 2), gb = L(-w / 2, 0, d / 2), gt = L(-w / 2, h - 0.15, 0), ha = L(w / 2, 0, -d / 2), hb = L(w / 2, 0, d / 2), ht = L(w / 2, h - 0.15, 0);
    G.tri(gableMat, ga, gb, gt, [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0], [1, 0], [0.5, 1]); G.tri(gableMat, ha, ht, hb, [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0], [0.5, 1], [1, 0]);
  }
  // raised bayou houses, four real Gulf-coast types (front = +z):
  //  0 shotgun: narrow + deep, front gable, full porch with brackets   1 creole cottage: wide, side gable, full-width porch under the roof, dormers
  //  2 raised cottage: front gable, porch wrapping one side            3 camelback: shotgun with a second storey on the back half
  // all: lap siding lines, corner boards, framed windows with sills + shutters, lattice skirt between piers, gable vent, chimney or vent stack, screen door
  function stiltHouse(G, x, y, z, rot) {
    const type = Math.floor(rnd() * 4), cols = [0xd9cfb8, 0xa9c4c9, 0xe2c48f, 0xb9c8a3, 0xc9a7a0, 0xe8e2d6, 0x9fb1c9, 0xd6b5c8, 0x8fb3a0, 0xe6d27a, 0xc4d6e2];
    const W0 = [6.2, 11, 9, 6.4][type] + rnd() * 1.2, D0 = [15, 9.5, 11, 16][type] + rnd() * 2, w = W0, d = D0, lift = 1.0 + rnd() * 0.9, h = type === 1 ? 3.3 : 3.0;
    const ci = Math.floor(rnd() * cols.length), wallC = cols[ci], wall = sol('bayouwall' + ci, wallC, 0.85), lap = sol('baylap' + ci, new THREE.Color(wallC).multiplyScalar(0.82).getHex(), 0.9);
    const ti = Math.floor(rnd() * 3), trim = sol('btrim' + ti, [0xf2efe6, 0x2f3a33, 0x6a2e2a][ti], 0.7), ri = Math.floor(rnd() * 4), tin = sol('tinroof' + ri, [0x7f8a8f, 0x8c5a3c, 0x5d6b5a, 0x3a3f46][ri], 0.45, 0.6);
    const pier = sol('pier', 0x6b6055, 0.9), wood = sol('porchwood', 0x8a7458, 0.85), dark = sol('winglass', 0x1d2730, 0.15, 0.4), si = Math.floor(rnd() * 4), shut = sol('shutter' + si, [0x3e5a48, 0x2d3f5c, 0x5a2a2a, 0x222222][si], 0.7), lat = sol('lattice', 0xd8d2c4, 0.85);
    const L = (lx, lz) => BX.rotp([lx, lz], rot, x, z), B = (m, lx, ly, lz, bw, bh, bd, r2, col) => { const q = L(lx, lz); G.box(m, q[0], y + ly, q[1], bw, bh, bd, rot + (r2 || 0), col); };
    // piers + lattice skirt
    for (let i = -1; i <= 1; i++) for (let j = -2; j <= 2; j++) B(pier, i * (w / 2 - 0.3), -0.5, j * (d / 2 - 0.3) / 2, 0.35, lift + 0.5, 0.35);
    for (const e of [-1, 1]) { B(lat, 0, 0, e * (d / 2 - 0.05), w - 0.4, lift - 0.05, 0.04); B(lat, e * (w / 2 - 0.05), 0, 0, 0.04, lift - 0.05, d - 0.4); }
    // body (+ camelback upper floor)
    B(wall, 0, lift, 0, w, h, d); if (type === 3) { B(wall, 0, lift + h, -d / 4, w, 2.8, d / 2); }
    // lap siding + corner boards
    for (let yy = lift + 0.3; yy < lift + h - 0.1; yy += 0.3) { B(lap, 0, yy, d / 2 + 0.01, w, 0.035, 0.02); B(lap, 0, yy, -d / 2 - 0.01, w, 0.035, 0.02); B(lap, w / 2 + 0.01, yy, 0, 0.02, 0.035, d); B(lap, -w / 2 - 0.01, yy, 0, 0.02, 0.035, d); }
    for (const a of [-1, 1]) for (const b of [-1, 1]) B(trim, a * (w / 2 + 0.02), lift, b * (d / 2 + 0.02), 0.16, h, 0.16);
    B(trim, 0, lift + h - 0.2, 0, w + 0.12, 0.2, d + 0.12);   // frieze board under the eaves
    // roof
    if (type === 1) { gable(G, x, y + lift + h, z, d + 0.8, w + 0.8, 2.8, rot + Math.PI / 2, tin, wall);   // side gable, ridge across the front
      for (const e of [-1, 1]) { B(wall, e * w / 4, lift + h + 0.5, d / 4, 1.4, 1.2, 1.4); const q = L(e * w / 4, d / 4 + 0.1); gable(G, q[0], y + lift + h + 1.7, q[1], 1.7, 1.6, 0.8, rot, tin, wall); B(dark, e * w / 4, lift + h + 0.7, d / 4 + 0.71, 0.7, 0.8, 0.03); } }
    else { gable(G, x, y + lift + h, z, w + 0.6, d + 0.6, type === 0 ? 2.4 : 2.0, rot, tin, wall); if (type === 3) { const q = L(0, -d / 4); gable(G, q[0], y + lift + h + 2.8, q[1], w + 0.5, d / 2 + 0.4, 1.8, rot, tin, wall); }
      B(trim, 0, lift + h + 0.9, d / 2 + 0.32, 0.7, 0.5, 0.05); B(dark, 0, lift + h + 0.95, d / 2 + 0.34, 0.5, 0.35, 0.03); }   // gable vent
    if (rnd() < 0.6) B(sol('chimney', 0x8a4a3a, 0.9), w / 4, lift + h, -d / 5, 0.7, 3.2, 0.7); else B(sol('ventpipe', 0x5a5f63, 0.5, 0.6), -w / 4, lift + h, -d / 4, 0.15, 2.5, 0.15);
    // porch: full width (shotgun/creole/camelback) or wrapping one side (raised cottage)
    const pd = type === 1 ? 2.6 : 2.4, pw = w;
    B(wood, 0, lift - 0.15, d / 2 + pd / 2, pw, 0.15, pd);
    if (type === 2) B(wood, w / 2 + 1.1, lift - 0.15, d / 4, 2.2, 0.15, d / 2 + pd);
    const posts = type === 1 ? [-w / 2 + 0.2, -w / 4, 0.0001, w / 4, w / 2 - 0.2] : [-w / 2 + 0.2, -w / 6, w / 6, w / 2 - 0.2];
    for (const sx of posts) { B(trim, sx, lift, d / 2 + pd - 0.1, 0.16, 2.6, 0.16); if (type === 0 || type === 3) { B(trim, sx + 0.25, lift + 2.35, d / 2 + pd - 0.1, 0.35, 0.08, 0.08); B(trim, sx - 0.25, lift + 2.35, d / 2 + pd - 0.1, 0.35, 0.08, 0.08); } }   // gingerbread brackets
    if (type === 2) for (const sz of [d / 2 + pd - 0.1, 0, -d / 4]) B(trim, w / 2 + 2.1, lift, sz, 0.16, 2.6, 0.16);
    // railing with balusters (gap at the steps)
    B(trim, 0, lift + 0.85, d / 2 + pd - 0.1, pw, 0.07, 0.07); for (let bx = -pw / 2 + 0.15; bx < pw / 2; bx += 0.14) if (Math.abs(bx) > 0.85) B(trim, bx, lift, d / 2 + pd - 0.1, 0.035, 0.85, 0.035);
    // porch roof (creole: the main roof already covers it)
    if (type !== 1) { B(tin, 0, lift + 2.6, d / 2 + pd / 2, pw + 0.4, 0.1, pd + 0.3); B(trim, 0, lift + 2.5, d / 2 + pd + 0.12, pw + 0.4, 0.12, 0.06); if (type === 2) B(tin, w / 2 + 1.1, lift + 2.6, d / 4, 2.5, 0.1, d / 2 + pd); }
    else B(tin, 0, lift + h - 0.1, d / 2 + pd / 2, w + 0.8, 0.1, pd + 0.4);
    for (let k = 0; k < 4; k++) B(wood, 0, lift - 0.3 - k * (lift / 4), d / 2 + pd + 0.15 + k * 0.32, 1.6, 0.15, 0.32);
    // front: door + screen door + transom, tall shuttered windows (one or two per side)
    const doorX = type === 0 || type === 3 ? -w / 4 : 0; B(sol('frontdoor' + si, [0x5c3b28, 0x2d3f5c, 0x7a2a22, 0x2f4a3a][si], 0.7), doorX, lift, d / 2 + 0.04, 0.95, 2.15, 0.06); B(sol('screen', 0x30353a, 0.6, 0.3), doorX, lift, d / 2 + 0.09, 0.95, 2.15, 0.02); B(dark, doorX, lift + 2.2, d / 2 + 0.05, 0.95, 0.35, 0.03); B(trim, doorX, lift + 2.15, d / 2 + 0.07, 1.15, 0.5, 0.04);
    const win = (fx, fz, nx) => { const along = nx ? 0.03 : 1.0, across = nx ? 1.0 : 0.03; B(trim, fx, lift + 0.55, fz, nx ? 0.05 : 1.15, 2.0, nx ? 1.15 : 0.05); B(dark, fx + (nx ? nx * 0.02 : 0), lift + 0.65, fz + (nx ? 0 : 0.02), nx ? 0.03 : 0.95, 1.8, nx ? 0.95 : 0.03); B(trim, fx, lift + 0.5, fz + (nx ? 0 : 0.06), nx ? 0.12 : 1.25, 0.08, nx ? 1.25 : 0.12); B(trim, fx, lift + 1.5, fz, nx ? 0.04 : 0.95, 0.05, nx ? 0.95 : 0.04);
      for (const e of [-1, 1]) B(shut, fx + (nx ? 0 : e * 0.8), lift + 0.65, fz + (nx ? e * 0.8 : 0.03), nx ? 0.04 : 0.42, 1.8, nx ? 0.42 : 0.04); };
    const fw = type === 1 ? [-w / 2 + 1.4, -w / 4 - 0.6, w / 4 + 0.6, w / 2 - 1.4] : type === 0 || type === 3 ? [w / 4] : [-w / 3, w / 3]; for (const fx of fw) if (Math.abs(fx - doorX) > 1.2) win(fx, d / 2 + 0.03);
    for (const sz of [-d / 3, 0, d / 3]) for (const sx of [-1, 1]) if (rnd() < 0.8) win(sx * (w / 2 + 0.03), sz, sx);
    // porch life: light, ceiling fan, swing or rocking chairs, ferns, AC
    B(BX.M().glow, -w / 2 + 1.0, lift + 2.2, d / 2 + 0.1, 0.2, 0.3, 0.1, 0, [1, 0.75, 0.4]);
    if (rnd() < 0.5) { B(wood, w / 4, lift + 0.4, d / 2 + pd - 0.6, 1.4, 0.08, 0.5); B(wood, w / 4, lift + 0.48, d / 2 + pd - 0.82, 1.4, 0.45, 0.06); for (const e of [-0.6, 0.6]) B(sol('chain', 0x777777, 0.5, 0.8), w / 4 + e, lift + 0.5, d / 2 + pd - 0.6, 0.02, 2.0, 0.02); }
    else for (const e of [0.25, 0.42]) { B(wood, w * e, lift, d / 2 + 1.4, 0.6, 0.45, 0.6); B(wood, w * e, lift + 0.45, d / 2 + 1.15, 0.6, 0.6, 0.08); }
    for (const e of [-1, 1]) if (rnd() < 0.6) { const fq = L(e * (w / 2 - 0.6), d / 2 + pd - 0.4); G.box(sol('fernpot', 0x9a5a3a, 0.9), fq[0], y + lift, fq[1], 0.4, 0.4, 0.4, rot); G.box(sol('fern', 0x3a6a32, 0.9), fq[0], y + lift + 0.4, fq[1], 0.7, 0.4, 0.7, rot); }
    B(sol('acunit', 0x9aa0a4, 0.5, 0.4), w / 2 + 0.5, lift + 0.4, -d / 4, 0.7, 0.6, 0.7);
    W.addSolid({ x, z, c: Math.cos(rot), s: Math.sin(rot), x0: -w / 2 - (type === 2 ? 0 : 0), x1: w / 2 + (type === 2 ? 2.2 : 0), z0: -d / 2, z1: d / 2 }); keep.push([x, z, Math.max(w, d) / 2 + 5]);
    return { w, d: d + (pd - 2.6) };
  }
  function shop(G, x, y, z, rot, w, d, h, col, sign, neon) {
    const L = (lx, lz) => BX.rotp([lx, lz], rot, x, z), wall = sol('shopw' + col.toString(16), col, 0.85), roof = sol('flatroof', 0x4a4a48, 0.9), glass = sol('shopglass', 0x2a3a44, 0.15, 0.3);
    G.box(wall, x, y, z, w, h, d, rot); G.box(roof, x, y + h, z, w + 0.3, 0.3, d + 0.3, rot);
    W.shopfront(G, x, y, z, rot, w, d / 2, { h: Math.min(h, 4.4), seed: col & 255 });
    const sg = L(0, d / 2 + 0.12); G.box(BX.M().glow, sg[0], y + h - 1.2, sg[1], Math.min(w * 0.7, 9), 0.9, 0.1, rot, neon);
    W.addSolid({ x, z, c: Math.cos(rot), s: Math.sin(rot), x0: -w / 2, x1: w / 2, z0: -d / 2, z1: d / 2 }); keep.push([x, z, Math.max(w, d) / 2 + 4]);
    signs.push({ x: sg[0], y: y + h - 1.2 + 0.45, z: sg[1], rot, text: sign, w: Math.min(w * 0.7, 9) });
  }
  const signs = [], keep = [];
  function signMeshes(scene) {
    for (const s of signs) { const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#120d08'; g.fillRect(0, 0, 512, 64); g.fillStyle = '#ffd27a'; g.font = 'bold 40px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.text, 256, 34);
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, 0.85), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); m.position.set(s.x + Math.sin(s.rot) * 0.07, s.y, s.z + Math.cos(s.rot) * 0.07); m.rotation.y = s.rot; scene.add(m); }
  }
  // murky marsh water with reeds, lily pads and bald cypress
  function marsh(scene, G, x, z, rx, rz, y) {
    const geo = new THREE.CircleGeometry(1, 40); geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: 0x26352a, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.94 }), me = new THREE.Mesh(geo, mat); me.scale.set(rx, 1, rz); me.position.set(x, y + 0.06, z); me.receiveShadow = true; scene.add(me);
    W.exclude(x, z, 0, rx * 0.95, rz * 0.95, true);
    const reed = sol('reed', 0x6f7a3a, 0.9), lily = sol('lily', 0x3f6b2a, 0.8);
    for (let k = 0; k < rx * rz / 30; k++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()), px = x + Math.cos(a) * rx * r, pz = z + Math.sin(a) * rz * r; if (r > 0.8) { for (let q = 0; q < 4; q++) G.box(reed, px + (rnd() - 0.5), y, pz + (rnd() - 0.5), 0.05, 1 + rnd() * 1.2, 0.05, rnd() * 3); } else if (rnd() < 0.35) G.cyl(lily, px, y + 0.08, pz, 0.4 + rnd() * 0.3, 0.02, 7); }
    for (let k = 0; k < rx * rz / 260; k++) { const a = rnd() * 6.283, r = 0.3 + rnd() * 0.75, px = x + Math.cos(a) * rx * r, pz = z + Math.sin(a) * rz * r; W.Veg.addStatic('cypress', px, y - 0.3, pz, 0.9 + rnd() * 0.5); G.cyl(sol('cypknee', 0x5a4a3a, 0.9), px, y - 0.2, pz, 0.9, 0.9, 8); }
  }

  // backyard fences, draped on the ground in 2 m panels; a panel is dropped where it would cross a road, path or water
  function buildFences(scene) {
    const F = W.City.fences || [], G = new BX.Geo(0, 0, 0, 0), wood = sol('fencewood', 0x8a6a4a, 0.9), post = sol('fencepost', 0x6e523a, 0.9); let n = 0;
    for (const f of F) { const cs = Math.cos(f.rot), sn = Math.sin(f.rot), L = (lx, lz) => [f.x + lx * cs + lz * sn, f.z - lx * sn + lz * cs], hx = f.lot / 2 - 0.4, zb = f.z0 - 13, zf = f.z0 + 1.5;
      for (const [a, b] of [[[-hx, zf], [-hx, zb]], [[-hx, zb], [hx, zb]], [[hx, zb], [hx, zf]]]) { const len = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(len / 2));
        for (let i = 0; i < k; i++) { const p0 = L(a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k), p1 = L(a[0] + (b[0] - a[0]) * (i + 1) / k, a[1] + (b[1] - a[1]) * (i + 1) / k), mx = (p0[0] + p1[0]) / 2, mz = (p0[1] + p1[1]) / 2;
          const h0 = W.Terrain.height(p0[0], p0[1]), h1 = W.Terrain.height(p1[0], p1[1]); if (Math.min(h0, h1) < 1.2 || Math.abs(h1 - h0) > 1.2 || W.roadAt(mx, mz) || W.roadAt(p0[0], p0[1]) || W.roadAt(p1[0], p1[1])) continue;
          const lo = Math.min(h0, h1), rot = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]) - Math.PI / 2, sl = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
          G.box(wood, mx, lo - 0.25, mz, sl, 1.65 + Math.abs(h1 - h0) + 0.25, 0.05, rot); G.box(post, p0[0], h0 - 0.3, p0[1], 0.1, 1.95, 0.1, 0); n++; } } }
    G.build(scene, true); AS.fences = n;
  }
  AS.build = function (scene) {
    BX = W.Buildings._; rnd = rng(); try { buildFences(scene); } catch (e) { console.warn('fences', e); }
    BX = W.Buildings._; rnd = rng(); const A = W.CITIES.find(c => c.id === 'ashino'); if (!A) return;
    const y = W.Terrain.height(A.x, A.z) + 0.15, m = W.Roads.MAT(), G = new BX.Geo(0, 0, 0, 0), RD = W.Roads;
    AS.y = y; AS.x = A.x; AS.z = A.z;
    // ---- streets: Main Street (N-S) and three cross streets ----
    const main = [{ t: 'walk', w: 2.4 }, { t: 'curb' }, { t: 'lane', d: -1 }, { t: 'lane', d: 1 }, { t: 'curb' }, { t: 'walk', w: 2.4 }];
    const side = [{ t: 'grass', w: 1.5 }, { t: 'gravel', w: 1.2 }, { t: 'lane', d: -1 }, { t: 'lane', d: 1 }, { t: 'gravel', w: 1.2 }, { t: 'grass', w: 1.5 }];
    const LEN = 560, CROSS = [-180, 0, 180], HW = 240, mainHalf = RD.layout(main).width / 2;
    const P = (lx, lz) => [A.x + lx, A.z + lz];
    RD.build(G, [P(0, LEN / 2), P(0, -LEN / 2)], main, { hard: true, startY: y, endY: y, step: 4, lights: true, trees: false });
    for (const cz of CROSS) for (const sd of [-1, 1]) RD.build(G, [P(sd * mainHalf, cz), P(sd * HW, cz)], side, { hard: true, startY: y, endY: y, step: 4, lights: rnd() < 0.5, trees: false });
    // ---- Main Street fronts: gas & bait, diner, church, motel, general store, bar ----
    const fronts = [['GAS · BAIT · BEER', 0xd8d0b8, [1, 0.6, 0.15]], ['GATOR GRILL', 0xb9d4c8, [0.2, 1, 0.5]], ['ASHINO GENERAL STORE', 0xe2c48f, [1, 0.8, 0.3]], ['BAYOU MOTEL', 0xc9a7a0, [1, 0.2, 0.5]], ['CAJUN KITCHEN', 0xa9c4c9, [1, 0.5, 0.1]], ['THE RUSTY ANCHOR', 0x9fb1c9, [0.3, 0.7, 1]], ['HARDWARE & FEED', 0xd9cfb8, [1, 0.9, 0.5]], ['LAUNDROMAT', 0xe8e2d6, [0.4, 0.8, 1]]];
    let k = 0;
    for (const sd of [-1, 1]) for (let lz = -LEN / 2 + 30; lz < LEN / 2 - 30; lz += 46) {
      if (CROSS.some(cz => Math.abs(cz - lz) < 22)) continue; const f = fronts[k++ % fronts.length], [x, z] = P(sd * (mainHalf + 12), lz), rot = sd > 0 ? -Math.PI / 2 : Math.PI / 2;
      shop(G, x, y, z, rot, 18 + rnd() * 6, 14, 5 + (rnd() < 0.3 ? 3 : 0), f[1], f[0], f[2]);
    }
    // church at the north end, with steeple
    { const [cx, cz] = P(-40, LEN / 2 + 30); G.box(sol('churchwall', 0xf2efe6, 0.8), cx, y, cz, 12, 7, 20, 0); gable(G, cx, y + 7, cz, 12, 20, 4, 0, sol('churchroof', 0x3d3f44, 0.6), sol('churchwall', 0xf2efe6, 0.8)); G.box(sol('churchwall', 0xf2efe6, 0.8), cx, y, cz + 10, 4, 14, 4, 0); G.cyl(sol('churchroof', 0x3d3f44, 0.6), cx, y + 14, cz + 10, 2.2, 6, 4); W.addSolid({ x: cx, z: cz, c: 1, s: 0, x0: -6, x1: 6, z0: -10, z1: 12 }); }
    // ---- houses along the cross streets, raised on piers, facing the street: stone path to the porch, gravel drive + pickup, picket fence, yard bits ----
    const stone = sol('ashpath', 0x9a958a, 0.9), grav = sol('ashdrive', 0x8a8478, 0.95), picket = sol('picket', 0xefece4, 0.75), bed = sol('flowerbed', 0x3b2c22, 0.95), bloom = [sol('bloomR', 0xc23a4a, 0.8), sol('bloomY', 0xe0b83a, 0.8), sol('bloomP', 0xb070c8, 0.8)];
    const truck = [sol('pickR', 0x7a2a22, 0.55, 0.3), sol('pickB', 0x2c4a6a, 0.55, 0.3), sol('pickW', 0xd8d4c8, 0.55, 0.3), sol('pickG', 0x3d5a3a, 0.55, 0.3)], tyre = sol('tyre', 0x1a1a1a, 0.9), glassT = sol('truckglass', 0x1e2a33, 0.2, 0.4);
    const flat = (mat, lx, lz, w, len, rot, x0, z0) => { const q = BX.rotp([lx, lz], rot, x0, z0); G.box(mat, q[0], y - 0.08, q[1], w, 0.13, len, rot); W.pave(q[0], q[1], -rot, -w / 2, w / 2, -len / 2, len / 2); };
    for (const cz of CROSS) for (const sd of [-1, 1]) for (const fs of [-1, 1]) for (let lx = mainHalf + 30; lx < HW - 12; lx += 24 + rnd() * 6) {
      const SET = 24, [x, z] = P(sd * lx, cz + fs * SET), rot = fs > 0 ? Math.PI : 0; if (rnd() < 0.12) continue; const hs = stiltHouse(G, x, y, z, rot);
      // path: from the porch steps to the street edge (local +z points at the street)
      const p0 = hs.d / 2 + 4.2, p1 = SET - 5.6, plen = p1 - p0; if (plen > 0.5) { flat(stone, 0, (p0 + p1) / 2, 1.3, plen, rot, x, z); for (let t = p0 + 0.6; t < p1; t += 1.1) { const q = BX.rotp([0, t], rot, x, z); G.box(sol('ashjoint', 0x6f6b63, 0.95), q[0], y + 0.045, q[1], 1.3, 0.01, 0.05, rot); } }
      // gravel drive beside the house + an old pickup on it
      const dvx = (hs.w / 2 + 2.4) * (rnd() < 0.5 ? -1 : 1); flat(grav, dvx, (SET - 5.6 - 4) / 2 - 2, 3.2, SET - 5.6 + 4, rot, x, z);
      if (rnd() < 0.65) { const tc = truck[Math.floor(rnd() * truck.length)], tq = BX.rotp([dvx, 2], rot, x, z), tr = rot + (rnd() - 0.5) * 0.08;
        const T = (lx2, lz2, w2, h2, d2, m2, yo) => { const q = BX.rotp([lx2, lz2], tr, tq[0], tq[1]); G.box(m2, q[0], y + yo, q[1], w2, h2, d2, tr); };
        T(0, 0, 1.9, 0.7, 5.2, tc, 0.45); T(0, 0.9, 1.85, 0.75, 1.9, tc, 1.15); T(0, 1.86, 1.7, 0.55, 0.05, glassT, 1.2); T(0, -1.6, 1.9, 0.12, 2.0, tc, 1.15);
        for (const [a, b] of [[-0.9, 1.6], [0.9, 1.6], [-0.9, -1.6], [0.9, -1.6]]) T(a, b, 0.28, 0.7, 0.7, tyre, 0.05); }
      // picket fence along the front, with a gap for the path and the drive
      for (let fx = -hs.w / 2 - 4; fx <= hs.w / 2 + 4; fx += 0.32) { if (Math.abs(fx) < 1.0 || Math.abs(fx - dvx) < 1.9) continue; const q = BX.rotp([fx, SET - 6.1], rot, x, z); G.box(picket, q[0], y, q[1], 0.08, 0.95, 0.05, rot); }
      for (const hy of [0.3, 0.75]) for (const [a, b] of [[-hs.w / 2 - 4, -1.0], [1.0, hs.w / 2 + 4]]) { const lo = a, hi = b, q = BX.rotp([(lo + hi) / 2, SET - 6.13], rot, x, z); G.box(picket, q[0], y + hy, q[1], hi - lo, 0.07, 0.03, rot); }
      // flower beds either side of the path, mailbox at the gate
      for (const e of [-1, 1]) { const q = BX.rotp([e * 1.7, SET - 7.2], rot, x, z); G.box(bed, q[0], y - 0.05, q[1], 1.6, 0.2, 1.0, rot); for (let f = 0; f < 4; f++) { const fq = BX.rotp([e * 1.7 + (rnd() - 0.5) * 1.3, SET - 7.2 + (rnd() - 0.5) * 0.7], rot, x, z); G.box(bloom[Math.floor(rnd() * 3)], fq[0], y + 0.15, fq[1], 0.22, 0.22, 0.22, rot); } }
      { const q = BX.rotp([1.4, SET - 5.8], rot, x, z); G.box(sol('mailpost', 0x5a4632, 0.9), q[0], y, q[1], 0.1, 1.0, 0.1, rot); G.box(sol('mailbox', 0x2a2d31, 0.5), q[0], y + 1.0, q[1], 0.25, 0.28, 0.5, rot); }
      // clothesline or a lawn chair pair out back
      if (rnd() < 0.4) { for (const e of [-1, 1]) { const q = BX.rotp([e * 3, -hs.d / 2 - 4], rot, x, z); G.box(sol('clpole', 0x6a6f73, 0.5, 0.5), q[0], y, q[1], 0.08, 2.1, 0.08, rot); } const q = BX.rotp([0, -hs.d / 2 - 4], rot, x, z); G.box(sol('clline', 0xdddddd, 0.6), q[0], y + 2.0, q[1], 6, 0.02, 0.02, rot);
        for (let s2 = -2.2; s2 <= 2.2; s2 += 1.1) { const cq = BX.rotp([s2, -hs.d / 2 - 4], rot, x, z); G.box(bloom[Math.floor(rnd() * 3)], cq[0], y + 1.45, cq[1], 0.7, 0.55, 0.02, rot); } }
      keep.push([x + Math.sin(rot) * 0, z, SET]);
    }
    // ---- Main Street dressing: crosswalks, benches, planters, wooden utility poles with string lights between them ----
    { const ped = sol('zebra', 0xe8e6df, 0.7), lamp = BX.M().glow, wood2 = sol('polewood', 0x5a4632, 0.95);
      for (const cz of CROSS) for (const e of [-1, 1]) for (let k = -2; k <= 2; k++) { const [px, pz] = P(k * 1.3, cz + e * 9); G.box(ped, px, y + 0.03, pz, 0.6, 0.02, 3.0, 0); }
      for (const sd of [-1, 1]) for (let lz = -LEN / 2 + 20; lz < LEN / 2 - 20; lz += 23) { if (CROSS.some(cz => Math.abs(cz - lz) < 12)) continue; const [bx, bz] = P(sd * (mainHalf - 1.2), lz);
        if ((lz / 23 | 0) % 2) { G.box(sol('bench', 0x6a4a30, 0.8), bx, y + 0.45, bz, 0.45, 0.06, 1.7, 0); G.box(sol('bench', 0x6a4a30, 0.8), bx + sd * 0.2, y + 0.5, bz, 0.06, 0.45, 1.7, 0); }
        else { G.box(sol('planterA', 0x6e6a62, 0.9), bx, y, bz, 0.9, 0.55, 0.9, 0); G.box(sol('shrub', 0x2f5a2a, 0.9), bx, y + 0.55, bz, 0.75, 0.5, 0.75, 0); } }
      let prev = null; for (let lz = -LEN / 2 + 10; lz <= LEN / 2 - 10; lz += 40) { const sd = 1, [px, pz] = P(sd * (mainHalf + 0.4), lz); G.cyl(wood2, px, y - 0.3, pz, 0.14, 9.3, 8);
        if (prev) { for (let t = 0; t <= 1.001; t += 0.1) { const xx = W.lerp(prev[0], px, t), zz = W.lerp(prev[1], pz, t), yy = y + 6.2 - Math.sin(t * Math.PI) * 0.8; G.box(lamp, xx, yy, zz, 0.12, 0.16, 0.12, 0, [2.2, 1.6, 0.8]); } const [qx, qz] = P(-(mainHalf + 0.4), lz); for (let t = 0; t <= 1.001; t += 0.1) { const xx = W.lerp(px, qx, t), zz = W.lerp(pz, qz, t), yy = y + 6.4 - Math.sin(t * Math.PI) * 1.0; G.box(lamp, xx, yy, zz, 0.12, 0.16, 0.12, 0, [2.2, 1.6, 0.8]); } }
        const [ox, oz] = P(-(mainHalf + 0.4), lz); G.cyl(wood2, ox, y - 0.3, oz, 0.14, 9.3, 8); prev = [px, pz]; }
    }
    // ---- the swamp: marsh pools between the blocks + boardwalk docks with boats ----
    for (const [mx, mz, rx, rz] of [[-170, -90, 55, 40], [170, 90, 60, 45], [-160, 95, 45, 38], [175, -95, 50, 36], [-230, LEN / 2 + 120, 120, 70], [-330, 0, 80, 140], [330, 20, 90, 150]]) { const [x, z] = P(mx, mz); marsh(scene, G, x, z, rx, rz, y); }
    const board = sol('boardwalk', 0x8a7458, 0.9);
    for (const [bx, bz, len, ang] of [[-250, 0, 70, 0], [250, 20, 80, Math.PI], [-200, LEN / 2 + 40, 60, Math.PI / 2]]) { const [x, z] = P(bx, bz), dx = Math.cos(ang), dz = Math.sin(ang);
      for (let t = 0; t < len; t += 2) G.box(board, x + dx * t, y + 0.35, z + dz * t, 2.1, 0.12, 2.6, -ang); for (let t = 0; t < len; t += 4) for (const s of [-1.2, 1.2]) G.box(sol('pier', 0x6b6055, 0.9), x + dx * t - dz * s, y - 0.8, z + dz * t + dx * s, 0.2, 1.3, 0.2, 0);
      W.addSurface({ x: x + dx * len / 2, z: z + dz * len / 2, c: Math.cos(-ang), s: Math.sin(-ang), x0: -len / 2, x1: len / 2, z0: -1.3, z1: 1.3, y: y + 0.47, flat: 0 });
      const b = [x + dx * (len - 4) - dz * 3, z + dz * (len - 4) + dx * 3]; G.box(sol('boat', 0x3c5a6a, 0.6), b[0], y + 0.05, b[1], 5, 0.6, 1.8, -ang); G.box(sol('boatin', 0xd8d0b8, 0.8), b[0], y + 0.4, b[1], 4.4, 0.1, 1.4, -ang); }
    // parked old pickups (static), a water tower, power lines down Main Street
    const wt = P(140, LEN / 2 + 40); for (const [ox, oz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) G.box(sol('wtleg', 0x5c6066, 0.6, 0.5), wt[0] + ox, y, wt[1] + oz, 0.4, 20, 0.4, 0); G.cyl(sol('wtank', 0xb9c2c6, 0.4, 0.5), wt[0], y + 20, wt[1], 6, 7, 16); G.cyl(sol('wtank', 0xb9c2c6, 0.4, 0.5), wt[0], y + 27, wt[1], 3, 2, 16);
    AS.LEN = LEN; try { highway(scene); } catch (e) { console.warn('ashino highway', e); }
    // live oaks, cypress and scrub everywhere that isn't road, house or water: a green, shaded bayou town
    const marshes = [[-170, -90, 55, 40], [170, 90, 60, 45], [-160, 95, 45, 38], [175, -95, 50, 36], [-230, LEN / 2 + 120, 120, 70], [-330, 0, 80, 140], [330, 20, 90, 150]];
    for (let n = 0; n < 1400; n++) { const lx = (rnd() - 0.5) * 860, lz = (rnd() - 0.5) * (LEN + 300), x = A.x + lx, z = A.z + lz;
      if (Math.abs(lx) < mainHalf + 4 && Math.abs(lz) < LEN / 2 + 4) continue; if (CROSS.some(cz => Math.abs(lz - cz) < 10 && Math.abs(lx) < HW + 4)) continue;
      if (keep.some(k => Math.hypot(x - k[0], z - k[1]) < k[2])) continue; if (marshes.some(m => ((lx - m[0]) / m[2]) ** 2 + ((lz - m[1]) / m[3]) ** 2 < 0.9)) continue; if (W.roadAt(x, z)) continue;
      const r = rnd(); W.Veg.addStatic(r < 0.4 ? 'oak' : r < 0.6 ? 'cypress' : r < 0.85 ? 'bush' : 'maple', x, W.Terrain.height(x, z) - 0.1, z, 0.7 + rnd() * 0.6); }
    G.build(scene, true); signMeshes(scene);
    W.Veg.warm && W.Veg.warm({ x: A.x, y, z: A.z });
    AS.spawn = { x: A.x + mainHalf + 2, z: A.z - LEN / 2 + 60, hd: Math.PI }; AS.mainEnd = P(0, -LEN / 2); AS.mainHalf = mainHalf; AS.LEN = LEN;
    AS.built = true;
  };

  // ---------------- highway: Ashino Main Street -> a Tanop street that points back at Ashino ----------------
  // One smooth cubic curve: leaves Ashino straight along Main Street, arrives dead in line with the Tanop street
  // (no wiggles, no hairpins: curvature radius is checked and the handles lengthened until it is gentle).
  function highway(scene) {
    const RD = W.Roads, m = RD.MAT(), BX2 = W.Buildings._, A = W.CITIES.find(c => c.id === 'ashino'), T = W.CITIES.find(c => c.id === 'tanop');
    const LEN = AS.LEN, ends = [[0, -LEN / 2, 0, -1], [0, LEN / 2, 0, 1]].map(([lx, lz, dx, dz]) => ({ x: A.x + lx, z: A.z + lz, dx, dz }));
    const toT = (e) => (T.x - e.x) * e.dx + (T.z - e.z) * e.dz; const st = ends.sort((a, b) => toT(b) - toT(a))[0];
    let best = null;
    for (const sd of W.City.streetList || []) for (const [px, pz, qx, qz] of [[sd.x0, sd.z0, sd.x1, sd.z1], [sd.x1, sd.z1, sd.x0, sd.z0]]) {
      const tx = qx - px, tz = qz - pz, l = Math.hypot(tx, tz); if (l < 60) continue; const ox = -tx / l, oz = -tz / l, dx = st.x - px, dz = st.z - pz, d = Math.hypot(dx, dz);
      const face = (ox * dx + oz * dz) / d; if (face < 0.8) continue; if (W.roadAt(px + ox * 30, pz + oz * 30)) continue;
      const score = d * (2 - face); if (!best || score < best.score) best = { x: px, z: pz, dirx: ox, dirz: oz, y: sd.y, half: sd.half, score };
    }
    if (!best) return;
    const P0 = [st.x, st.z + st.dz * 2], D0 = [st.dx, st.dz], P3 = [best.x + best.dirx * 2, best.z + best.dirz * 2], D3 = [-best.dirx, -best.dirz], L = Math.hypot(P3[0] - P0[0], P3[1] - P0[1]);
    let ctrl = null;
    for (let h = 0.3; h <= 0.6 && !ctrl; h += 0.05) {
      const P1 = [P0[0] + D0[0] * L * h, P0[1] + D0[1] * L * h], P2 = [P3[0] - D3[0] * L * h, P3[1] - D3[1] * L * h], pts = [];
      for (let k = 0; k <= 80; k++) { const t = k / 80, u = 1 - t; pts.push([u * u * u * P0[0] + 3 * u * u * t * P1[0] + 3 * u * t * t * P2[0] + t * t * t * P3[0], u * u * u * P0[1] + 3 * u * u * t * P1[1] + 3 * u * t * t * P2[1] + t * t * t * P3[1]]); }
      let minR = 1e9; for (let k = 1; k < 80; k++) { const a = pts[k - 1], b = pts[k], c = pts[k + 1], ab = Math.hypot(b[0] - a[0], b[1] - a[1]), bc = Math.hypot(c[0] - b[0], c[1] - b[1]), ac = Math.hypot(c[0] - a[0], c[1] - a[1]), cr = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); minR = Math.min(minR, cr < 1e-6 ? 1e9 : ab * bc * ac / (2 * cr)); }
      if (minR > 600 || h >= 0.55) { ctrl = pts; AS.minRadius = Math.round(minR); }
    }
    // vertical profile: highest ground across the whole width, 9 m bridges over water, max 2 % grade, smoothed
    const pts = []; let tot = 0; for (let i = 0; i < ctrl.length - 1; i++) { const p0 = ctrl[i], p1 = ctrl[i + 1], l2 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), ux = (p1[0] - p0[0]) / l2, uz = (p1[1] - p0[1]) / l2;
      for (let t = 0; t < l2; t += 5) { const x = p0[0] + ux * t, z = p0[1] + uz * t; let hh = -99; for (const o of [-16, -10, -5, 0, 5, 10, 16]) hh = Math.max(hh, W.Terrain.height(x - uz * o, z + ux * o)); pts.push({ s: tot + t, h: hh }); } tot += l2; }
    const want = pts.map((q, i) => { let water = false; for (let j = Math.max(0, i - 12); j < Math.min(pts.length, i + 13); j++) if (pts[j].h < 1.2) water = true; return Math.max(q.h + 0.7, water ? 9 : -99); });
    for (let pass = 0; pass < 3; pass++) { for (let i = 1; i < want.length; i++) want[i] = Math.max(want[i], want[i - 1] - 0.1); for (let i = want.length - 2; i >= 0; i--) want[i] = Math.max(want[i], want[i + 1] - 0.1); }
    // smooth grade line: it no longer snaps back up onto every bump (that gave 20-26 % kinks); the ground is cut and filled to it below
    const floor = want.map((w, i) => w >= 9 && pts[i].h < 9 ? 9 : -99);
    for (let k = 0; k < 10; k++) for (let i = 1; i < want.length - 1; i++) want[i] = Math.max(floor[i], (want[i - 1] + 2 * want[i] + want[i + 1]) / 4);
    for (let i = 1; i < want.length; i++) want[i] = W.clamp(want[i], want[i - 1] - 0.1, want[i - 1] + 0.1);
    const prof = (s) => { const i = Math.min(want.length - 2, Math.floor(s / 5)); return W.lerp(want[i], want[i + 1], W.clamp(s / 5 - i, 0, 1)); };
    const lane = (d) => ({ t: 'lane', d }), spec = [{ t: 'rail' }, { t: 'shoulder', w: 2.5 }, lane(-1), lane(-1), { t: 'ishoulder', w: 1.2 }, { t: 'barrier', w: 0.8 }, { t: 'ishoulder', w: 1.2 }, lane(1), lane(1), { t: 'shoulder', w: 2.5 }, { t: 'rail' }];
    const hwOpts = { highway: true, hard: true, profile: (s) => prof(s), startY: AS.y, endY: best.y, step: 4, lights: true, trees: false, noGuard: true, deck: 0.8 };
    // dry run: the exits are planned first so the guard rail gets real openings where they peel off
    const dryR = RD.build(new BX2.Geo(0, 0, 0, 0), ctrl, spec, Object.assign({}, hwOpts, { net: false, noExclude: true, lights: false })); RD.list.pop();
    const dAt = (s) => { let i = 0; while (i < dryR.P.length - 2 && dryR.P[i + 1].s < s) i++; return dryR.P[i]; }, dTot = dryR.P[dryR.P.length - 1].s, EXITS = [];
    for (const [fs, side] of [[0.33, 1], [0.66, -1], [0.5, 1]]) { const s0 = dTot * fs, q = dAt(s0); if (q.y - W.Terrain.height(q.x, q.z) > 3) continue; EXITS.push({ fs, side, s0 }); }
    const gapR = EXITS.filter(e => e.side > 0).map(e => [e.s0 - 3, e.s0 + 45]), gapL = EXITS.filter(e => e.side < 0).map(e => [e.s0 - 3, e.s0 + 45]);
    try { if (W.City.carveCorridor) AS.carve = W.City.carveCorridor(dryR.P, 13.6); } catch (e) { console.warn('ashino carve', e); }
    const G = new BX2.Geo(0, 0, 0, 0), r = RD.build(G, ctrl, spec, Object.assign({}, hwOpts, { gapsR: gapR, gapsL: gapL }));
    const P = r.P, conc = BX2.M().concrete, S = (k, c, ro, me) => BX2.solid(k, c, ro, me), at = (s) => { let i = 0; while (i < P.length - 2 && P[i + 1].s < s) i++; return P[i]; }, total = P[P.length - 1].s;
    // piers under bridge spans
    let lastP = -99; for (const p of P) { const g = W.Terrain.height(p.x, p.z); if (p.y - g < 3.5 || p.s - lastP < 30) continue; lastP = p.s; const foot = Math.min(g, 0) - 3; for (const o of [-8, 0, 8]) G.cyl(conc, p.x + p.rx * o, foot, p.z + p.rz * o, 0.9, p.y - 1.1 - foot, 10); G.box(conc, p.x, p.y - 1.8, p.z, 21, 1.2, 2.2, Math.atan2(-p.rz, p.rx)); }
    // apron onto the Tanop street
    { const p0 = P[P.length - 1], ln = 8, hw = best.half + 0.5; G.quad(m.asphalt, [p0.x - p0.rx * hw, best.y + 0.19, p0.z - p0.rz * hw], [p0.x + p0.rx * hw, best.y + 0.19, p0.z + p0.rz * hw], [p0.x + p0.rx * hw - p0.tx * ln, best.y + 0.19, p0.z + p0.rz * hw - p0.tz * ln], [p0.x - p0.rx * hw - p0.tx * ln, best.y + 0.19, p0.z - p0.rz * hw - p0.tz * ln], [0, 1, 0], [0, 0, 2, 1]); }
    // ---- closed exits: a ramp peels off each side, ends at barriers + ROAD CLOSED, solid so nobody drives through ----
    const exits = [];
    for (const { side, s0 } of EXITS) { const p0 = at(s0);
      const rp = []; for (let k = 0; k <= 14; k++) { const t = k / 14, q = at(s0 + t * 160), off = 15 + Math.pow(t, 1.6) * 32; rp.push([q.x + q.rx * side * off, q.z + q.rz * side * off]); }
      // ground under the ramp itself (smoothed), not 40 m off to the side; the ramp starts 3 cm proud of the deck (no z-fighting) and eases down to it
      const gR = rp.map(([x, z]) => W.Terrain.height(x, z)); for (let k = 0; k < 3; k++) for (let i = 1; i < gR.length - 1; i++) gR[i] = (gR[i - 1] + 2 * gR[i] + gR[i + 1]) / 4;
      const gAt = (s) => { const f = W.clamp(s / 160, 0, 1) * (gR.length - 1), i = Math.min(gR.length - 2, Math.floor(f)); return W.lerp(gR[i], gR[i + 1], f - i) + 0.2; };
      const ramp = RD.build(G, rp, [{ t: 'rail' }, { t: 'shoulder', w: 1.2 }, lane(side), { t: 'shoulder', w: 2 }, { t: 'rail' }], { hard: true, highway: true, noGuard: true, gapsL: side > 0 ? [[-1, 45]] : [], gapsR: side < 0 ? [[-1, 45]] : [], profile: (s) => { const q = at(s0 + s); return W.lerp(q.y + 0.03, gAt(s), W.smooth(30, 150, s)); }, step: 4, lights: false, trees: false, deck: 0.8 });
      try { if (W.City.carveCorridor) W.City.carveCorridor(ramp.P.filter(q => q.s > 40), 4.6); } catch (e) { console.warn('exit carve', e); }
      const e = ramp.P[ramp.P.length - 1], rot = Math.atan2(e.tx, e.tz);
      for (const o of [-2.4, 0, 2.4]) { G.box(conc, e.x - e.tx * 3 + e.rx * o, e.y, e.z - e.tz * 3 + e.rz * o, 2.2, 0.9, 0.6, rot + Math.PI / 2); }
      for (const o of [-2, 2]) { const bx = e.x - e.tx * 5 + e.rx * o, bz = e.z - e.tz * 5 + e.rz * o; G.box(S('barrierO', 0xff7a1a, 0.6), bx, e.y, bz, 1.4, 1.0, 0.25, rot + Math.PI / 2); G.box(S('barrierW', 0xf4f4f0, 0.6), bx, e.y + 0.45, bz, 1.42, 0.18, 0.26, rot + Math.PI / 2); G.box(BX2.M().glow, bx, e.y + 1.05, bz, 0.15, 0.15, 0.15, 0, [2.6, 1.2, 0.2]); }
      const sg = [e.x - e.tx * 2, e.z - e.tz * 2]; G.cyl(BX2.M().dark, sg[0], e.y, sg[1], 0.06, 2.2, 6); signs.push({ x: sg[0] - e.tx * 0.06, y: e.y + 2.4, z: sg[1] - e.tz * 0.06, rot: rot + Math.PI, text: 'ROAD CLOSED', w: 2.6 });
      W.addSolid({ x: e.x - e.tx * 3, z: e.z - e.tz * 3, c: Math.cos(rot), s: Math.sin(rot), x0: -4, x1: 4, z0: -0.5, z1: 0.5 });
      // exit sign gantry before the split
      const gq = at(s0 - 220); if (gq) { const gx = gq.x + gq.rx * side * 12, gz = gq.z + gq.rz * side * 12, gr = Math.atan2(gq.tx, gq.tz); G.cyl(BX2.M().dark, gx, gq.y, gz, 0.15, 7, 8); G.box(S('hwgreen', 0x0f6b3a, 0.5), gx - gq.rx * side * 2.2, gq.y + 5.2, gz - gq.rz * side * 2.2, 4.6, 2.0, 0.1, gr); signs.push({ x: gx - gq.rx * side * 2.2 - gq.tx * 0.08, y: gq.y + 6.2, z: gz - gq.rz * side * 2.2 - gq.tz * 0.08, rot: gr + Math.PI, text: 'EXIT ' + (exits.length + 12) + ' · CLOSED', w: 4.4 }); }
      exits.push({ s: Math.round(s0), side }); }
    // ---- roadside life: farm fields + barns, billboards, power line on poles, distance signs, a gas stop, reflector posts, rocks ----
    const rr = W.rng(7070), field = [S('field1', 0x8a9a3a, 0.95), S('field2', 0xb8a24a, 0.95), S('field3', 0x5a7a2a, 0.95)], barn = S('barn', 0x8a2a22, 0.85), barnR = S('barnroof', 0x4a4d50, 0.6, 0.4), wood = S('rwood', 0x6b5038, 0.9);
    const okLand = (x, z) => W.Terrain.height(x, z) > 1.5 && !W.roadAt(x, z) && !W.roadAt(x + 8, z) && !W.roadAt(x - 8, z) && !W.roadAt(x, z + 8) && !W.roadAt(x, z - 8);
    for (let sAt = 200; sAt < total - 300; sAt += 260 + rr() * 200) { const q = at(sAt), side = rr() < 0.5 ? -1 : 1, rot = Math.atan2(q.tx, q.tz), k = rr();
      if (k < 0.4) { const fx = q.x + q.rx * side * 80, fz = q.z + q.rz * side * 80; if (!okLand(fx, fz)) continue; const fy = W.Terrain.height(fx, fz); for (let t = -50; t <= 50; t += 4) for (const e of [-30, 30]) { const a1 = BX2.rotp([t, e], rot, fx, fz); G.box(wood, a1[0], W.Terrain.height(a1[0], a1[1]) - 0.2, a1[1], 0.15, 1.5, 0.15, rot); const a2 = BX2.rotp([t + 2, e], rot, fx, fz); G.box(wood, a2[0], W.Terrain.height(a2[0], a2[1]) + 1.0, a2[1], 4, 0.1, 0.06, rot); } for (let h = 0; h < 8; h++) { const hb = BX2.rotp([(rr() - 0.5) * 80, (rr() - 0.5) * 40], rot, fx, fz); G.cyl(S('hay', 0xc9a85a, 0.95), hb[0], W.Terrain.height(hb[0], hb[1]) - 0.1, hb[1], 0.8, 1.2, 12); } W.exclude(fx, fz, rot, 55, 35);
        if (rr() < 0.7) { const bx = BX2.rotp([62, 0], rot, fx, fz), by = W.Terrain.height(bx[0], bx[1]); G.box(barn, bx[0], by - 0.2, bx[1], 10, 6, 14, rot); G.box(barnR, bx[0], by + 5.8, bx[1], 11, 0.3, 15, rot); G.cyl(S('silo', 0xb9bfc4, 0.4, 0.5), bx[0] + 8, by, bx[1] + 8, 2.4, 12, 14); W.addSolid({ x: bx[0], z: bx[1], c: Math.cos(rot), s: Math.sin(rot), x0: -5, x1: 5, z0: -7, z1: 7 }); } }
      else if (k < 0.7) { const bx = q.x + q.rx * side * 26, bz = q.z + q.rz * side * 26; if (!okLand(bx, bz)) continue; const by = W.Terrain.height(bx, bz); for (const o of [-3, 3]) { const a = BX2.rotp([o, 0], rot, bx, bz); G.box(wood, a[0], by - 0.5, a[1], 0.4, 9, 0.4, rot); } G.box(S('bbframe', 0x2a2a2a, 0.6), bx, by + 6, bz, 10.4, 5.2, 0.3, rot);
        const ad = ['TANOP CITY · 3 KM', 'GATOR GRILL · NEXT EXIT', 'TANOP FC · SAT 7:30', 'BAYOU MOTEL · VACANCY', 'VOLT ELECTRONICS', 'MOONBREW COFFEE'][Math.floor(rr() * 6)]; signs.push({ x: bx - Math.sin(rot) * side * 0.2, y: by + 8.6, z: bz - Math.cos(rot) * side * 0.2, rot: rot + (side > 0 ? Math.PI : 0), text: ad, w: 9.6, big: true }); }
      else if (k < 0.85) { const gx = q.x + q.rx * side * 40, gz = q.z + q.rz * side * 40; if (!okLand(gx, gz)) continue; const gy = W.Terrain.height(gx, gz); G.box(m.asphalt, gx, gy + 0.05, gz, 30, 0.1, 24, rot); G.box(S('canopy', 0xf2f2ee, 0.5), gx, gy + 5, gz, 16, 0.6, 9, rot); for (const [a, b] of [[-6, -3], [6, -3], [-6, 3], [6, 3]]) { const pp = BX2.rotp([a, b], rot, gx, gz); G.box(S('cpost', 0xd8d8d4, 0.5), pp[0], gy, pp[1], 0.4, 5, 0.4, rot); } for (const a of [-3, 3]) { const pp = BX2.rotp([a, 0], rot, gx, gz); G.box(S('pump', 0xd8302a, 0.5), pp[0], gy, pp[1], 0.8, 1.8, 0.6, rot); }
        const sh = BX2.rotp([0, -9], rot, gx, gz); G.box(S('gshop', 0xe2d6b8, 0.8), sh[0], gy, sh[1], 14, 4, 6, rot); G.box(BX2.M().glow, gx, gy + 5.1, gz, 15, 0.3, 0.1, rot, [2.4, 0.4, 0.3]); W.addSolid({ x: sh[0], z: sh[1], c: Math.cos(rot), s: Math.sin(rot), x0: -7, x1: 7, z0: -3, z1: 3 }); W.exclude(gx, gz, rot, 16, 13, true); }
      else { for (let t = 0; t < 3; t++) { const rx = q.x + q.rx * side * (22 + rr() * 30), rz = q.z + q.rz * side * (22 + rr() * 30); if (okLand(rx, rz)) W.Veg.addStatic('rock', rx, W.Terrain.height(rx, rz) - 0.2, rz, 0.6 + rr() * 1.2); } } }
    for (let sAt = 40; sAt < total - 40; sAt += 60) { const q = at(sAt), px = q.x + q.rx * 19, pz = q.z + q.rz * 19, g = W.Terrain.height(px, pz); if (q.y - g > 2) continue; G.box(wood, px, g - 0.3, pz, 0.3, 11, 0.3, 0); G.box(wood, px, g + 10, pz, 2.6, 0.15, 0.15, Math.atan2(q.tx, q.tz) + Math.PI / 2); }
    for (let sAt = 30; sAt < total; sAt += 50) { const q = at(sAt); for (const sd of [-1, 1]) { const x = q.x + q.rx * sd * 14.6, z = q.z + q.rz * sd * 14.6; G.box(S('refl', 0xf4f4f0, 0.5), x, q.y - 0.3, z, 0.1, 1.3, 0.1, 0); G.box(BX2.M().glow, x, q.y + 0.85, z, 0.11, 0.12, 0.11, 0, sd > 0 ? [2.2, 0.3, 0.2] : [2.2, 2.0, 1.6]); } }
    for (const [fs, txt] of [[0.12, 'TANOP CITY  ' + Math.round(total * 0.88 / 1000 * 10) / 10 + ' km'], [0.55, 'TANOP CITY  ' + Math.round(total * 0.45 / 1000 * 10) / 10 + ' km'], [0.88, 'WELCOME TO TANOP CITY']]) { const q = at(total * fs), x = q.x + q.rx * 15.5, z = q.z + q.rz * 15.5, rot = Math.atan2(q.tx, q.tz); G.cyl(BX2.M().dark, x, q.y - 0.3, z, 0.1, 3.6, 6); G.box(S('hwgreen', 0x0f6b3a, 0.5), x, q.y + 2.6, z, 5.2, 1.3, 0.08, rot); signs.push({ x: x - q.tx * 0.06, y: q.y + 3.25, z: z - q.tz * 0.06, rot: rot + Math.PI, text: txt, w: 5.0 }); }
    G.build(scene, true);
    // nothing grows on the road: drop planted trees near the carriageway and rebuild procedural vegetation cells
    const near = (x, z) => { for (let i = 0; i < P.length; i += 2) if (Math.abs(P[i].x - x) < 22 && Math.abs(P[i].z - z) < 22 && Math.hypot(P[i].x - x, P[i].z - z) < 20) return true; return false; };
    W.Veg.statics = W.Veg.statics.filter(t => !near(t.x, t.z)); W.Veg.invalidate && W.Veg.invalidate();
    AS.highway = { P: P.map(q => ({ x: q.x, y: q.y, z: q.z, tx: q.tx, tz: q.tz, rx: q.rx, rz: q.rz, s: q.s })), len: Math.round(total), end: { x: best.x, z: best.z }, exits };
  }
})();
