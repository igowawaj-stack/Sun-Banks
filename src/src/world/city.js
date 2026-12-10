// =====================================================================
// Cities. Tanop City: a Vancouver-like downtown on its peninsula.
//  * Street grid aligned with the peninsula, clipped to the coastline:
//    6-lane boulevards with tree medians, 4-lane arterials, local streets
//    with parking, residential streets with grass boulevards, laneways.
//  * Real intersections: asphalt box, crosswalks, stop bars, sidewalk
//    corners, T-junction and dead-end closures, traffic signals.
//  * Zoning: neon towers in the core, mid-rise ring, Canadian houses and
//    townhouses outside, parks (a big one on the western tip).
//  * Buildings are prototypes (each design built once) stamped out with
//    instancing; nearby copies are detailed, far ones are simple blocks.
// =====================================================================
(function () {
  const W = window.W, CT = (W.City = { built: [] });
  // shared occupancy grid for everything placed off the street grid (cul-de-sacs, stadium, hideouts, dyke)
  const OC = 6, occ = new Set();
  CT.ok = (x, z) => !occ.has(Math.floor(x / OC) + ',' + Math.floor(z / OC));
  CT.claim = (x, z, r) => { for (let a = -r; a <= r; a += OC / 2) for (let b = -r; b <= r; b += OC / 2) if (a * a + b * b <= r * r + 9) occ.add(Math.floor((x + a) / OC) + ',' + Math.floor((z + b) / OC)); };

  // ---------------- prototypes + instancing ----------------
  const protos = new Map(); CT._protos = protos;
  // house colour schemes: siding / roof shingles / front door / cedar / brick, applied to every house design
  const SID = ['sid_gray', 'sid_cream', 'sid_sage', 'sid_white', 'sid_slate', 'sid_black'], SHG = ['sh_char', 'sh_brown', 'sh_green', 'sh_black'];
  const PAL = [null,
    { sid: 0x2f4a5e, sh: 0x3a3a3c, door: 0xd8b04a, brick: 0x8a5040 }, { sid: 0x8a2f2a, sh: 0x2a2a2a, door: 0xf2f2f2, brick: 0x6a6460 },
    { sid: 0xebe7dd, sh: 0x5a4a3a, door: 0x1f5f3a, brick: 0x9a5a48 }, { sid: 0x5f6b52, sh: 0x4a3a32, door: 0xb8402a, brick: 0x7a4a3a },
    { sid: 0xd9b76a, sh: 0x3a3a3c, door: 0x1d2f4a, brick: 0x8a6a5a }, { sid: 0x6e7c86, sh: 0x2e3236, door: 0xc0392b, brick: 0x5a4a44 },
    { sid: 0xc7a58a, sh: 0x6a3a2a, door: 0x2a2a2a, brick: 0x9a6a50 }, { sid: 0x3d3f44, sh: 0x1e1e20, door: 0xe0a030, brick: 0x6e6e6e },
    { sid: 0x9c3b2e, sh: 0x2a2a2a, door: 0x1d2f4a, brick: 0xb07050 }, { sid: 0x2e5e5a, sh: 0x3a3a3c, door: 0xf2c14e, brick: 0x8a5a48 },
    { sid: 0xf0d9a8, sh: 0x5a3a2a, door: 0x8a1d1d, brick: 0x6a4a3a }, { sid: 0x4a5a7a, sh: 0x22252a, door: 0xffffff, brick: 0x9a8a7a },
    { sid: 0xb8c8a0, sh: 0x4a3a32, door: 0x5a2a5a, brick: 0x7a4a3a }, { sid: 0xd8c0c8, sh: 0x3a3a3c, door: 0x2f5a3a, brick: 0xa06a58 }];
  const palVar = (k) => { const P = PAL[k]; if (!P) return null; const v = { door: P.door, brick: P.brick, brick_red: P.brick }; for (const q of SID) v[q] = P.sid; for (const q of SHG) v[q] = P.sh; return v; };
  // ---------------- skyscraper detail that scales with the graphics preset ----------------
  //  Potato: the designs as they are. Low+: rooftop plant (HVAC units, parapet rail). Medium+: cooling towers, water tank,
  //  antenna masts with beacons, spandrel bands. High+: vertical mullion fins on flat faces, a window-washing crane.
  //  Ultra/Extreme: denser fins, louvred plant screens, satellite dishes, pipe runs. Applied when the city is built (reload after changing).
  function towerTier() { const d = W.Settings.data.cityDetail || 450; return d < 500 ? 0 : d < 800 ? 1 : d < 1100 ? 2 : d < 1500 ? 3 : 4; }
  function dressTower(G, d, di) {
    const tier = towerTier(); if (!tier) return;
    const BX = W.Buildings._, m = BX.M(), rnd = W.rng(di * 131 + 17);
    // the facade: the material with the window texture; its highest vertices are the roof line
    let fac = null, fn = 0; for (const k in G.parts) { const P = G.parts[k]; if (P.m.emissiveMap && P.p.length > fn) { fn = P.p.length; fac = P; } }
    if (!fac) return; let roof = 0; for (let i = 1; i < fac.p.length; i += 3) roof = Math.max(roof, fac.p[i]); if (roof < 45) return;
    const box = (y0, y1) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, n = 0; for (let i = 0; i < fac.p.length; i += 3) { const y = fac.p[i + 1]; if (y < y0 || y > y1) continue; n++; x0 = Math.min(x0, fac.p[i]); x1 = Math.max(x1, fac.p[i]); z0 = Math.min(z0, fac.p[i + 2]); z1 = Math.max(z1, fac.p[i + 2]); } return n ? { x0, x1, z0, z1, n } : null; };
    const top = box(roof - 4, roof + 0.1); if (!top) return;
    const W2 = top.x1 - top.x0, D2 = top.z1 - top.z0, cx = (top.x0 + top.x1) / 2, cz = (top.z0 + top.z1) / 2; if (W2 < 8 || D2 < 8) return;
    // is the shaft a plain rectangle (same box at mid height and at the top, vertices on its edges)? then fins/bands can hug it
    const mid = box(roof * 0.45, roof * 0.55), onEdge = (() => { let e = 0, n = 0; for (let i = 0; i < fac.p.length; i += 3) { const y = fac.p[i + 1]; if (y < roof * 0.4 || y > roof * 0.6) continue; n++; const x = fac.p[i], z = fac.p[i + 2]; if (Math.min(Math.abs(x - top.x0), Math.abs(x - top.x1)) < 0.3 || Math.min(Math.abs(z - top.z0), Math.abs(z - top.z1)) < 0.3) e++; } return n ? e / n : 0; })();
    const rect = mid && Math.abs(mid.x0 - top.x0) < 0.4 && Math.abs(mid.x1 - top.x1) < 0.4 && Math.abs(mid.z0 - top.z0) < 0.4 && Math.abs(mid.z1 - top.z1) < 0.4 && onEdge > 0.9;
    const steel = BX.solid('twsteel', 0x8c939a, 0.45, 0.7), plant = BX.solid('twplant', 0xb9bcbf, 0.7, 0.2), dark = BX.solid('twdark', 0x2b2e33, 0.6, 0.3), fin = BX.solid('twfin', 0xc9ced3, 0.35, 0.8), red = m.glow;
    // ---- rooftop plant inside the roof outline (kept 15 % in from the edge) ----
    const ix0 = top.x0 + W2 * 0.15, ix1 = top.x1 - W2 * 0.15, iz0 = top.z0 + D2 * 0.15, iz1 = top.z1 - D2 * 0.15, rx = () => W.lerp(ix0, ix1, rnd()), rz = () => W.lerp(iz0, iz1, rnd()), y = roof + 0.05;
    const nH = [0, 3, 5, 7, 10][tier]; for (let i = 0; i < nH; i++) { const w = 2 + rnd() * 3, dd = 1.6 + rnd() * 2.2, h = 1.4 + rnd() * 1.2, x = rx(), z = rz(); G.box(plant, x, y, z, w, h, dd); G.box(dark, x, y + h, z, w * 0.5, 0.25, dd * 0.5); if (tier >= 2) G.cyl(dark, x + w * 0.25, y + h, z, 0.45, 0.35, 10); }
    // parapet rail round the roof edge
    for (const [a, b] of [[[top.x0, top.z0], [top.x1, top.z0]], [[top.x1, top.z0], [top.x1, top.z1]], [[top.x1, top.z1], [top.x0, top.z1]], [[top.x0, top.z1], [top.x0, top.z0]]]) { if (!rect && tier < 3) break; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), r = Math.atan2(b[0] - a[0], b[1] - a[1]); G.box(steel, (a[0] + b[0]) / 2, y + 1.05, (a[1] + b[1]) / 2, 0.06, 0.06, L, r); for (let s = 0; s <= L; s += 2.5) G.box(steel, a[0] + (b[0] - a[0]) * s / L, y, a[1] + (b[1] - a[1]) * s / L, 0.06, 1.1, 0.06); }
    if (tier >= 2) {
      // cooling towers, a water tank on legs, antenna masts with beacons
      for (let i = 0; i < tier - 1; i++) { const x = rx(), z = rz(); G.box(plant, x, y, z, 4, 2.8, 4); G.cyl(dark, x, y + 2.8, z, 1.6, 0.6, 16); G.cyl(steel, x, y + 3.4, z, 1.3, 0.05, 16); }
      { const x = rx(), z = rz(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) G.box(steel, x + a * 1.2, y, z + b * 1.2, 0.18, 3, 0.18); G.cyl(BX.solid('twtank', 0x7d6a55, 0.85), x, y + 3, z, 1.9, 3.2, 16); G.cyl(dark, x, y + 6.2, z, 2.0, 0.25, 16); }
      for (let i = 0; i < tier; i++) { const x = rx(), z = rz(), h = 6 + rnd() * (6 + tier * 4); G.cyl(steel, x, y, z, 0.12, h, 6); G.box(red, x, y + h, z, 0.3, 0.3, 0.3); if (tier >= 3) for (let k = 1; k < 4; k++) G.box(steel, x, y + h * k / 4, z, 0.9, 0.05, 0.05); }
    }
    if (tier >= 3) {
      // window-washing crane (building maintenance unit): track, slewing body, jib reaching to the edge
      const x = cx, z = cz, len = Math.max(W2, D2) * 0.5; G.box(steel, x, y, z, 1.2, 0.3, Math.max(W2, D2) * 0.7); G.box(plant, x, y + 0.3, z, 2.4, 2.2, 3); G.box(steel, x + len * 0.45, y + 2.4, z, len, 0.5, 0.5);
      G.box(dark, x + len * 0.95, y + 1.0, z, 0.2, 1.4, 0.2);
      // spandrel bands every few floors on rectangular shafts
      if (rect) for (let yy = 18; yy < roof - 2; yy += (tier >= 4 ? 3.6 : 7.2) * 3) { G.box(fin, cx, yy, top.z1 + 0.06, W2 + 0.3, 0.45, 0.12); G.box(fin, cx, yy, top.z0 - 0.06, W2 + 0.3, 0.45, 0.12); G.box(fin, top.x1 + 0.06, yy, cz, 0.12, 0.45, D2 + 0.3); G.box(fin, top.x0 - 0.06, yy, cz, 0.12, 0.45, D2 + 0.3); }
      // vertical mullion fins on the four flat faces
      if (rect) { const step = tier >= 4 ? 3 : 6, y0 = Math.max(14, roof * 0.12), h = roof - y0;
        for (let x = top.x0 + step / 2; x < top.x1; x += step) { G.box(fin, x, y0, top.z1 + 0.3, 0.14, h, 0.6); G.box(fin, x, y0, top.z0 - 0.3, 0.14, h, 0.6); }
        for (let z = top.z0 + step / 2; z < top.z1; z += step) { G.box(fin, top.x1 + 0.3, y0, z, 0.6, h, 0.14); G.box(fin, top.x0 - 0.3, y0, z, 0.6, h, 0.14); } }
    }
    if (tier >= 4) {
      // louvred screen round the plant, satellite dishes, pipe runs
      const sx0 = ix0 - 1, sx1 = ix1 + 1, sz0 = iz0 - 1, sz1 = iz1 + 1; for (let x = sx0; x <= sx1; x += 0.6) { G.box(dark, x, y, sz0, 0.05, 3.2, 0.25); G.box(dark, x, y, sz1, 0.05, 3.2, 0.25); } for (let z = sz0; z <= sz1; z += 0.6) { G.box(dark, sx0, y, z, 0.25, 3.2, 0.05); G.box(dark, sx1, y, z, 0.25, 3.2, 0.05); }
      for (let i = 0; i < 3; i++) { const x = rx(), z = rz(); G.cyl(steel, x, y, z, 0.08, 1.6, 6); G.cyl(plant, x, y + 1.6, z, 0.9, 0.12, 16); }
      for (let i = 0; i < 4; i++) { const z = rz(); G.box(steel, cx, y + 0.5, z, W2 * 0.6, 0.25, 0.25); }
    }
  }
  function proto(di, vk) {
    const key = vk ? di + ':' + vk : di;
    if (protos.has(key)) return protos.get(key);
    const BL = W.Buildings, d = BL.DESIGNS[di], G = new BL._.Geo(0, 0, 0, 0), b0 = BL.blinkers.length;
    const was = BL.batching, pv = BL.houseVar; BL.batching = false; BL.houseVar = palVar(vk || 0); d.build(G, W.rng(di * 97 + 5)); BL.batching = was; BL.houseVar = pv;
    const blink = BL.blinkers.splice(b0);
    // towers/mid-rises were designed on big showroom lots: plaza bits (light strips, planters, walls) sit far out front.
    // In the city the lot is the footprint, so drop low geometry that lies outside the building's base.
    let solid = G.solid, trees0 = G.trees || [];
    if (!d.setback) {
      let fx0 = 1e9, fx1 = -1e9, fz0 = 1e9, fz1 = -1e9;
      for (const k in G.parts) { const P = G.parts[k]; for (let i = 0; i < P.p.length; i += 3) { const y = P.p[i + 1]; if (y < 5 || y > 16) continue; fx0 = Math.min(fx0, P.p[i]); fx1 = Math.max(fx1, P.p[i]); fz0 = Math.min(fz0, P.p[i + 2]); fz1 = Math.max(fz1, P.p[i + 2]); } }
      if (fx1 > fx0) {
        solid = solid ? { x0: Math.min(solid.x0, fx0), x1: Math.max(solid.x1, fx1), z0: Math.min(solid.z0, fz0), z1: Math.max(solid.z1, fz1) } : { x0: fx0, x1: fx1, z0: fz0, z1: fz1 };
        const S = solid, mg = 1.5, out = (x, z) => x < S.x0 - mg || x > S.x1 + mg || z < S.z0 - mg || z > S.z1 + mg;
        for (const k in G.parts) { const P = G.parts[k], np = [], nn = [], nu = [], nc = [];
          for (let t = 0; t < P.p.length; t += 9) { const ys = Math.max(P.p[t + 1], P.p[t + 4], P.p[t + 7]), cx = (P.p[t] + P.p[t + 3] + P.p[t + 6]) / 3, cz = (P.p[t + 2] + P.p[t + 5] + P.p[t + 8]) / 3;
            if (ys < 16 && out(cx, cz)) continue; for (let q = 0; q < 9; q++) { np.push(P.p[t + q]); nn.push(P.n[t + q]); nc.push(P.col[t + q]); } for (let q = 0; q < 6; q++) nu.push(P.u[t / 9 * 6 + q]); }
          P.p = np; P.n = nn; P.u = nu; P.col = nc; if (!np.length) delete G.parts[k]; }
        trees0 = trees0.filter(t => !out(t[1], t[2]));
      }
    }
    if (!d.setback) try { dressTower(G, d, di); } catch (e) { console.warn('tower dress', e); }
    const parts = [];
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, top = 0, best = null, bestN = 0;
    for (const k in G.parts) {
      const P = G.parts[k], geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(P.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(P.n, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(P.u, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(P.col, 3));
      parts.push({ geo, m: P.m });
      if (P.m.emissiveMap && !P.m.transparent && P.p.length > bestN) { bestN = P.p.length; best = P.m; }
      for (let i = 0; i < P.p.length; i += 3) top = Math.max(top, P.p[i + 1]);
    }
    for (const k in G.parts) { const P = G.parts[k];
      for (let i = 0; i < P.p.length; i += 3) { const y = P.p[i + 1]; if (y < top * 0.3 || y > top * 0.7) continue; x0 = Math.min(x0, P.p[i]); x1 = Math.max(x1, P.p[i]); z0 = Math.min(z0, P.p[i + 2]); z1 = Math.max(z1, P.p[i + 2]); }
    }
    // tall plain prisms have no vertices mid-height: fall back to the base footprint (never a 1e9-sized box)
    if (!(x1 > x0) && solid) { x0 = solid.x0; x1 = solid.x1; z0 = solid.z0; z1 = solid.z1; }
    const F = new BL._.Geo(0, 0, 0, 0), ring = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; F.prism(best || BL._.M().concrete, ring, 0, top); F.cap(BL._.M().roof, ring, top);
    const far = []; for (const k in F.parts) { const P = F.parts[k], geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(P.n, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(P.u, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(P.col, 3)); far.push({ geo, m: P.m }); }
    const yb = W.clamp(top * 0.32, 16, 70); let bx0 = 1e9, bx1 = -1e9, bz0 = 1e9, bz1 = -1e9;
    for (const k in G.parts) { const P = G.parts[k]; for (let i = 0; i < P.p.length; i += 3) { const y = P.p[i + 1]; if (y < yb - 4 || y > yb + 10) continue; bx0 = Math.min(bx0, P.p[i]); bx1 = Math.max(bx1, P.p[i]); bz0 = Math.min(bz0, P.p[i + 2]); bz1 = Math.max(bz1, P.p[i + 2]); } }
    if (!(bx1 > bx0)) { bx0 = x0; bx1 = x1; bz0 = z0; bz1 = z1; }
    const p = { di, top, yb, bfoot: { x0: bx0, x1: bx1, z0: bz0, z1: bz1 }, parts, far, blink, solid: solid || { x0, x1, z0, z1 }, lawn: d.setback ? G.lawn : null, paved: G.paved || [], trees: trees0, inst: [] };
    protos.set(key, p); return p;
  }
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
  const TINTS = [0xffffff, 0xf3efe4, 0xd9e2ea, 0xc5d3df, 0xb9c9b4, 0xe9dcb8, 0xd6c3a8, 0xa9b7c6, 0x8e9aa8, 0xefe2cf, 0xc9d6cf, 0x9fb0a0, 0x7d8fa6, 0xe8d6d0].map(h => new THREE.Color(h));
  const HOUSEY = new Set(['Two-Storey Family Home', 'West Coast Modern', 'Vancouver Special', 'Prairie Bungalow', 'Craftsman Duplex', 'Montreal Triplex', 'Row Townhouses', 'Modern Townhomes']);
  // ---- per-house variety: each placed house gets its own size and a random set of add-ons (built into 400 m tiles, not instanced) ----
  const XT = new Map(), xg = (x, z) => { const k = Math.floor(x / 400) + ',' + Math.floor(z / 400); let g = XT.get(k); if (!g) XT.set(k, g = new W.Buildings._.Geo(0, 0, 0, 0)); return g; };
  function houseExtras(p, x, y, z, rot, sx, sy, seed) {
    const so = p.solid; if (!so) return; const BX = W.Buildings._, G = xg(x, z), c = Math.cos(rot), s = Math.sin(rot), r = W.rng(seed);
    const X0 = so.x0 * sx, X1 = so.x1 * sx, Z1 = so.z1, Z0 = so.z0, w = X1 - X0, eave = Math.max(5.5, p.top * 0.62 * sy), top = p.top * sy;
    const pal = PAL[1 + Math.floor(r() * (PAL.length - 1))], wall = BX.solid('xwall' + pal.sid.toString(16), pal.sid, 0.85), roofM = BX.solid('xroof' + pal.sh.toString(16), pal.sh, 0.9), trim = BX.solid('xtrim', 0xf2efe6, 0.7), glass = BX.solid('xglass', 0x22303a, 0.12, 0.5), rail = BX.solid('xrail', 0x2a2d31, 0.5, 0.6), stone = BX.solid('xstone', 0x9a958a, 0.9), wood = BX.solid('xwood', 0x7a5a3c, 0.85);
    const B = (m, lx, ly, lz, bw, bh, bd) => G.box(m, x + lx * c + lz * s, y + ly, z - lx * s + lz * c, bw, bh, bd, rot);
    const picks = ['bay', 'stoop', 'balcony', 'dormers', 'side', 'porch', 'chimney'].filter(() => r() < 0.4); if (!picks.length) picks.push(['bay', 'porch', 'balcony'][Math.floor(r() * 3)]);
    const fx = X0 + w * (0.25 + r() * 0.5);
    for (const k of picks) {
      if (k === 'bay') { B(wall, fx, 0.6, Z1 + 0.45, 2.6, 2.6, 0.9); B(roofM, fx, 3.2, Z1 + 0.5, 2.9, 0.25, 1.1); for (const e of [-0.85, 0, 0.85]) B(glass, fx + e, 1.0, Z1 + 0.92, 0.7, 1.7, 0.03); B(trim, fx, 0.95, Z1 + 0.93, 2.6, 0.08, 0.05); }
      else if (k === 'stoop') { for (let i = 0; i < 5; i++) B(stone, fx, i * 0.18, Z1 + 2.0 - i * 0.32, 1.8, 0.18, 0.32); B(stone, fx, 0.9, Z1 + 0.5, 1.8, 0.06, 1.0); for (const e of [-1, 1]) B(rail, fx + e * 0.9, 0, Z1 + 1.3, 0.05, 1.8, 1.8); }
      else if (k === 'balcony') { const by = Math.min(eave - 1.2, 3.4); B(BX.solid('xslab', 0xb8b4ac, 0.8), fx, by, Z1 + 0.65, 3.2, 0.15, 1.3); B(rail, fx, by + 1.0, Z1 + 1.28, 3.2, 0.05, 0.05); for (let e = -1.5; e <= 1.51; e += 0.15) B(rail, fx + e, by + 0.15, Z1 + 1.28, 0.025, 0.85, 0.025); B(glass, fx, by + 0.15, Z1 + 0.02, 1.0, 2.1, 0.03); }
      else if (k === 'dormers') { for (const e of [-1, 1]) { const dx = (X0 + X1) / 2 + e * w * 0.22; B(wall, dx, eave + 0.3, Z1 * 0.35, 1.4, 1.3, 1.6); B(roofM, dx, eave + 1.6, Z1 * 0.35, 1.7, 0.2, 1.9); B(glass, dx, eave + 0.5, Z1 * 0.35 + 0.81, 0.8, 0.9, 0.03); } }
      else if (k === 'deck') { B(wood, (X0 + X1) / 2, top - 0.2, (Z0 + Z1) / 2, w * 0.5, 0.12, (Z1 - Z0) * 0.35); B(rail, (X0 + X1) / 2, top + 0.85, (Z0 + Z1) / 2 + (Z1 - Z0) * 0.175, w * 0.5, 0.05, 0.05); B(rail, (X0 + X1) / 2, top + 0.85, (Z0 + Z1) / 2 - (Z1 - Z0) * 0.175, w * 0.5, 0.05, 0.05); }
      else if (k === 'side') { const sw = 2.6 + r() * 1.4, sxx = r() < 0.5 ? X1 + sw / 2 : X0 - sw / 2, sd = (Z1 - Z0) * 0.55; B(wall, sxx, 0, (Z0 + Z1) / 2 - (Z1 - Z0) * 0.2, sw, 3.0, sd); B(roofM, sxx, 3.0, (Z0 + Z1) / 2 - (Z1 - Z0) * 0.2, sw + 0.3, 0.2, sd + 0.3); B(glass, sxx, 0.9, (Z0 + Z1) / 2 - (Z1 - Z0) * 0.2 + sd / 2 + 0.02, sw * 0.5, 1.3, 0.03); }
      else if (k === 'porch') { B(wood, (X0 + X1) / 2, 0, Z1 + 1.1, w * 0.8, 0.3, 2.2); for (const e of [-0.4, 0.4]) B(trim, (X0 + X1) / 2 + e * w * 0.95, 0.3, Z1 + 2.05, 0.18, 2.5, 0.18); B(roofM, (X0 + X1) / 2, 2.8, Z1 + 1.1, w * 0.85, 0.15, 2.5); }
      else if (k === 'chimney') { B(BX.solid('xchim', 0x8a4a3a, 0.9), X0 + w * (r() < 0.5 ? 0.2 : 0.8), eave - 1, Z0 * 0.4, 0.9, top - eave + 2.5, 0.9); }
    }
  }
  function placeInst(di, x, y, z, rot, tint) {
    const isHouse = HOUSEY.has(W.Buildings.DESIGNS[di].name), vk = isHouse ? Math.floor(W.hash(Math.round(x * 3), Math.round(z * 3), 11) * PAL.length) : 0;
    const p = proto(di, vk), c = Math.cos(rot), s = Math.sin(rot); if (isHouse) tint = tint || new THREE.Color(1, 1, 1);
    if (p.solid) (CT.instDoors = CT.instDoors || []).push({ name: W.Buildings.DESIGNS[di].name, kind: W.Buildings.DESIGNS[di].kind || '', x, z, rot, so: p.solid, house: isHouse });
    { const so = p.solid; if (so) { let mn = 1e9; for (const [a, b] of [[so.x0, so.z0], [so.x1, so.z0], [so.x0, so.z1], [so.x1, so.z1], [0, 0]]) mn = Math.min(mn, W.Terrain.height(x + a * c + b * s, z - a * s + b * c)); if (y > mn - 0.15) y = mn - 0.15; } }
    Q.setFromAxisAngle(UP, rot); V.set(x, y, z); let hsx = 1, hsy = 1; if (isHouse) { const hh = W.hash(Math.round(x * 5), Math.round(z * 5), 91); hsx = 0.93 + hh * 0.12; hsy = 0.9 + W.hash(Math.round(z * 5), Math.round(x * 5), 92) * 0.28; houseExtras(p, x, y, z, rot, hsx, hsy, Math.round(x * 31 + z * 17)); } M4.compose(V, Q, isHouse ? new THREE.Vector3(hsx, hsy, 1) : ONE); p.inst.push({ x, z, m: M4.clone(), col: tint || TINTS[Math.floor(W.hash(Math.round(x), Math.round(z), 3) * TINTS.length)] });
    (W.addSolid || (s => W.solids.push(s)))(Object.assign({ x, z, c, s }, p.solid));
    if (p.lawn) W.lawns.push(Object.assign({ x, z, c, s }, p.lawn));
    for (const r of p.paved) W.pave(x, z, rot, r[0], r[1], r[2], r[3]);   // driveways / front walks: no grass growing through them
    for (const t of p.trees) { const lx = t[1], lz = t[2], wx = x + lx * c + lz * s, wz = z - lx * s + lz * c; W.Veg.addStatic(t[0], wx, W.Terrain.height(wx, wz) - 0.1, wz, t[3]); }
    for (const b of p.blink) W.Buildings.blinkers.push([x + b[0] * c + b[2] * s, y + b[1], z - b[0] * s + b[2] * c]);
  }
  function buildPools(scene) {
    for (const g of XT.values()) g.build(scene, true); XT.clear();
    for (const p of protos.values()) {
      const n = p.inst.length; if (!n) continue;
      const mk = (list, shadow) => list.map(({ geo, m }) => { const im = new THREE.InstancedMesh(geo, m, n); im.count = 0; if (m.userData.tint) { im.tinted = true; for (let i = 0; i < n; i++) im.setColorAt(i, TINTS[0]); } im.frustumCulled = false; im.castShadow = shadow; im.receiveShadow = true; scene.add(im); return im; });
      p.nearM = mk(p.parts, true); p.farM = mk(p.far, false);
      // bounding sphere of the prototype, for view culling
      { let r = 4, cy = 0; for (const { geo } of p.parts) { if (!geo.boundingSphere) geo.computeBoundingSphere(); const b = geo.boundingSphere; if (b.radius + b.center.length() > r) { r = b.radius + Math.hypot(b.center.x, b.center.z); cy = b.center.y; } } p.rad = r; p.cy = cy; }
    }
  }
  let lastRefill = { x: 1e9, z: 1e9, d: 0, v: 0 };
  CT.update = function (cam) {
    if (CT.neonMats.length) { const n = W.Sky && W.Sky.cur ? W.smooth(0.1, 0.7, W.Sky.cur.stars || 0) : 0; for (const m of CT.neonMats) m.userData.u.uNight.value = n; }
    if (CT.ledMats) { const t = performance.now() / 1000; for (const m of CT.ledMats) m.userData.u.uTime.value = t; }
    // intro fly-overs orbit ~1 km out: with gameplay ranges the detailed/far-box boundary swept across the city and buildings flickered between the two
    const cine = (W.state === 'cutscene' || !W.state), d = Math.max(W.Settings.data.cityDetail || 900, cine ? 1500 : 0), vd = Math.max(W.Settings.data.viewDist + 400, cine ? 3400 : 0);
    if (Math.hypot(cam.x - lastRefill.x, cam.z - lastRefill.z) < 30 && lastRefill.d === d && lastRefill.v === vd && !(W.Cull && W.Cull.turned)) return;
    lastRefill = { x: cam.x, z: cam.z, d, v: vd };
    for (const p of protos.values()) {
      if (!p.nearM) continue; let nn = 0, nf = 0;
      for (const it of p.inst) {
        const dist = Math.hypot(it.x - cam.x, it.z - cam.z); if (dist >= vd || W.Cull && !W.Cull.sees(it.x, (it.m.elements ? it.m.elements[13] : 0) + (p.cy || 20), it.z, p.rad || 60)) continue;
        if (dist < d) { for (const im of p.nearM) { im.setMatrixAt(nn, it.m); if (im.tinted) im.setColorAt(nn, it.col); } nn++; } else if (dist < vd) { for (const im of p.farM) im.setMatrixAt(nf, it.m); nf++; }
      }
      for (const im of p.nearM) { im.count = nn; im.instanceMatrix.needsUpdate = true; if (im.tinted) im.instanceColor.needsUpdate = true; } for (const im of p.farM) { im.count = nf; im.instanceMatrix.needsUpdate = true; }
    }
  };

  // neon tube material: dim glass by day, full glow at night (uNight follows the sky)
  CT.neonMats = [];
  function neonMaterial(vertexColors) {
    const m = new THREE.MeshBasicMaterial({ vertexColors, toneMapped: false, side: THREE.DoubleSide }), u = { uNight: { value: 0 } }; m.userData.u = u;
    m.onBeforeCompile = (sh) => { sh.uniforms.uNight = u.uNight; sh.fragmentShader = 'uniform float uNight;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(0.18, 1.5, uNight);'); };
    CT.neonMats.push(m); return m;
  }
  // ---------------- street specs ----------------
  const L = (t, e) => Object.assign({ t }, e || {}), lane = (d) => ({ t: 'lane', d }), C = { t: 'curb' };
  const SPECS = {
    blvd10: [L('walk', { w: 5, trees: true }), C, lane(-1), lane(-1), lane(-1), lane(-1), lane(-1), L('median', { w: 6 }), lane(1), lane(1), lane(1), lane(1), lane(1), C, L('walk', { w: 5, trees: true })],
    blvd: [L('walk', { w: 5, trees: true }), C, lane(-1), lane(-1), lane(-1), L('median', { w: 6 }), lane(1), lane(1), lane(1), C, L('walk', { w: 5, trees: true })],
    art: [L('walk', { w: 4.5, trees: true }), C, L('park'), lane(-1), lane(-1), lane(1), lane(1), L('park'), C, L('walk', { w: 4.5, trees: true })],
    local: [L('walk', { w: 3.2 }), C, L('park'), lane(-1), lane(1), L('park'), C, L('walk', { w: 3.2 })],
    res: [L('walk', { w: 1.6 }), L('grass', { w: 2.2 }), C, L('park'), lane(-1), lane(1), L('park'), C, L('grass', { w: 2.2 }), L('walk', { w: 1.6 })]
  };
  const META = {};
  for (const k in SPECS) { const lay = W.Roads.layout(SPECS[k]); let side = 0; for (const e of SPECS[k]) { if (e.t === 'curb') break; side += e.w || 0; } META[k] = { half: lay.width / 2 - side, side, total: lay.width / 2, walk: side }; }

  // ---------------- Tanop City ----------------
  // the north city (Tuski) gets the same grid first, then Tanop (which also gets the highway, waterfront, stadium, ads)
  // after every road exists: sink the terrain a little below each road bed so the ground never shows through / flickers on the asphalt
  CT.finishRails = function (scene) {
    const Q = CT.railQ || []; if (!Q.length) return 0; const G = new (W.Buildings._.Geo)(0, 0, 0, 0); let cut = 0;
    const blocked = (x, z, y, own) => W.Net && W.Net.hitsAt(x, z).some(h => h.road && h.road !== own && Math.abs(h.h - y) < 4);
    for (const [p, q, eL, rail, own] of Q) {
      const ax = p.x + p.rx * (eL - 0.1), az = p.z + p.rz * (eL - 0.1), bx = q.x + q.rx * (eL - 0.1), bz = q.z + q.rz * (eL - 0.1);
      let skip = false; for (const f of [0, 0.5, 1]) for (const o of [-3, 0, 3]) if (!skip && blocked(W.lerp(ax, bx, f) + p.rx * o, W.lerp(az, bz, f) + p.rz * o, p.y, own)) skip = true;
      if (skip) { cut++; continue; }
      for (const hh of [1.05, 0.55]) G.quad(rail, [ax, p.y + 0.32 + hh, az], [bx, q.y + 0.32 + hh, bz], [bx, q.y + 0.32 + hh + 0.06, bz], [ax, p.y + 0.32 + hh + 0.06, az], [-p.rx, 0, -p.rz], [0, 0, 1, 1]);
      G.box(rail, ax, p.y + 0.32, az, 0.06, 1.12, 0.06, Math.atan2(-p.tz, p.tx));
      const L2 = Math.hypot(bx - ax, bz - az), ang = Math.atan2(-(bz - az), bx - ax);
      W.addSolid({ x: (ax + bx) / 2, z: (az + bz) / 2, c: Math.cos(ang), s: Math.sin(ang), x0: -L2 / 2 - 0.05, x1: L2 / 2 + 0.05, z0: -0.12, z1: 0.12, y0: Math.min(p.y, q.y) - 1, y1: Math.max(p.y, q.y) + 2.2 }); }
    G.build(scene); CT.railQ = []; return cut;
  };
  CT.bedRoads = function () {
    if (!W.Net || !W.Terrain.modify) return 0; const STEPG = 10, tgt = new Map(); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const r of W.Net.roads) { if (!r || r.off || !r.P || r.P.length < 2) continue; const half = (r.half || r.road || 4) + 0.5;
      for (const p of r.P) { const gc = W.Terrain.height(p.x, p.z); if (p.y - gc > 2.5 || p.y < 0.3) continue;   // bridges / decks / waterline: leave the natural ground
        const R = half + 12, i0 = Math.floor((p.x - R + W.HALF) / STEPG), i1 = Math.ceil((p.x + R + W.HALF) / STEPG), j0 = Math.floor((p.z - R + W.HALF) / STEPG), j1 = Math.ceil((p.z + R + W.HALF) / STEPG);
        for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) { const x = -W.HALF + k * STEPG, z = -W.HALF + j * STEPG, dx = x - p.x, dz = z - p.z, al = Math.abs(dx * (p.tx || 0) + dz * (p.tz || 0)); if (al > 6) continue;
          const lat = Math.abs(dx * p.rx + dz * p.rz); if (lat > R) continue; const want = p.y - 0.5 + Math.max(0, lat - half - 2) * 0.45, key = j * 100000 + k, b = tgt.get(key); if (b === undefined || want < b) tgt.set(key, want);
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } } }
    if (x0 > x1) return 0;
    return W.Terrain.modify(x0, z0, x1, z1, (x, z, h) => { const b = tgt.get(Math.round((z + W.HALF) / STEPG) * 100000 + Math.round((x + W.HALF) / STEPG)); return b !== undefined && b < h ? b : undefined; });
  };
  CT.buildTanop = function (scene) {
    const keepTags = [];
    try { CT.built = []; buildGridCity(scene, 'tuski', keepTags); } catch (e) { console.warn('tuski grid', e); }
    CT.builtTuski = CT.built; CT.built = []; const sp = CT.spots;
    buildGridCity(scene, 'tanop', keepTags); CT.spotsTuski = sp; W.mark('tanop:after');
  };
  function buildGridCity(scene, CID, keepTags) {
    W.mark = W.mark || ((lbl) => { const t = performance.now(); if (W._mk) { W.loadTimes = W.loadTimes || {}; W.loadTimes['  ' + W._mk] = Math.round((W.loadTimes['  ' + W._mk] || 0) + t - W._mkT); } W._mk = lbl; W._mkT = t; }); W.mark(CID + ':grid');
    const MAIN = CID === 'tanop';
    let T = W.CITIES.find(c => c.id === CID); const c = T.c, s = T.s, BU = 100, BV = 92, rnd = W.rng(MAIN ? 2026 : 4077);
    // cities without a drawn outline: use their ellipse (on a private copy, so the terrain's city weighting is untouched)
    if (!T.poly) { T = Object.assign(Object.create(T), { poly: [] }); for (let k = 0; k < 64; k++) { const a = k / 64 * 6.2832, lu = Math.cos(a) * T.rx * 0.92, lv = Math.sin(a) * T.rz * 0.92; T.poly.push([T.x + lu * c - lv * s, T.z + lu * s + lv * c]); }
      T.bb = [Math.min(...T.poly.map(p => p[0])), Math.max(...T.poly.map(p => p[0])), Math.min(...T.poly.map(p => p[1])), Math.max(...T.poly.map(p => p[1]))]; }
    const BL = W.Buildings, BX = BL._, m = W.Roads.MAT(), D = BL.DESIGNS, byName = (n) => D.findIndex(d => d.name === n);
    // gently curving streets: the grid is warped by long, slow S-bends (both directions), so no street is ruler-straight
    const WA = MAIN ? 38 : 24, wu = (v) => WA * Math.sin(v / 610 + 1.3), wv = (u) => WA * Math.sin(u / 540 + 0.4);
    let lastUV = [0, 0];
    const toW = (u, v) => { lastUV = [u, v]; const uu = u + wu(v), vv = v + wv(u); return [T.x + uu * c - vv * s, T.z + uu * s + vv * c]; };
    const fromW = (x, z) => { const dx = x - T.x, dq = z - T.z, U = dx * c + dq * s, V = -dx * s + dq * c; let u = U, v = V; for (let k = 0; k < 5; k++) { u = U - wu(v); v = V - wv(u); } return [u, v]; };
    // how much the warp turns the local street direction at (u, v): used to rotate buildings to face their street
    const warpTurn = (u, v) => { const a = toW(u - 1, v), b = toW(u + 1, v); lastUV = [u, v]; return Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.atan2(s, c); };
    if (MAIN) CT.fromW = fromW;
    const inCity = (x, z) => W.polyDist(T.poly, x, z) < -6;
    const landAt = (u, v, sea) => { const [x, z] = toW(u, v); return inCity(x, z) && W.Terrain.height(x, z) > 2.6 && W.coastDist(x, z) > (sea || 0) && !(W.blocked && W.blocked(x, z)); };
    // grid extent from the outline in the city frame
    let U0 = 1e9, U1 = -1e9, V0 = 1e9, V1 = -1e9;
    for (const [x, z] of T.poly) { const dx = x - T.x, dz = z - T.z, u = dx * c + dz * s, v = -dx * s + dz * c; U0 = Math.min(U0, u); U1 = Math.max(U1, u); V0 = Math.min(V0, v); V1 = Math.max(V1, v); }
    const iu = (i) => i * BU, jv = (j) => j * BV, i0 = Math.floor(U0 / BU), i1 = Math.ceil(U1 / BU), j0 = Math.floor(V0 / BV), j1 = Math.ceil(V1 / BV);
    const SEA = 55;   // streets stay this far from the water: the seawall + waterfront parks live there
    // nodes
    const node = new Map(), key = (i, j) => i + ',' + j;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (landAt(iu(i), jv(j), SEA)) node.set(key(i, j), { i, j, u: iu(i), v: jv(j), arms: {} });
    // zoning: blocks ranked by distance from the downtown centre (core = towers, mid = mid-rise, outer = townhouses/homes)
    let cu0 = 0, cv0 = 0, nn = 0; for (const n of node.values()) { cu0 += n.u; cv0 += n.v; nn++; } cu0 /= nn; cv0 /= nn;
    const dz = (u, v) => Math.hypot((u - cu0) * 0.6, v - cv0) + W.noise(u / 400, v / 400) * 60;
    const ds = [...node.values()].map(n => dz(n.u, n.v)).sort((a, b) => a - b), dCore = ds[Math.floor(ds.length * 0.34)], dMid = ds[Math.floor(ds.length * 0.64)], dLow = ds[Math.floor(ds.length * 0.86)];
    const zone = (u, v) => { const d = dz(u, v); return d < dCore ? 0 : d < dMid ? 1 : 2; };
    CT.zone = (x, z) => { const q = fromW(x, z); return zone(q[0], q[1]); };
    // street classes: boulevard through downtown, arterials every few lines, local / residential elsewhere
    const jMid = Math.round(cv0 / BV), iMid = Math.round(cu0 / BU);
    const uClass = (j) => j === jMid ? 'blvd' : (j - jMid) % 3 === 0 ? 'art' : null, vClass = (i) => i === iMid ? 'blvd10' : (i - iMid) % 5 === 0 ? 'art' : null;
    const cls = (base, u, v) => base || (zone(u, v) === 2 ? 'res' : 'local');
    const edges = [];
    const tryEdge = (a, b, dir, base) => { if (!a || !b) return; for (const f of [0.25, 0.5, 0.75]) if (!landAt(W.lerp(a.u, b.u, f), W.lerp(a.v, b.v, f), SEA - 10)) return; const k = cls(base, (a.u + b.u) / 2, (a.v + b.v) / 2); const e = { a, b, dir, k }; edges.push(e); a.arms[dir === 'u' ? '+u' : '+v'] = e; b.arms[dir === 'u' ? '-u' : '-v'] = e; };
    for (const n of node.values()) { tryEdge(n, node.get(key(n.i + 1, n.j)), 'u', uClass(n.j)); tryEdge(n, node.get(key(n.i, n.j + 1)), 'v', vClass(n.i)); }
    for (const n of [...node.values()]) if (!Object.keys(n.arms).length) node.delete(key(n.i, n.j));
    for (const n of node.values()) {
      const eu = n.arms['+u'] || n.arms['-u'], ev = n.arms['+v'] || n.arms['-v'];
      n.hu = eu ? META[eu.k].half : 0; n.hv = ev ? META[ev.k].half : 0; n.su = eu ? META[eu.k].walk : 0; n.sv = ev ? META[ev.k].walk : 0;
      n.through = (n.arms['+u'] && n.arms['-u'] && !n.arms['+v'] && !n.arms['-v']) || (n.arms['+v'] && n.arms['-v'] && !n.arms['+u'] && !n.arms['-u']);
      const [x, z] = toW(n.u, n.v); let y = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) y = Math.max(y, W.Terrain.height(x + a * 12, z + b * 12)); n.y = Math.max(y, 0.6) + 0.12; n.x = x; n.z = z;
    }
    // the 10-lane boulevard's north end becomes the start of the highway
    if (MAIN) { const outArm = c > 0 ? '-v' : '+v', col = [...node.values()].filter(n => n.i === iMid && (n.arms['+v'] || n.arms['-v']) && (n.arms['+v'] || n.arms['-v']).k === 'blvd10' && !n.arms[outArm]);
      col.sort((a, b) => (c > 0 ? a.v - b.v : b.v - a.v)); CT.hwyNode = col[0] || null; if (CT.hwyNode) CT.hwyNode.hwyArm = outArm; }
    else { // Tuski: the south end of its 10-lane spine receives the highway from Tanop
      const TT = W.CITIES.find(q => q.id === 'tanop'), dirV = [-s, c], toward = (TT.x - T.x) * dirV[0] + (TT.z - T.z) * dirV[1] > 0 ? '+v' : '-v', sg = toward === '+v' ? 1 : -1;
      const SR = W.Buildings.showroom, nearSR = (nn) => { if (!SR) return false; const dx = nn.x - SR.x, dz = nn.z - SR.z, al = dx * SR.dir[0] + dz * SR.dir[1], lat = dx * SR.side[0] + dz * SR.side[1]; return Math.abs(al) < SR.len / 2 + 150 && lat > -120 && lat < 260; };
      let col = [...node.values()].filter(n => n.i === iMid && (n.arms['+v'] || n.arms['-v']) && !n.arms[toward] && !nearSR(n)).sort((a, b) => sg * (b.v - a.v));
      if (!col.length) col = [...node.values()].filter(n => (n.arms['+v'] || n.arms['-v']) && !n.arms[toward] && !n.arms['+u'] !== !n.arms['-u'] === false && !nearSR(n)).sort((a, b) => Math.hypot(a.x - TT.x, a.z - TT.z) - Math.hypot(b.x - TT.x, b.z - TT.z));
      const n0 = col[0]; if (n0) { n0.hwyArm = toward; const d0 = [dirV[0] * sg, dirV[1] * sg]; CT.tuskiIn = { n: n0, dir: d0, toW };
        // keep the highway's approach corridor clear of cul-de-sacs, parks and houses built later
        for (let t = 0; t <= 520; t += 20) CT.claim(n0.x + d0[0] * t, n0.z + d0[1] * t, 46); } }
    W.mark && W.mark(CID + ':network');
    const tiles = new Map(), btiles = new Map(), Geo = BX.Geo;
    const tg = (map) => (x, z) => { const k = Math.floor(x / 400) + ',' + Math.floor(z / 400); let g = map.get(k); if (!g) map.set(k, g = new Geo(0, 0, 0, 0)); return g; };
    const tileG = tg(tiles), bldG = tg(btiles);
    // street segments
    W.mark && W.mark(CID + ':streets');
    for (const e of edges) {
      const a = e.a, b = e.b, along = e.dir === 'u', ra = n => along ? n.hv : n.hu;
      const sa = a.through ? 0 : ra(a), sb = b.through ? 0 : ra(b);
      const p0 = toW(along ? a.u + sa : a.u, along ? a.v : a.v + sa), p1 = toW(along ? b.u - sb : b.u, along ? b.v : b.v - sb);
      const ua = along ? a.u + sa : a.u, va = along ? a.v : a.v + sa, ub = along ? b.u - sb : b.u, vb = along ? b.v : b.v - sb, nseg = Math.max(1, Math.ceil(Math.hypot(ub - ua, vb - va) / 22)), curve = [];
      for (let k = 0; k <= nseg; k++) curve.push(toW(W.lerp(ua, ub, k / nseg), W.lerp(va, vb, k / nseg)));
      W.Roads.build(tileG((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2), curve, SPECS[e.k], { hard: true, startY: a.y, endY: b.y, step: 4, treeKind: MAIN ? undefined : 'spruce' });
      (CT.streetList = CT.streetList || []).push({ x0: p0[0], z0: p0[1], x1: p1[0], z1: p1[1], y: a.y, k: e.k, half: META[e.k].half });
    }
    // hydrants along every street (red Canadian style, every ~70 m)
    const hydrant = BX.solid('hydrant', 0xc8261e, 0.5, 0.2), cap = BX.solid('hydcap', 0xd9b21c, 0.5, 0.3);
    for (const e of edges) { const [x0, z0] = toW(e.a.u, e.a.v), [x1, z1] = toW(e.b.u, e.b.v), L = Math.hypot(x1 - x0, z1 - z0), off = META[e.k].half + 0.9, nx = -(z1 - z0) / L, nz = (x1 - x0) / L;
      for (let t = 25; t < L - 20; t += 70) { const f = t / L, x = W.lerp(x0, x1, f) + nx * off, z = W.lerp(z0, z1, f) + nz * off, y = W.lerp(e.a.y, e.b.y, f) + 0.17, G = tileG(x, z); (CT.hydrants = CT.hydrants || []).push([x, z]); G.cyl(hydrant, x, y, z, 0.16, 0.75, 8); G.cyl(cap, x, y + 0.75, z, 0.12, 0.12, 8); G.box(hydrant, x, y + 0.42, z, 0.55, 0.12, 0.12, 0); } }
    W.mark && W.mark(CID + ':intersections');
    // intersections
    for (const n of node.values()) {
      if (n.through) continue;
      const G = tileG(n.x, n.z), y = n.y, P = (u, v, yo) => { const w = toW(n.u + u, n.v + v); return [w[0], y + (yo || 0), w[1]]; };
      const rect = (mat, u0, u1, v0, v1, yo, tile) => { const A = P(u0, v0, yo), B = P(u1, v0, yo), Cc = P(u1, v1, yo), Dd = P(u0, v1, yo), uv = (p) => [p[0] / tile, p[2] / tile]; G.tri(mat, A, Cc, B, [0, 1, 0], [0, 1, 0], [0, 1, 0], uv(A), uv(Cc), uv(B)); G.tri(mat, A, Dd, Cc, [0, 1, 0], [0, 1, 0], [0, 1, 0], uv(A), uv(Dd), uv(Cc)); };
      const wall = (mat, u0, v0, u1, v1, h0, h1) => { const A = P(u0, v0, h0), B = P(u1, v1, h0); G.quad(mat, A, B, [B[0], y + h1, B[2]], [A[0], y + h1, A[2]], [0, 1, 0], [0, 0, 1, 1]); };
      const hu = n.hu || n.hv, hv = n.hv || n.hu, su = n.su || n.sv, sv = n.sv || n.su;
      rect(m.asphalt, -hv, hv, -hu, hu, 0, 6); W.exclude(n.x, n.z, -T.rot, hv + sv + 0.5, hu + su + 0.5, true);
      if (W.Net) W.Net.addPad([P(-hv - sv, -hu - su), P(hv + sv, -hu - su), P(hv + sv, hu + su), P(-hv - sv, hu + su)].map(p => [p[0], p[2]]), y);
      for (const [du, dv] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) rect(m.concrete, Math.min(du * hv, du * (hv + sv)), Math.max(du * hv, du * (hv + sv)), Math.min(dv * hu, dv * (hu + su)), Math.max(dv * hu, dv * (hu + su)), 0.17, 1.6);
      if (!n.arms['+u']) { rect(m.concrete, hv, hv + sv, -hu, hu, 0.17, 1.6); rect(m.curb, hv - 0.25, hv, -hu, hu, 0.17, 1); wall(m.curb, hv - 0.25, -hu, hv - 0.25, hu, -0.1, 0.17); }
      if (!n.arms['-u']) { rect(m.concrete, -hv - sv, -hv, -hu, hu, 0.17, 1.6); rect(m.curb, -hv, -hv + 0.25, -hu, hu, 0.17, 1); wall(m.curb, -hv + 0.25, -hu, -hv + 0.25, hu, -0.1, 0.17); }
      if (!n.arms['+v'] && n.hwyArm !== '+v') { rect(m.concrete, -hv, hv, hu, hu + su, 0.17, 1.6); rect(m.curb, -hv, hv, hu - 0.25, hu, 0.17, 1); wall(m.curb, -hv, hu - 0.25, hv, hu - 0.25, -0.1, 0.17); }
      if (!n.arms['-v'] && n.hwyArm !== '-v') { rect(m.concrete, -hv, hv, -hu - su, -hu, 0.17, 1.6); rect(m.curb, -hv, hv, -hu, -hu + 0.25, 0.17, 1); wall(m.curb, -hv, -hu + 0.25, hv, -hu + 0.25, -0.1, 0.17); }
      const core = zone(n.u, n.v) < 2, big = n.hu > 7 || n.hv > 7;
      for (const [arm, sgn, isU] of [['+u', 1, true], ['-u', -1, true], ['+v', 1, false], ['-v', -1, false]]) {
        if (!n.arms[arm]) continue; const half = isU ? hu : hv, edge = isU ? hv : hu;
        if (core || big) { for (let t = -half + 0.6; t < half - 0.6; t += 1.1) { const a0 = sgn * (edge + 0.6), a1 = sgn * (edge + 3.6); if (isU) rect(m.white, Math.min(a0, a1), Math.max(a0, a1), t, t + 0.55, 0.02, 1); else rect(m.white, t, t + 0.55, Math.min(a0, a1), Math.max(a0, a1), 0.02, 1); } }
        else for (const off of [-0.6, -3.4]) { const a = sgn * (edge - off); if (isU) rect(m.white, Math.min(a, a - sgn * 0.25), Math.max(a, a - sgn * 0.25), -half + 0.3, half - 0.3, 0.02, 1); else rect(m.white, -half + 0.3, half - 0.3, Math.min(a, a - sgn * 0.25), Math.max(a, a - sgn * 0.25), 0.02, 1); }
        const sb = sgn * (edge + 4.4); if (isU) rect(m.white, Math.min(sb, sb + sgn * 0.45), Math.max(sb, sb + sgn * 0.45), sgn > 0 ? -half + 0.3 : 0.2, sgn > 0 ? -0.2 : half - 0.3, 0.02, 1); else rect(m.white, sgn > 0 ? 0.2 : -half + 0.3, sgn > 0 ? half - 0.3 : -0.2, Math.min(sb, sb + sgn * 0.45), Math.max(sb, sb + sgn * 0.45), 0.02, 1);
      }
      if (big && Object.keys(n.arms).length >= 3) {
        // one far-side mast per approach (right-hand traffic): +u traffic uses corner (+1,+1), -u (-1,-1), +v (-1,+1), -v (+1,-1)
        const kU = (n.arms['+u'] || n.arms['-u'] || {}).k, kV = n.hwyArm ? 'blvd10' : (n.arms['+v'] || n.arms['-v'] || {}).k;
        const ctl = W.Signals.controller(kU, kV, -(kU === 'blvd' || kU === 'blvd10' ? n.u : kV === 'blvd' || kV === 'blvd10' ? n.v : (n.u * 0.6 + n.v)) / 13.9, { hwy: !!n.hwyArm });
        const UA = [T.c, T.s], VA = [-T.s, T.c];   // world direction of +u and +v
        for (const [du, dv, from, group] of [[1, 1, '-u', 0], [-1, -1, '+u', 0], [-1, 1, '-v', 1], [1, -1, '+v', 1]]) {
          if (!n.arms[from] && n.hwyArm !== from) continue;
          const overU = group === 0, half = overU ? hu : hv, arm = Math.min(half + 0.5, 15), base = P(du * (hv + 1.0), dv * (hu + 1.0), 0.17);
          // the arm reaches back over the approach lanes; heads face the oncoming traffic
          const ax = overU ? -dv : -du, adir = overU ? [VA[0] * ax, VA[1] * ax] : [UA[0] * ax, UA[1] * ax], face = overU ? [-UA[0] * du, -UA[1] * du] : [-VA[0] * dv, -VA[1] * dv];
          G.cyl(m.dark, base[0], base[1], base[2], 0.17, 7.2, 10); G.cyl(m.dark, base[0], base[1], base[2], 0.3, 0.5, 10);
          const end = [base[0] + adir[0] * arm, base[2] + adir[1] * arm], rotA = Math.atan2(adir[0], adir[1]);
          G.box(m.dark, (base[0] + end[0]) / 2, y + 6.75, (base[2] + end[1]) / 2, 0.16, 0.2, arm, rotA);
          // diagonal brace
          G.box(m.dark, base[0] + adir[0] * 1.3, y + 6.1, base[2] + adir[1] * 1.3, 0.08, 0.08, 2.8, rotA + 0); 
          const L = group === 0 ? ctl.LA : ctl.LB, at = (f) => [base[0] + adir[0] * arm * f, base[2] + adir[1] * arm * f];
          for (const f of L > 0 ? [0.4, 0.68] : [0.45, 0.85]) { const h = at(f); W.Signals.head(G, h[0], y + 6.55, h[1], face[0], face[1], ctl, group, false); }
          if (L > 0) { const h = at(0.94); W.Signals.head(G, h[0], y + 6.55, h[1], face[0], face[1], ctl, group, true); const sg = at(0.94); G.box(BX.solid('lturnsign', 0xf2f2f2, 0.5), sg[0] - face[0] * 0.05, y + 7.05, sg[1] - face[1] * 0.05, 0.6, 0.6, 0.03, Math.atan2(face[0], face[1])); }
          // street-level secondary head on the pole for the near lanes
          W.Signals.head(G, base[0] + face[0] * 0.3, y + 3.6, base[2] + face[1] * 0.3, face[0], face[1], ctl, group, false);
        }
      }
    }
    W.mark && W.mark(CID + ':buildings-defs');
    // ---------------- buildings ----------------
    const TOWERS = ['Glass Spire', 'Twisting Tower', 'Art Deco Crown', 'Coastal Point Tower', 'Round Glass Tower', 'Neon Crown Hotel', 'Diagrid Tower', 'Sail Tower', 'Oval Residences', 'Wave Tower', 'Coastal Point Tower', 'Oval Residences', 'Twin Towers + Skybridge'].map(byName);
    const SUPERS = ['Neon Needle', 'Jade Pagoda Tower', 'Prism Tower', 'Helix Tower', 'Cyber Monolith', 'Hourglass Tower', 'Split Tower', 'Lantern Tower', 'Sky Garden Stack', 'Obsidian Shard'].map(byName).filter(i => i >= 0);
    const MIDS = ['Brick Mid-rise', 'Stacked Boxes', 'Brutalist Office', 'Brick Mid-rise', 'Coastal Point Tower'].map(byName);
    const HOMES = ['Two-Storey Family Home', 'West Coast Modern', 'Vancouver Special', 'Prairie Bungalow'].map(byName);
    const ROWS = ['Row Townhouses', 'Modern Townhomes', 'Montreal Triplex', 'Modern Townhomes', 'Craftsman Duplex', 'Row Townhouses', 'Craftsman Duplex'].map(byName);
    const CONDO = byName('Wood-frame Condo');
    const fp = (di) => proto(di).solid, fw = (di) => fp(di).x1 - fp(di).x0, fd = (di) => fp(di).z1 - fp(di).z0;
    // procedural infill: podiums, wood-frame condos, stacked townhomes (fills every gap so blocks read as packed)
    const STY = { north: ['stone', 'granite', 'brick', 'white', 'stone', 'concrete', 'brick'], core: ['dark', 'silver', 'blue', 'concrete', 'bronze', 'white'], mid: ['brick', 'white', 'concrete', 'green', 'teal', 'brick'], low: ['white', 'brick', 'green', 'concrete'] };
    const M2 = BX.M, roof = BX.M().roof, awn = BX.solid('awning', 0x1d2a33, 0.6, 0.3), parapet = BX.solid('parapet', 0x6d6a66, 0.85, 0);
    let nInfill = 0; const neonV = neonMaterial(true); const NEON = [[1, 0.08, 0.5], [0.06, 0.8, 1], [0.55, 0.12, 1], [1, 0.5, 0.06], [0.12, 1, 0.38], [1, 0.1, 0.12]];
    const sinkY = (x, y, z, rot, w, d) => { const c2 = Math.cos(rot), s2 = Math.sin(rot); let mn = 1e9; for (const [a, b] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [0, 0]]) mn = Math.min(mn, W.Terrain.height(x + a * c2 + b * s2, z - a * s2 + b * c2)); return Math.min(y, mn - 0.15); };
    // footpaths that cross a street meet it at the street's own height (no ledges / floating crossings)
    // never let a building (or what sticks out of it) reach a driving lane: shrink it back from the street, or skip it
    const clearOfRoads = (x, z, rot, w, d, m) => { if (!W.Net) return true; for (const fx of [-0.5, -0.25, 0, 0.25, 0.5]) for (const fz of [-0.5, 0.5]) { const p = BX.rotp([fx * (w + 2 * m), fz * (d + 2 * m)], rot, x, z); if (W.Net.hitsAt(p[0], p[1]).some(h => h.road && h.road.road > 2 && !h.road.elev && W.Net.lat && true)) return false; } return true; };
    function infill(x, y, z, rot, w, d, floors, styles, retail) {
      if (!clearOfRoads(x, z, rot, w, d, 1.2)) { let ok = false; for (let k = 1; k <= 4 && !ok; k++) { const dd = d - k * 1.5, sh = BX.rotp([0, -(k * 0.75)], rot, 0, 0); if (dd < 7) break; if (clearOfRoads(x + sh[0], z + sh[1], rot, w, dd, 1.2)) { x += sh[0]; z += sh[1]; d = dd; ok = true; } } if (!ok) { CT.skipRoad = (CT.skipRoad || 0) + 1; return; } }
      y = sinkY(x, y, z, rot, w, d);
      const G = bldG(x, z), st = styles[Math.floor(rnd() * styles.length)], fac = BX.facadeMat(st), H = floors * BX.FLOOR + (retail ? 1.4 : 0);
      G.uo = rnd() * 40; G.vo = Math.floor(rnd() * 8) * 0.25;
      const ring = BX.poly.rect(w, d).map(p => BX.rotp(p, rot, x, z));
      if (retail) { G.prism(BX.facadeMat('dark'), ring, y, y + 4.6); const r2 = BX.poly.rect(w - 0.6, d - 0.6).map(p => BX.rotp(p, rot, x, z)); G.prism(fac, r2, y + 4.6, y + H); G.cap(roof, r2, y + H); const cz = d / 2 + 1.0, ca = BX.rotp([0, cz], rot, x, z); G.box(awn, ca[0], y + 3.9, ca[1], w - 2, 0.18, 2, rot); }
      else { G.prism(fac, ring, y, y + H); G.cap(roof, ring, y + H); }
      const pr = BX.poly.rect(w + 0.3, d + 0.3).map(p => BX.rotp(p, rot, x, z)); G.prism(parapet, pr, y + H, y + H + 0.9); G.cap(parapet, pr, y + H + 0.9);
      if (w * d > 500 && floors > 4) { const mx = BX.rotp([w * 0.15, -d * 0.1], rot, x, z); G.box(BX.M().concrete, mx[0], y + H, mx[1], 6, 2.6, 4, rot); }
      if (retail && w > 12) { const f = BX.rotp([0, d / 2 + 0.05], rot, x, z); (CT.fronts = CT.fronts || []).push({ x: f[0], z: f[1], y, rot, w, H, core: styles === STY.core }); }
      else if (w > 8) { const f = BX.rotp([0, d / 2 + 0.05], rot, x, z); (CT.lobbies = CT.lobbies || []).push({ x: f[0], z: f[1], y, rot, w, H, floors }); }
      if (styles !== STY.north && (retail && styles === STY.core || retail && rnd() < 0.5)) {
        const col = NEON[Math.floor(rnd() * NEON.length)], glow = BX.M().glow; if (w >= 8 && W.shopfront) W.shopfront(G, x, y, z, rot, w - 1, d / 2, { h: 4.6, seed: Math.floor(rnd() * 99) });
        // vertical blade sign on the corner, neon band along the parapet, glowing sign over the awning
        const bs = BX.rotp([w / 2 - 1.2, d / 2 + 1.1], rot, x, z); G.box(glow, bs[0], y + 5.5, bs[1], 0.35, Math.min(H - 6, 9), 1.6, rot, col);
        if (rnd() < 0.6) { const f = BX.rotp([0, d / 2 + 0.2], rot, x, z); G.box(glow, f[0], y + H + 0.95, f[1], w, 0.14, 0.14, rot, NEON[Math.floor(rnd() * NEON.length)]); }
        const sg = BX.rotp([-w / 4, d / 2 + 0.15], rot, x, z); G.box(glow, sg[0], y + 4.65, sg[1], Math.min(w / 2, 8), 0.7, 0.1, rot, NEON[Math.floor(rnd() * NEON.length)]);
      }
      if (styles === STY.north) {   // Tuski: every building gets its own roof form + colour, dormers, chimneys, warm lanterns (no neon)
        // ---- 3D facade relief (old-town stone blocks, after Quebec City / Edinburgh / Bergen): plinth, string courses at every floor,
        //      corner quoins, a heavy main cornice, oriel bay windows, a door portico, window sills on the street face
        const RC0 = [0x2f3438, 0x3a3f44, 0x4f7a6a, 0x5a4636], roofM0 = BX.solid('troof' + RC0[nInfill % 4], RC0[nInfill % 4], 0.88, 0.1);
        { const stone = BX.solid('tstone', 0x9d968a, 0.85), dkst = BX.solid('tplinth', 0x6f6a63, 0.9), rr2 = (lx, lz) => BX.rotp([lx, lz], rot, x, z);
          const pl = BX.poly.rect(w + 0.3, d + 0.3).map(p => BX.rotp(p, rot, x, z)); G.prism(dkst, pl, y - 0.4, y + 0.9); G.cap(dkst, pl, y + 0.9);                       // plinth
          for (let f = 1; f < floors; f++) { const yy = y + f * BX.FLOOR + (retail ? 1.4 : 0) - 0.1, sc = BX.poly.rect(w + 0.24, d + 0.24).map(p => BX.rotp(p, rot, x, z)); G.prism(stone, sc, yy, yy + 0.22); G.cap(stone, sc, yy + 0.22); }   // string courses
          for (const [qx, qz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (let yy = y + 0.9, k = 0; yy < y + H - 0.6; yy += 0.6, k++) { const big = k % 2, q = rr2(qx * (w / 2 + 0.06 - (big ? 0.45 : 0.15)), qz * (d / 2 + 0.06 - (big ? 0.15 : 0.45))); G.box(stone, q[0], yy, q[1], big ? 1.0 : 0.42, 0.52, big ? 0.42 : 1.0, rot); }   // quoins (dressed corner stones)
          const co = BX.poly.rect(w + 0.7, d + 0.7).map(p => BX.rotp(p, rot, x, z)); G.prism(stone, co, y + H - 0.35, y + H + 0.1); G.cap(stone, co, y + H + 0.1);     // main cornice
          if (floors >= 3 && w > 9 && rnd() < 0.55) { const nb = w > 18 ? 2 : 1; for (let k = 0; k < nb; k++) { const bxp = nb === 1 ? (rnd() - 0.5) * (w - 6) : (k ? 1 : -1) * w * 0.25, y0b = y + BX.FLOOR + (retail ? 1.4 : 0), hb = H - (y0b - y) - 0.4, q = rr2(bxp, d / 2 + 0.55);   // oriel bay windows
              G.box(fac, q[0], y0b, q[1], 3.4, hb, 1.1, rot); G.box(stone, q[0], y0b - 0.35, q[1], 3.7, 0.35, 1.35, rot); G.box(roofM0, q[0], y0b + hb, q[1], 3.7, 0.3, 1.35, rot); } }
          if (!retail && rnd() < 0.6) { const px = (rnd() - 0.5) * (w - 4), dp = rr2(px, d / 2 + 0.7); G.box(stone, dp[0], y, dp[1], 2.6, 0.35, 1.4, rot); for (const sx of [-1, 1]) { const c2 = rr2(px + sx * 1.05, d / 2 + 1.1); G.cyl(stone, c2[0], y + 0.35, c2[1], 0.16, 2.6, 8); } G.box(stone, dp[0], y + 2.95, dp[1], 2.8, 0.35, 1.5, rot); }   // door portico
        }
        const RC = [0x2f3438, 0x2f3438, 0x3a3f44, 0x4f7a6a, 0x8a3e2c, 0x7a4a32, 0x5a4636, 0x45403c], rcol = RC[Math.floor(rnd() * RC.length)], roofM = BX.solid('troof' + rcol, rcol, 0.88, rcol === 0x4f7a6a ? 0.35 : 0.08);
        const kind = rnd(), yb = y + H + 0.9, rr = (lx, lz) => BX.rotp([lx, lz], rot, x, z), e = 0.4, hw = w / 2 + e, hd = d / 2 + e;
        const a1 = rr(-hw, -hd), a2 = rr(hw, -hd), a3 = rr(hw, hd), a4 = rr(-hw, hd), Y = (p, h) => [p[0], yb + h, p[1]];
        if (kind < 0.36) {   // gable (ridge along the frontage), dormers on the street side
          const rh = Math.min(w, d) * (0.35 + rnd() * 0.2), r1 = rr(-hw, 0), r2 = rr(hw, 0);
          G.quad(roofM, Y(a1, 0), Y(a2, 0), Y(r2, rh), Y(r1, rh), [0, 1, 0], [0, 0, 1, 1]); G.quad(roofM, Y(a3, 0), Y(a4, 0), Y(r1, rh), Y(r2, rh), [0, 1, 0], [0, 0, 1, 1]);
          for (const e2 of [[a1, a4, r1], [a2, a3, r2]]) G.tri(fac, Y(e2[0], 0), Y(e2[1], 0), Y(e2[2], rh), [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0], [1, 0], [0.5, 1]);
          if (w > 10 && rnd() < 0.6) for (let k = -1; k <= 1; k += 2) { const dp = rr(k * w * 0.22, d / 4); G.box(fac, dp[0], yb, dp[1], 2.2, rh * 0.55, 1.6, rot); G.box(roofM, dp[0], yb + rh * 0.55, dp[1], 2.6, 0.3, 2.0, rot); }
        } else if (kind < 0.56) {   // hipped roof
          const rh = Math.min(w, d) * 0.38, ins = Math.min(w / 2 - 0.5, rh * 1.1), r1 = rr(-hw + ins, 0), r2 = rr(hw - ins, 0);
          G.quad(roofM, Y(a1, 0), Y(a2, 0), Y(r2, rh), Y(r1, rh), [0, 1, 0], [0, 0, 1, 1]); G.quad(roofM, Y(a3, 0), Y(a4, 0), Y(r1, rh), Y(r2, rh), [0, 1, 0], [0, 0, 1, 1]);
          G.tri(roofM, Y(a4, 0), Y(a1, 0), Y(r1, rh), [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 0], [1, 0], [0.5, 1]); G.tri(roofM, Y(a2, 0), Y(a3, 0), Y(r2, rh), [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 0], [1, 0], [0.5, 1]);
        } else if (kind < 0.78) {   // mansard with dormer windows
          const outer = BX.poly.rect(w + 0.8, d + 0.8).map(p => BX.rotp(p, rot, x, z)), inner = BX.poly.rect(Math.max(2, w - 2.6), Math.max(2, d - 2.6)).map(p => BX.rotp(p, rot, x, z));
          G.loft(roofM, outer, inner, yb, yb + 3.2); G.cap(roofM, inner, yb + 3.2);
          for (let k = -w / 2 + 3; k < w / 2 - 2; k += 4.5) for (const sd of [-1, 1]) { const dp = rr(k, sd * (d / 2 - 0.2)); G.box(fac, dp[0], yb + 0.6, dp[1], 1.6, 1.9, 1.2, rot); G.box(roofM, dp[0], yb + 2.5, dp[1], 2.0, 0.25, 1.5, rot); }
        } else {   // flat roof behind a heavy stone cornice, some with a rooftop garden
          const cor = BX.poly.rect(w + 1.1, d + 1.1).map(p => BX.rotp(p, rot, x, z)); G.prism(BX.solid('cornice', 0xa9a397, 0.8), cor, y + H + 0.55, y + H + 1.05); G.cap(BX.solid('cornice', 0xa9a397, 0.8), cor, y + H + 1.05);
          if (rnd() < 0.4) { const gp = rr(0, 0); G.box(BX.solid('roofgarden', 0x4c7a3a, 0.95), gp[0], y + H + 0.95, gp[1], w * 0.6, 0.12, d * 0.5, rot); W.Veg.addStatic('spruce', gp[0], y + H + 1.05, gp[1], 0.35 + rnd() * 0.2); }
        }
        if (kind < 0.78 && rnd() < 0.75) for (let k = 0; k < 1 + Math.floor(rnd() * 2); k++) { const ch = rr((rnd() - 0.5) * w * 0.7, (rnd() - 0.5) * d * 0.4); G.box(BX.solid('chimney', [0x6a6460, 0x7a4a3a, 0x5c5854][k % 3], 0.9), ch[0], yb, ch[1], 1.1, Math.min(w, d) * 0.45 + 1.2, 1.1, rot); }
        const lp = rr(-1.8, d / 2 + 0.25); G.box(BX.M().glow, lp[0], y + 2.6, lp[1], 0.25, 0.35, 0.25, rot, [2.6, 1.7, 0.8]);
        if (rnd() < 0.35) { const bp = rr((rnd() - 0.5) * w * 0.6, d / 2 + 0.6); for (let f = 1; f < floors; f++) G.box(BX.M().frame, bp[0], y + f * BX.FLOOR, bp[1], 2.4, 0.15, 1.1, rot); }   // little balconies
        if (rnd() < 0.3) { const sh = rr(0, d / 2 + 0.7); G.box(BX.solid('tshade' + (nInfill % 4), [0x6b2a2a, 0x2d4a3c, 0x2a3550, 0x6b5a2a][nInfill % 4], 0.8), sh[0], y + 3.0, sh[1], Math.min(w - 1, 6), 0.15, 1.4, rot); }   // canvas shop awning
      }
      // more neon on the regular buildings: roofline tube, corner strips, a lit floor band, a facade sign up the side
      if (MAIN && floors >= 5 && styles !== STY.low && rnd() < 0.8) {
        const nc = NEON[Math.floor(rnd() * NEON.length)], nv = neonV, kind = rnd();
        if (kind < 0.75) for (const [ax, az, lx, lz] of [[0, d / 2 + 0.2, w + 0.5, 0.25], [0, -d / 2 - 0.2, w + 0.5, 0.25], [w / 2 + 0.2, 0, 0.25, d + 0.5], [-w / 2 - 0.2, 0, 0.25, d + 0.5]]) { const p = BX.rotp([ax, az], rot, x, z); G.box(nv, p[0], y + H + 0.95, p[1], lx, 0.22, lz, rot, nc); }
        if (kind > 0.45) for (const qx of [-1, 1]) { const p = BX.rotp([qx * (w / 2 + 0.12), d / 2 + 0.12], rot, x, z); G.box(nv, p[0], y + 5, p[1], 0.28, H - 5.5, 0.28, rot, nc); }
        if (rnd() < 0.45) { const fy = y + BX.FLOOR * (2 + Math.floor(rnd() * Math.max(1, floors - 3))), f = BX.rotp([0, d / 2 + 0.18], rot, x, z); G.box(nv, f[0], fy, f[1], w * 0.96, 0.18, 0.12, rot, NEON[Math.floor(rnd() * NEON.length)]); }
        if (rnd() < 0.3 && H > 16) { const sd = rnd() < 0.5 ? 1 : -1, p = BX.rotp([sd * (w / 2 - 1.5), d / 2 + 0.9], rot, x, z); G.box(BX.M().glow, p[0], y + 7, p[1], 0.3, Math.min(H - 9, 14), 1.4, rot, NEON[Math.floor(rnd() * NEON.length)]); }
      }
      (W.addSolid || (s => W.solids.push(s)))({ x, z, c: Math.cos(rot), s: Math.sin(rot), x0: -w / 2, x1: w / 2, z0: -d / 2, z1: d / 2 }); nInfill++;
    }
    // Tuski landmark: a stone church with a bell tower and spire
    function church(x, y, z, rot) { y = sinkY(x, y, z, rot, 16, 28); const G = bldG(x, z), st = BX.facadeMat('stone'), sl = BX.solid('slate', 0x2f3438, 0.9, 0.1), rr = (lx, lz) => BX.rotp([lx, lz], rot, x, z), Y = (p, h) => [p[0], h, p[1]];
      const ring = BX.poly.rect(13, 26).map(p => BX.rotp(p, rot, x, z)); G.prism(st, ring, y, y + 11);
      const a1 = rr(-7, -13.4), a2 = rr(7, -13.4), a3 = rr(7, 13.4), a4 = rr(-7, 13.4), r1 = rr(0, -13.4), r2 = rr(0, 13.4), yb = y + 11;
      G.quad(sl, Y(a1, yb), Y(r1, yb + 7), Y(r2, yb + 7), Y(a4, yb), [0, 1, 0], [0, 0, 1, 1]); G.quad(sl, Y(r1, yb + 7), Y(a2, yb), Y(a3, yb), Y(r2, yb + 7), [0, 1, 0], [0, 0, 1, 1]);
      for (const [p, q, r] of [[a1, a2, r1], [a3, a4, r2]]) G.tri(st, Y(p, yb), Y(q, yb), Y(r, yb + 7), [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0], [1, 0], [0.5, 1]);
      const t = rr(0, 15.5); G.box(st, t[0], y, t[1], 6.5, 26, 6.5, rot); G.box(BX.solid('cornice', 0xa9a397, 0.8), t[0], y + 26, t[1], 7.3, 0.6, 7.3, rot);
      const sp = [rr(-3.3, 12.2), rr(3.3, 12.2), rr(3.3, 18.8), rr(-3.3, 18.8)], top = [t[0], y + 42, t[1]]; for (let k = 0; k < 4; k++) G.tri(BX.solid('troof5208490', 0x4f7a6a, 0.85, 0.35), Y(sp[k], y + 26.6), Y(sp[(k + 1) % 4], y + 26.6), top, [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 0], [1, 0], [0.5, 1]);
      const cl = rr(0, 18.85); G.cyl(BX.M().glow, cl[0], y + 20, cl[1], 1.3, 0.1, 16, [2.2, 2.0, 1.6]);
      W.addSolid({ x, z, c: Math.cos(rot), s: Math.sin(rot), x0: -6.5, x1: 6.5, z0: -13, z1: 19 }); CT.church = { x, z }; }
    // New York style tower: full-lot base, then set-back tiers, ledges between them, crown + spire on the tall ones
    function nycTower(x, y, z, rot, w, d, H) { y = sinkY(x, y, z, rot, w, d);
      const G = bldG(x, z), neon = rnd() < 0.92 ? NEON[Math.floor(rnd() * NEON.length)] : null, outline = (ww, dd, yN) => { if (!neon) return; for (const [ax, az, lx, lz] of [[0, dd / 2, ww, 0.3], [0, -dd / 2, ww, 0.3], [ww / 2, 0, 0.3, dd], [-ww / 2, 0, 0.3, dd]]) { const p = BX.rotp([ax, az], rot, x, z); G.box(neonV, p[0], yN, p[1], lx + 0.3, 0.3, lz + 0.3, rot, neon); } }, tall = H > 150, st = tall ? ['silver', 'blue', 'dark', 'bronze', 'teal', 'silver'] : ['concrete', 'bronze', 'white', 'brick', 'silver'], fac = BX.facadeMat(st[Math.floor(rnd() * st.length)]);
      G.uo = rnd() * 40; G.vo = Math.floor(rnd() * 8) * 0.25;
      const ledge = BX.solid('nyledge', 0xb8b4ac, 0.7, 0.1), rect = (ww, dd) => BX.poly.rect(ww, dd).map(p => BX.rotp(p, rot, x, z));
      const tiers = H > 260 ? 4 : H > 140 ? 3 : 2, base = Math.min(H * 0.28, 22 + rnd() * 22);
      G.prism(BX.facadeMat('dark'), rect(w, d), y, y + 4.6); G.prism(fac, rect(w, d), y + 4.6, y + base); outline(w + 0.65, d + 0.65, y + base + 0.72); G.prism(ledge, rect(w + 0.6, d + 0.6), y + base, y + base + 0.7); G.cap(ledge, rect(w + 0.6, d + 0.6), y + base + 0.7);
      const aw = BX.rotp([0, d / 2 + 1], rot, x, z); G.box(BX.solid('awning', 0x1d2a33, 0.6, 0.3), aw[0], y + 3.9, aw[1], Math.min(w - 4, 14), 0.2, 2, rot);
      let yy = y + base, sw = w, sd = d; const per = (H - base) / tiers;
      for (let t = 0; t < tiers; t++) {
        sw *= 0.8 - rnd() * 0.06; sd *= 0.8 - rnd() * 0.06; const h = per * (t === 0 ? 1.25 : t === tiers - 1 ? 0.8 : 1); const top = Math.min(y + H, yy + h);
        G.prism(fac, rect(sw, sd), yy, top); G.prism(ledge, rect(sw + 0.5, sd + 0.5), top, top + 0.6); G.cap(ledge, rect(sw + 0.5, sd + 0.5), top + 0.6); outline(sw + 0.55, sd + 0.55, top + 0.62); yy = top;
      }
      if (tall) { // crown: stepped lantern + spire with an aviation light
        G.prism(fac, rect(sw * 0.6, sd * 0.6), yy, yy + 8); G.cap(BX.M().roof, rect(sw * 0.6, sd * 0.6), yy + 8); G.prism(ledge, rect(sw * 0.35, sd * 0.35), yy + 8, yy + 14); G.cap(ledge, rect(sw * 0.35, sd * 0.35), yy + 14);
        if (!CT.tallest || yy + 14 > CT.tallest.y) CT.tallest = { x, z, y: yy + 14, w: sw * 0.35, d: sd * 0.35, rot, baseY: y, bw: w, bd: d };
        G.cyl(BX.M().frame, x, yy + 14, z, 0.45, H * 0.12, 8); if (neon) for (const [qx, qz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const p = BX.rotp([qx * sw / 2 * 1.01, qz * sd / 2 * 1.01], rot, x, z); G.box(neonV, p[0], yy - per * 0.9, p[1], 0.35, per * 0.9, 0.35, rot, neon); } W.Buildings.blinkers.push([x, yy + 14 + H * 0.12, z]);
        
      } else G.cap(BX.M().roof, rect(sw, sd), yy);
      // billboard on the base front on some downtown towers
      CT.extraBoards = CT.extraBoards || []; CT.extraVert = CT.extraVert || [];
      const bw = Math.min(w * 0.55, 16), bh = bw * 0.5625;
      if (rnd() < 0.4 && base > bh + 8) { const p = BX.rotp([0, d / 2 + 0.32], rot, x, z); CT.extraBoards.push({ x: p[0], y: y + 5.6 + bh / 2 + (base - bh - 6.5) * 0.5, z: p[1], rot, w: bw, h: bh }); }
      else if (rnd() < 0.45 && base > 18) { const sd2 = rnd() < 0.5 ? 1 : -1, p = BX.rotp([sd2 * (w / 2 + 0.32), d / 2 - 4], rot, x, z), vh = Math.min(base - 7, 26); CT.extraVert.push({ x: p[0], y: y + 5.5 + vh / 2, z: p[1], rot: rot + sd2 * Math.PI / 2, w: Math.min(4.5, vh / 4), h: vh }); }
      (W.addSolid || (s => W.solids.push(s)))({ x, z, c: Math.cos(rot), s: Math.sin(rot), x0: -w / 2, x1: w / 2, z0: -d / 2, z1: d / 2 }); CT.nyc = (CT.nyc || 0) + 1;
    }
    W.mark && W.mark(CID + ':parks-setup');
    const parks = []; CT.parks = parks; const edgeCells = [];
    // ---- graffiti decals (collected, drawn as one instanced mesh) ----
    const tags = []; CT.tags = tags;
    const tag = (x, y, z, rot, w, h) => tags.push({ x, y, z, rot, w, h, cell: Math.floor(rnd() * 16) });
    const concreteWall = (G, x, y, z, rot, len, h, both) => {   // freestanding concrete wall with graffiti
      G.box(wallC, x, y, z, len, h, 0.4, rot); G.box(wallCap, x, y + h, z, len + 0.1, 0.12, 0.5, rot); W.addSolid({ x, z, c: Math.cos(rot), s: Math.sin(rot), x0: -len / 2, x1: len / 2, z0: -0.2, z1: 0.2 });
      const fwd = [Math.sin(rot), Math.cos(rot)];
      for (const sd of both ? [1, -1] : [1]) for (let t = -len / 2 + 2; t < len / 2 - 2; t += 4.5 + rnd() * 2) { if (rnd() < 0.25) continue; const p = BX.rotp([t + 1.5, 0], rot, x, z), w = 3 + rnd() * 2.5; tag(p[0] + fwd[0] * 0.22 * sd, y + 0.3 + w * 0.28 + rnd() * 0.4, p[1] + fwd[1] * 0.22 * sd, rot + (sd < 0 ? Math.PI : 0), w, w * 0.56); }
      (W.addSolid || (s => W.solids.push(s)))({ x, z, c: Math.cos(rot), s: Math.sin(rot), x0: -len / 2, x1: len / 2, z0: -0.25, z1: 0.25 });
    };
    const wallC = BX.solid('gwall', 0x8e8b85, 0.95), wallCap = BX.solid('gwallcap', 0x6f6c67, 0.9);
    function gates() {
      const cand = edges.filter(e => e.dir === 'v' && e.k !== 'blvd' && zone(e.a.u, (e.a.v + e.b.v) / 2) === 0);
      let made = 0; CT.gates = [];
      for (const e of cand.sort(() => rnd() - 0.5)) {
        if (made >= 10) break;
        const half = META[e.k].total, ext = 9, span = half + ext, len = 22 + rnd() * 10, um = e.a.u, vm = (e.a.v + e.b.v) / 2, y = (e.a.y + e.b.y) / 2;
        // the footprint must not hit any existing building
        let clear = true; for (const [du, dv] of [[-span, -len / 2], [span, -len / 2], [-span, len / 2], [span, len / 2], [-span, 0], [span, 0]]) { const [qx, qz] = toW(um + du, vm + dv); for (const s of W.solids) { const dx = qx - s.x, dq = qz - s.z, lx = dx * s.c - dq * s.s, lz = dx * s.s + dq * s.c; if (lx > s.x0 - 1 && lx < s.x1 + 1 && lz > s.z0 - 1 && lz < s.z1 + 1) { clear = false; break; } } if (!clear) break; }
        if (!clear) continue;
        const [gx, gz] = toW(um, vm), rot = -T.rot, G = bldG(gx, gz), base = y + 15, floors = rnd() < 0.5 ? 8 + Math.floor(rnd() * 8) : 22 + Math.floor(rnd() * 20), top = base + floors * BX.FLOOR;
        const fac = BX.facadeMat(['blue', 'dark', 'teal', 'silver', 'bronze'][Math.floor(rnd() * 5)]); G.uo = rnd() * 30;
        const ring = BX.poly.rect(span * 2, len).map(p => BX.rotp(p, rot, gx, gz));
        G.prism(fac, ring, base, top); G.cap(BX.M().roof, ring, top); G.cap(BX.M().concrete, ring, base, true);
        // transfer beam + soffit lights + neon edge, legs standing just outside the sidewalks
        const beam = BX.poly.rect(span * 2 + 0.6, len + 0.6).map(p => BX.rotp(p, rot, gx, gz)); G.prism(BX.M().concrete, beam, base - 1.2, base); G.cap(BX.M().concrete, beam, base - 1.2, true);
        for (let t = -len / 2 + 3; t < len / 2 - 2; t += 4) { const p = BX.rotp([0, t], rot, gx, gz); G.box(m.glow, p[0], base - 1.28, p[1], half * 1.6, 0.06, 0.35, rot, [1, 0.95, 0.85]); }
        const nc = NEON[Math.floor(rnd() * NEON.length)]; for (const sd of [-1, 1]) { const p = BX.rotp([0, sd * (len / 2 + 0.35)], rot, gx, gz); G.box(m.glow, p[0], base - 0.7, p[1], span * 2, 0.2, 0.1, rot, nc); }
        for (const su of [-1, 1]) { const cu = su * (half + 1 + ext / 2), cp = BX.rotp([cu, 0], rot, gx, gz), side = BX.poly.rect(ext - 0.5, len).map(q => BX.rotp(q, rot, cp[0], cp[1])); G.prism(BX.facadeMat('dark'), side, y, y + 4.6); G.prism(fac, side, y + 4.6, base); (W.addSolid || (s => W.solids.push(s)))({ x: cp[0], z: cp[1], c: Math.cos(rot), s: Math.sin(rot), x0: -(ext - 0.5) / 2, x1: (ext - 0.5) / 2, z0: -len / 2, z1: len / 2 }); }
        for (const su of [-1, 1]) for (const sv of [-1, 1]) { const lu = su * (half + 2.2), lv = sv * (len / 2 - 2), p = BX.rotp([lu, lv], rot, gx, gz); G.box(BX.M().concrete, p[0], y, p[1], 2.4, base - y, 2.4, rot); (W.addSolid || (s => W.solids.push(s)))({ x: p[0], z: p[1], c: Math.cos(rot), s: Math.sin(rot), x0: -1.2, x1: 1.2, z0: -1.2, z1: 1.2 });
          for (const f of [-1, 1]) if (rnd() < 0.5) { const q = BX.rotp([lu + f * 1.22, lv], rot, gx, gz); tag(q[0], y + 1.6, q[1], rot + (f > 0 ? Math.PI / 2 : -Math.PI / 2), 2.0, 1.2); } }
        if (floors > 20 && rnd() < 0.6) { const p = BX.rotp([0, len / 2 + 0.6], rot, gx, gz); CT.extraBoards = CT.extraBoards || []; CT.extraBoards.push({ x: p[0], y: base + 14, z: p[1], rot, w: Math.min(span * 1.4, 20), h: Math.min(span * 1.4, 20) * 0.5625 }); }
        CT.gates.push([gx, y, gz]); made++;
      }
    }
    // ---- downtown service alley: grimy asphalt, drain, dumpsters, pallets, puddles, wall lamps, wires, back-door steps, graffiti ----
    const AL = { dump: [BX.solid('dumpG', 0x2d5a34, 0.7, 0.2), BX.solid('dumpB', 0x24477a, 0.7, 0.2), BX.solid('dumpR', 0x6b2f22, 0.8, 0.2)], lid: BX.solid('dumplid', 0x1b1d1f, 0.6, 0.1), pallet: BX.solid('pallet', 0x9b7b52, 0.95), box: BX.solid('cardbox', 0xa88a5e, 0.95),
      puddle: BX.solid('puddle', 0x1a2129, 0.03, 0.7), grime: BX.solid('alleygrime', 0x111213, 0.97), door: BX.solid('backdoor', 0x3a3f44, 0.6, 0.4), steel: BX.solid('fireesc', 0x23262a, 0.5, 0.6), wire: BX.solid('wire', 0x111111, 0.6), barrier: BX.solid('alleybar', 0xd8b43a, 0.6, 0.1) };
    CT.alleys = [];
    function alley(G, bG, u0, u1, cv, hw, y, Z) {
      const Pq = (u, v, h) => { const w = toW(u, v); return [w[0], y + (h || 0), w[1]]; }, rot = -T.rot;
      // asphalt + darker centre drain + oil stains / puddles
      G.quad(m.asphalt, Pq(u0 - 0.5, cv - hw, 0.015), Pq(u1 + 0.5, cv - hw, 0.015), Pq(u1 + 0.5, cv + hw, 0.015), Pq(u0 - 0.5, cv + hw, 0.015), [0, 1, 0], [0, 0, (u1 - u0) / 6, hw / 3]);
      G.quad(AL.grime, Pq(u0, cv - 0.18, 0.025), Pq(u1, cv - 0.18, 0.025), Pq(u1, cv + 0.18, 0.025), Pq(u0, cv + 0.18, 0.025), [0, 1, 0], [0, 0, 1, 1]);
      for (let u = u0 + 8; u < u1 - 4; u += 16) { G.box(m.dark, ...toW(u, cv).flatMap((q, i) => i ? [y + 0.02, q] : [q]), 0.7, 0.02, 0.5, rot); }
      for (let u = u0 + 6 + rnd() * 10; u < u1 - 4; u += 9 + rnd() * 16) { const pv = cv + (rnd() - 0.5) * Math.min(hw, 3), a = 0.7 + rnd() * 1.5, b = 0.5 + rnd() * 1.0, ph = rnd() * 6, ctr = Pq(u, pv, 0.03);
        for (let i = 0; i < 12; i++) { const t0 = i / 12 * 6.283, t1 = (i + 1) / 12 * 6.283, rr = (t) => 1 + 0.28 * Math.sin(t * 3 + ph) + 0.15 * Math.sin(t * 5 - ph); G.tri(AL.puddle, ctr, Pq(u + Math.cos(t1) * a * rr(t1), pv + Math.sin(t1) * b * rr(t1), 0.03), Pq(u + Math.cos(t0) * a * rr(t0), pv + Math.sin(t0) * b * rr(t0), 0.03), [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 0], [1, 0], [1, 1]); } }
      const [ax, az] = toW((u0 + u1) / 2, cv); W.pave(ax, az, rot, -(u1 - u0) / 2 - 1, (u1 - u0) / 2 + 1, -hw, hw);
      if (W.Net) W.Net.addPad([Pq(u0 - 1, cv - hw), Pq(u1 + 1, cv - hw), Pq(u1 + 1, cv + hw), Pq(u0 - 1, cv + hw)].map(p => [p[0], p[2]]), y + 0.015);
      CT.alleys.push({ x0: toW(u0, cv), x1: toW(u1, cv), w: hw * 2, u0, u1, cv, hw, y, toW, rot, G });
      // clutter along both edges (kept within 1.6 m of the wall so a car still fits down the middle)
      for (const sd of [-1, 1]) {
        const ev = cv + sd * (hw - 0.75);
        for (let u = u0 + 4 + rnd() * 6; u < u1 - 4; u += 7 + rnd() * 11) {
          const k = rnd(), [px, pz] = toW(u, ev);
          if (k < 0.34) { // dumpster with lid + wheels
            const dm = AL.dump[Math.floor(rnd() * 3)]; bG(px, pz).box(dm, px, y + 0.18, pz, 1.9, 1.15, 1.2, rot); bG(px, pz).box(AL.lid, px, y + 1.33, pz, 2.0, 0.08, 1.3, rot);
            (W.addSolid || (q => W.solids.push(q)))({ x: px, z: pz, c: Math.cos(rot), s: Math.sin(rot), x0: -0.95, x1: 0.95, z0: -0.6, z1: 0.6 });
          } else if (k < 0.5) { for (let i = 0; i < 1 + Math.floor(rnd() * 3); i++) G.box(AL.pallet, px + (rnd() - 0.5) * 0.2, y + 0.02 + i * 0.15, pz + (rnd() - 0.5) * 0.2, 1.2, 0.14, 1.0, rot + (rnd() - 0.5) * 0.2); }
          else if (k < 0.64) { for (let i = 0; i < 2 + Math.floor(rnd() * 4); i++) { const q = BX.rotp([(rnd() - 0.5) * 1.6, (rnd() - 0.5) * 0.7], rot, px, pz), sz = 0.35 + rnd() * 0.4; G.box(AL.box, q[0], y + 0.02 + (i > 2 ? sz : 0), q[1], sz * 1.3, sz, sz, rot + rnd()); } }
          else if (k < 0.8) { // back door with a concrete step and a caged lamp over it
            const [dx, dz] = toW(u, cv + sd * (hw + 0.02)); G.box(AL.door, dx, y, dz, 1.1, 2.3, 0.08, rot); const st = toW(u, cv + sd * (hw - 0.45)); G.box(m.concrete, st[0], y, st[1], 1.6, 0.18, 0.9, rot);
            const lp = toW(u, cv + sd * (hw - 0.25)); G.box(m.dark, lp[0], y + 2.9, lp[1], 0.3, 0.3, 0.3, rot); G.box(m.glow, lp[0], y + 2.75, lp[1], 0.24, 0.05, 0.24, rot, rnd() < 0.3 ? [0.5, 1.6, 1.0] : [2.4, 1.8, 1.1]);
            if (rnd() < 0.5) W.Roads.lamps.push([lp[0], y + 2.6, lp[1], y]);
          } else if (k < 0.9 && Z === 0) { // steel fire-escape stair zig-zagging up the back wall
            const [fx, fz] = toW(u, cv + sd * (hw - 0.55)), floors = 3 + Math.floor(rnd() * 4);
            for (let f = 1; f <= floors; f++) { bG(fx, fz).box(AL.steel, fx, y + f * 3.6, fz, 4.2, 0.08, 1.1, rot); const rl = toW(u, cv + sd * (hw - 1.08)); bG(fx, fz).box(AL.steel, rl[0], y + f * 3.6 + 0.5, rl[1], 4.2, 0.9, 0.04, rot);
              const fl = BX.rotp([f % 2 ? 1.2 : -1.2, 0], rot, fx, fz); bG(fx, fz).box(AL.steel, fl[0], y + (f - 1) * 3.6 + 1.8, fl[1], 0.7, 0.06, 3.4, rot + Math.PI / 2 + (f % 2 ? 0.75 : -0.75)); }
          } else { const q = toW(u, cv + sd * (hw - 0.4)); G.box(AL.barrier, q[0], y, q[1], 1.6, 0.9, 0.1, rot); }
          // graffiti on the back wall (alleyFinish drops any that would not be on a real wall)
          if (rnd() < 0.35) { const g = toW(u + 2, cv + sd * (hw + 0.06)), w = 2.2 + rnd() * 2.6; tag(g[0], y + 0.4 + w * 0.3, g[1], rot + (sd > 0 ? Math.PI : 0), w, w * 0.56); }
        }
      }
      // sagging wires overhead + a hanging bulb every ~30 m
      for (let u = u0 + 12; u < u1 - 6; u += 24 + rnd() * 12) { const a = Pq(u, cv - hw, 7 + rnd() * 3), b = Pq(u + (rnd() - 0.5) * 4, cv + hw, 7 + rnd() * 3), mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2, L2 = Math.hypot(b[0] - a[0], b[2] - a[2]);
        G.box(AL.wire, mx, (a[1] + b[1]) / 2 - 0.4, mz, 0.03, 0.03, L2, Math.atan2(b[0] - a[0], b[2] - a[2]));
        if (rnd() < 0.5) { G.box(m.glow, mx, (a[1] + b[1]) / 2 - 1.2, mz, 0.18, 0.22, 0.18, 0, [2.6, 1.9, 1.0]); W.Roads.lamps.push([mx, (a[1] + b[1]) / 2 - 1.4, mz, y]); } }
    }
    function parkingBlock(B) {
      const { u0, u1, v0, v1, cu, cv, H0, yT, y, bx, bz } = B, G = tileG(bx, bz);
      paveBlock(G, toW, u0, u1, v0, v1, yT + 0.2, m.concrete, 1.6);
      // the tower on the +v frontage
      const di = TOWERS[Math.floor(rnd() * TOWERS.length)], w = fw(di), d = fd(di), f = fp(di);
      let used = 0;
      if (w + 2 < u1 - u0 && d < H0 - 30) { const cxx = (f.x0 + f.x1) / 2, czz = (f.z0 + f.z1) / 2, uT = u0 + 2 + w / 2, [x, z] = toW(uT - cxx, v1 - 1 - d / 2 - czz); placeInst(di, x, y, z, facing(1)); used = d + 2;
        let uu = u0 + 4 + w; while (uu < u1 - 10) { const ww = Math.min(u1 - uu, 16 + rnd() * 18), dd = Math.min(20, d), [ix, iz] = toW(uu + ww / 2, v1 - dd / 2); infill(ix, y, iz, facing(1), ww - 0.4, dd, 4 + Math.floor(rnd() * 5), STY.mid, true); uu += ww; } }
      // surface lot on the rest: stalls back to back, aisles, lamp islands, booth, graffiti wall along the back
      const lv0 = v0 + 1, lv1 = v1 - Math.max(used, 22) - 3, ly = yT + 0.23, Pq = (u, v, yy) => { const ww = toW(u, v); return [ww[0], yy === undefined ? ly : yy, ww[1]]; };
      const rect = (mat, a0, a1, b0, b1, yy, tile) => { const A = Pq(a0, b0, yy), B2 = Pq(a1, b0, yy), C = Pq(a1, b1, yy), D3 = Pq(a0, b1, yy); G.quad(mat, A, B2, C, D3, [0, 1, 0], [A[0] / tile, A[2] / tile, C[0] / tile, C[2] / tile]); };
      rect(m.asphalt, u0 + 1, u1 - 1, lv0, lv1, ly, 6); if (W.Net) W.Net.addPad([Pq(u0 + 1, lv0), Pq(u1 - 1, lv0), Pq(u1 - 1, lv1), Pq(u0 + 1, lv1)].map(p => [p[0], p[2]]), ly);
      let v = lv0 + 0.5; const rows = [];
      while (v + 5.5 <= lv1) { rows.push(v); v += 5.5; if (rows.length % 2 === 1) v += 7; }
      for (const rv of rows) for (let u = u0 + 3; u <= u1 - 3; u += 2.7) rect(m.white, u - 0.06, u + 0.06, rv, rv + 5.3, ly + 0.02, 1);
      // wheel stops, stall cars (cityfill), a pay station, the odd faded accessible stall and oil stains
      for (const [ri, rv] of rows.entries()) for (let u = u0 + 3; u + 2.7 <= u1 - 3; u += 2.7) { const front = ri % 2 === 0, sv = front ? rv + 0.5 : rv + 4.8, ws = toW(u + 1.35, sv);
        G.box(m.concrete, ws[0], ly, ws[1], 1.8, 0.12, 0.22, -T.rot); const cc = toW(u + 1.35, rv + 2.65); (CT.stalls = CT.stalls || []).push([cc[0], ly, cc[1], -T.rot + Math.PI / 2 + (front ? Math.PI : 0)]);
        if (rnd() < 0.25) { const os = Pq(u + 1.35 + (rnd() - 0.5) * 0.6, rv + 2.65 + (rnd() - 0.5), ly + 0.025); G.box(AL.grime, os[0], ly + 0.02, os[2], 0.6 + rnd() * 0.6, 0.005, 0.5 + rnd() * 0.5, rnd() * 3); } }
      if (rows.length) { const ps = toW(u0 + 4, rows[0] - 1.2); G.box(m.dark, ps[0], ly, ps[1], 0.5, 1.5, 0.35, -T.rot); G.box(m.glow, ps[0], ly + 1.1, ps[1], 0.36, 0.2, 0.37, -T.rot, [0.4, 1.4, 2.2]); const sg = toW(u0 + 2, rows[0] - 1.2); G.cyl(m.dark, sg[0], ly, sg[1], 0.04, 2.4, 6); G.box(BX.solid('psign', 0x1f5fbf, 0.5), sg[0], ly + 2.0, sg[1], 0.6, 0.6, 0.03, -T.rot); }
      for (let k = 1; k < rows.length; k += 2) { const iv = rows[k] - 0.6; if (rows[k] - rows[k - 1] < 6) for (let u = u0 + 14; u < u1 - 10; u += 30) { const [lx, lz] = toW(u, rows[k]); G.box(m.curb, lx, ly, lz, 2.2, 0.17, 1.6, -T.rot); W.Veg.addStatic('maple', lx, ly + 0.17, lz, 0.6); const lp = toW(u + 1.5, rows[k]); G.cyl(m.dark, lp[0], ly, lp[1], 0.12, 8, 6); G.box(m.glow, lp[0], ly + 7.9, lp[1], 1.4, 0.15, 0.5, -T.rot, [1, 0.92, 0.75]); } }
      const bth = toW(u1 - 4, lv0 + 3); G.box(BX.solid('booth', 0xd8d2c4, 0.7), bth[0], ly, bth[1], 2.2, 2.6, 2.2, -T.rot); G.box(m.dark, bth[0], ly + 2.6, bth[1], 2.8, 0.2, 2.8, -T.rot);
      CT.lotSpot = CT.lotSpot && rnd() < 0.7 ? CT.lotSpot : [bx, yT, bz];
      const gw = toW(cu, lv1 + 1.5); concreteWall(G, gw[0], ly, gw[1], -T.rot + Math.PI, u1 - u0 - 6, 3.2, false);
      W.exclude(bx, bz, -T.rot, (u1 - u0) / 2, (v1 - v0) / 2);
    }
    const facing = (sideV) => { const [lu, lv] = lastUV; return -T.rot + (sideV > 0 ? Math.PI : 0) + Math.PI - warpTurn(lu, lv); };   // design +z -> toward that face's street (following its curve)
    W.mark && W.mark(CID + ':buildings-start');
    for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) {
      const n00 = node.get(key(i, j)), n11 = node.get(key(i + 1, j + 1)), n10 = node.get(key(i + 1, j)), n01 = node.get(key(i, j + 1));
      const cuB = iu(i) + BU / 2, cvB = jv(j) + BV / 2;
      if (!n00 || !n11 || !n10 || !n01 || !n00.arms['+u'] || !n00.arms['+v'] || !n11.arms['-u'] || !n11.arms['-v']) {
        // leftover land between the streets and the water: curvy cul-de-sac pockets + greenbelt (done after the grid)
        if (landAt(cuB, cvB, 12) || landAt(cuB - 25, cvB, 12) || landAt(cuB + 25, cvB, 12)) edgeCells.push({ i, j, n00, n10, n01, n11, cu: cuB, cv: cvB });
        continue;
      }
      const wU0 = META[n00.arms['+v'].k].total, wU1 = META[n11.arms['-v'].k].total, wV0 = META[n00.arms['+u'].k].total, wV1 = META[n11.arms['-u'].k].total;
      const u0 = iu(i) + wU0 + 0.5, u1 = iu(i + 1) - wU1 - 0.5, v0 = jv(j) + wV0 + 0.5, v1 = jv(j + 1) - wV1 - 0.5, cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
      const Z = zone(cu, cv), W0 = u1 - u0, H0 = v1 - v0, [bx, bz] = toW(cu, cv), yT = W.Terrain.height(bx, bz), y = yT + 0.22;
      CT.built.push({ u0, u1, v0, v1 });
      if (rnd() < (Z === 0 ? 0.03 : 0.025)) { parkBlock(toW, cu, cv, W0, H0, T, rnd, 1); parks.push([bx, bz]); continue; }
      if (MAIN && Z === 1 && H0 > 50 && rnd() < 0.2) { parkingBlock({ u0, u1, v0, v1, cu, cv, H0, W0, yT, y, bx, bz }); continue; }
      if (Z < 2) {
        // downtown / mid ring: continuous street walls on both faces, towers rising out of them
        paveBlock(tileG(bx, bz), toW, u0, u1, v0, v1, yT + 0.2, Z === 0 ? m.pavers : m.concrete, Z === 0 ? 2.56 : 1.6);
        // skyline: the tallest towers sit in the middle of downtown and heights step down on every side (like Manhattan)
        const kC = W.clamp(1 - dz(cu, cv) / dCore, 0, 1), kM = W.clamp(1 - (dz(cu, cv) - dCore) / (dMid - dCore), 0, 1);
        // skyline: about 10 landmark supertalls right in the centre, everything else a solid 50-130 m mass stepping down
        CT.superUse = CT.superUse || {}; const sup = MAIN && Z === 0 && kC > 0.38 && (CT.supers || 0) < 38 && rnd() < 0.68; if (sup) CT.supers = (CT.supers || 0) + 1;
        const target = !MAIN ? (Z === 0 ? 16 + 12 * kC : 12 + 6 * kM) : sup ? 190 + 290 * kC * (0.7 + 0.3 * rnd()) : Z === 0 ? 70 + 85 * Math.pow(kC, 1.1) : 40 + 48 * kM;
        // service alley down the middle of the block (needs ~7 m between the two street walls)
        const AW = 3.6, halfCap = sup ? 1e9 : H0 / 2 - AW - 0.6;
        const used = { 1: 0, '-1': 0 };
        for (const sideV of [1, -1]) {
          let uu = u0 + 0.5, towers = 0;
          while (uu < u1 - 8) {
            const room = u1 - uu, maxD = Math.min(H0 - used[-sideV] - 2, halfCap + 1), T1 = (sup && towers === 0) ? target : Math.min(target, sup ? 80 : 1e9) * (0.85 + rnd() * 0.25);
            const wantBig = MAIN && (sup ? towers < 1 : (Z === 0 ? towers < 3 : towers < 2) && rnd() < (Z === 0 ? 0.85 : 0.62));
            if (wantBig) {
              // a catalogue tower whose height suits this spot, otherwise a New York style set-back tower built to fit
              const lm = sup && towers === 0, fits = (di) => fw(di) + 2 <= room && fd(di) <= maxD - 1;
              // landmark spots get one of the showroom supertalls (least-used first so the skyline mixes all 10)
              let list = lm ? SUPERS.filter(fits).sort((a, b) => (CT.superUse[a] || 0) - (CT.superUse[b] || 0)).slice(0, 3) : [];
              if (lm && !list.length) list = TOWERS.filter(di => proto(di).top > 120 && fits(di));
              if (!lm) list = (Z === 0 ? TOWERS : MIDS).filter(di => { const t = proto(di).top; return t > T1 * 0.72 && t < T1 * 1.3 && fits(di); });
              if (list.length && (lm || rnd() < 0.3)) {
                const di = list[Math.floor(rnd() * list.length)], w = fw(di), d = fd(di), f = fp(di), vv = sideV > 0 ? v1 - 1 - d / 2 : v0 + 1 + d / 2;
                const cx = (f.x0 + f.x1) / 2, cz = (f.z0 + f.z1) / 2, [x, z] = toW(uu + 1 + w / 2 - (sideV > 0 ? cx : -cx), vv - (sideV > 0 ? cz : -cz));
                placeInst(di, x, y, z, facing(sideV)); if (lm) { CT.superUse[di] = (CT.superUse[di] || 0) + 1; if (MAIN && D[di].name === 'Cyber Monolith' && (!CT.tallest || CT.tallest.rank !== 2)) CT.tallest = { x, z, y: y + 100 * BX.FLOOR + 10.4, w: 36, d: 22, rot: facing(sideV), baseY: y, bw: w, bd: d, rank: 2 }; } used[sideV] = Math.max(used[sideV], d + 1); uu += w + 2; towers++; continue;
              }
              const w = Math.min(room - 1, 26 + rnd() * 16), d = Math.min(maxD - 1, 24 + rnd() * 14, H0 - 4);
              if (w >= 20 && d >= 18) { const vv = sideV > 0 ? v1 - d / 2 : v0 + d / 2, [x, z] = toW(uu + w / 2, vv); nycTower(x, y, z, facing(sideV), w, d, Math.min(T1, 145)); used[sideV] = Math.max(used[sideV], d); uu += w + 0.5; towers++; continue; }
            }
            // street wall: lower buildings filling the frontage, taller near the centre
            if (!MAIN && rnd() < 0.09 && room > 14) { const gw = 6 + rnd() * 8, [gx, gz] = toW(uu + gw / 2, sideV > 0 ? v1 - 6 : v0 + 6); W.Veg.addStatic(rnd() < 0.5 ? 'spruce' : 'maple', gx, W.Terrain.height(gx, gz), gz, 0.6 + rnd() * 0.4); uu += gw; continue; }   // a gap: little yard / garden
            if (!MAIN && Z === 0 && rnd() < 0.035 && room > 30 && !CT.tChurch) { CT.tChurch = 1; const [cx2, cz2] = toW(uu + 13, sideV > 0 ? v1 - 15 : v0 + 15); church(cx2, y, cz2, facing(sideV)); uu += 28; continue; }
            const w = Math.min(room, MAIN ? 16 + rnd() * 22 : 7 + rnd() * 20), d = Math.min(Z === 0 ? 24 : 19 + rnd() * 6, (H0 - used[-sideV]) - 2, H0 / 2 - 1, halfCap) - (!MAIN && rnd() < 0.3 ? rnd() * 4 : 0); if (d < 8) { uu += w; continue; }
            const floors = !MAIN ? (rnd() < 0.1 ? 6 + Math.floor(rnd() * 3) : 2 + Math.floor(rnd() * (Z === 0 ? 4 : 3))) : Z === 0 ? Math.round(8 + kC * 9 + rnd() * 5) : Math.max(7, Math.round(target / 3.4 * (0.5 + rnd() * 0.4))), vv = sideV > 0 ? v1 - d / 2 : v0 + d / 2, [x, z] = toW(uu + w / 2, vv);
            infill(x, y, z, facing(sideV), w - 0.4, d, floors, !MAIN ? STY.north : Z === 0 ? STY.core : STY.mid, true); used[sideV] = Math.max(used[sideV], d); uu += w;
          }
        }
        const gap0 = v0 + used[-1], gap1 = v1 - used[1]; if (gap1 - gap0 >= 5.5) alley(tileG(bx, bz), bldG, u0, u1, (gap0 + gap1) / 2, (gap1 - gap0) / 2 - 0.05, yT + 0.2, Z);
      } else {
        const medium = dz(cu, cv) < dLow;
        if (medium) {
          // MEDIUM DENSITY: condos + townhome rows on every frontage, shared green courtyard in the middle
          for (const sideV of [1, -1]) {
            let uu = u0 + 0.5;
            while (uu < u1 - 10) {
              const room = u1 - uu, r = rnd(), di = r < 0.38 ? CONDO : r < 0.68 ? byName('Modern Townhomes') : r < 0.86 ? byName('Row Townhouses') : byName('Montreal Triplex');
              // taller medium density: mostly 6-11 storey mid-rise apartments (shops at street level on some), a few condos between them
              if (rnd() < 0.78 && room > 20) { const w = Math.min(room - 0.5, 20 + rnd() * 18), dd = 15 + rnd() * 4, retail = rnd() < 0.35, [x, z] = toW(uu + w / 2, sideV > 0 ? v1 - dd / 2 - 1 : v0 + dd / 2 + 1);
                infill(x, y, z, facing(sideV), w - 0.6, dd, MAIN ? 6 + Math.floor(rnd() * 6) : 2 + Math.floor(rnd() * 3), !MAIN ? STY.north : retail ? STY.mid : STY.low.concat(STY.mid), retail); uu += w;
                const bt = toW(uu - 2, sideV > 0 ? v1 + 0.6 : v0 - 0.6); W.Veg.addStatic(rnd() < 0.6 ? 'maple' : 'oak', bt[0], yT, bt[1], 0.6 + rnd() * 0.2); continue; }
              if (D[di].lot <= room) { const [x, z] = toW(uu + D[di].lot / 2, sideV > 0 ? v1 - 12.5 : v0 + 12.5); placeInst(di, x, y - 0.25, z, facing(sideV)); uu += D[di].lot;
                const bt = toW(uu - 3, sideV > 0 ? v1 + 0.6 : v0 - 0.6); W.Veg.addStatic(rnd() < 0.6 ? 'maple' : 'oak', bt[0], yT, bt[1], 0.6 + rnd() * 0.2); }
              else if (room > 18) { const w = room - 1, [x, z] = toW(uu + w / 2, sideV > 0 ? v1 - 9 : v0 + 9); infill(x, y, z, facing(sideV), w, 14, 3, STY.low, false); uu += w; }
              else uu += room;
            }
          }
          W.lawns.push({ x: bx, z: bz, c: Math.cos(-T.rot), s: Math.sin(-T.rot), x0: -W0 / 2, x1: W0 / 2, z0: -H0 / 2, z1: H0 / 2 });
          // courtyard: cross paths, playground, benches, trees
          const G = tileG(bx, bz), py = yT + 0.04, Pq = (u, v) => { const w = toW(u, v); return [w[0], py, w[1]]; }, path = m.concrete;
          G.quad(path, Pq(u0 + 4, cv - 1.2), Pq(u1 - 4, cv - 1.2), Pq(u1 - 4, cv + 1.2), Pq(u0 + 4, cv + 1.2), [0, 1, 0], [0, 0, (u1 - u0) / 1.6, 1.5]);
          const pc = toW(cu, cv), play = [BX.solid('play_r', 0xd0442c, 0.6), BX.solid('play_y', 0xe2b33a, 0.6), BX.solid('play_b', 0x2f6fb5, 0.6)], sand = BX.solid('sandbox', 0xd8c59a, 1);
          G.box(sand, pc[0], yT, pc[1], 9, 0.12, 7, -T.rot); G.box(play[0], pc[0] - 1.5, yT, pc[1], 2.4, 2.2, 2.4, -T.rot); G.box(play[1], pc[0] - 1.5, yT + 2.2, pc[1], 2.8, 0.2, 2.8, -T.rot);
          const sl = BX.rotp([1.6, 0], -T.rot, pc[0], pc[1]); G.box(play[2], sl[0], yT + 0.9, sl[1], 3.2, 0.12, 0.8, -T.rot); for (const sx of [-3.5, 3.5]) { const sw = BX.rotp([sx, -2.6], -T.rot, pc[0], pc[1]); G.box(M2().dark, sw[0], yT, sw[1], 0.1, 2.4, 0.1, -T.rot); }
          for (let k = 0; k < 6; k++) { const tp = toW(u0 + 8 + rnd() * (W0 - 16), cv + (rnd() < 0.5 ? -1 : 1) * (4 + rnd() * 6)); W.Veg.addStatic(['maple', 'birch', 'oak', 'cypress'][Math.floor(rnd() * 4)], tp[0], yT, tp[1], 0.6 + rnd() * 0.3); }
          continue;
        }
        // LOW DENSITY: detached family homes + duplexes on narrow lots, laneway behind
        for (const sideV of [1, -1]) {
          let uu = u0 + 0.5;
          while (uu < u1 - 10) {
            const room = u1 - uu, r = rnd(), di = r < 0.8 ? HOMES[Math.floor(rnd() * HOMES.length)] : byName('Craftsman Duplex');
            if (D[di].lot <= room) {
              const [x, z] = toW(uu + D[di].lot / 2, sideV > 0 ? v1 - 12.5 : v0 + 12.5); placeInst(di, x, y - 0.25, z, facing(sideV)); uu += D[di].lot;
              const fw0 = toW(uu - D[di].lot / 2, sideV > 0 ? v1 + 0.6 : v0 - 0.6); if (rnd() < 0.6) W.Veg.addStatic(rnd() < 0.6 ? 'maple' : 'oak', fw0[0], yT, fw0[1], 0.6 + rnd() * 0.25);
            } else uu += 4;
          }
        }
        for (const sd of [-1, 1]) W.lawns.push({ x: bx, z: bz, c: Math.cos(-T.rot), s: Math.sin(-T.rot), x0: -W0 / 2, x1: W0 / 2, z0: sd < 0 ? -H0 / 2 : 3, z1: sd < 0 ? -3 : H0 / 2 });
        // laneway: asphalt, wooden hydro poles + wires, garbage / recycling carts, rear garages
        const G = tileG(bx, bz), yy = yT - 0.03, P2 = (u, v, h) => { const w = toW(u, v); return [w[0], yy + (h || 0), w[1]]; };
        G.quad(m.asphalt, P2(u0, cv - 2.5), P2(u1, cv - 2.5), P2(u1, cv + 2.5), P2(u0, cv + 2.5), [0, 1, 0], [0, 0, (u1 - u0) / 6, 0.83]);
        const garM = BX.solid('garage', 0xd6d0c2, 0.85), doorM = BX.solid('gdoor', 0xe9e6df, 0.6);
        const pole = BX.solid('hpole', 0x5a4632, 0.95), wire = BX.solid('wire', 0x111111, 0.6), cart = [BX.solid('cartg', 0x2e6b35, 0.6), BX.solid('cartb', 0x2453a6, 0.6), BX.solid('cartk', 0x222222, 0.6)];
        let prev = null;
        for (let uu = u0 + 4; uu < u1; uu += 32) { const p = P2(uu, cv + 3.1); G.cyl(pole, p[0], p[1], p[2], 0.14, 10.5, 6); G.box(pole, p[0], p[1] + 9.6, p[2], 1.8, 0.14, 0.14, -T.rot + Math.PI / 2);
          if (prev) for (const h of [9.7, 10.2]) { const mx = (p[0] + prev[0]) / 2, mz = (p[2] + prev[2]) / 2, L = Math.hypot(p[0] - prev[0], p[2] - prev[2]); G.box(wire, mx, p[1] + h - 0.35, mz, L, 0.03, 0.03, -T.rot); }
          prev = p; }
        for (let uu = u0 + 6; uu < u1 - 4; uu += 11 + rnd() * 8) for (const sd of [-1, 1]) { if (rnd() < 0.35) continue; for (let k = 0; k < 2; k++) { const p = P2(uu + k * 0.8, cv + sd * 3.2); G.box(cart[Math.floor(rnd() * 3)], p[0], p[1], p[2], 0.6, 1.05, 0.7, -T.rot); } }
        if (rnd() < 0.45) { const sd = rnd() < 0.5 ? -1 : 1, L = 10 + rnd() * 8, [wx, wz] = toW(u0 + 2 + L / 2, cv + sd * 3.4); concreteWall(G, wx, yT, wz, -T.rot + (sd > 0 ? Math.PI : 0), L, 2.4, false); }
        for (let uu = u0 + 3; uu < u1 - 9; uu += 16 + rnd() * 10) for (const sd of [-1, 1]) { if (rnd() < 0.45) continue; const [gx, gz] = toW(uu + 3.5, cv + sd * 7.2), gG = bldG(gx, gz), rr = facing(-sd); gG.box(garM, gx, yT, gz, 6.5, 2.7, 6, rr); const df = BX.rotp([0, 3.02], rr, gx, gz); gG.box(doorM, df[0], yT, df[1], 5, 2.2, 0.05, rr); gG.box(roof, gx, yT + 2.7, gz, 7, 0.25, 6.6, rr); (W.addSolid || (s => W.solids.push(s)))({ x: gx, z: gz, c: Math.cos(rr), s: Math.sin(rr), x0: -3.3, x1: 3.3, z0: -3, z1: 3 }); }
      }
    }
    W.mark && W.mark(CID + ':highway-start');
    if (MAIN && CT.hwyNode) try { buildHighway(scene, CT.hwyNode, toW, T, tileG, m, rnd); } catch (e) { console.warn('highway', e); }
    W.mark('t:hwy'); if (MAIN) gates();
    W.mark('t:gates'); if (MAIN) seawall(scene, T, tileG, m, rnd);
    W.mark('t:seawall'); if (MAIN && W.Places) W.Places.beforeSuburbs({ T, toW, node, edges, META, tileG, bldG, m, rnd, placeInst, byName, tag });
    W.mark('t:places1'); culdesacs(edgeCells, { tag, T, toW, fromW, node, META, SPECS, landAt, inCity, tileG, bldG, m, rnd, BU, BV, iu, jv, HOMES, D, byName, placeInst, parks });
    W.mark('t:culdesacs'); for (const g of tiles.values()) { g.flat = true; g.build(scene, false); }
    for (const g of btiles.values()) g.build(scene, true);
    if (!MAIN) { let pines = 0; for (let k = 0; k < 9000 && pines < 1400; k++) { const qx = T.bb[0] + rnd() * (T.bb[1] - T.bb[0]), qz = T.bb[2] + rnd() * (T.bb[3] - T.bb[2]); if (!inCity(qx, qz) || W.Terrain.height(qx, qz) < 1.5 || W.roadAt(qx, qz) || W.blockedHard(qx, qz)) continue; let hit = false; for (const so of W.solidIx.at(qx, qz)) { const dx = qx - so.x, dq = qz - so.z, lx = dx * so.c - dq * so.s, lz = dx * so.s + dq * so.c; if (lx > so.x0 - 2 && lx < so.x1 + 2 && lz > so.z0 - 2 && lz < so.z1 + 2) { hit = true; break; } } if (hit) continue; W.Veg.addStatic(rnd() < 0.55 ? 'spruce' : 'pine', qx, W.Terrain.height(qx, qz) - 0.1, qz, 0.8 + rnd() * 0.6); pines++; } CT.tuskiPines = pines;
      keepTags.push(...tags); const prevB = W.builtCity; CT.builtCityTuski = (x, z) => inCity(x, z); CT.spots = {}; for (const n of node.values()) if (!n.through && Object.keys(n.arms).length === 4 && (!CT.spots.core || rnd() < 0.1)) CT.spots.core = [n.x, n.y, n.z]; CT.tuski = { nodes: node.size, edges: edges.length }; return; }
    tags.push(...keepTags);
    W.mark('t:geobuild+pines'); buildPools(scene); W.mark('t:pools');
    if (W.Places) try { W.Places.afterSuburbs({ T, toW, rnd, tag, m }); } catch (e) { console.warn('places', e); }
    W.mark('t:places2'); buildAds(scene, new Set(TOWERS.concat(SUPERS)), rnd);
    W.mark('ads:rest'); try { alleyFinish(scene, tags, m, rnd); } catch (e) { console.warn('alleyFinish', e); }
    W.mark('t:ads+alley'); buildGraffiti(scene, tags); W.mark('t:rest');
    W.builtCity = (x, z) => inCity(x, z) || (CT.builtCityTuski && CT.builtCityTuski(x, z));
    CT.spots = {}; for (const n of node.values()) { const zn = ['core', 'mid', 'outer'][zone(n.u, n.v)]; if (!n.through && Object.keys(n.arms).length === 4 && (!CT.spots[zn] || rnd() < 0.15)) CT.spots[zn] = [n.x, n.y, n.z]; }
    CT.tanop = { x: T.x, z: T.z, nodes: node.size, edges: edges.length, buildings: [...protos.values()].reduce((a, p) => a + p.inst.length, 0), infill: nInfill, parks: parks.length, culdesacs: CT.culdesacs, culHomes: CT.culdesacHomes, boards: CT.boards, gates: (CT.gates || []).length, nyc: CT.nyc || 0, stadium: !!(W.Places && W.Places.stadium), stashes: W.Places ? W.Places.garages.length : 0, spots: W.Places && W.Places.spots ? W.Places.spots.length : 0, graffiti: CT.graffiti, skate: CT.skateparks, seawall: CT.seawallLen | 0 };
  }

  function seawall(scene, T, tileG, m, rnd) {
    const S = 10, LV = 4.2, BX = W.Buildings._;
    let x0 = T.bb[0] - 100, x1 = T.bb[1] + 100, z0 = T.bb[2] - 100, z1 = T.bb[3] + 100;
    const nx = Math.ceil((x1 - x0) / S), nz = Math.ceil((z1 - z0) / S), H = new Float32Array((nx + 1) * (nz + 1));
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) H[j * (nx + 1) + i] = W.Terrain.height(x0 + i * S, z0 + j * S) - LV;
    // marching squares -> segments -> chained polylines
    const segs = [], pt = (i, j, i2, j2) => { const a = H[j * (nx + 1) + i], b = H[j2 * (nx + 1) + i2], t = a / (a - b); return [x0 + (i + (i2 - i) * t) * S, z0 + (j + (j2 - j) * t) * S]; };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = H[j * (nx + 1) + i] > 0, b = H[j * (nx + 1) + i + 1] > 0, cc = H[(j + 1) * (nx + 1) + i + 1] > 0, d = H[(j + 1) * (nx + 1) + i] > 0, E = [];
      if (a !== b) E.push(pt(i, j, i + 1, j)); if (b !== cc) E.push(pt(i + 1, j, i + 1, j + 1)); if (cc !== d) E.push(pt(i + 1, j + 1, i, j + 1)); if (d !== a) E.push(pt(i, j + 1, i, j));
      if (E.length === 2) segs.push(E); else if (E.length === 4) { segs.push([E[0], E[1]]); segs.push([E[2], E[3]]); }
    }
    const k = (p) => Math.round(p[0] * 4) + ',' + Math.round(p[1] * 4), adj = new Map();
    segs.forEach((sg, i) => { for (const p of sg) { const kk = k(p); if (!adj.has(kk)) adj.set(kk, []); adj.get(kk).push(i); } });
    const used = new Uint8Array(segs.length), lines = [];
    for (let s0 = 0; s0 < segs.length; s0++) {
      if (used[s0]) continue; used[s0] = 1; const line = [segs[s0][0], segs[s0][1]];
      for (const dir of [1, 0]) { for (;;) { const end = dir ? line[line.length - 1] : line[0], nb = (adj.get(k(end)) || []).find(i => !used[i]); if (nb === undefined) break; used[nb] = 1; const sg = segs[nb], nxt = k(sg[0]) === k(end) ? sg[1] : sg[0]; if (dir) line.push(nxt); else line.unshift(nxt); } }
      lines.push(line);
    }
    // keep the parts inside the city, simplify, orient so the water is on the left (negative lateral)
    // dyke trail: raised grassy berm, gravel path on top, rip-rap rock down to the water
    const spec = [{ t: 'walk', w: 4.6, style: 'pavers' }, { t: 'grass', w: 3.2 }];
    const wallM = BX.solid('seawallface', 0x8f8b84, 0.95, 0), bermM = W.Roads.MAT().grass, bench = BX.solid('bench', 0x7a5a3c, 0.8), post = BX.solid('dykepost', 0x3a3e44, 0.5, 0.6);
    let total = 0;
    for (const line of lines) {
      let run = [];
      const flush = () => {
        if (run.length < 2) { run = []; return; }
        const simp = [run[0]]; for (const p of run) { const q = simp[simp.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) >= 18) simp.push(p); }
        const last = run[run.length - 1], q = simp[simp.length - 1]; if (Math.hypot(last[0] - q[0], last[1] - q[1]) > 4) simp.push(last);
        let L = 0; for (let i = 1; i < simp.length; i++) L += Math.hypot(simp[i][0] - simp[i - 1][0], simp[i][1] - simp[i - 1][1]);
        if (L > 120) {
          // water side test: offset left of the first segment should be lower
          const a = simp[0], b = simp[1], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz), rx = -tz / l, rz = tx / l;
          const lowL = W.Terrain.height(a[0] - rx * 15, a[1] - rz * 15), lowR = W.Terrain.height(a[0] + rx * 15, a[1] + rz * 15);
          if (lowL > lowR) simp.reverse();
          // shift the path 7 m inland so the railing sits right on the edge
          const P2 = simp.map((p, i) => { const pa = simp[Math.max(0, i - 1)], pb = simp[Math.min(simp.length - 1, i + 1)], dx = pb[0] - pa[0], dq = pb[1] - pa[1], ll = Math.hypot(dx, dq) || 1; return [p[0] + (-dq / ll) * 7, p[1] + (dx / ll) * 7]; });
          // one long south-facing stretch with open land behind it becomes the beach (no dyke there)
          let b0 = -1, b1 = -1;
          if (!CT.beach) { const good = P2.map((p, i) => { const pa = P2[Math.max(0, i - 1)], pb = P2[Math.min(P2.length - 1, i + 1)], dx = pb[0] - pa[0], dq = pb[1] - pa[1], ll = Math.hypot(dx, dq) || 1, rx = -dq / ll, rz = dx / ll; if (-rz < 0.05) return false;
              for (const o of [20, 45, 68]) { const x = p[0] + rx * o, z = p[1] + rz * o; if (W.Terrain.height(x, z) < 2.4 || W.roadAt(x, z) || inBuilt(T, x, z)) return false; } return true; });
            let s = -1; for (let i = 0; i <= good.length; i++) { if (i < good.length && good[i]) { if (s < 0) s = i; } else if (s >= 0) { if (i - s > b1 - b0) { b0 = s; b1 = i; } s = -1; } }
            if (b1 - b0 >= 16) { b0 += 1; b1 -= 1; CT.beach = buildBeach(P2.slice(b0, b1), tileG, m, rnd, T); } else { b0 = b1 = -1; } }
          const runs = b0 >= 0 ? [P2.slice(0, b0 + 1), P2.slice(b1 - 1)] : [P2];
          for (const P3 of runs) for (let i = 0; i < P3.length - 1; i += 24) {
            const part = P3.slice(i, i + 25); if (part.length < 2) break;
            const mid = part[Math.floor(part.length / 2)]; if (!CT.wallSpot || rnd() < 0.05) CT.wallSpot = [mid[0], W.Terrain.height(mid[0], mid[1]), mid[1]]; const G = tileG(mid[0], mid[1]);
            // seawall promenade AT GROUND LEVEL: paver path + grass verge, concrete sea wall + railing on the water side
            const r = W.Roads.build(G, part, spec, { noExclude: false, step: 3, trees: false, lights: false, profile: W.Roads.smoothProfile(part, 3.5, 0.05, 4) }); for (const p of r.P) CT.claim(p.x, p.z, 11);
            const eL = r.els[0].l0, eR = r.els[r.els.length - 1].l1, rail = BX.solid('promrail', 0x4a5058, 0.35, 0.8), cap = BX.solid('wallcap', 0xbab5ac, 0.8), bin = BX.solid('bin', 0x2f4a3a, 0.6, 0.3);
            for (let t = 0; t < r.P.length - 1; t++) { const p = r.P[t], q = r.P[t + 1];
              // sea wall face: from the path edge straight down to below the waterline, with a cap stone on top
              const A = [p.x + p.rx * eL, p.y + 0.17, p.z + p.rz * eL], B = [q.x + q.rx * eL, q.y + 0.17, q.z + q.rz * eL], fa = [A[0], Math.min(-1.5, W.Terrain.height(A[0], A[2]) - 0.5), A[2]], fb = [B[0], Math.min(-1.5, W.Terrain.height(B[0], B[2]) - 0.5), B[2]];
              G.quad(wallM, B, A, fa, fb, [-p.rx, 0, -p.rz], [p.s / 3, 0, q.s / 3, 1]);
              G.quad(cap, [p.x + p.rx * (eL - 0.35), p.y + 0.32, p.z + p.rz * (eL - 0.35)], [q.x + q.rx * (eL - 0.35), q.y + 0.32, q.z + q.rz * (eL - 0.35)], [q.x + q.rx * (eL + 0.25), q.y + 0.32, q.z + q.rz * (eL + 0.25)], [p.x + p.rx * (eL + 0.25), p.y + 0.32, p.z + p.rz * (eL + 0.25)], [0, 1, 0], [0, 0, 1, 1]);
              // railing: top rail + mid rail
              (CT.railQ || (CT.railQ = [])).push([p, q, eL, rail, r.net]);
            }
            // the railing stops people walking off the wall
            // (railing + its solids are built later by CT.finishRails, once every bridge exists, so it opens where a road leaves the shore)
            // rocks along the waterline
            for (let t = 0; t < r.P.length; t += 4) { const p = r.P[t]; if (rnd() < 0.6) { const l = eL - 2 - rnd() * 4, x = p.x + p.rx * l, z = p.z + p.rz * l; W.Veg.addStatic('rock', x, Math.max(-0.6, W.Terrain.height(x, z) - 0.3), z, 0.35 + rnd() * 0.4); } }
            // street furniture on the verge: benches facing the water (sittable), lamps, bins, trees
            for (let t = 6; t < r.P.length - 2; t += 3) { const p = r.P[t], k = (t / 3) % 13, y = p.y + 0.17, rot = Math.atan2(-p.tz, p.tx);
              if (k === 0 || k === 6) { const l = eR - 1.4, x = p.x + p.rx * l, z = p.z + p.rz * l;
                G.box(bench, x, y + 0.42, z, 1.9, 0.07, 0.48, rot); const bk = [x + p.rx * 0.27, z + p.rz * 0.27]; G.box(bench, bk[0], y + 0.5, bk[1], 1.9, 0.5, 0.06, rot);
                for (const sd of [-0.8, 0.8]) G.box(post, x + p.tx * sd, y, z + p.tz * sd, 0.07, 0.45, 0.5, rot);
                (CT.benches = CT.benches || []).push({ x: x - p.rx * 0.1, z: z - p.rz * 0.1, y: y + 0.5, yaw: Math.atan2(p.rx, p.rz) }); }
              else if (k === 3 || k === 9) { const l = eR - 0.4, x = p.x + p.rx * l, z = p.z + p.rz * l; W.Roads.lamp(G, x, y, z, -p.rx, -p.rz, 4.6); }
              else if (k === 4) { const l = eR - 0.5, x = p.x + p.rx * l, z = p.z + p.rz * l; G.cyl(bin, x, y, z, 0.28, 0.9, 10); G.cyl(post, x, y + 0.9, z, 0.3, 0.06, 10); }
              else if (k === 11) { const l = eR + 2.5, x = p.x + p.rx * l, z = p.z + p.rz * l; if (W.Terrain.height(x, z) > 1) W.Veg.addStatic(rnd() < 0.5 ? 'maple' : 'spruce', x, W.Terrain.height(x, z), z, 0.8 + rnd() * 0.3); } }
          }
          total += L;
        }
        run = [];
      };
      for (const p of line) { if (W.polyDist(T.poly, p[0], p[1]) < 140) run.push(p); else flush(); }
      flush();
    }
    CT.seawallLen = total;
    CT.wallSpot = CT.wallSpot || null;
  }

  // ---------------- curvy cul-de-sac pockets + greenbelts on the land the grid can't reach ----------------
  const solidNear = (x, z) => { for (const so of W.solidIx.at(x, z)) { if (so.dead) continue; const dx = x - so.x, dq = z - so.z, lx = dx * so.c - dq * so.s, lz = dx * so.s + dq * so.c; if (lx > so.x0 - 1.5 && lx < so.x1 + 1.5 && lz > so.z0 - 1.5 && lz < so.z1 + 1.5) return true; } return false; };
  function culdesacs(cells, X) {
    const trailProf = (pts) => { const base = W.Roads.smoothProfile(pts, 1.5, 0.02); return (sv, p) => { const b = base(sv, p); if (!W.Net) return b; let best = null;
      for (const [ox, oz, dd] of [[0, 0, 0], [3, 0, 3], [-3, 0, 3], [0, 3, 3], [0, -3, 3], [6, 0, 6], [-6, 0, 6], [0, 6, 6], [0, -6, 6]]) { const h = W.Net.hitsAt(p.x + ox, p.z + oz).find(t => t.road && t.road.road > 2 && Math.abs(t.h - b) < 4); if (h && (!best || dd < best.dd)) best = { h: h.h, dd }; }
      return best ? W.lerp(best.h + 0.03, b, W.smooth(0, 7, best.dd)) : b; }; };

    const { T, toW, node, META, landAt, inCity, tileG, m, rnd, D, placeInst } = X, BX = W.Buildings._, c = T.c, s = T.s;
    const ok = CT.ok, claim = CT.claim;
    const free = (x, z, sea) => !(W.blockedHard && W.blockedHard(x, z)) && inCity(x, z) && W.Terrain.height(x, z) > 2.6 && W.coastDist(x, z) > sea && !W.roadAt(x, z) && !inBlock(x, z) && ok(x, z);
    const inBlock = (x, z) => { const [u, v] = X.fromW ? X.fromW(x, z) : [(x - T.x) * c + (z - T.z) * s, -(x - T.x) * s + (z - T.z) * c]; for (const b of W.City.built) if (u > b.u0 - 2 && u < b.u1 + 2 && v > b.v0 - 2 && v < b.v1 + 2) return true; return false; };
    const spec = [{ t: 'walk', w: 1.6 }, { t: 'grass', w: 1.6 }, { t: 'curb' }, { t: 'lane', d: -1 }, { t: 'lane', d: 1 }, { t: 'curb' }, { t: 'grass', w: 1.6 }, { t: 'walk', w: 1.6 }];
    const HALF = 3.5 + 0.25, TOT = HALF + 3.2, BULB = 12.5, HOMES = ['Two-Storey Family Home', 'West Coast Modern', 'Vancouver Special', 'Prairie Bungalow', 'Craftsman Duplex'].map(X.byName);
    let made = 0, homes = 0;
    for (const cell of cells) {
      const { i, j, n00, n10, n01, n11 } = cell, sides = [];
      if (n00 && n10 && n00.arms['+u']) sides.push({ a: n00, b: n10, e: n00.arms['+u'], du: 0, dv: 1 });
      if (n01 && n11 && n01.arms['+u']) sides.push({ a: n01, b: n11, e: n01.arms['+u'], du: 0, dv: -1 });
      if (n00 && n01 && n00.arms['+v']) sides.push({ a: n00, b: n01, e: n00.arms['+v'], du: 1, dv: 0 });
      if (n10 && n11 && n10.arms['+v']) sides.push({ a: n10, b: n11, e: n10.arms['+v'], du: -1, dv: 0 });
      let best = null;
      for (const sd of sides) {
        const mu = (sd.a.u + sd.b.u) / 2, mv = (sd.a.v + sd.b.v) / 2, off = META[sd.e.k].total + 0.5;
        // march inward along a gently curving heading while there is free land
        let hu = sd.du, hv = sd.dv, u = mu + hu * off, v = mv + hv * off; const pts = [[u, v]], bend = (rnd() - 0.5) * 0.05;
        for (let k = 0; k < 22; k++) {
          const ang = Math.atan2(hv, hu) + bend + Math.sin(k * 0.55 + i) * 0.09, nu = u + Math.cos(ang) * 9, nv = v + Math.sin(ang) * 9, [x, z] = toW(nu, nv);
          let good = free(x, z, 32); for (const l of [-TOT, TOT]) { const [lx, lz] = toW(nu - Math.sin(ang) * l, nv + Math.cos(ang) * l); good = good && free(lx, lz, 24); }
          if (!good) break; hu = Math.cos(ang); hv = Math.sin(ang); u = nu; v = nv; pts.push([u, v]);
        }
        const len = (pts.length - 1) * 9; if (len >= 45 && (!best || len > best.len)) best = { sd, pts, len };
      }
      if (best) {
        const { sd, pts } = best; let y0 = (sd.a.y + sd.b.y) / 2; const wpts = pts.map(p => toW(p[0], p[1]));
        // bulb must fit too
        const [ex, ez] = wpts[wpts.length - 1]; let fits = true; for (let a = 0; a < 6.28; a += 0.8) fits = fits && free(ex + Math.cos(a) * (BULB + 3), ez + Math.sin(a) * (BULB + 3), 20);
        if (!fits && wpts.length > 6) wpts.splice(-2);
        // the turning circle must never overlap another street (it would sit at a different height = a wall)
        const bulbHits = () => { const [bx, bz] = wpts[wpts.length - 1], tx = bx - wpts[wpts.length - 2][0], tz = bz - wpts[wpts.length - 2][1], tl = Math.hypot(tx, tz) || 1, cx0 = bx + tx / tl * 12.2, cz0 = bz + tz / tl * 12.2; for (let a = 0; a < 6.28; a += 0.4) for (const R of [0, 8, BULB + 3]) if (W.Net.hitsAt(cx0 + Math.cos(a) * R, cz0 + Math.sin(a) * R).some(h => h.road && h.road.road > 2)) return true; return false; };
        while (wpts.length > 5 && bulbHits()) wpts.splice(-1);
        if (bulbHits()) continue;
        const G = tileG(wpts[Math.floor(wpts.length / 2)][0], wpts[Math.floor(wpts.length / 2)][1]);
        const ctrl = [toW(pts[0][0] - sd.du * (META[sd.e.k].total - META[sd.e.k].half + 0.5), pts[0][1] - sd.dv * (META[sd.e.k].total - META[sd.e.k].half + 0.5))].concat(wpts);
        { const hh = W.Net.hitsAt(ctrl[0][0], ctrl[0][1]).filter(h => Math.abs(h.h - y0) < 3); if (hh.length) y0 = Math.max(...hh.map(h => h.h)); }   // exact street height where it joins
        const r = W.Roads.build(G, ctrl, spec, { hard: true, startY: y0, step: 3, lights: true, trees: true });
        for (const p of r.P) claim(p.x, p.z, TOT + 2);
        // driveway let-down where it meets the street (covers the street's curb + sidewalk)
        const p0 = r.P[0], p1 = r.P[Math.min(4, r.P.length - 1)], ln = META[sd.e.k].total - META[sd.e.k].half + 1.2;
        { const A = [p0.x - p0.rx * HALF, y0 + 0.19, p0.z - p0.rz * HALF], B = [p0.x + p0.rx * HALF, y0 + 0.19, p0.z + p0.rz * HALF], C2 = [B[0] + p0.tx * ln, y0 + 0.19, B[2] + p0.tz * ln], D2 = [A[0] + p0.tx * ln, y0 + 0.19, A[2] + p0.tz * ln]; G.quad(m.asphalt, A, B, C2, D2, [0, 1, 0], [0, 0, 1.2, ln / 6]); }
        // bulb: asphalt disc, curb ring, sidewalk ring, planted island
        const E = r.P[r.P.length - 1], cx = E.x + E.tx * 12.2, cz = E.z + E.tz * 12.2, by = E.y, N = 40, back = Math.atan2(-E.tz, -E.tx);
        for (let k = 0; k < N; k++) { const a0 = k / N * 6.283, a1 = (k + 1) / N * 6.283, ring = (R, a) => [cx + Math.cos(a) * R, cz + Math.sin(a) * R];
          const tri = (mat, R0, R1, yA, yB, tile) => { const A = ring(R0, a0), B = ring(R0, a1), C3 = ring(R1, a1), D3 = ring(R1, a0); const V = [[A[0], by + yA, A[1]], [D3[0], by + yB, D3[1]], [C3[0], by + yB, C3[1]], [B[0], by + yA, B[1]]], U = V.map(v => [v[0] / tile, v[2] / tile]), N0 = [0, 1, 0]; G.tri(mat, V[0], V[1], V[2], N0, N0, N0, U[0], U[1], U[2]); G.tri(mat, V[0], V[2], V[3], N0, N0, N0, U[0], U[2], U[3]); };
          let da = Math.abs(((a0 + a1) / 2 - back + 9.42478) % 6.28318 - 3.14159); const gap = da < 0.36;
          tri(m.asphalt, 3.2, BULB + (gap ? 0.6 : 0), 0, 0, 6); tri(m.grass, 0, 3, 0.2, 0.2, 3); tri(m.curb, 3, 3.2, 0.2, 0.2, 1);
          if (gap) continue;
          tri(m.curb, BULB, BULB + 0.25, 0.17, 0.17, 1); tri(m.concrete, BULB + 0.25, BULB + 2.2, 0.17, 0.17, 1.6);
          const o0 = ring(BULB, a0), o1 = ring(BULB, a1); G.quad(m.curb, [o0[0], by - 0.05, o0[1]], [o1[0], by - 0.05, o1[1]], [o1[0], by + 0.17, o1[1]], [o0[0], by + 0.17, o0[1]], [0, 1, 0], [0, 0, 1, 1]); }
        if (!W.City.culSpot || rnd() < 0.2) W.City.culSpot = [cx, by, cz]; W.Veg.addStatic('maple', cx, by + 0.2, cz, 0.85); W.exclude(cx, cz, 0, BULB + 2.4, BULB + 2.4, true); if (W.Net) { const ring = []; for (let a = 0; a < 6.283; a += 0.3) ring.push([cx + Math.cos(a) * (BULB + 2.2), cz + Math.sin(a) * (BULB + 2.2)]); W.Net.addPad(ring, by); } claim(cx, cz, BULB + 4);
        // houses down both sides, facing the street, then fanned around the bulb
        const pick = () => HOMES[Math.floor(rnd() * HOMES.length)], small = X.byName('Prairie Bungalow');
        const tryHouse = (hx0, hz0, rot, toRoad) => {
          // try a few designs and setbacks until one sits cleanly on its lot
          for (const di of [pick(), pick(), small]) for (const pull of [0, 2.5]) {
            const hx = hx0 + toRoad[0] * pull, hz = hz0 + toRoad[1] * pull, sol = W.City._protos.has(di) ? W.City._protos.get(di).solid : null, lot = D[di].lot, cs = Math.cos(rot), sn = Math.sin(rot), L = (lx, lz) => [hx + lx * cs + lz * sn, hz - lx * sn + lz * cs];
            const s0 = sol || { x0: -8, x1: 8, z0: -6, z1: 6 }, pts = [[0, 0], [s0.x0, s0.z0], [s0.x1, s0.z0], [s0.x0, s0.z1], [s0.x1, s0.z1], [-lot / 2 + 1, 7], [lot / 2 - 1, 7], [0, -12]];
            let good = true; for (const [lx, lz] of pts) { const [qx, qz] = L(lx, lz); if (!free(qx, qz, 6)) { good = false; break; } }
            if (!good) continue;
            placeInst(di, hx, W.Terrain.height(hx, hz) - 0.03, hz, rot); (CT.fences = CT.fences || []).push({ x: hx, z: hz, rot, lot, z0: s0.z0 });
            for (const [lx, lz] of [[0, 0], [0, -9], [-lot / 3, 4], [lot / 3, 4], [-lot / 3, -6], [lot / 3, -6]]) { const [qx, qz] = L(lx, lz); claim(qx, qz, lot / 3); }
            homes++; return true;
          }
          return false;
        };
        const off = TOT + 0.5 + 12.5;
        for (const sdd of [-1, 1]) { let lastS = -99; for (const p of r.P) { if (p.s < 15 || p.s - lastS < 25) continue; const hx = p.x + p.rx * sdd * off, hz = p.z + p.rz * sdd * off, tr = [-p.rx * sdd, -p.rz * sdd]; if (tryHouse(hx, hz, Math.atan2(tr[0], tr[1]), tr)) lastS = p.s; } }
        (CT.culPts = CT.culPts || []).push([cx, cz]); const R = BULB + 2.2 + 12.5, stepA = 25 / R;
        for (let a = back + 0.75; a < back + 6.283 - 0.75; a += stepA) { const dx = Math.cos(a), dzz = Math.sin(a); if (tryHouse(cx + dx * R, cz + dzz * R, Math.atan2(-dx, -dzz), [-dx, -dzz])) a += 0.05; }
        // greenbelt trail from the bulb down to the dyke
        let px = cx, pz = cz; const trail = [[px, pz]];
        for (let k = 0; k < 40; k++) { let bx = 0, bz = 0, bd = W.coastDist(px, pz); for (let a = 0; a < 6.28; a += 0.4) { const qx = px + Math.cos(a) * 8, qz = pz + Math.sin(a) * 8, d = W.coastDist(qx, qz); if (d < bd && (ok(qx, qz) || k < 3) && !solidNear(qx, qz)) { bd = d; bx = qx; bz = qz; } } if (!bx) break; px = bx; pz = bz; trail.push([px, pz]); if (bd < 22) break; }
        let reach = W.coastDist(px, pz) < 22; while (trail.length && Math.hypot(trail[0][0] - cx, trail[0][1] - cz) < BULB + 2.6) trail.shift(); if (trail.length) { const d0 = Math.hypot(trail[0][0] - cx, trail[0][1] - cz); trail.unshift([cx + (trail[0][0] - cx) / d0 * (BULB + 2.3), cz + (trail[0][1] - cz) / d0 * (BULB + 2.3)]); }
        if (reach && trail.length > 3) { const tr = W.Roads.build(G, trail, [{ t: 'walk', w: 2.6 }], { lights: false, trees: false, step: 3, profile: trailProf(trail) }); for (const p of tr.P) claim(p.x, p.z, 3); }
        made++;
      }
    }
    // skate parks with graffiti walls in a few greenbelt pockets
    let sk = 0;
    for (const cell of cells) {
      if (sk >= 4 || rnd() > 0.12) continue; const [x, z] = toW(cell.cu, cell.cv); let okk = true;
      for (const [a, b] of [[-14, -10], [14, -10], [-14, 10], [14, 10], [0, 0]]) { const q = toW(cell.cu + a, cell.cv + b); if (!free(q[0], q[1], 20)) okk = false; } if (!okk) continue;
      const y = W.Terrain.height(x, z) + 0.05, rot = -T.rot, G = tileG(x, z), pad = BX.solid('skatepad', 0xb5b1a9, 0.85);
      G.box(pad, x, y - 0.3, z, 28, 0.35, 20, rot); W.exclude(x, z, rot, 15, 11, true);
      for (const sd of [-1, 1]) { const p = BX.rotp([sd * 11, 0], rot, x, z), r0 = BX.poly.rect(4, 12).map(q => BX.rotp(q, rot, p[0], p[1])); const A = r0[sd > 0 ? 1 : 0], B = r0[sd > 0 ? 2 : 3]; G.box(pad, p[0], y, p[1], 4, 0.06, 12, rot);
        const hi = BX.rotp([sd * 13, 0], rot, x, z); G.box(pad, hi[0], y, hi[1], 0.3, 1.4, 12, rot); }
      G.box(pad, x, y, z, 6, 0.5, 2, rot); G.box(BX.M().frame, x, y + 0.5, z - 0, 6, 0.06, 0.06, rot);
      for (const sd of [-1, 1]) { const p = BX.rotp([0, sd * 9.5], rot, x, z); W.Buildings._.Geo; }
      { const p = BX.rotp([0, -9.6], rot, x, z); const G2 = G; const wall = (px, pz, r, L, h) => { G2.box(BX.solid('gwall', 0x8e8b85, 0.95), px, y, pz, L, h, 0.4, r); W.addSolid({ x: px, z: pz, c: Math.cos(r), s: Math.sin(r), x0: -L / 2, x1: L / 2, z0: -0.2, z1: 0.2 }); for (let t = -L / 2 + 2; t < L / 2 - 2; t += 4.5) { const q = BX.rotp([t + 1.6, 0.23], r, px, pz); X.tag(q[0], y + 1.6, q[1], r, 3.6, 2.0); } }; wall(p[0], p[1], rot, 24, 3.2); const p2 = BX.rotp([-13.6, 0], rot, x, z); wall(p2[0], p2[1], rot + Math.PI / 2, 14, 2.6); }
      claim(x, z, 16); sk++; W.City.skateSpot = [x, y, z];
    }
    W.City.skateparks = sk;
    // greenbelt: every bit of leftover land in those pockets gets lawn + mixed woods (denser near the water)
    for (const cell of cells) {
      const [x, z] = toW(cell.cu, cell.cv); W.lawns.push({ x, z, c: Math.cos(-T.rot), s: Math.sin(-T.rot), x0: -X.BU / 2, x1: X.BU / 2, z0: -X.BV / 2, z1: X.BV / 2 });
      for (let k = 0; k < 26; k++) { const u = cell.cu + (rnd() - 0.5) * X.BU, v = cell.cv + (rnd() - 0.5) * X.BV, [tx, tz] = toW(u, v); if (!free(tx, tz, 14)) continue; const h = W.Terrain.height(tx, tz); W.Veg.addStatic(['maple', 'oak', 'spruce', 'birch', 'cypress', 'spruce'][Math.floor(rnd() * 6)], tx, h - 0.1, tz, 0.75 + rnd() * 0.45); }
      X.parks.push([x, z]);
    }
    W.City.culdesacs = made; W.City.culdesacHomes = homes;
  }

  // ---------------- neon billboards on the towers: an LED atlas of 8 ads, each board cycles every ~9 s ----------------
  function adAtlas() {
    const cv = document.createElement('canvas'), CW = 512, CH = 288; cv.width = CW * 4; cv.height = CH * 2; const g = cv.getContext('2d');
    const ADS = [
      ['VOLT', 'MOTORS', 'ELECTRIC. RELENTLESS.', ['#050a1a', '#0a3a7a'], '#39d7ff'], ['ZEPHYR', 'ENERGY', 'DRINK THE STORM', ['#1a0010', '#8a0050'], '#ff3fb0'],
      ['LUMA', 'PHONE 9', 'SEE THE NIGHT', ['#000000', '#26263a'], '#ffffff'], ['MOONBREW', 'COFFEE', 'OPEN ALL NIGHT', ['#1e1008', '#6a3a18'], '#ffb347'],
      ['RUSH', 'RUNNERS', 'OWN THE STREET', ['#0c1a00', '#2f6a00'], '#a8ff3c'], ['SKYLINE', 'BANK', 'YOUR EMPIRE STARTS HERE', ['#00101a', '#00506a'], '#4fffe0'],
      ['NIGHT OWL', '104.9 FM', 'TANOP AFTER DARK', ['#12002a', '#4a1090'], '#c77dff'], ['TANOP FC', 'HOME OPENER', 'SATURDAY 7PM', ['#200000', '#9a1010'], '#ffd23f']];
    ADS.forEach(([a, b, tag, bg, acc], k) => {
      const x = (k % 4) * CW, y = Math.floor(k / 4) * CH, gr = g.createLinearGradient(x, y, x + CW, y + CH); gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]); g.fillStyle = gr; g.fillRect(x, y, CW, CH);
      g.save(); g.beginPath(); g.rect(x, y, CW, CH); g.clip();
      g.globalAlpha = 0.25; g.fillStyle = acc; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x + CW * (0.6 + i * 0.09), y + CH * 0.5, 40 + i * 30, 0, 6.3); g.lineWidth = 6; g.strokeStyle = acc; g.stroke(); } g.globalAlpha = 1;
      const fit = (txt, px, fam, maxW) => { let f = px; g.font = `bold ${f}px ${fam}`; while (g.measureText(txt).width > maxW && f > 20) { f -= 4; g.font = `bold ${f}px ${fam}`; } };
      g.shadowColor = acc; g.shadowBlur = 24; g.fillStyle = '#ffffff'; fit(a, 92, 'Arial Black, Arial, sans-serif', CW - 60); g.fillText(a, x + 30, y + 118);
      g.fillStyle = acc; fit(b, 54, 'Arial, sans-serif', CW - 64); g.fillText(b, x + 32, y + 178); g.shadowBlur = 0;
      g.fillStyle = acc; g.fillRect(x + 32, y + 204, 110, 6); g.fillStyle = 'rgba(255,255,255,0.85)'; fit(tag, 26, 'Arial, sans-serif', CW - 64); g.fillText(tag, x + 32, y + 250);
      g.restore(); g.strokeStyle = acc; g.lineWidth = 8; g.strokeRect(x + 4, y + 4, CW - 8, CH - 8);
    });
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
  }
  function vertAtlas() {
    const cv = document.createElement('canvas'), CW = 128, CH = 512; cv.width = CW * 8; cv.height = CH; const g = cv.getContext('2d');
    const V = [['HOTEL', '#ff3fb0', '#1a0010'], ['RAMEN', '#ffd23f', '#200a00'], ['VOLT', '#39d7ff', '#001020'], ['CLUB', '#c77dff', '#12002a'], ['TANOP', '#ff3040', '#1a0004'], ['BAR', '#4fffe0', '#001a16'], ['LUMA', '#ffffff', '#0a0a12'], ['CAFE', '#ffb347', '#1a0c00']];
    V.forEach(([word, acc, bg], k) => {
      const x = k * CW; g.fillStyle = bg; g.fillRect(x, 0, CW, CH); g.strokeStyle = acc; g.lineWidth = 6; g.strokeRect(x + 6, 6, CW - 12, CH - 12);
      g.shadowColor = acc; g.shadowBlur = 18; g.fillStyle = acc; g.textAlign = 'center'; g.textBaseline = 'middle';
      const n = word.length, fs = Math.min(96, (CH - 60) / n); g.font = `900 ${fs}px Impact, Arial Black, sans-serif`;
      for (let i = 0; i < n; i++) g.fillText(word[i], x + CW / 2, 30 + (i + 0.5) * (CH - 60) / n);
      g.shadowBlur = 0;
    });
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
  }
  // LED material: each instance shows one cell of an atlas, cycling every ~9 s with a quick fade (cols x rows cells)
  function ledMat(map, cols, rows, cycle) {
    const mat = new THREE.MeshBasicMaterial({ map, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), u = { uTime: { value: 0 } }; mat.userData.u = u;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = u.uTime;
      sh.vertexShader = 'attribute float aSlot; attribute float aPhase; uniform float uTime; varying float vFade;\n' + sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
        float tt = uTime / 9.0 + aPhase; float cell = mod(aSlot + ${cycle ? 'floor(tt)' : '0.0'}, ${(cols * rows).toFixed(1)}); float fr = fract(tt);
        vFade = ${cycle ? 'smoothstep(0.0, 0.04, fr) * (1.0 - smoothstep(0.97, 1.0, fr))' : '1.0'} * (0.92 + 0.08 * sin(uTime * 2.0 + aPhase * 30.0));
        vUv = (uv + vec2(mod(cell, ${cols.toFixed(1)}), ${(rows - 1).toFixed(1)} - floor(cell / ${cols.toFixed(1)}))) / vec2(${cols.toFixed(1)}, ${rows.toFixed(1)});`);
      sh.fragmentShader = 'varying float vFade;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= vFade * 1.3;');
    };
    CT.ledMats.push(mat); return mat;
  }
  // probe a tower prototype's real facade: radial rays at one height give its outline (flat or curved)
  // Horizontal rays against a prototype, done in 2D: slice its triangles at the ray height once (cached), then hit-test segments.
  // Replaces THREE.Raycaster on 100k-triangle towers, which dominated load time.
  function ray2D(p) {
    const cache = new Map(), tris = [];
    for (const { geo } of p.parts) { const a = geo.attributes.position.array, ix = geo.index ? geo.index.array : null, n = ix ? ix.length : a.length / 3;
      for (let i = 0; i < n; i += 3) { const i0 = (ix ? ix[i] : i) * 3, i1 = (ix ? ix[i + 1] : i + 1) * 3, i2 = (ix ? ix[i + 2] : i + 2) * 3; tris.push(a[i0], a[i0 + 1], a[i0 + 2], a[i1], a[i1 + 1], a[i1 + 2], a[i2], a[i2 + 1], a[i2 + 2]); } }
    const T = new Float32Array(tris);
    const slice = (y) => { const k = Math.round(y * 20); let s = cache.get(k); if (s) return s; s = [];
      for (let i = 0; i < T.length; i += 9) { const P = []; for (const [u, v] of [[0, 3], [3, 6], [6, 0]]) { const ya = T[i + u + 1], yb = T[i + v + 1]; if ((ya - y) * (yb - y) < 0 || (ya === y && yb !== y)) { const f = (y - ya) / (yb - ya); P.push(T[i + u] + (T[i + v] - T[i + u]) * f, T[i + u + 2] + (T[i + v + 2] - T[i + u + 2]) * f); } } if (P.length >= 4) s.push(P[0], P[1], P[2], P[3]); }
      cache.set(k, s); return s; };
    return (O, D) => { const s = slice(O.y); let best = Infinity;
      for (let i = 0; i < s.length; i += 4) { const ex = s[i + 2] - s[i], ez = s[i + 3] - s[i + 1], den = D.x * ez - D.z * ex; if (Math.abs(den) < 1e-9) continue; const wx = s[i] - O.x, wz = s[i + 1] - O.z, t = (wx * ez - wz * ex) / den, u = (wx * D.z - wz * D.x) / den; if (t > 0 && t < best && u >= 0 && u <= 1) best = t; }
      return best < 600 ? { point: { x: O.x + D.x * best, y: O.y, z: O.z + D.z * best } } : undefined; };
  }
  function probeKit(p) {
    const hit2 = ray2D(p);
    const rc = new THREE.Raycaster(), O = new THREE.Vector3(), Dv = new THREE.Vector3(), f = p.bfoot, cx = (f.x0 + f.x1) / 2, cz = (f.z0 + f.z1) / 2;
    const hitPar = (y, along, off) => { // ray travelling -along (x or z axis) at lateral offset; returns facade coordinate along that axis
      if (along === 'z') { O.set(cx + off, y, 300); Dv.set(0, 0, -1); } else { O.set(300, y, cz + off); Dv.set(-1, 0, 0); }
      rc.set(O, Dv); rc.far = 600; const h = hit2(O, Dv); return h ? (along === 'z' ? h.point.z : h.point.x) : null; };
    const radial = (y, a) => { O.set(cx + Math.cos(a) * 300, y, cz + Math.sin(a) * 300); Dv.set(-Math.cos(a), 0, -Math.sin(a)); rc.set(O, Dv); rc.far = 600; const h = hit2(O, Dv); return h ? [h.point.x, h.point.z] : null; };
    const kit = [], fw = f.x1 - f.x0, fd = f.z1 - f.z0;
    // 1) the main board on the street face: flush if that face is flat, wrapped around it if it curves
    const yb = p.yb, sp = [-0.35, -0.15, 0, 0.15, 0.35].map(k => hitPar(yb, 'z', k * fw)).filter(v => v !== null);
    const sp2 = [-0.35, 0, 0.35].map(k => hitPar(yb + 10, 'z', k * fw)).filter(v => v !== null);
    if (sp.length === 5 && Math.max(...sp) - Math.min(...sp) < 0.3 && sp2.length === 3 && Math.max(...sp2.concat(sp)) - Math.min(...sp2.concat(sp)) < 0.4) {
      const w = Math.min(fw * 0.72, 24), h = w * 0.5625, zf = Math.max(...sp) + 0.3, geo = new THREE.PlaneGeometry(w, h); geo.translate(cx, yb + h / 2, zf);
      const back = new THREE.BoxGeometry(w + 0.6, h + 0.6, 0.25); back.translate(cx, yb + h / 2, zf - 0.2); kit.push({ geo, back, kind: 'h', p: 0.7 });
    } else {
      // curved face: sample the outline across the front arc and build a band that hugs it
      const span = Math.min(1.3, (fw * 0.65) / Math.max(8, fd / 2)), pts = [];
      for (let i = 0; i <= 24; i++) { const a = Math.PI / 2 - span / 2 + span * i / 24, q = radial(yb + 1, a), q2 = radial(yb + 9, a); if (!q || !q2) { pts.length = 0; break; } pts.push([Math.max(Math.hypot(q[0] - cx, q[1] - cz), Math.hypot(q2[0] - cx, q2[1] - cz)), a]); }
      if (pts.length) {
        let L = 0; const xyz = pts.map(([r, a]) => [cx + Math.cos(a) * (r + 0.35), cz + Math.sin(a) * (r + 0.35)]); for (let i = 1; i < xyz.length; i++) L += Math.hypot(xyz[i][0] - xyz[i - 1][0], xyz[i][1] - xyz[i - 1][1]);
        const h = Math.min(L * 0.5, 16), pos = [], uv = [], idx = [], bpos = [];
        let s = 0; xyz.forEach((q, i) => { if (i) s += Math.hypot(q[0] - xyz[i - 1][0], q[1] - xyz[i - 1][1]); const u = 1 - s / L; pos.push(q[0], yb, q[1], q[0], yb + h, q[1]); uv.push(u, 0, u, 1); const [r, a] = pts[i]; bpos.push(cx + Math.cos(a) * (r + 0.12), yb - 0.3, cz + Math.sin(a) * (r + 0.12), cx + Math.cos(a) * (r + 0.12), yb + h + 0.3, cz + Math.sin(a) * (r + 0.12)); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
        const back = new THREE.BufferGeometry(); back.setAttribute('position', new THREE.Float32BufferAttribute(bpos, 3)); back.setIndex(idx); back.computeVertexNormals();
        kit.push({ geo, back, kind: 'h', p: 0.7 });
      }
    }
    // 2) a tall vertical banner down a flat side face (hotel / club style)
    const yv = Math.max(14, p.top * 0.22), hv = Math.min(p.top * 0.3, 36), sx = [yv + 2, yv + hv / 2, yv + hv - 2].map(y => [-2, 2].map(o => hitPar(y, 'x', cz + o - cz))).flat().filter(v => v !== null);
    if (sx.length === 6 && Math.max(...sx) - Math.min(...sx) < 0.35) {
      const w = Math.min(5.5, hv / 4), xf = Math.max(...sx) + 0.3, geo = new THREE.PlaneGeometry(w, hv); geo.rotateY(Math.PI / 2); geo.translate(xf, yv + hv / 2, cz + fd * 0.2);
      const back = new THREE.BoxGeometry(0.25, hv + 0.5, w + 0.5); back.translate(xf - 0.2, yv + hv / 2, cz + fd * 0.2); kit.push({ geo, back, kind: 'v', p: 0.45 });
    }
    return kit;
  }
  function crownRing(p) {
    const hit2 = ray2D(p), rc = new THREE.Raycaster(), O = new THREE.Vector3(), Dv = new THREE.Vector3(), f = p.bfoot, cx = (f.x0 + f.x1) / 2, cz = (f.z0 + f.z1) / 2;
    // find the highest level that still has a full outline (just under the roof / crown)
    for (const yk of [0.9, 0.84, 0.78, 0.7]) {
      const y = p.top * yk, pts = [];
      for (let i = 0; i < 48; i++) { const a = i / 48 * 6.2832; O.set(cx + Math.cos(a) * 300, y, cz + Math.sin(a) * 300); Dv.set(-Math.cos(a), 0, -Math.sin(a)); rc.set(O, Dv); rc.far = 600; const h = hit2(O, Dv); if (!h) break; pts.push([h.point.x + Math.cos(a) * 0.25, h.point.z + Math.sin(a) * 0.25]); }
      if (pts.length < 48) continue;
      const pos = [], idx = []; pts.concat([pts[0]]).forEach((q, i) => { pos.push(q[0], y, q[1], q[0], y + 0.7, q[1]); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); return geo;
    }
    return null;
  }
  function buildAds(scene, towerSet, rnd) {
    CT.ledMats = []; let nb = 0;
    const neonI = neonMaterial(false), NC = [[1, 0.08, 0.5], [0.06, 0.8, 1], [0.55, 0.12, 1], [1, 0.5, 0.06], [0.12, 1, 0.38]].map(a => new THREE.Color(a[0], a[1], a[2]));
    for (const p of protos.values()) {
      if (!towerSet.has(p.di) || p.top < 60 || !p.inst.length) continue;
      let geo = null; try { geo = crownRing(p); } catch (e) { geo = null; } if (!geo) continue;
      const chosen = p.inst.filter(() => rnd() < 0.7); if (!chosen.length) continue;
      const im = new THREE.InstancedMesh(geo, neonI, chosen.length); chosen.forEach((it, i) => { im.setMatrixAt(i, it.m); im.setColorAt(i, NC[Math.floor(rnd() * NC.length)]); }); im.frustumCulled = false; scene.add(im);
    }
    W.mark('ads:crowns'); const hMat = ledMat(adAtlas(), 4, 2, true), vMat = ledMat(vertAtlas(), 8, 1, true), backM = W.Buildings._.M().dark;
    W.mark('ads:atlas');
    // per-design sign kits, stamped on that design's instances (so every copy of a tower carries its signs the same deliberate way)
    for (const p of protos.values()) {
      if (!towerSet.has(p.di) || p.top < 60 || !p.inst.length) continue;
      let kit; try { kit = probeKit(p); } catch (e) { kit = []; }
      for (const item of kit) {
        const chosen = p.inst.filter(() => rnd() < item.p); if (!chosen.length) continue;
        const n = chosen.length, slot = new Float32Array(n), ph = new Float32Array(n), im = new THREE.InstancedMesh(item.geo, item.kind === 'v' ? vMat : hMat, n), bk = new THREE.InstancedMesh(item.back, backM, n);
        chosen.forEach((it, i) => { slot[i] = Math.floor(rnd() * 8); ph[i] = rnd(); im.setMatrixAt(i, it.m); bk.setMatrixAt(i, it.m); });
        item.geo.setAttribute('aSlot', new THREE.InstancedBufferAttribute(slot, 1)); item.geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(ph, 1));
        im.frustumCulled = bk.frustumCulled = false; scene.add(im); scene.add(bk); nb += n;
      }
    }
    W.mark('ads:kits');
    // flat boards + vertical banners on the set-back towers, the stadium screen, gate towers
    const add = (list, mat, vertical) => {
      if (!list || !list.length) return; const n = list.length, geo = new THREE.PlaneGeometry(1, 1), slot = new Float32Array(n), ph = new Float32Array(n), im = new THREE.InstancedMesh(geo, mat, n), bk = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), backM, n), S = new THREE.Vector3();
      list.forEach((b, i) => { slot[i] = Math.floor(rnd() * 8); ph[i] = rnd(); Q.setFromAxisAngle(UP, b.rot); V.set(b.x, b.y, b.z); S.set(b.w, b.h, 1); M4.compose(V, Q, S); im.setMatrixAt(i, M4);
        V.set(b.x - Math.sin(b.rot) * 0.22, b.y, b.z - Math.cos(b.rot) * 0.22); S.set(b.w + 0.5, b.h + 0.5, 0.25); M4.compose(V, Q, S); bk.setMatrixAt(i, M4); });
      geo.setAttribute('aSlot', new THREE.InstancedBufferAttribute(slot, 1)); geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(ph, 1));
      im.frustumCulled = bk.frustumCulled = false; scene.add(im); scene.add(bk); nb += n;
    };
    add(CT.extraBoards, hMat); add(CT.extraVert, vMat, true);
    CT.boards = nb; CT.boardList = (CT.extraBoards || []).slice(0, 8); CT.adMat = hMat;
  }

  // ---------------- graffiti: procedural spray-paint atlas (4x4 pieces), stuck on walls as instanced decals ----------------
  function graffitiAtlas() {
    const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S * 4; const g = cv.getContext('2d'), r = W.rng(77);
    const WORDS = ['TANOP', 'NEON', 'RISE', 'BAY', 'KRU', 'NIGHT', 'ZOOM', 'WILD', 'ASHINO', 'FLOW', 'DREAM', 'HYPE', 'SKY', 'RUSH', 'LOUD', 'KING'];
    const PAL = [['#ff3fb0', '#ffd23f'], ['#39d7ff', '#7a3cff'], ['#a8ff3c', '#00b37a'], ['#ff7a1a', '#ff2e3a'], ['#ffffff', '#39d7ff'], ['#ffd23f', '#ff3fb0'], ['#c77dff', '#4fffe0'], ['#ff2e3a', '#1a1a1a']];
    for (let k = 0; k < 16; k++) {
      const x = (k % 4) * S, y = Math.floor(k / 4) * S, word = WORDS[k], pal = PAL[k % PAL.length];
      g.save(); g.beginPath(); g.rect(x, y, S, S * 0.56 + 40); g.clip();
      // spray fog behind
      for (let i = 0; i < 26; i++) { g.fillStyle = pal[i % 2]; g.globalAlpha = 0.06; g.beginPath(); g.arc(x + 20 + r() * (S - 40), y + 30 + r() * 110, 10 + r() * 30, 0, 6.3); g.fill(); }
      g.globalAlpha = 1; const fs = Math.min(96, (S - 30) / word.length * 1.6); g.font = `900 ${fs}px Impact, Arial Black, sans-serif`; g.textBaseline = 'middle';
      g.save(); g.translate(x + S / 2, y + 78); g.rotate((r() - 0.5) * 0.25); g.textAlign = 'center';
      g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#111'; g.strokeText(word, 0, 0);
      g.lineWidth = 8; g.strokeStyle = '#fff'; g.strokeText(word, 0, 0);
      const gr = g.createLinearGradient(0, -fs / 2, 0, fs / 2); gr.addColorStop(0, pal[0]); gr.addColorStop(1, pal[1]); g.fillStyle = gr; g.fillText(word, 0, 0);
      // drips
      g.fillStyle = pal[1]; for (let i = 0; i < 7; i++) { const dx = (r() - 0.5) * fs * word.length * 0.5, h = 10 + r() * 40; g.fillRect(dx, fs * 0.35, 3, h); g.beginPath(); g.arc(dx + 1.5, fs * 0.35 + h, 3, 0, 6.3); g.fill(); }
      // sparkles / crown / arrow
      g.fillStyle = '#fff'; for (let i = 0; i < 3; i++) { const sx = (r() - 0.5) * S * 0.8, sy = -fs * 0.6 + r() * 10; g.beginPath(); for (let q = 0; q < 8; q++) { const a = q / 8 * 6.283, rr = q % 2 ? 3 : 10; g.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr); } g.fill(); }
      g.restore(); g.restore();
    }
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
  }
  // ---------------- solid lookup (for grounding decals / filling gaps) ----------------
  let SG = null, SGn = -1;
  function solidAt(x, z, tol) {
    if (SGn !== W.solids.length) { if (!SG || W.solids.length < SGn) { SG = new Map(); SGn = 0; } const from = SGn; SGn = W.solids.length; for (let qi = from; qi < SGn; qi++) { const q = W.solids[qi]; /* incremental: only index solids added since last call */ const p = q._p || [q.x0, q.x1, q.z0, q.z1], R = Math.max(Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2]), Math.abs(p[3])) + 2; for (let i = Math.floor((q.x - R) / 24); i <= Math.floor((q.x + R) / 24); i++) for (let j = Math.floor((q.z - R) / 24); j <= Math.floor((q.z + R) / 24); j++) { const k = i * 100003 + j; let l = SG.get(k); if (!l) SG.set(k, l = []); l.push(q); } } }
    const l = SG.get(Math.floor(x / 24) * 100003 + Math.floor(z / 24)); if (!l) return null; tol = tol || 0;
    for (const q of l) { if (q.y1 !== undefined && q.y1 > 900) continue; const p = q._p || [q.x0, q.x1, q.z0, q.z1], dx = x - q.x, dz = z - q.z, c = q.c === undefined ? 1 : q.c, sn = q.s || 0, lx = dx * c - dz * sn, lz = dx * sn + dz * c; if (lx > p[0] - tol && lx < p[1] + tol && lz > p[2] - tol && lz < p[3] + tol) return q; }
    return null;
  }
  CT.solidAt = solidAt;
  // ---------------- alleys, finished once every building is down ----------------
  // where an alley edge has no building behind it, close it with a varied back wall (brick, block, wood fence, chain-link with slats, a loading dock)
  // and hang the everyday stuff off real walls: AC units, gas/electric meters, downpipes, conduit, vents, signs, trash bags, bins, a bike, a mattress.
  function alleyFinish(scene, tags, m, rnd) {
    const BX = W.Buildings._, G = new BX.Geo(0, 0, 0, 0), S = (k, c, r, me) => BX.solid(k, c, r, me);
    const brick = [S('abrick1', 0x7a3b2c, 0.9), S('abrick2', 0x8f5a44, 0.9), S('abrick3', 0x5e3326, 0.92)], block = S('cblock', 0x9a968e, 0.95), wood = S('afence', 0x7a5c3e, 0.9), post = S('apost', 0x5a5f63, 0.5, 0.6), link = S('chainlink', 0x8f969c, 0.4, 0.7), slat = S('slat', 0x2f5a3a, 0.8),
      ac = S('acbox', 0xb7bcc0, 0.55, 0.3), acg = S('acgrill', 0x3a3d40, 0.6, 0.4), meter = S('meter', 0x8c9296, 0.4, 0.6), pipe = S('dpipe', 0x51565a, 0.5, 0.5), bag = S('tbag', 0x15171a, 0.35), bag2 = S('tbag2', 0x2c3a52, 0.35), bin = [S('binG', 0x2e6b39, 0.7), S('binB', 0x2a4f8f, 0.7), S('binK', 0x2a2c2f, 0.7)],
      sign = [S('nopark', 0xd8d8d8, 0.6), S('dock', 0xe2b23a, 0.6)], mat = S('mattress', 0xcfc6b4, 0.95), conc = m.concrete;
    const blocked = (x, z) => solidAt(x, z, 0.4);
    let walls = 0, props = 0, dropped = 0;
    for (const A of CT.alleys || []) {
      if (!A.toW) continue; const { u0, u1, cv, hw, y, toW, rot } = A, W2 = (u, v) => toW(u, v);
      for (const sd of [-1, 1]) {
        const ev = cv + sd * (hw + 0.25), face = rot + (sd > 0 ? Math.PI : 0); let style = Math.floor(rnd() * 5), runLen = 0;
        for (let u = u0; u < u1; u += 2) {
          const [x, z] = W2(u + 1, ev), [x2, z2] = W2(u + 1, ev + sd * 1.2);
          if (blocked(x, z) || blocked(x2, z2)) { runLen = 0;
            // a real building wall: dress it now and then
            if (rnd() < 0.16) { const k = rnd(), [wx, wz] = W2(u + 1, cv + sd * (hw - 0.05)), H = y + 1.4 + rnd() * 1.5;
              if (k < 0.3) { G.box(ac, wx, H, wz, 0.95, 0.7, 0.7, rot); G.box(acg, wx, H + 0.1, wz + 0, 0.7, 0.5, 0.72, rot); G.box(pipe, wx, H - 0.9, wz, 0.04, 0.9, 0.04, rot); }
              else if (k < 0.5) { for (let i = 0; i < 2 + Math.floor(rnd() * 3); i++) { const q = W2(u + 0.5 + i * 0.45, cv + sd * (hw - 0.1)); G.box(meter, q[0], y + 1.3, q[1], 0.3, 0.42, 0.16, rot); } const q = W2(u + 0.9, cv + sd * (hw - 0.06)); G.box(pipe, q[0], y + 0.2, q[1], 0.05, 1.1, 0.05, rot); }
              else if (k < 0.7) { G.box(pipe, wx, y, wz, 0.12, 6 + rnd() * 6, 0.12, rot); G.box(pipe, wx, y, wz, 0.3, 0.12, 0.3, rot); }
              else if (k < 0.85) { const q = W2(u + 1, cv + sd * (hw - 0.04)); G.box(sign[Math.floor(rnd() * 2)], q[0], y + 2.1, q[1], 0.6, 0.45, 0.03, face + Math.PI); }
              else { G.box(acg, wx, y + 2.6 + rnd() * 2, wz, 0.8, 0.5, 0.12, rot); }
              props++; }
            continue; }
          // gap: close it, keeping one style for a while so it reads as one fence, not a patchwork
          if (runLen > 6 + rnd() * 10) style = Math.floor(rnd() * 5); runLen++;
          const r2 = face, H = [2.8, 2.4, 1.9, 2.2, 3.2][style];
          if (style === 0 || style === 4) { G.box(brick[(u | 0) % 3 === 0 ? 1 : style === 4 ? 2 : 0], x, y - 0.3, z, 2.02, H + 0.3, 0.3, rot); G.box(conc, x, y + H, z, 2.06, 0.12, 0.36, rot); }
          else if (style === 1) { G.box(block, x, y - 0.3, z, 2.02, H + 0.3, 0.25, rot); }
          else if (style === 2) { G.box(wood, x, y - 0.2, z, 2.0, H + 0.2, 0.06, rot); G.box(post, x, y - 0.3, z, 0.1, H + 0.4, 0.1, rot); }
          else { G.box(link, x, y, z, 2.0, H, 0.02, rot); G.box(slat, x, y + 0.05, z, 1.96, H - 0.1, 0.015, rot); G.box(post, x, y - 0.3, z, 0.07, H + 0.5, 0.07, rot); G.box(post, x, y + H, z, 2.0, 0.05, 0.05, rot); }
          W.addSolid({ x, z, c: Math.cos(rot), s: Math.sin(rot), x0: -1, x1: 1, z0: -0.2, z1: 0.2 }); walls++;
          // ground clutter against the new wall, never in the drive lane
          if (rnd() < 0.12) { const [bx2, bz2] = W2(u + 1, cv + sd * (hw - 0.55)), k = rnd();
            if (k < 0.4) for (let i = 0; i < 2 + Math.floor(rnd() * 4); i++) { const q = BX.rotp([(rnd() - 0.5) * 1.4, (rnd() - 0.5) * 0.4], rot, bx2, bz2); G.box(rnd() < 0.8 ? bag : bag2, q[0], y, q[1], 0.5 + rnd() * 0.2, 0.45 + rnd() * 0.2, 0.45, rot + rnd()); }
            else if (k < 0.75) { for (let i = 0; i < 1 + Math.floor(rnd() * 3); i++) { const q = BX.rotp([(i - 1) * 0.75, 0], rot, bx2, bz2), b2 = bin[Math.floor(rnd() * 3)]; G.box(b2, q[0], y, q[1], 0.6, 1.0, 0.7, rot); G.box(b2, q[0], y + 1.0, q[1], 0.64, 0.06, 0.74, rot + (rnd() - 0.5) * 0.1); } }
            else if (k < 0.85) { G.box(mat, bx2, y, bz2, 1.9, 1.4, 0.22, rot); }
            else { G.box(conc, bx2, y, bz2, 1.8, 0.15, 0.45, rot); }
            props++; }
        }
      }
    }
    G.build(scene, true);
    // graffiti must sit on something: keep a tag only if there is a wall right behind it
    const keep = tags.filter(t => { const nx = Math.sin(t.rot), nz = Math.cos(t.rot); for (const d of [0.35, -0.35]) if (solidAt(t.x - nx * d, t.z - nz * d, 0.05)) return true; return false; });
    dropped = tags.length - keep.length; tags.length = 0; tags.push(...keep);
    CT.alleyFinish = { walls, props, dropped };
  }
  function buildGraffiti(scene, tags) {
    CT.graffiti = tags.length; if (!tags.length) return;
    const mat = new THREE.MeshStandardMaterial({ map: graffitiAtlas(), transparent: true, alphaTest: 0.08, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
    mat.onBeforeCompile = (sh) => { sh.vertexShader = 'attribute float aCell;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vUv = vec2((uv.x + mod(aCell, 4.0)) / 4.0, (uv.y * 0.66 + 0.34 + 3.0 - floor(aCell / 4.0)) / 4.0);'); };
    W.noFlip && W.noFlip(mat);
    const n = tags.length, geo = new THREE.PlaneGeometry(1, 1), cell = new Float32Array(n), im = new THREE.InstancedMesh(geo, mat, n), S3 = new THREE.Vector3();
    tags.forEach((t, i) => { cell[i] = t.cell; Q.setFromAxisAngle(UP, t.rot); V.set(t.x, t.y, t.z); S3.set(t.w, t.h, 1); M4.compose(V, Q, S3); im.setMatrixAt(i, M4); });
    geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 1)); im.frustumCulled = false; im.receiveShadow = true; scene.add(im);
  }

  // ---------------- bridge dress: neon fascia strips, under-deck uplights, and a cable-stayed pylon pair on long spans ----------------
  function bridgeDress(G, P) {
    const BX = W.Buildings._, glow = BX.M().glow, steel = BX.solid('pylon', 0xd9dde2, 0.4, 0.5), cableM = BX.solid("cable", 0xeef2f5, 0.3, 0.8), hw = 24.1;
    const above = P.map(p => p.y - W.Terrain.height(p.x, p.z));
    // runs of real bridge (deck > 4 m over the ground or water)
    const runs = []; let a = -1; for (let i = 0; i <= P.length; i++) { const on = i < P.length && above[i] > 4; if (on && a < 0) a = i; if (!on && a >= 0) { runs.push([a, i - 1]); a = -1; } }
    const NC = [[0.2, 1.4, 2.8], [2.8, 0.3, 1.9]];
    for (const [i0, i1] of runs) {
      // LED strip along both fascias + soft colour wash under the deck
      for (let i = i0; i < i1; i++) { const p = P[i], q = P[i + 1]; for (const sd of [-1, 1]) { const col = NC[sd > 0 ? 0 : 1], A = [p.x + p.rx * sd * (hw + 0.02), p.y - 0.9, p.z + p.rz * sd * (hw + 0.02)], B = [q.x + q.rx * sd * (hw + 0.02), q.y - 0.9, q.z + q.rz * sd * (hw + 0.02)];
          G.quad(glow, A, B, [B[0], B[1] + 0.35, B[2]], [A[0], A[1] + 0.35, A[2]], [p.rx * sd, 0, p.rz * sd], [0, 0, 1, 1], col); } }
      if (P[i1].s - P[i0].s < 160) continue;
      // twin-mast cable-stayed pylon at the middle of the span (masts stand outside the parapets, so they never block traffic)
      const im = Math.floor((i0 + i1) / 2), c = P[im], top = c.y + 62, rot = Math.atan2(-c.rz, c.rx); (CT.pylonS = CT.pylonS || []).push(c.s);
      for (const sd of [-1, 1]) { const mx = c.x + c.rx * sd * (hw + 2.2), mz = c.z + c.rz * sd * (hw + 2.2), gb = Math.min(W.Terrain.height(mx, mz), 0) - 3;
        G.box(steel, mx, gb, mz, 2.6, top - gb, 3.2, rot); G.box(glow, mx - c.rx * sd * 1.32, c.y + 4, mz - c.rz * sd * 1.32, 0.15, top - c.y - 6, 0.5, rot, NC[sd > 0 ? 0 : 1]);
        G.box(glow, mx + c.rx * sd * 1.32, c.y + 4, mz + c.rz * sd * 1.32, 0.15, top - c.y - 6, 0.5, rot, NC[sd > 0 ? 0 : 1]); W.Buildings.blinkers.push([mx, top + 1.5, mz]);
        // fan of stay cables to the deck edge both ways along the road
        for (let k = 3; k <= 14; k++) for (const dir of [-1, 1]) { const j = im + dir * k * 2; if (j < i0 || j > i1) continue; const d = P[j], ex = d.x + d.rx * sd * (hw + 0.3), ez = d.z + d.rz * sd * (hw + 0.3), ey = d.y + 1.1, ty = top - 4 - k * 1.6;
          const ax = mx, az = mz, lx = c.tx || (P[im + 1].x - c.x), lz = c.tz || (P[im + 1].z - c.z), ll = Math.hypot(lx, lz) || 1, ox = lx / ll * 0.09, oz = lz / ll * 0.09;
          G.quad(cableM, [ax - ox, ty, az - oz], [ex - ox, ey, ez - oz], [ex + ox, ey + 0.18, ez + oz], [ax + ox, ty + 0.18, az + oz], [c.rx * sd, 0.3, c.rz * sd], [0, 0, 1, 1]);
          G.quad(cableM, [ax + ox, ty, az + oz], [ex + ox, ey, ez + oz], [ex - ox, ey + 0.18, ez - oz], [ax - ox, ty + 0.18, az - oz], [-c.rx * sd, 0.3, -c.rz * sd], [0, 0, 1, 1]); }
        (W.addSolid || (q => W.solids.push(q)))({ x: mx, z: mz, c: Math.cos(rot), s: Math.sin(rot), x0: -1.4, x1: 1.4, z0: -1.7, z1: 1.7 }); }
      // cross beam high above the deck tying the two masts together, with a neon name band
      G.box(steel, c.x, top - 6, c.z, (hw + 2.2) * 2 + 2.6, 3, 3.2, rot); G.box(glow, c.x + c.tx * 0 , top - 5.2, c.z, (hw + 2.2) * 2, 1.4, 3.35, rot, [2.8, 0.3, 1.9]);
    }
  }
  // ---------------- a 2-lane road that runs UNDER the highway bridge (between two pier rows), with turnarounds at each end ----------------
  function underpass(G, P, pierS) {
    const pyl = CT.pylonS || [];
    let best = null;
    for (let i = 5; i < P.length - 5; i++) { const p = P[i], g = W.Terrain.height(p.x, p.z); if (p.y - g < 11 || g < 1.2) continue;
      const dp = Math.min(...pierS.map(q => Math.abs(q - p.s))); if (dp < 13) continue; if (pyl.some(q => Math.abs(q - p.s) < 40)) continue;
      // the whole crossing must be dry, reasonably flat land under the deck
      let ok = true, hmax = -1e9; for (let o = -170; o <= 170; o += 10) { const h = W.Terrain.height(p.x + p.rx * o, p.z + p.rz * o); if (h < 1.2) { ok = false; break; } if (Math.abs(o) < 30) hmax = Math.max(hmax, h); } if (!ok) continue;
      const clear = p.y - 3.8 - hmax; if (clear < 7) continue; const score = clear - Math.abs(dp - 16) * 0.2; if (!best || score > best.score) best = { i, score, clear };
    }
    if (!best) return null;
    const p = P[best.i], ctrl = []; for (let o = -170; o <= 170.1; o += 17) ctrl.push([p.x + p.rx * o, p.z + p.rz * o]);
    const spec = [{ t: 'walk', w: 2 }, { t: 'curb' }, { t: 'lane', d: -1 }, { t: 'lane', d: 1 }, { t: 'curb' }, { t: 'walk', w: 2 }];
    // vertical profile: hug the ground (highest point across the width) and smooth it out
    const prof = (sv, q) => { let h = -1e9; for (let l = -7; l <= 7; l += 3.5) h = Math.max(h, W.Terrain.height(q.x + q.rx * l, q.z + q.rz * l)); return h + 0.2; };
    const r = W.Roads.build(G, ctrl, spec, { hard: true, profile: prof, step: 4, lights: true, trees: false });
    for (let k = 0; k < 4; k++) for (let i = 1; i < r.P.length - 1; i++) r.P[i].y = Math.max(r.P[i].y, (r.P[i - 1].y + r.P[i].y * 2 + r.P[i + 1].y) / 4);
    // turnaround circles at both ends
    const BX = W.Buildings._, m = W.Roads.MAT();
    for (const q of [r.P[0], r.P[r.P.length - 1]]) { const y = q.y, R = 11, ring = []; for (let k = 0; k < 24; k++) { const a = k / 24 * 6.2832; ring.push([q.x + Math.cos(a) * R, q.z + Math.sin(a) * R]); }
      for (let k = 0; k < 24; k++) { const a = ring[k], b = ring[(k + 1) % 24]; G.tri(m.asphalt, [q.x, y + 0.01, q.z], [b[0], y + 0.01, b[1]], [a[0], y + 0.01, a[1]], [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 0], [1, 0], [0, 1]); }
      if (W.Net) W.Net.addPad(ring, y + 0.01); W.exclude(q.x, q.z, 0, R + 1, R + 1, true); }
    // warning signs + a painted clearance bar on the deck fascia
    const sign = BX.solid('clearsign', 0xe2b33a, 0.5), post = BX.M().frame;
    for (const sd of [-1, 1]) { const q = r.P.find(t => Math.abs(t.s - (r.P[r.P.length - 1].s / 2 + sd * 40)) < 3); if (!q) continue; G.cyl(post, q.x + q.tx * 0 + q.rx * 5.8, q.y, q.z + q.rz * 5.8, 0.06, 2.6, 6); G.box(sign, q.x + q.rx * 5.8, q.y + 2.3, q.z + q.rz * 5.8, 0.9, 0.6, 0.05, Math.atan2(q.tx, q.tz)); }
    return { x: p.x, z: p.z, clear: +best.clear.toFixed(1), len: Math.round(r.P[r.P.length - 1].s) };
  }
  // ---------------- highway: 5 lanes each way, concrete median barrier, shoulders, rails, bridges over water ----------------
  function buildHighway(scene, n, toW, T, tileG, m, rnd) {
    const sg = n.hwyArm === '-v' ? -1 : 1, half = n.hu || n.hv, p0 = toW(n.u, n.v + sg * half), dirx = -T.s * sg, dirz = T.c * sg;
    const dest = W.CITIES.find(c2 => c2.id === 'tuski'), TI = CT.tuskiIn;
    // the far end: straight into Tuski's 10-lane spine (falls back to the old open end if Tuski has no entry)
    let E, Ed, endY = null;
    if (TI) { const tn = TI.n, hh = tn.hu || tn.hv; E = TI.toW(tn.u, tn.v + (tn.hwyArm === '+v' ? 1 : -1) * hh); Ed = TI.dir; endY = tn.y; }
    else { const Lg = Math.hypot(dest.x - p0[0], dest.z - p0[1]); E = [dest.x - (dest.x - p0[0]) / Lg * (Math.max(dest.rx, dest.rz) * 0.7), dest.z - (dest.z - p0[1]) / Lg * (Math.max(dest.rx, dest.rz) * 0.7)]; Ed = [(p0[0] - E[0]) / Lg, (p0[1] - E[1]) / Lg]; }
    const ctrl = [p0, [p0[0] + dirx * 60, p0[1] + dirz * 60], [p0[0] + dirx * 260, p0[1] + dirz * 260]];
    const e2 = [E[0] + Ed[0] * 260, E[1] + Ed[1] * 260], aa = ctrl[2], L2 = Math.hypot(e2[0] - aa[0], e2[1] - aa[1]), px = -(e2[1] - aa[1]) / L2, pz = (e2[0] - aa[0]) / L2;
    for (let k = 1; k < 6; k++) { const f = k / 6, sb = Math.sin(f * Math.PI) * L2 * 0.06; ctrl.push([W.lerp(aa[0], e2[0], f) + px * sb, W.lerp(aa[1], e2[1], f) + pz * sb]); }
    ctrl.push(e2, [E[0] + Ed[0] * 60, E[1] + Ed[1] * 60], E);
    // vertical profile: a SMOOTH grade line (400 m moving average of the land, max 4 %), bridges only over water and deep
    // valleys; the ground is then cut and filled to meet it (see carve below) instead of the road hugging every bump
    const pts = []; let tot = 0; for (let i = 0; i < ctrl.length - 1; i++) { const A = ctrl[i], B = ctrl[i + 1], LL = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / LL, uz = (B[1] - A[1]) / LL; for (let t = 0; t < LL; t += 10) { const x = A[0] + ux * t, z = A[1] + uz * t; pts.push({ s: tot + t, x, z, hc: W.Terrain.height(x, z) }); } tot += LL; }
    const nP = pts.length, avg = pts.map((q, i) => { let sum = 0, n2 = 0; for (let j = Math.max(0, i - 20); j <= Math.min(nP - 1, i + 20); j++) { sum += Math.max(pts[j].hc, 0); n2++; } return sum / n2; });
    let want = pts.map((q, i) => { let w = false; for (let j = Math.max(0, i - 8); j < Math.min(nP, i + 9); j++) if (pts[j].hc < 1.2) w = true; return Math.max(avg[i], w ? 11 : 1.5); });
    const pin = () => { want[0] = n.y; if (endY !== null) want[nP - 1] = endY; };
    const grade = () => { pin(); for (let pass = 0; pass < 3; pass++) { for (let i = 1; i < nP; i++) want[i] = Math.max(want[i], want[i - 1] - 0.4); for (let i = nP - 2; i >= 0; i--) want[i] = Math.max(want[i], want[i + 1] - 0.4); for (let i = 1; i < nP; i++) want[i] = Math.min(want[i], want[i - 1] + 0.4); for (let i = nP - 2; i >= 0; i--) want[i] = Math.min(want[i], want[i + 1] + 0.4); }
      for (let k = 0; k < 8; k++) for (let i = 1; i < nP - 1; i++) want[i] = (want[i - 1] + want[i] * 2 + want[i + 1]) / 4; pin(); };
    grade();
    // the last stretch eases onto the city streets at both ends
    for (let i = 0; i < 25; i++) want[i] = W.lerp(n.y, want[i], W.smooth(0, 25, i));
    if (endY !== null) for (let i = nP - 1, k = 0; i >= 0 && k < 25; i--, k++) want[i] = W.lerp(endY, want[i], W.smooth(0, 25, k));
    // trumpet viaduct: pick the interchange spot now and lift the highway 11 m over the land there
    { const at = (sv) => pts[W.clamp(Math.round(sv / 10), 0, nP - 1)]; let bestI = -1, bs = -1e9;
      for (let i = 0; i < nP; i++) { const sv = pts[i].s; if (sv < 420 || sv > tot - 420) continue; let ok = true; for (let a2 = -330; a2 <= 330 && ok; a2 += 30) if (at(sv + a2).hc < 1.2) ok = false; if (!ok) continue; const sc = -Math.abs(sv - tot / 2); if (sc > bs) { bs = sc; bestI = i; } }
      if (bestI >= 0) { const sv = pts[bestI].s; CT.viaductS = sv; for (let i = 0; i < nP; i++) { const ds = Math.abs(pts[i].s - sv); if (ds < 460) { let hx = pts[i].hc; for (const o2 of [-40, -20, 20, 40]) { const q = pts[i]; hx = Math.max(hx, W.Terrain.height(q.x + (pts[Math.min(nP - 1, i + 1)].z - q.z) / 10 * o2, q.z - (pts[Math.min(nP - 1, i + 1)].x - q.x) / 10 * o2)); } want[i] = Math.max(want[i], W.lerp(hx + 15, want[i], W.smooth(200, 460, ds))); } }
        for (let pass = 0; pass < 2; pass++) { for (let i = 1; i < nP; i++) want[i] = Math.max(want[i], want[i - 1] - 0.4); for (let i = nP - 2; i >= 0; i--) want[i] = Math.max(want[i], want[i + 1] - 0.4); } pin(); } }
    pin(); for (let i = 1; i < nP; i++) want[i] = Math.min(want[i], want[i - 1] + 0.45); if (endY !== null) for (let i = nP - 2; i >= 0; i--) want[i] = Math.min(want[i], want[i + 1] + 0.45);   // never steeper than ~4.5 % off either end
    for (let k = 0; k < 3; k++) for (let i = 1; i < Math.min(nP - 1, 40); i++) want[i] = (want[i - 1] + want[i] * 2 + want[i + 1]) / 4; pin();
    const prof = (s2) => { const i = Math.min(nP - 2, Math.floor(s2 / 10)); return W.lerp(want[i], want[i + 1], W.clamp(s2 / 10 - i, 0, 1)); };
    const lane = (d) => ({ t: 'lane', d }), spec = [{ t: 'parapet', w: 0.6 }, { t: 'shoulder', w: 3 }, lane(-1), lane(-1), lane(-1), lane(-1), lane(-1), { t: 'ishoulder', w: 2.6 }, { t: 'barrier', w: 0.8 }, { t: 'ishoulder', w: 2.6 }, lane(1), lane(1), lane(1), lane(1), lane(1), { t: 'shoulder', w: 3 }, { t: 'parapet', w: 0.6 }];
    const base = { highway: true, hard: true, profile: (s2) => prof(s2), startY: n.y, step: 4, trees: false, elev: true, allWalls: true, deck: 1.6, fillBelow: false, noGuard: true };
    if (endY !== null) base.endY = endY;
    // dry run: the sampled centre line, so the trumpet can be planned before the parapets are built (they need gaps)
    const dry = W.Roads.build(new (W.Buildings._.Geo)(0, 0, 0, 0), ctrl, spec, Object.assign({}, base, { net: false, noExclude: true, lights: false })); W.Roads.list.pop();
    const pierAt = (P) => { const out = []; let last = -99; for (const p of P) { const g = W.Terrain.height(p.x, p.z); if (p.y - g < 4 || p.s - last < 32) continue; last = p.s; out.push(p.s); } return out; };
    let plan = null; try { plan = planTrumpet(dry.P, pierAt(dry.P)); } catch (e) { console.warn('trumpet plan', e); }
    try { CT.carve = carveCorridor(dry.P, 24.1); } catch (e) { console.warn('carve', e); }
    const G = new (W.Buildings._.Geo)(0, 0, 0, 0), r = W.Roads.build(G, ctrl, spec, Object.assign({}, base, { lights: true, medianLights: true, gapsL: plan ? plan.gapsL : [], gapsR: plan ? plan.gapsR : [] }));
    // piers under the bridge spans (never in a ramp's path)
    const pier = W.Buildings._.M().concrete; let lastPier = -99; const pierS = [];
    for (const p of r.P) { const g = W.Terrain.height(p.x, p.z); if (p.y - g < 4 || p.s - lastPier < 32) continue; if (plan && plan.keepClear.some(q => Math.abs(q - p.s) < 9)) continue; lastPier = p.s; pierS.push(p.s);
      const rot = Math.atan2(-p.rz, p.rx);
      for (const o of [-16, -5.5, 5.5, 16]) { const x = p.x + p.rx * o, z = p.z + p.rz * o, gb = Math.min(W.Terrain.height(x, z), 0) - 3; G.cyl(pier, x, gb, z, 1.15, p.y - 2.6 - gb, 12);
        (W.addSolid || (q => W.solids.push(q)))({ x, z, c: Math.cos(rot), s: Math.sin(rot), x0: -1.2, x1: 1.2, z0: -1.2, z1: 1.2, y0: gb, y1: p.y - 2.8 }); }
      G.box(pier, p.x, p.y - 3.0, p.z, 38, 1.4, 2.6, rot); }
    bridgeDress(G, r.P);
    if (plan) { try { CT.trumpet = buildTrumpet(G, r.P, plan); } catch (e) { console.warn('trumpet', e); } }
    else try { CT.underpass = underpass(G, r.P, pierS); } catch (e) { console.warn('underpass', e); }
    G.build(scene, true); CT.highway = { len: Math.round(r.P[r.P.length - 1].s), bridges: r.P.filter(p => p.y - W.Terrain.height(p.x, p.z) > 4).length * 4, P: r.P, toTuski: !!TI };
  }

  // ---------------- earthworks: cut and fill the ground to the highway's grade line ----------------
  // core (under the road) sits just below the deck; then a grass slope (about 1:2.5) blends back into the natural land.
  // Real bridges (deck more than 10 m over the natural ground, or over water) are left alone; city ends too.
  function carveCorridor(P, hw, maxFill) { maxFill = maxFill || 10;
    const best = new Map(), STEPG = 10, R = hw + 70;
    for (let i = 0; i < P.length; i++) { const p = P[i]; const i0 = Math.floor((p.x - R + W.HALF) / STEPG), i1 = Math.ceil((p.x + R + W.HALF) / STEPG), j0 = Math.floor((p.z - R + W.HALF) / STEPG), j1 = Math.ceil((p.z + R + W.HALF) / STEPG);
      for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) { const x = -W.HALF + k * STEPG, z = -W.HALF + j * STEPG, dx = x - p.x, dz = z - p.z, al = dx * p.tx + dz * p.tz; if (Math.abs(al) > 2.6) continue; const lat = Math.abs(dx * p.rx + dz * p.rz); if (lat > R) continue;
        const key = j * 100000 + k, b = best.get(key); if (!b || lat < b.lat) best.set(key, { lat, y: p.y }); } }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of P) { x0 = Math.min(x0, p.x - R); x1 = Math.max(x1, p.x + R); z0 = Math.min(z0, p.z - R); z1 = Math.max(z1, p.z + R); }
    let cut = 0, fill = 0;
    const n = W.Terrain.modify(x0, z0, x1, z1, (x, z, h) => { const j = Math.round((z + W.HALF) / STEPG), k = Math.round((x + W.HALF) / STEPG), b = best.get(j * 100000 + k); if (!b) return undefined;
      const inTown = W.cityWeight(x, z, 200) > 0.5; if (inTown && b.lat > hw + 10) return undefined;   // in town only a narrow cut right at the road
      const top = b.y - 0.45, diff = top - h; if (diff > maxFill || (h < 0.8 && diff > 2)) return undefined;   // bridge / water: keep the natural ground
      const slopeW = inTown ? 8 : W.clamp(Math.abs(diff) * 2.5, 6, 60); if (b.lat > hw + 1.5 + slopeW) return undefined;
      const k2 = W.smooth(hw + 1.5, hw + 1.5 + slopeW, b.lat), nh = W.lerp(top, h, k2); if (nh > h) fill++; else cut++; return nh; });
    return { n, cut, fill };
  }
  CT.carveCorridor = carveCorridor;
  // ---------------- trumpet interchange where the stem road passes UNDER the elevated highway ----------------
  //  local frame at the crossing C: a = along the highway (its travel direction), b = to its right.
  //  NB carriageway (+b side) travels +a, SB carriageway (-b side) travels -a (right-hand traffic).
  //  Bell junction J on the +b side; the stem runs from J under the highway out to the -b side.
  //   R1 NB exit  -> J (semi-direct, stays high, then drops)       R2 J -> NB entry (climbs early)
  //   R3 SB exit  -> J (drops, ducks under the bridge at a=+X)     R4 J -> SB entry (the LOOP, ducks under at a=-X, climbs)
  const RAMP_SPEC = [{ t: 'parapet', w: 0.5 }, { t: 'shoulder', w: 1.2 }, { t: 'lane', d: 1 }, { t: 'shoulder', w: 2.2 }, { t: 'parapet', w: 0.5 }];
  function planTrumpet(P, pierS) {
    const L = P[P.length - 1].s, HW = 24.1, A = 330;
    const at = (sv) => { let i = 0; while (i < P.length - 2 && P[i + 1].s < sv) i++; return P[i]; };
    let best = null; const diag = CT.trumpetDiag = { L: Math.round(L), cand: 0, high: 0, maxClear: 0 };
    for (let i = 0; i < P.length; i++) { const c = P[i]; if (c.s < A + 60 || c.s > L - A - 60) continue; if (CT.viaductS !== undefined && Math.abs(c.s - CT.viaductS) > 25) continue; diag.cand++; diag.maxClear = Math.max(diag.maxClear, +(c.y - W.Terrain.height(c.x, c.z)).toFixed(1));
      // highway must be high (>= 8 m clear) where the ramps duck under (a = +-X) and at the stem
      let ok = true;
      for (const xa of [0, 110, 125, 140]) { const q = at(c.s + xa), q2 = at(c.s - xa); if (q.y - W.Terrain.height(q.x, q.z) < 8.5 || q2.y - W.Terrain.height(q2.x, q2.z) < 8.5) { ok = false; break; } }
      if (!ok) continue; diag.high++;
      // dry land for the whole interchange; the bell may sit on either side (F = -1 turns the layout 180 degrees)
      for (const F of [1, -1]) { let dry = true;
        // only what sits on the ground has to be dry: the bell junction, the loop, the two legs under the bridge and the stem
        const zones = [[-60, 60, 80, 140], [-130, -40, 110, 205], [118, 132, -80, 120], [-132, -118, -80, 120], [-8, 8, -170, 120], [120, 200, -82, -30], [-200, -120, -82, -30]];
        for (const [a0, a1, b0, b1] of zones) { for (let a2 = a0; a2 <= a1 && dry; a2 += 10) for (let b2 = b0; b2 <= b1; b2 += 10) { const q = at(c.s + F * a2), x = q.x + q.rx * F * b2, z = q.z + q.rz * F * b2; if (W.Terrain.height(x, z) < 0.8) { dry = false; break; } } if (!dry) break; }
        if (!dry) continue; const score = -Math.abs(c.s - L / 2) * 0.02 + (c.y - W.Terrain.height(c.x, c.z)); if (!best || score > best.score) best = { i, s: c.s, score, F }; }
    }
    if (!best) return null;
    const sC = best.s, X = 125;
    return { sC, X, A, HW, F: best.F, gapsR: [[sC - A - 3, sC - A + 120], [sC + A - 120, sC + A + 3]], gapsL: [[sC + A - 120, sC + A + 3], [sC - A - 3, sC - A + 120]], keepClear: [sC - X, sC + X, sC] };
  }
  function buildTrumpet(G, P, plan) {
    const { sC, X, A } = plan, F = plan.F || 1, at = (sv) => { let i = 0; while (i < P.length - 2 && P[i + 1].s < sv) i++; const p = P[i], q = P[i + 1], f = W.clamp((sv - p.s) / ((q.s - p.s) || 1), 0, 1); return { x: W.lerp(p.x, q.x, f), z: W.lerp(p.z, q.z, f), y: W.lerp(p.y, q.y, f), rx: p.rx, rz: p.rz, tx: p.tx, tz: p.tz }; };
    // world point from (a along, b right) using the highway's own frame at s = sC + a (follows its curve)
    const Wp = (a2, b2) => { const q = at(sC + F * a2); return [q.x + q.rx * F * b2, q.z + q.rz * F * b2]; };
    const hwY = (x, z) => { let bi = 0, bd = 1e9; for (let i = 0; i < P.length; i += 1) { const d = (P[i].x - x) ** 2 + (P[i].z - z) ** 2; if (d < bd) { bd = d; bi = i; } } return P[bi].y; };
    const c = at(sC), JB = 105, J = Wp(0, JB); let yJ = -1e9; for (let k = 0; k < 12; k++) { const a3 = k / 12 * 6.283; yJ = Math.max(yJ, W.Terrain.height(J[0] + Math.cos(a3) * 18, J[1] + Math.sin(a3) * 18)); } yJ += 0.15;
    const RJ = 17, m = W.Roads.MAT(), out = { ramps: 0 };
    // bell junction: a round pad all the ramps and the stem meet at, with a planted island
    { const ring = []; for (let k = 0; k < 40; k++) { const a3 = k / 40 * 6.2832; ring.push([J[0] + Math.cos(a3) * RJ, J[1] + Math.sin(a3) * RJ]); }
      for (let k = 0; k < 40; k++) { const p1 = ring[k], p2 = ring[(k + 1) % 40]; G.tri(m.asphalt, [J[0], yJ, J[1]], [p2[0], yJ, p2[1]], [p1[0], yJ, p1[1]], [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 0], [1, 0], [0, 1]); }
      G.cyl(m.curb, J[0], yJ, J[1], 6.2, 0.2, 24); G.cyl(m.grass, J[0], yJ + 0.2, J[1], 5.9, 0.05, 24); W.Veg.addStatic('maple', J[0], yJ + 0.25, J[1], 0.9);
      if (W.Net) W.Net.addPad(ring, yJ); W.exclude(J[0], J[1], 0, RJ + 2, RJ + 2, true); (W.addSolid || (q => W.solids.push(q)))({ x: J[0], z: J[1], c: 1, s: 0, x0: -5.4, x1: 5.4, z0: -5.4, z1: 5.4 }); }
    const onRing = (ang) => [J[0] + Math.cos(ang) * (RJ - 0.6), J[1] + Math.sin(ang) * (RJ - 0.6)];
    const angTo = (pt) => Math.atan2(pt[1] - J[1], pt[0] - J[0]);
    // ramp builder: ctrl in world, height profile f(0..1), parapet gaps on the side touching the highway
    const build = (ctrlW, yFn, gapEnd) => { let Lr = 0; for (let i = 1; i < ctrlW.length; i++) Lr += Math.hypot(ctrlW[i][0] - ctrlW[i - 1][0], ctrlW[i][1] - ctrlW[i - 1][1]);
      const g = gapEnd === 'start' ? [[-5, 115]] : gapEnd === 'end' ? [[Lr - 115, Lr + 50]] : [];
      const raw = (sv, p) => { const own = yFn(W.clamp(sv / Lr, 0, 1), p), hy = hwY(p.x, p.z);
          // while the ramp still overlaps the highway deck it rides exactly on it, then eases away
          if (gapEnd === 'start') return sv < 150 ? hy : W.lerp(hy, own, W.smooth(150, 215, sv));
          if (gapEnd === 'end') { const se = Lr - sv; return se < 150 ? hy : W.lerp(hy, own, W.smooth(150, 215, se)); } return own; };
      // dry run for the samples, then a drivable grade line: <= 6.5 %, ducks under the highway with 7 m headroom, ends pinned
      const dry = W.Roads.build(new (W.Buildings._.Geo)(0, 0, 0, 0), ctrlW, RAMP_SPEC, { net: false, noExclude: true, lights: false, trees: false, step: 3, profile: raw, noGuard: true }); W.Roads.list.pop();
      const S = dry.P, n = S.length, Ls = S[n - 1].s, y = S.map(q => raw(q.s, q)), pin = S.map(q => gapEnd === 'start' ? q.s < 120 : gapEnd === 'end' ? Ls - q.s < 120 : false), U = S.map((q, i) => { if (Math.hypot(q.x - J[0], q.z - J[1]) < 45) return 1e9; const h = W.Net.hitsAt(q.x, q.z).filter(t => t.road && t.road.elev && (t.road.half > 20 || t.h > y[i] + 2.5)); return h.length ? Math.min(...h.map(t => t.h)) - 7.2 : 1e9; }), Lo = S.map((q, i) => { if (Math.hypot(q.x - J[0], q.z - J[1]) < 45) return -1e9; const h = W.Net.hitsAt(q.x, q.z).filter(t => t.road && t.road.half < 20 && t.h < y[i] - 2.5); return h.length ? Math.max(...h.map(t => t.h)) + 7.2 : -1e9; });
      pin[0] = pin[0] || gapEnd !== 'start'; pin[n - 1] = pin[n - 1] || gapEnd !== 'end'; const fixed = y.slice();
      { const gr = 0.085, PI = []; for (let i = 0; i < n; i++) if (pin[i]) PI.push(i);
        for (let i = 0; i < n; i++) { if (pin[i]) continue; let lo = -1e9, hi = 1e9; for (const k of PI) { const d = Math.abs(S[i].s - S[k].s) * gr; lo = Math.max(lo, fixed[k] - d); hi = Math.min(hi, fixed[k] + d); }
          y[i] = W.clamp(Math.max(Math.min(y[i], U[i]), Lo[i]), lo, Math.max(lo, hi)); }
        for (let k = 0; k < 2; k++) { for (let i = 1; i < n; i++) y[i] = Math.min(y[i], y[i - 1] + (S[i].s - S[i - 1].s) * gr); for (let i = n - 2; i >= 0; i--) y[i] = Math.min(y[i], y[i + 1] + (S[i + 1].s - S[i].s) * gr); }
        for (let k = 0; k < 6; k++) { const z = y.slice(); for (let i = 1; i < n - 1; i++) if (!pin[i]) y[i] = (z[i - 1] + 2 * z[i] + z[i + 1]) / 4; } }
      const prof = (sv) => { let i = 0; while (i < n - 2 && S[i + 1].s < sv) i++; return W.lerp(y[i], y[i + 1], W.clamp((sv - S[i].s) / ((S[i + 1].s - S[i].s) || 1), 0, 1)); };
      const r = W.Roads.build(G, ctrlW, RAMP_SPEC, { highway: true, hard: true, step: 3, lights: true, trees: false, elev: true, allWalls: true, deck: 1.2, fillBelow: true, noGuard: true, gapsL: g, profile: (sv) => prof(sv) }); out.ramps++; return r; };
    const ease = (a0, b0, f) => W.smooth(a0, b0, f), gnd = (p) => W.Terrain.height(p.x, p.z) + 0.15, rampP = [];
    const crossW = Wp(-125, 71), crossE = Wp(125, 71), yCrossW = W.Terrain.height(crossW[0], crossW[1]) + 10.5, yCrossE = W.Terrain.height(crossE[0], crossE[1]) + 10.5;
    // R1: NB exit (+b side, heading +a) -> stays high over the R4 leg -> drops into J from the -a side
    { const s0 = Wp(-A, 19.6), y0 = at(sC - F * A).y, ctrlW = [s0, Wp(-A + 60, 21), Wp(-250, 30), Wp(-175, 50), Wp(-105, 80), Wp(-50, 98)], ang = angTo(ctrlW[ctrlW.length - 1]); ctrlW.push(onRing(ang));
      const yH = Math.max(y0, yCrossW); rampP.push(build(ctrlW, (f, p) => f < 0.2 ? W.lerp(hwY(p.x, p.z), yH, ease(0.1, 0.2, f)) : W.lerp(yH, yJ, ease(0.52, 1, f)), 'start').P); }
    // R2: J -> NB entry, climbing early so it clears the R3 leg
    { const e0 = Wp(A, 19.6), y1 = at(sC + F * A).y, ctrlW = [Wp(50, 98), Wp(105, 80), Wp(175, 50), Wp(250, 30), Wp(A - 60, 21), e0], ang = angTo(ctrlW[0]); ctrlW.unshift(onRing(ang));
      const yH = Math.max(y1, yCrossE); rampP.push(build(ctrlW, (f, p) => f > 0.8 ? W.lerp(yH, hwY(p.x, p.z), ease(0.8, 0.9, f)) : W.lerp(yJ, yH, ease(0, 0.48, f)), 'end').P); }
    // R3: SB exit (-b side, heading -a) -> down to the ground -> under the bridge at a=+X heading +b -> into J from the +a/+b side
    { const s0 = Wp(A, -19.6), y0 = at(sC + F * A).y, ctrlW = [s0, Wp(A - 60, -21), Wp(250, -34), Wp(190, -58), Wp(X + 18, -78), Wp(X, -60), Wp(X, -30), Wp(X, 0), Wp(X, 30), Wp(X, 60), Wp(X - 5, 95), Wp(X - 25, 125), Wp(55, 135)];
      ctrlW.push(onRing(angTo(ctrlW[ctrlW.length - 1])));
      rampP.push(build(ctrlW, (f, p) => { const tgt = f > 0.85 ? W.lerp(gnd(p), yJ, ease(0.85, 1, f)) : gnd(p); return f < 0.2 ? W.lerp(hwY(p.x, p.z), y0, ease(0.12, 0.2, f)) : W.lerp(y0, tgt, ease(0.12, 0.42, f)); }, 'start').P); }
    // R4: the LOOP. J -> 210-degree loop on the +b side -> straight under the bridge at a=-X heading -b -> climbs to merge SB heading -a
    { const Lc = [-85, 160], R = 40, ctrlW = []; const st = Wp(-30, 128); ctrlW.push(onRing(angTo(st)), st);
      // sweep the loop in the a/b plane from the start angle round to the far (-a) side, ending heading -b at a = Lc.a - R
      const t0 = Math.atan2(128 - Lc[1], -30 - Lc[0]), t1 = Math.PI, span = ((t1 - t0) % 6.2832 + 6.2832) % 6.2832; for (let k = 1; k <= 12; k++) { const th = t0 + span * k / 12; ctrlW.push(Wp(Lc[0] + Math.cos(th) * R, Lc[1] + Math.sin(th) * R)); }
      const ax = Lc[0] - R; // = -125 = -X
      for (const b2 of [110, 60, 30, 0, -30, -60]) ctrlW.push(Wp(ax, b2)); ctrlW.push(Wp(ax - 20, -80), Wp(-195, -58), Wp(-250, -34), Wp(-A + 60, -21), Wp(-A, -19.6));
      const y1 = at(sC - F * A).y;
      rampP.push(build(ctrlW, (f, p) => { const lo = f < 0.1 ? W.lerp(yJ, gnd(p), ease(0, 0.1, f)) : gnd(p); return f > 0.8 ? W.lerp(y1, hwY(p.x, p.z), ease(0.8, 0.88, f)) : W.lerp(lo, y1, ease(0.62, 0.8, f)); }, 'end').P); }
    // piers under the raised ramp sections (never on top of another ramp or the stem)
    const pierM = W.Buildings._.M().concrete, allP = rampP.flat();
    for (const RP of rampP) { let last = -99; for (const p of RP) { const g = W.Terrain.height(p.x, p.z); if (p.y - g < 3.2 || p.s - last < 24) continue;
        if (allP.some(q => q !== p && Math.hypot(q.x - p.x, q.z - p.z) < 11 && p.y - q.y > 2.5) || Math.hypot(p.x - c.x, p.z - c.z) < 30 && false) continue;
        if (P.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 26)) continue;   // under the highway deck itself
        if (W.Net && [[0,0],[4,0],[-4,0],[0,4],[0,-4]].some(([ox, oz]) => W.Net.hitsAt(p.x + ox, p.z + oz).some(h => h.h < p.y - 2.5))) continue;   // never stand on a road below
        last = p.s; const gb = Math.min(g, 0) - 2, rot = Math.atan2(-p.rz, p.rx); G.cyl(pierM, p.x, gb, p.z, 0.9, p.y - 1.3 - gb, 10);
        (W.addSolid || (q => W.solids.push(q)))({ x: p.x, z: p.z, c: Math.cos(rot), s: Math.sin(rot), x0: -1, x1: 1, z0: -1, z1: 1, y0: gb, y1: p.y - 1.5 }); } }
    // the stem: from J (-b side of the ring) under the highway and out to the -b side, ending in a turnaround
    { const s0 = onRing(angTo(Wp(0, 0))), ctrlW = [s0]; for (let b2 = JB - 30; b2 >= -170; b2 -= 17) ctrlW.push(Wp(0, b2));
      const spec = [{ t: 'walk', w: 2 }, { t: 'curb' }, { t: 'lane', d: -1 }, { t: 'lane', d: 1 }, { t: 'curb' }, { t: 'walk', w: 2 }];
      const r = W.Roads.build(G, ctrlW, spec, { hard: true, profile: W.Roads.smoothProfile(ctrlW, 7, 0.15, 6, 0.09), startY: yJ, step: 4, lights: true, trees: false });
      // grade was passed as 0.6 (60 %), so the stem followed every bump and hit ~40 % slopes; it is capped at 9 % now and the ground is cut and filled to meet it
      try { carveCorridor(r.P, 7.5, 24); } catch (e) { console.warn('stem carve', e); }
      const q = r.P[r.P.length - 1], ring = []; for (let k = 0; k < 24; k++) { const a3 = k / 24 * 6.2832; ring.push([q.x + Math.cos(a3) * 11, q.z + Math.sin(a3) * 11]); }
      for (let k = 0; k < 24; k++) { const p1 = ring[k], p2 = ring[(k + 1) % 24]; G.tri(m.asphalt, [q.x, q.y + 0.01, q.z], [p2[0], q.y + 0.01, p2[1]], [p1[0], q.y + 0.01, p1[1]], [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 0], [1, 0], [0, 1]); }
      if (W.Net) W.Net.addPad(ring, q.y + 0.01); }
    out.x = c.x; out.z = c.z; out.J = J; out.yJ = +yJ.toFixed(1); out.sC = Math.round(sC); return out;
  }
  function inBuilt(T, x, z) { const dx = x - T.x, dq = z - T.z; let u = dx * T.c + dq * T.s, v = -dx * T.s + dq * T.c; if (CT.fromW && T.id === 'tanop') [u, v] = CT.fromW(x, z); for (const b of CT.built) if (u > b.u0 - 4 && u < b.u1 + 4 && v > b.v0 - 4 && v < b.v1 + 4) return true; return false; }
  // ---------------- the beach: sand down to the water, a beach road, shops facing the sea across the road ----------------
  function buildBeach(P, tileG, m, rnd, T) {
    const BX = W.Buildings._, sand = BX.solid('beachsand', 0xa88b58, 1), wet = BX.solid('wetsand', 0x7d6644, 1);
    const N = P.map((p, i) => { const pa = P[Math.max(0, i - 1)], pb = P[Math.min(P.length - 1, i + 1)], dx = pb[0] - pa[0], dq = pb[1] - pa[1], ll = Math.hypot(dx, dq) || 1; return [-dq / ll, dx / ll]; });
    const at = (i, o) => [P[i][0] + N[i][0] * o, P[i][1] + N[i][1] * o], G = tileG(P[0][0], P[0][1]);
    // sand: a draped strip from under the water up to the promenade, wet band at the waterline
    const cols = []; for (let o = -44; o <= 22; o += 3) cols.push(o);
    const atf = (fi, o) => { const i = Math.min(P.length - 2, Math.floor(fi)), f = fi - i, a = at(i, o), b = at(i + 1, o); return [W.lerp(a[0], b[0], f), W.lerp(a[1], b[1], f)]; };
    const q = (fi, o) => { const [x, z] = atf(fi, o); let h = -1.2; for (const [dx, dz] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) h = Math.max(h, W.Terrain.height(x + dx, z + dz)); return [x, h + 0.12, z]; };
    for (let fi = 0; fi < P.length - 1.001; fi += 0.25) for (let k = 0; k < cols.length - 1; k++) {
      const A = q(fi, cols[k]), B = q(fi + 0.25, cols[k]), C = q(fi + 0.25, cols[k + 1]), D = q(fi, cols[k + 1]); G.quad(cols[k] < -26 && cols[k] >= -32 ? wet : sand, A, B, C, D, [0, 1, 0], [0, 0, 1, 1]); }
    for (let i = 0; i < P.length - 1; i++) {
      for (const o of [-30, -10, 10]) { const mid = at(i, o); W.exclude(mid[0], mid[1], Math.atan2(-N[i][1], N[i][0]), 10, 11, true); }
    }
    // beach road along the top of the sand (closer to the water than the shops)
    const roadPts = []; for (let i = 0; i < P.length; i += 2) roadPts.push(at(i, 30)); roadPts.push(at(P.length - 1, 30));
    const spec = [{ t: 'walk', w: 4, style: 'pavers' }, { t: 'curb' }, { t: 'park' }, { t: 'lane', d: -1 }, { t: 'lane', d: 1 }, { t: 'park' }, { t: 'curb' }, { t: 'walk', w: 4 }];
    const r = W.Roads.build(G, roadPts, spec, { hard: true, step: 3, lights: true, trees: false }); for (const p of r.P) CT.claim(p.x, p.z, 9);
    // palms + umbrellas + towels + lifeguard towers + volleyball on the sand
    const pole = BX.M().frame, cloth = ['#ff4f6d', '#ffd23f', '#39b8ff', '#ffffff', '#3ed18a', '#ff8a3d'].map((h, k) => BX.solid('umb' + k, parseInt(h.slice(1), 16), 0.7));
    for (let i = 0; i < P.length; i++) {
      const [px, pz] = at(i, 18); if (i % 2 === 0) W.Veg.addStatic('palm', px, W.Terrain.height(px, pz), pz, 0.9 + rnd() * 0.4);
      for (let k = 0; k < 3; k++) { if (rnd() < 0.45) continue; const [ux, uz] = at(i, -12 + rnd() * 22), uy = Math.max(W.Terrain.height(ux, uz), 0) + 0.07, cl = cloth[Math.floor(rnd() * cloth.length)];
        G.cyl(pole, ux, uy, uz, 0.04, 2.3, 6); G.cyl(cl, ux, uy + 2.2, uz, 1.3, 0.12, 10); G.cyl(cl, ux, uy + 2.32, uz, 0.7, 0.1, 10); const tw = at(i, -12 + rnd() * 22); G.box(cloth[Math.floor(rnd() * cloth.length)], tw[0], Math.max(W.Terrain.height(tw[0], tw[1]), 0) + 0.08, tw[1], 0.9, 0.02, 1.8, rnd() * 3); }
      if (i % 12 === 6) { const [lx, lz] = at(i, -6), ly = Math.max(W.Terrain.height(lx, lz), 0); for (const [a, b] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) G.box(BX.solid('lgwood', 0xe8e2d2, 0.8), lx + a, ly, lz + b, 0.15, 2.6, 0.15, 0); G.box(BX.solid('lgcab', 0xf2efe6, 0.7), lx, ly + 2.6, lz, 2.2, 1.6, 2.2, 0); G.box(BX.solid('lgroof', 0xd7262b, 0.7), lx, ly + 4.2, lz, 2.6, 0.2, 2.6, 0); }
      if (i % 16 === 10) { const [vx, vz] = at(i, 4), vy = W.Terrain.height(vx, vz), rot = Math.atan2(-N[i][1], N[i][0]) + Math.PI / 2; for (const s of [-4.5, 4.5]) { const q = BX.rotp([s, 0], rot, vx, vz); G.cyl(pole, q[0], vy, q[1], 0.06, 2.5, 6); } G.box(BX.solid('vbnet', 0xf4f4f4, 0.9), vx, vy + 1.6, vz, 9, 0.9, 0.04, rot); }
    }
    // shops behind the road, fronts facing the sea: pastel boardwalk stores with awnings and neon signs
    const pastel = [0xf6c1c7, 0xffe3a3, 0xb7e4f7, 0xc9f2c7, 0xf7d0b0, 0xe2c9f5, 0xffffff, 0x9fe3d8].map((h, k) => BX.solid('beachshop' + k, h, 0.8)), glow = BX.M().glow;
    const NEON = [[1, 0.1, 0.5], [0.1, 0.8, 1], [1, 0.6, 0.1], [0.4, 1, 0.3], [0.7, 0.2, 1]], roofM = BX.M().roof, glass = BX.M().glassRail || BX.M().dark;
    let n = 0;
    for (let i = 1; i < P.length - 1; i++) {
      if (rnd() < 0.15) continue; const w = 9 + rnd() * 8, d = 11 + rnd() * 4, h = rnd() < 0.3 ? 7.5 : 4.6, off = 30 + 14 + d / 2, [x, z] = at(i, off), rot = Math.atan2(-N[i][0], -N[i][1]);
      let ok = true; for (const [lx, lz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) { const q = BX.rotp([lx, lz], rot, x, z); if (W.Terrain.height(q[0], q[1]) < 2.2 || W.roadAt(q[0], q[1]) || !CT.ok(q[0], q[1]) || inBuilt(T, q[0], q[1])) ok = false; } if (!ok) continue;
      const y = W.Terrain.height(x, z), Gs = tileG(x, z), col = pastel[Math.floor(rnd() * pastel.length)], L = (lx, lz) => BX.rotp([lx, lz], rot, x, z);
      Gs.box(col, x, y - 0.3, z, w, h + 0.3, d, rot); Gs.box(roofM, x, y + h, z, w + 0.4, 0.3, d + 0.4, rot);
      const f = L(0, d / 2 + 0.05); Gs.box(glass, f[0], y + 0.3, f[1], w * 0.75, 2.6, 0.08, rot);
      const aw = L(0, d / 2 + 1.1); Gs.box(pastel[(Math.floor(rnd() * 8))], aw[0], y + 3.0, aw[1], w - 0.6, 0.15, 2.2, rot);
      const sg = L(0, d / 2 + 0.12); Gs.box(glow, sg[0], y + 3.5, sg[1], Math.min(w * 0.6, 7), 0.7, 0.1, rot, NEON[Math.floor(rnd() * NEON.length)]);
      const pa = L(0, d / 2 + 3.5); Gs.box(BX.solid('patio', 0xcbb896, 0.9), pa[0], y - 0.2, pa[1], w, 0.3, 4.6, rot);
      (W.addSolid || (s => W.solids.push(s)))({ x, z, c: Math.cos(rot), s: Math.sin(rot), x0: -w / 2, x1: w / 2, z0: -d / 2, z1: d / 2 }); CT.claim(x, z, Math.max(w, d) / 2 + 3); n++;
      i += Math.max(0, Math.round(w / 18) - 0);
    }
    const mid = at(Math.floor(P.length / 2), 0);
    return { len: P.length * 18, shops: n, x: mid[0], z: mid[1], y: W.Terrain.height(mid[0], mid[1]) };
  }

  function paveBlock(G, toW, u0, u1, v0, v1, y, mat, tile) {
    const P = (u, v) => { const w = toW(u, v); return [w[0], y, w[1]]; }, A = P(u0, v0), B = P(u1, v0), C2 = P(u1, v1), D = P(u0, v1), uv = (p) => [p[0] / tile, p[2] / tile];
    G.tri(mat, A, C2, B, [0, 1, 0], [0, 1, 0], [0, 1, 0], uv(A), uv(C2), uv(B)); G.tri(mat, A, D, C2, [0, 1, 0], [0, 1, 0], [0, 1, 0], uv(A), uv(D), uv(C2));
  }
  function parkBlock(toW, cu, cv, W0, H0, T, rnd, dens) {
    const [x, z] = toW(cu, cv);
    W.lawns.push({ x, z, c: Math.cos(-T.rot), s: Math.sin(-T.rot), x0: -W0 / 2, x1: W0 / 2, z0: -H0 / 2, z1: H0 / 2 });
    const n = Math.floor(W0 * H0 / 320 * dens);
    for (let k = 0; k < n; k++) { const u = cu + (rnd() - 0.5) * (W0 - 8), v = cv + (rnd() - 0.5) * (H0 - 8), [tx, tz] = toW(u, v), h = W.Terrain.height(tx, tz); if (h < 2.5 || W.roadAt(tx, tz)) continue; W.Veg.addStatic(rnd() < 0.4 ? 'maple' : rnd() < 0.5 ? 'oak' : rnd() < 0.5 ? 'cypress' : 'spruce', tx, h - 0.1, tz, 0.8 + rnd() * 0.4); }
  }
})();
