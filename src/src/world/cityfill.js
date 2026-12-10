// =====================================================================
// TANOP ISLANDS - City filler
//  Lays a street grid over every city pad (skipping water, the showroom,
//  the Road Lab and the dyke), builds clean junctions (filleted curbs,
//  crosswalks with ramps, stop signs / signals), cul-de-sacs at dead ends,
//  then fills each block by city character: suburban houses, townhouses,
//  apartments, shop strips with parking, parks, plazas and towers.
//  Buildings and props are GPU-instanced prototypes: full detail near the
//  camera, cheap stand-in boxes further out, so low-end PCs stay smooth.
//  Tanop City also gets an elevated freeway with on/off ramps every few blocks.
// =====================================================================
(function () {
  const W = window.W, F = (W.Fill = { protos: {}, places: [], chunks: [], stats: {} });
  const RF = 6;                                   // corner fillet radius (curb line)
  const KIND = {                                  // asphalt half-width, boulevard, sidewalk, lamp spacing
    local: { a: 5, grass: 1.8, walk: 2.0, lamp: 40 },
    urban: { a: 7, grass: 0, walk: 4.2, lamp: 30, pavers: true, lines: true },
    arterial: { a: 8.8, grass: 1.5, walk: 2.6, lamp: 32, lines: true, median: 3.2 }
  };
  // warp = how far junctions are pushed around (u, v metres): the bigger, the more the streets wind
  const STYLE = {
    tanop: { sx: 112, sz: 96, road: 'urban', warp: [10, 8], arterial: true, mix: { towers: 3, apartments: 3, shops: 2, plaza: 1, park: 1, townhouses: 1 } },
    york: { sx: 128, sz: 100, road: 'local', warp: [24, 17], arterial: true, mix: { houses: 6, townhouses: 2, apartments: 1, park: 1, shops: 1 } },
    ashino: { sx: 120, sz: 110, road: 'urban', warp: [12, 10], arterial: true, mix: { apartments: 5, shops: 3, parking: 2, houses: 2, park: 1 } },
    alka: { sx: 128, sz: 100, road: 'local', warp: [26, 18], arterial: true, mix: { houses: 5, townhouses: 2, shops: 2, park: 2, plaza: 1 } },
    souletson: { sx: 116, sz: 96, road: 'local', warp: [28, 20], arterial: false, mix: { houses: 6, shops: 1, park: 2 } },
    tuski: { sx: 132, sz: 102, road: 'local', warp: [30, 20], arterial: true, mix: { houses: 6, townhouses: 1, apartments: 1, park: 2 } },
    dagger: { sx: 132, sz: 100, road: 'local', warp: [26, 18], arterial: true, mix: { houses: 5, shops: 2, park: 2, apartments: 1 } }
  };
  const HOUSE_PROTOS = [], TOWN_PROTOS = [], APT_PROTOS = [], SHOP_PROTOS = [], TOWER_PROTOS = [], CARS = [];
  const pick = (mix, r) => { const t = Object.values(mix).reduce((a, b) => a + b, 0); let x = r * t; for (const [k, v] of Object.entries(mix)) { if ((x -= v) < 0) return k; } return Object.keys(mix)[0]; };
  const BL = () => W.Buildings._, RD = () => W.Roads;
  let Rm = null;                                   // road materials

  // ---------------- chunks (world-space merged geometry, culled by distance) ----------------
  const CH = 480, chunkMap = new Map();
  function chunk(x, z) { const i = Math.floor(x / CH), j = Math.floor(z / CH), k = i * 10007 + j; let c = chunkMap.get(k); if (!c) { c = { G: new (BL().Geo)(0, 0, 0, 0), x: (i + 0.5) * CH, z: (j + 0.5) * CH, wires: [] }; chunkMap.set(k, c); } return c; }
  let farG = null;  // always-visible low-detail road map

  // ---------------- prototypes (built once, instanced everywhere) ----------------
  function proto(name, build, o) {
    o = o || {}; const G = new (BL().Geo)(0, 0, 0, 0); G.front = o.front !== undefined ? o.front : 12; G.lineY = 0.15; if (o.lotW) G.lotW = o.lotW;
    const prevVar = W.Buildings.houseVar, nb = W.Buildings.blinkers.length; W.Buildings.houseVar = o.var || null; build(G, W.rng(o.seed || 1)); W.Buildings.houseVar = prevVar; const blink = W.Buildings.blinkers.splice(nb);
    const parts = []; let tris = 0, b = [1e9, -1e9, 1e9, -1e9, 0];
    for (const k in G.parts) { const P = G.parts[k]; if (!P.p.length) continue; const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(P.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(P.col, 3));
      g.computeBoundingSphere(); parts.push({ g, m: P.m, n: P.p.length / 3 }); tris += P.p.length / 9;
      for (let i = 0; i < P.p.length; i += 3) { if (P.p[i + 1] < 2.2) continue; b[0] = Math.min(b[0], P.p[i]); b[1] = Math.max(b[1], P.p[i]); b[2] = Math.min(b[2], P.p[i + 2]); b[3] = Math.max(b[3], P.p[i + 2]); b[4] = Math.max(b[4], P.p[i + 1]); } }
    if (b[0] > b[1]) b = [-1, 1, -1, 1, 1];
    const pr = { name, parts, tris, body: b, solid: G.solid, lawn: G.lawn, trees: G.trees || [], paved: G.paved || [], drives: G.drives || [], lot: o.lotW || 24, blink, kind: o.kind || 'house', col: o.col || 0x9a958c, mats: o.facade || null, list: [], meshes: null, far: o.far !== undefined ? o.far : 1 };
    F.protos[name] = pr; return pr;
  }
  // ---- procedural prototypes ----
  function boxProps() { const m = BL().M(), s = BL().solid; return { m, s }; }
  function buildCar(G, r, col, kind) {
    const { s } = boxProps(), body = s('car_' + col.toString(16), col, 0.35, 0.6), glass = s('carglass', 0x1a2026, 0.1, 0.8), tyre = s('tyre', 0x151515, 0.9, 0), chrome = s('chrome', 0xbfc4c8, 0.2, 0.9), lamp = s('carlamp', 0xfff2d0, 0.3, 0, 0x332a1a), tail = s('cartail', 0x8a1010, 0.4, 0, 0x220000);
    const L = kind === 'suv' ? 4.8 : kind === 'pickup' ? 5.4 : 4.5, Wd = kind === 'suv' ? 1.95 : 1.82, H0 = kind === 'suv' ? 0.45 : 0.32, Hb = kind === 'suv' ? 0.95 : 0.72;
    G.box(body, 0, H0, 0, Wd, Hb - H0 + 0.2, L);
    if (kind === 'pickup') { G.box(body, 0, Hb + 0.2, 0.6, Wd - 0.1, 0.75, 2.0); G.box(glass, 0, Hb + 0.35, 1.62, Wd - 0.25, 0.5, 0.04); G.box(body, 0, Hb + 0.2, -1.6, Wd, 0.35, 0.06); }
    else { const cl = kind === 'suv' ? 2.9 : 2.4, cz = kind === 'suv' ? -0.2 : -0.15; G.box(glass, 0, Hb + 0.2, cz, Wd - 0.16, kind === 'suv' ? 0.72 : 0.55, cl); G.box(body, 0, Hb + 0.2 + (kind === 'suv' ? 0.72 : 0.55), cz, Wd - 0.12, 0.06, cl - 0.3); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * (Wd / 2 - 0.12), z = sz * (L / 2 - 0.85); G.cyl(tyre, x, 0, z, 0.36, 0.01, 10); G.box(tyre, x, 0.02, z, 0.24, 0.66, 0.66); G.box(chrome, x + sx * 0.12, 0.2, z, 0.02, 0.3, 0.3); }
    for (const sx of [-1, 1]) { G.box(lamp, sx * (Wd / 2 - 0.3), H0 + 0.35, L / 2 + 0.01, 0.4, 0.14, 0.04); G.box(tail, sx * (Wd / 2 - 0.25), H0 + 0.4, -L / 2 - 0.01, 0.35, 0.14, 0.04); }
    G.box(chrome, 0, H0 + 0.05, L / 2 + 0.02, Wd - 0.2, 0.12, 0.06); G.box(chrome, 0, H0 + 0.05, -L / 2 - 0.02, Wd - 0.2, 0.12, 0.06);
  }
  function buildBins(G) { const { s } = boxProps(); [[0x1d1f22, -0.75], [0x1f5fbf, 0], [0x2f7a3a, 0.75]].forEach(([c, x]) => { const m = s('bin' + c.toString(16), c, 0.6); G.box(m, x, 0, 0, 0.62, 1.0, 0.72); G.box(m, x, 1.0, -0.04, 0.66, 0.05, 0.8); G.box(s('tyre', 0x151515, 0.9), x, 0.02, -0.38, 0.6, 0.18, 0.08); }); }
  function buildHoop(G) { const { m, s } = boxProps(); G.cyl(m.frame, 0, 0, 0, 0.07, 3.05, 8); G.box(s('backboard', 0xf2f2f2, 0.4), 0, 2.85, 0.45, 1.2, 0.8, 0.04); G.box(s('rim', 0xd9531e, 0.4, 0.6), 0, 3.05, 0.72, 0.45, 0.03, 0.45); G.box(m.frame, 0, 2.95, 0.22, 0.06, 0.06, 0.45); }
  function buildHydrant(G) { const { s } = boxProps(), r = s('hydrant', 0xb81a1a, 0.45, 0.25), y = s('hydrantcap', 0xe8c21a, 0.45, 0.25), b = s('hydbolt', 0x6d6f71, 0.4, 0.8), c = s('hydchain', 0x8a8c8e, 0.35, 0.9);
    G.cyl(b, 0, -0.05, 0, 0.24, 0.08, 14); G.cyl(r, 0, 0.03, 0, 0.21, 0.06, 14); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; G.cyl(b, Math.cos(a) * 0.2, 0.09, Math.sin(a) * 0.2, 0.018, 0.03, 6); }
    G.cyl(r, 0, 0.09, 0, 0.16, 0.56, 14); G.cyl(r, 0, 0.65, 0, 0.185, 0.05, 14); G.cyl(y, 0, 0.7, 0, 0.165, 0.09, 14); G.cyl(y, 0, 0.79, 0, 0.11, 0.06, 12); G.cyl(b, 0, 0.85, 0, 0.035, 0.05, 5);
    for (const [ax, az, rr] of [[0.2, 0, 0.06], [-0.2, 0, 0.06], [0, 0.21, 0.085]]) { G.box(r, ax * 0.85, 0.42, az * 0.85, ax ? 0.14 : 0.18, rr * 2.2, az ? 0.14 : 0.18); G.box(y, ax * 1.15, 0.42, az * 1.15, ax ? 0.06 : rr * 2.1, rr * 2.1, az ? 0.06 : rr * 2.1); }
    G.box(c, 0.16, 0.36, 0.1, 0.012, 0.012, 0.16); }
  function buildPlayground(G) {
    const { m, s } = boxProps(), red = s('play_red', 0xd0402a, 0.6), yel = s('play_yel', 0xe8c21a, 0.6), blu = s('play_blu', 0x2a6fd0, 0.6), chip = s('woodchip', 0x8a6040, 1);
    G.box(chip, 0, -0.25, 0, 18, 0.3, 14);
    for (const [x, z] of [[-3, -2], [1, -2], [-3, 2], [1, 2]]) G.box(m.frame, x, 0, z, 0.15, 3.2, 0.15);
    G.box(yel, -1, 1.6, 0, 4.3, 0.12, 4.3); G.box(red, -1, 3.2, 0, 4.6, 0.25, 4.6); // deck + roof
    { const sl = s('slide', 0x2a9d6f, 0.4); for (let i = 0; i < 8; i++) G.box(sl, 1.2 + i * 0.45, 1.6 - i * 0.2, 0, 0.5, 0.06, 0.9); }
    for (let i = 0; i < 6; i++) G.box(blu, -3.6 - i * 0.3, i * 0.27, 0, 0.3, 0.06, 0.8);
    // swing set
    G.box(m.frame, -2, 2.6, 5.5, 6.5, 0.12, 0.12); for (const x of [-5.2, 1.2]) for (const dz of [-0.9, 0.9]) G.box(m.frame, x, 0, 5.5 + dz, 0.1, 2.65, 0.1);
    for (const x of [-3.6, -2, -0.4]) { G.box(m.frame, x - 0.25, 0.55, 5.5, 0.02, 2.05, 0.02); G.box(m.frame, x + 0.25, 0.55, 5.5, 0.02, 2.05, 0.02); G.box(s('swingseat', 0x222222, 0.8), x, 0.5, 5.5, 0.6, 0.05, 0.25); }
    // spring rider + bench
    G.cyl(m.frame, 5, 0, -4, 0.06, 0.5, 6); G.box(yel, 5, 0.5, -4, 0.35, 0.45, 0.8);
    G.box(m.wood, 6, 0.45, 4, 2, 0.06, 0.5); G.box(m.frame, 6, 0, 4, 1.8, 0.45, 0.06);
  }
  function buildGoal(G) { const { s } = boxProps(), w = s('goalpost', 0xf4f4f4, 0.4); G.box(w, -3.66, 0, 0, 0.12, 2.44, 0.12); G.box(w, 3.66, 0, 0, 0.12, 2.44, 0.12); G.box(w, 0, 2.44, 0, 7.44, 0.12, 0.12); G.box(s('net', 0xdddddd, 0.9), 0, 0, -1.6, 7.3, 2.3, 0.02); }
  // apartment block: facade texture walls (lit windows at night), roof parapet, balconies, entrance canopy
  function buildApartment(G, r, o) {
    const { m } = boxProps(), FL = 3.6, H = o.floors * FL, fac = BL().facadeMat(o.style), ring = BL().poly.rect(o.w, o.d);
    G.prism(fac, ring, 0, H); G.cap(m.roof, ring, H); G.prism(m.concrete, BL().poly.rect(o.w + 0.4, o.d + 0.4), H, H + 1.1); G.cap(m.concrete, BL().poly.rect(o.w + 0.4, o.d + 0.4), H + 1.1);
    G.box(m.concrete, 0, 0, o.d / 2 + 0.01, o.w + 0.02, 0.5, 0.02);
    if (o.balc) for (let f = 1; f < o.floors; f++) for (let x = -o.w / 2 + 3; x < o.w / 2 - 2; x += 6) { G.box(m.concrete, x, f * FL, o.d / 2 + 0.7, 3.2, 0.18, 1.4); G.box(m.glassRail, x, f * FL + 0.18, o.d / 2 + 1.38, 3.2, 1.0, 0.04); }
    G.box(m.dark, 0, 3.3, o.d / 2 + 1.2, 6, 0.2, 2.4); G.box(m.glow, 0, 0.1, o.d / 2 + 0.03, 3, 2.6, 0.05, 0, [2.0, 1.8, 1.5]);
    G.box(m.frame, o.w / 2 - 4, H + 1.1, -2, 3, 2, 3); // rooftop unit
    G.solid = { x0: -o.w / 2 - 0.3, x1: o.w / 2 + 0.3, z0: -o.d / 2 - 0.3, z1: o.d / 2 + 0.6 };
  }
  // shop strip: storefront glass with lit interiors, brick or stucco upper floor, awnings, glowing sign boards
  const SIGNS = [[1.0, 0.25, 0.35], [0.2, 0.75, 1.0], [1.0, 0.75, 0.2], [0.3, 1.0, 0.45], [0.9, 0.35, 1.0], [1.0, 1.0, 1.0]];
  function buildShops(G, r, o) {
    const { m, s } = boxProps(), w = o.units * 9, d = 16, up = o.upper ? BL().facadeMat(o.upper) : s('stucco_' + o.tone.toString(16), o.tone, 0.85);
    G.prism(m.store, BL().poly.rect(w, d), 0, 4.4); G.prism(up, BL().poly.rect(w, d), 4.4, o.upper ? 4.4 + 3.6 * o.floors : 8); const top = o.upper ? 4.4 + 3.6 * o.floors : 8; G.cap(m.roof, BL().poly.rect(w, d), top);
    G.prism(m.concrete, BL().poly.rect(w + 0.3, d + 0.3), top, top + 0.8);
    for (let i = 0; i < o.units; i++) { const x = -w / 2 + 4.5 + i * 9, c = SIGNS[Math.floor(r() * SIGNS.length)], aw = s('awning' + (i % 4), [0x8a1d1d, 0x1d4f8a, 0x2f6b3a, 0x333333][(i + o.seed) % 4], 0.8), fz = d / 2;
      const trim = s('shoptrim' + ((i + o.seed) % 3), [0x2b2f33, 0x5a3b26, 0xd8d2c4][(i + o.seed) % 3], 0.5, 0.3), kick = s('kickplate', 0x3d3a37, 0.7), metal = s('shopmetal', 0x9aa0a6, 0.35, 0.8), dk = (i + o.seed) % 2;
      // lit interior seen through the glass, with shelving / counter silhouettes and a pendant light row
      G.box(m.glow, x, 0.5, fz - 0.6, 7.4, 2.7, 0.04, 0, [1.5 + r() * 0.5, 1.3 + r() * 0.3, 1.0]);
      for (let k = -2; k <= 2; k++) if (k !== (dk ? -1 : 1)) G.box(m.dark, x + k * 1.5, 0.5, fz - 0.45, 0.9, 0.6 + r() * 1.2, 0.3);   // shelves / racks
      for (let k = -1; k <= 1; k++) G.box(m.glow, x + k * 2.2, 2.75, fz - 0.4, 0.5, 0.08, 0.5, 0, [2, 1.8, 1.4]);
      // shopfront: stone bulkhead, slim frame, mullions, transom, recessed door with handle
      G.box(kick, x, 0, fz + 0.02, 7.6, 0.5, 0.14);
      G.box(m.glassRail, x, 0.5, fz - 0.05, 7.4, 2.75, 0.03);
      for (const xx of [-3.75, 3.75]) G.box(trim, x + xx, 0, fz + 0.02, 0.16, 3.3, 0.16);
      for (const xx of [-1.4, 1.4]) G.box(trim, x + xx, 0.5, fz + 0.02, 0.07, 2.8, 0.09);
      G.box(trim, x, 2.55, fz + 0.02, 7.5, 0.1, 0.12); G.box(trim, x, 3.2, fz + 0.02, 7.6, 0.12, 0.16);
      const dx = x + (dk ? -2.6 : 2.6); G.box(m.dark, dx, 0, fz - 0.35, 1.2, 2.4, 0.06); G.box(trim, dx, 2.4, fz - 0.2, 1.4, 0.1, 0.5); G.box(metal, dx + 0.45, 1.0, fz - 0.28, 0.04, 0.5, 0.06);
      G.box(kick, dx, 0, fz - 0.1, 1.4, 0.04, 0.6);   // threshold
      // pilasters between units, sign band, gooseneck lamps, blade sign
      G.box(o.upper ? m.concrete : trim, x - 4.5, 0, fz + 0.12, 0.5, 4.4, 0.3);
      G.box(m.dark, x, 3.75, fz + 0.08, 6.5, 0.6, 0.12); G.box(m.glow, x, 3.82, fz + 0.15, 5.8, 0.42, 0.02, 0, [c[0] * 2.4, c[1] * 2.4, c[2] * 2.4]);
      for (const xx of [-2.6, 0, 2.6]) { G.box(metal, x + xx, 4.25, fz + 0.2, 0.04, 0.04, 0.5); G.box(metal, x + xx, 4.17, fz + 0.45, 0.22, 0.08, 0.14); }
      if (r() < 0.5) { G.box(metal, x + 3.6, 3.2, fz + 0.5, 0.04, 0.04, 0.8); G.box(m.glow, x + 3.6, 2.4, fz + 0.9, 0.06, 0.8, 0.6, 0, [c[0] * 1.8, c[1] * 1.8, c[2] * 1.8]); }
      // awning with valance and side cheeks (some units have none, like real strips)
      if ((i + o.seed) % 3 !== 2) { G.box(aw, x, 3.4, fz + 0.9, 7.6, 0.12, 1.8); G.box(aw, x, 3.0, fz + 1.78, 7.6, 0.45, 0.06); for (const xx of [-3.8, 3.8]) G.box(aw, x + xx, 3.0, fz + 0.9, 0.05, 0.5, 1.8); G.box(metal, x, 3.38, fz + 1.8, 7.6, 0.04, 0.04); }
      // sidewalk life: A-frame board, planter, bench or bike rack
      const pick = r(); if (pick < 0.35) { G.box(m.dark, x - 1, 0, fz + 1.4, 0.6, 0.9, 0.06, 0.2); } else if (pick < 0.65) { G.box(kick, x + 1.5, 0, fz + 0.6, 1.2, 0.5, 0.5); G.box(s('shrub', 0x2f5a2a, 0.9), x + 1.5, 0.5, fz + 0.6, 1.0, 0.45, 0.4); } else if (pick < 0.85) { G.box(s('bench', 0x6a4a30, 0.8), x - 1.5, 0.42, fz + 0.7, 1.6, 0.06, 0.45); for (const xx of [-0.7, 0.7]) G.box(metal, x - 1.5 + xx, 0, fz + 0.7, 0.06, 0.42, 0.4); }
      else for (const xx of [-0.6, 0, 0.6]) G.box(metal, x + 1 + xx, 0, fz + 1.1, 0.05, 0.8, 0.6);
      // upper floor: windows with sills when it is plain stucco
      if (!o.upper) for (const xx of [-2.4, 0, 2.4]) { G.box(m.dark, x + xx, 5.2, fz + 0.03, 1.3, 1.7, 0.04); G.box(trim, x + xx, 5.1, fz + 0.06, 1.5, 0.1, 0.16); G.box(trim, x + xx, 6.9, fz + 0.06, 1.5, 0.1, 0.08); }
      // rear: service door, dumpster-side light
      G.box(m.dark, x, 0, -fz - 0.03, 1.1, 2.2, 0.04); G.box(m.glow, x, 2.4, -fz - 0.08, 0.3, 0.15, 0.1, 0, [2, 1.7, 1.2]);
      // roof plant
      if (r() < 0.6) { G.box(s('twplant', 0xb9bcbf, 0.7, 0.2), x + (r() - 0.5) * 4, top, (r() - 0.5) * 6, 1.8, 1.0, 1.4); }
    }
    G.solid = { x0: -w / 2 - 0.3, x1: w / 2 + 0.3, z0: -d / 2 - 0.3, z1: d / 2 + 0.3 };
  }
  // ---------------- instancing: near = full detail, far = stand-in box ----------------
  const PC = 100, pcells = new Map();
  function place(pr, x, y, z, rot, scale) {
    const M4 = new THREE.Matrix4().makeRotationY(rot); if (scale) M4.scale(new THREE.Vector3(scale, scale, scale)); M4.setPosition(x, y, z);
    const p = { pr, x, y, z, rot, e: M4.elements.slice() }; F.places.push(p); pr.list.push(p);
    for (const b of pr.blink) { const q = L2W(p, b[0], b[2]); W.Buildings.blinkers.push([q[0], y + b[1], q[1]]); }
    const k = Math.floor(x / PC) * 100003 + Math.floor(z / PC); (pcells.get(k) || pcells.set(k, []).get(k)).push(p); return p;
  }
  // world helpers for a placed prototype's local rectangles
  const L2W = (p, lx, lz) => [p.x + lx * Math.cos(p.rot) + lz * Math.sin(p.rot), p.z - lx * Math.sin(p.rot) + lz * Math.cos(p.rot)];
  function register(p) {
    const pr = p.pr, c = Math.cos(p.rot), s = Math.sin(p.rot);
    if (pr.solid) W.addSolid(Object.assign({ x: p.x, z: p.z, c, s }, pr.solid));
    if (pr.lawn) W.lawns.push(Object.assign({ x: p.x, z: p.z, c, s }, pr.lawn));
    for (const r of pr.paved) W.pave(p.x, p.z, p.rot, r[0], r[1], r[2], r[3]);
    for (const t of pr.trees) { const q = L2W(p, t[1], t[2]); W.Veg.addStatic(t[0], q[0], W.Terrain.height(q[0], q[1]) - 0.1, q[1], t[3]); }
  }
  let farMesh = null; const farMat = new THREE.MeshStandardMaterial({ vertexColors: false, roughness: 0.85, side: THREE.DoubleSide }), farU = { uNight: { value: 0 } };
  // stand-ins draw a window grid from world position (floors every 3.6 m, bays every 1.6 m); windows glow at night
  farMat.onBeforeCompile = (sh) => { sh.uniforms.uNight = farU.uNight; sh.uniforms.uOcc = W.Buildings.occ;
    sh.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec4 wp4 = modelMatrix * instanceMatrix * vec4(position, 1.0); vWP = wp4.xyz; vWN = normalize(mat3(modelMatrix * instanceMatrix) * normal);');
    sh.fragmentShader = 'uniform float uNight, uOcc; varying vec3 vWP; varying vec3 vWN;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 tg = normalize(vec2(-vWN.z, vWN.x) + 1e-5); float along = dot(vWP.xz, tg), fl = fract(vWP.y / 3.6), bay = fract(along / 1.6);
        float win = (1.0 - step(0.6, abs(vWN.y))) * step(1.2, vWP.y - 0.0) * step(0.28, fl) * step(fl, 0.82) * step(0.18, bay) * step(bay, 0.86);
        float lit = step(fract(sin(dot(vec2(floor(along / 1.6), floor(vWP.y / 3.6)), vec2(12.9898, 78.233))) * 43758.5453), uOcc);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.08, 0.1, 0.13), win * 0.85);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += win * lit * uNight * vec3(1.6, 1.25, 0.8);'); };
  W.noFlip(farMat);
  function finishInstancing(scene) {
    for (const k in F.protos) { const pr = F.protos[k]; if (!pr.list.length) continue;
      pr.meshes = pr.parts.map(pt => { const im = new THREE.InstancedMesh(pt.g, pt.m, pr.list.length); im.count = 0; im.frustumCulled = false; im.castShadow = pr.kind !== 'prop'; im.receiveShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im); return im; }); }
    // far stand-ins: one box per building, coloured per prototype, windows hinted by a lit band at night
    const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); const n = F.places.filter(p => p.pr.far).length;
    farMesh = new THREE.InstancedMesh(g, farMat, Math.max(1, n)); farMesh.count = 0; farMesh.frustumCulled = false; farMesh.castShadow = false; farMesh.receiveShadow = true; farMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); farMesh.setColorAt(0, new THREE.Color()); scene.add(farMesh);
    F.farMesh = farMesh;
  }
  let last = { x: 1e9, z: 1e9, r: 0, t: 0 }; const C3 = new THREE.Color(), M4 = new THREE.Matrix4(), S3 = new THREE.Vector3(), V3 = new THREE.Vector3(), Q = new THREE.Quaternion(), YAX = new THREE.Vector3(0, 1, 0);
  F.forceUpdate = () => { last.x = 1e9; };
  // view-cone test (perf.js); radius/height cached per prototype
  function vis(p) { const pr = p.pr; if (pr._rad === undefined) { const b = pr.body; pr._rad = b ? Math.hypot(b[1] - b[0], b[3] - b[2]) / 2 + (b[4] || 10) / 2 : pr.kind === 'prop' ? 4 : 25; pr._cy = b ? (b[4] || 10) / 2 : 5; } return !W.Cull || W.Cull.sees(p.x, p.y + pr._cy, p.z, pr._rad); }
  F.update = function (cam) {
    if (!farMesh) return; farU.uNight.value = W.Sky.cur.stars; const q = W.Settings.data, cine = (W.state === 'cutscene' || !W.state), nearR = cine ? 650 : W.clamp((q.treeNear || 60) * 1.6 + 100, 180, 650), far = Math.max(cine ? 3400 : 0, Math.min(q.viewDist || 1600, 5000)), tw = performance.now();
    for (const c of F.chunks) c.g.visible = Math.hypot(c.x - cam.x, c.z - cam.z) < (cine ? far : Math.min(far * 0.6, 1500)) + CH;
    if (Math.hypot(cam.x - last.x, cam.z - last.z) < 22 && last.r === nearR && last.c === cine && tw - last.t < 4000 && !(W.Cull && W.Cull.turned)) return; last = { x: cam.x, z: cam.z, r: nearR, t: tw, c: cine };
    for (const k in F.protos) { const pr = F.protos[k]; if (pr.meshes) for (const im of pr.meshes) im.count = 0; }
    const r2 = nearR * nearR, i0 = Math.floor((cam.x - nearR) / PC), i1 = Math.floor((cam.x + nearR) / PC), j0 = Math.floor((cam.z - nearR) / PC), j1 = Math.floor((cam.z + nearR) / PC);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const l = pcells.get(i * 100003 + j); if (!l) continue;
      for (const p of l) { if (p.hidden) continue; const dd = (p.x - cam.x) ** 2 + (p.z - cam.z) ** 2, lim = p.pr.kind === 'tower' ? r2 * 9 : p.pr.kind === 'prop' ? r2 * 0.45 : r2; if (dd > lim) continue; p.near = true; if (!vis(p)) continue;
        for (const im of p.pr.meshes) { im.instanceMatrix.array.set(p.e, im.count * 16); im.count++; } } }
    // towers stay detailed much further out (they define the skyline): include them from a wider ring
    for (const p of F.places) if (p.pr.kind === 'tower' && !p.near) { const dd = (p.x - cam.x) ** 2 + (p.z - cam.z) ** 2; if (dd < r2 * 9) { p.near = true; if (!vis(p)) continue; for (const im of p.pr.meshes) { im.instanceMatrix.array.set(p.e, im.count * 16); im.count++; } p.near = true; } }
    let n = 0; const f2 = far * far;
    for (const p of F.places) { const was = p.near; p.near = false; if (was || !p.pr.far || p.hidden) continue; const dd = (p.x - cam.x) ** 2 + (p.z - cam.z) ** 2; if (dd > f2 || !vis(p)) continue; const b = p.pr.body;
      Q.setFromAxisAngle(YAX, p.rot); const cx = (b[0] + b[1]) / 2, cz = (b[2] + b[3]) / 2, q2 = L2W(p, cx, cz); V3.set(q2[0], p.y, q2[1]); S3.set(b[1] - b[0], b[4], b[3] - b[2]); M4.compose(V3, Q, S3); farMesh.setMatrixAt(n, M4); C3.setHex(p.pr.col); farMesh.setColorAt(n, C3); n++; }
    farMesh.count = n; farMesh.instanceMatrix.needsUpdate = true; if (farMesh.instanceColor) farMesh.instanceColor.needsUpdate = true;
    for (const k in F.protos) { const pr = F.protos[k]; if (pr.meshes) for (const im of pr.meshes) { im.instanceMatrix.needsUpdate = true; im.visible = im.count > 0; } }
    farMesh.visible = n > 0;
  };

  // ---------------- organic street layout ----------------
  // A grid is only the skeleton: nodes are warped by smooth waves so every street winds, whole lines are
  // splined so curves flow through junctions, some links are dropped (T-junctions, cul-de-sacs), some
  // 4-way junctions become roundabouts, and suburban blocks grow crescents that loop off the street.
  function frame(c) { return { eu: [c.c, c.s], ev: [-c.s, c.c], w: (u, v) => [c.x + u * c.c - v * c.s, c.z + u * c.s + v * c.c], rot: Math.atan2(c.s, c.c), toLocal: (x, z) => { const dx = x - c.x, dz = z - c.z; return [dx * c.c + dz * c.s, -dx * c.s + dz * c.c]; } }; }
  function layout(c, st) {
    let best = null; for (const ou of [0, 0.25, 0.5, 0.75]) for (const ov of [0, 0.5]) { const L = layout1(c, st, ou * st.sx, ov * st.sz); if (!best || L.cells.length > best.cells.length) best = L; } return best;
  }
  function layout1(c, st, OU, OV) {
    const Fm = frame(c), NI = Math.ceil(c.rx / st.sx) + 2, NJ = Math.ceil(c.rz / st.sz) + 2, ok = new Map(), sd = c.x * 0.0013 + c.z * 0.0007, A = st.warp || [7, 6];
    const warp = (i, j) => [A[0] * Math.sin(j * 0.83 + i * 0.37 + sd) + A[0] * 0.4 * Math.sin(j * 2.1 - i * 0.9), A[1] * Math.sin(i * 0.71 + j * 0.29 + sd * 1.7) + A[1] * 0.4 * Math.sin(i * 1.9 + j * 1.3)];
    const npos = (i, j) => { const w = warp(i, j); return [i * st.sx + OU + w[0], j * st.sz + OV + w[1]]; };
    const good = (u, v) => { if (Math.hypot(u / c.rx, v / c.rz) > 0.99) return false; const p = Fm.w(u, v), h = W.Terrain.height(p[0], p[1]); if (Math.abs(h - c.y) > 0.75) return false; return !W.blocked(p[0], p[1]) && !noBuild(p[0], p[1], true) && W.cityWeight(p[0], p[1], 1) >= 0.9 && W._city === c; };
    for (let j = -NJ; j < NJ; j++) for (let i = -NI; i < NI; i++) {
      const q = [npos(i, j), npos(i + 1, j), npos(i + 1, j + 1), npos(i, j + 1)]; let fine = true;
      for (let b = -0.14; b <= 1.141 && fine; b += 0.214) for (let a = -0.14; a <= 1.141 && fine; a += 0.214) { const u = W.lerp(W.lerp(q[0][0], q[1][0], a), W.lerp(q[3][0], q[2][0], a), b), v = W.lerp(W.lerp(q[0][1], q[1][1], a), W.lerp(q[3][1], q[2][1], a), b); if (!good(u, v)) fine = false; }
      if (fine) ok.set(i + ',' + j, { i, j, q, u0: Math.min(q[0][0], q[3][0]), u1: Math.max(q[1][0], q[2][0]), v0: Math.min(q[0][1], q[1][1]), v1: Math.max(q[2][1], q[3][1]) });
    }
    return { Fm, c, st, cells: [...ok.values()], ok, npos, OU, OV };
  }
  // ---- graph ----
  function graph(L) {
    const { Fm, c, st } = L, r = W.rng(Math.round(c.x * 3 + c.z)), N = new Map(), E = [];
    const node = (i, j) => { const k = i + ',' + j; let n = N.get(k); if (!n) { const p = L.npos(i, j), w = Fm.w(p[0], p[1]); N.set(k, n = { id: k, i, j, x: w[0], z: w[1], arms: [] }); } return n; };
    const seen = new Set(), addE = (dir, i, j) => { const k = dir + i + ',' + j; if (seen.has(k)) return; seen.add(k); const A = node(i, j), B = dir === 'h' ? node(i + 1, j) : node(i, j + 1);
      const art = st.arterial && (dir === 'h' ? ((j % 3) + 3) % 3 === 0 : ((i % 4) + 4) % 4 === 0); E.push({ dir, i, j, A, B, kind: art ? 'arterial' : st.road, line: dir + (dir === 'h' ? j : i) }); };
    for (const cl of L.cells) { addE('h', cl.i, cl.j); addE('h', cl.i, cl.j + 1); addE('v', cl.i, cl.j); addE('v', cl.i + 1, cl.j); }
    for (const e of E) { e.A.arms.push(e); e.B.arms.push(e); }
    // drop some links for T-junctions and cul-de-sacs (never arterials)
    if (st.road === 'local') for (const e of E.slice().sort(() => r() - 0.5)) { if (e.kind !== 'local' || r() > 0.16) continue; const da = e.A.arms.length, db = e.B.arms.length;
      if ((da >= 3 && db >= 3) || (r() < 0.4 && Math.min(da, db) >= 2 && Math.max(da, db) >= 3)) { e.dead = true; e.A.arms = e.A.arms.filter(x => x !== e); e.B.arms = e.B.arms.filter(x => x !== e); } }
    L.E = E.filter(e => !e.dead); L.N = [...N.values()].filter(n => n.arms.length);
    // spline every street line through its nodes so the curve carries on through each junction
    const lines = new Map(); for (const e of L.E) (lines.get(e.line) || lines.set(e.line, []).get(e.line)).push(e);
    for (const es of lines.values()) { es.sort((a, b) => a.dir === 'h' ? a.i - b.i : a.j - b.j);
      for (let k = 0; k < es.length; k++) { const e = es[k], prev = k > 0 && es[k - 1].B === e.A ? es[k - 1].A : null, next = k < es.length - 1 && es[k + 1].A === e.B ? es[k + 1].B : null;
        const p0 = prev ? [prev.x, prev.z] : [2 * e.A.x - e.B.x, 2 * e.A.z - e.B.z], p3 = next ? [next.x, next.z] : [2 * e.B.x - e.A.x, 2 * e.B.z - e.A.z];
        setCurve(e, catmull(p0, [e.A.x, e.A.z], [e.B.x, e.B.z], p3, 2)); } }
    L.y = c.y + 0.3;
    crescents(L, r); roundabouts(L, r);
    return L;
  }
  function catmull(p0, p1, p2, p3, step) { const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), n = Math.max(2, Math.ceil(L / step)), o = [];
    for (let k = 0; k <= n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t, f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); o.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]); } return o; }
  function setCurve(e, pts) {   // pts: [[x,z]...] from A to B; builds frames + arclength
    const P = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1; return { x: p[0], z: p[1], tx: tx / l, tz: tz / l, rx: -tz / l, rz: tx / l, s: 0 }; });
    let s = 0; P.forEach((p, i) => { if (i) s += Math.hypot(p.x - P[i - 1].x, p.z - P[i - 1].z); p.s = s; }); e.P = P; e.len = s;
  }
  // point on an edge at arclength s (interpolated)
  function at(e, s) { const P = e.P; s = W.clamp(s, 0, e.len); let lo = 0, hi = P.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m].s <= s) lo = m; else hi = m; } const a = P[lo], b = P[hi], t = (s - a.s) / ((b.s - a.s) || 1);
    const rx = W.lerp(a.rx, b.rx, t), rz = W.lerp(a.rz, b.rz, t), rl = Math.hypot(rx, rz) || 1; return { x: W.lerp(a.x, b.x, t), z: W.lerp(a.z, b.z, t), rx: rx / rl, rz: rz / rl, tx: rz / rl, tz: -rx / rl, s }; }
  function nearestS(e, x, z) { let best = 0, bd = 1e9; for (const p of e.P) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = p.s; } } return best; }
  function splitEdge(L, e, sCuts) {   // split e at the given arclengths, returning the new nodes
    const cuts = sCuts.slice().sort((a, b) => a - b), nodes = cuts.map((s, k) => { const p = at(e, s); return { id: e.A.id + '>' + k + '>' + Math.round(s), x: p.x, z: p.z, arms: [] }; });
    const chain = [e.A].concat(nodes, [e.B]), bounds = [0].concat(cuts, [e.len]), parts = [];
    for (let k = 0; k < chain.length - 1; k++) { const s0 = bounds[k], s1 = bounds[k + 1], pts = [[at(e, s0).x, at(e, s0).z]]; for (const p of e.P) if (p.s > s0 + 0.3 && p.s < s1 - 0.3) pts.push([p.x, p.z]); pts.push([at(e, s1).x, at(e, s1).z]);
      const ne = Object.assign({}, e, { A: chain[k], B: chain[k + 1], drops: [] }); setCurve(ne, pts); parts.push(ne); }
    e.A.arms = e.A.arms.filter(x => x !== e).concat([parts[0]]); e.B.arms = e.B.arms.filter(x => x !== e).concat([parts[parts.length - 1]]);
    for (let k = 0; k < nodes.length; k++) nodes[k].arms.push(parts[k], parts[k + 1]);
    L.E = L.E.filter(x => x !== e).concat(parts); L.N.push(...nodes); return { nodes, parts };
  }
  function crescents(L, r) {
    if (L.st.road !== 'local') return;
    for (const cl of L.cells) {
      if (r() > 0.3) continue; const e = L.E.find(x => x.dir === 'h' && x.i === cl.i && x.j === cl.j && x.kind === 'local' && !x.split); if (!e || e.len < 112) continue;
      const mid = at(e, e.len / 2), inw = Math.sign(mid.rx * L.Fm.ev[0] + mid.rz * L.Fm.ev[1]) || 1, D = (cl.v1 - cl.v0) * 0.46;
      const { nodes, parts } = splitEdge(L, e, [e.len * 0.27, e.len * 0.73]); parts.forEach(p => p.split = true);
      const a = nodes[0], b = nodes[1], tx = (b.x - a.x) / Math.hypot(b.x - a.x, b.z - a.z), tz = (b.z - a.z) / Math.hypot(b.x - a.x, b.z - a.z), nx = mid.rx * inw, nz = mid.rz * inw;
      const ctrl = [[a.x, a.z], [a.x + nx * 20 + tx * 3, a.z + nz * 20 + tz * 3], [mid.x + nx * D, mid.z + nz * D], [b.x + nx * 20 - tx * 3, b.z + nz * 20 - tz * 3], [b.x, b.z]], pts = [];
      for (let k = 0; k < ctrl.length - 1; k++) { const seg = catmull(ctrl[Math.max(0, k - 1)], ctrl[k], ctrl[k + 1], ctrl[Math.min(ctrl.length - 1, k + 2)], 2); if (k) seg.shift(); pts.push(...seg); }
      const ce = { dir: 'c', A: a, B: b, kind: 'local', line: 'c' + cl.i + ',' + cl.j, crescent: true, drops: [] }; setCurve(ce, pts); L.E.push(ce); a.arms.push(ce); b.arms.push(ce); cl.crescent = true;
    }
  }
  function roundabouts(L, r) {
    for (const n of L.N) { if (n.arms.length !== 4 || r() > (L.st.road === 'local' ? 0.2 : 0.14)) continue; if (n.arms.some(e => e.len < 95 || e.kind !== n.arms[0].kind)) continue;
      if (n.arms.some(e => (e.A === n ? e.B : e.A).rb)) continue; n.rb = true; }
  }
  const KA = (e) => KIND[e.kind];
  // arms of a node, outward direction from the node, sorted counter-clockwise
  function armsOf(n) {
    return n.arms.map(e => { const atA = e.A === n, p0 = atA ? at(e, 0) : at(e, e.len), p1 = atA ? at(e, Math.min(8, e.len * 0.3)) : at(e, Math.max(e.len - 8, e.len * 0.7)), dx = p1.x - p0.x, dz = p1.z - p0.z, l = Math.hypot(dx, dz) || 1;
      return { e, atA, d: [dx / l, dz / l], ang: Math.atan2(dz / l, dx / l), a: KA(e).a }; }).sort((p, q) => p.ang - q.ang);
  }
  const sOn = (arm, J) => (arm.atA ? J : arm.e.len - J);                 // arclength on the edge for distance J from the node
  const Jof = (arm) => (arm.atA ? arm.e.JA : arm.e.JB) || 0;
  function setJ(arm, J) { if (arm.atA) arm.e.JA = J; else arm.e.JB = J; }
  function fillet(a1, a2, d1, d2, rf) {   // node at origin; returns centre + tangent distances along each arm
    const n1 = [-d1[1], d1[0]], n2 = [d2[1], -d2[0]], det = n1[0] * n2[1] - n1[1] * n2[0]; if (Math.abs(det) < 1e-4) return null;
    const k1 = a1 + rf, k2 = a2 + rf, C = [(k1 * n2[1] - n1[1] * k2) / det, (n1[0] * k2 - k1 * n2[0]) / det], T1 = [C[0] - n1[0] * rf, C[1] - n1[1] * rf], T2 = [C[0] - n2[0] * rf, C[1] - n2[1] * rf];
    return { C, T1, T2, t1: T1[0] * d1[0] + T1[1] * d1[1], t2: T2[0] * d2[0] + T2[1] * d2[1], n1, n2 };
  }
  const gapOf = (A, B) => { let g = B.ang - A.ang; while (g <= 0) g += Math.PI * 2; return g; };
  function clearances(L) {
    for (const n of L.N) {
      const arms = n.arms2 = armsOf(n), deg = arms.length; n.deg = deg;
      if (deg === 1) { const h = arms[0].a; n.bulb = true; n.Rb = h + 8; n.at = Math.sqrt((n.Rb + RF) ** 2 - (h + RF) ** 2); setJ(arms[0], n.at + 1); continue; }
      if (n.rb) { n.Ro = 15; const h = Math.max(...arms.map(a => a.a)); n.A0 = Math.max(Math.sqrt((n.Ro + RF) ** 2 - (h + RF) ** 2) + 7, n.Ro + 13); arms.forEach(a => setJ(a, n.A0)); continue; }
      if (deg === 2 && Math.abs(gapOf(arms[0], arms[1]) - Math.PI) < 0.3) { arms.forEach(a => setJ(a, 0)); n.through = true; continue; }
      const J = arms.map(a => Math.max(a.a * 0.6, 2));
      const rf = deg === 2 ? 16 : RF + (arms.some(a => a.e.kind === 'arterial') ? 2 : 0); n.rf = rf;
      for (let k = 0; k < deg; k++) { const A = arms[k], B = arms[(k + 1) % deg], g = gapOf(A, B); if (g > 2.8) continue; const f = fillet(A.a, B.a, A.d, B.d, rf); if (!f) continue; J[k] = Math.max(J[k], f.t1 + 1.2); J[(k + 1) % deg] = Math.max(J[(k + 1) % deg], f.t2 + 1.2); }
      arms.forEach((a, k) => setJ(a, Math.min(J[k], a.e.len * 0.45)));
    }
  }

  // ---------------- junction geometry (any angle) ----------------
  function edgePt(arm, J, side, y) {   // point on the arm's curb line at distance J from the node, side = +1 toward the next arm CCW
    const p = at(arm.e, sOn(arm, J)), n1 = side > 0 ? [-arm.d[1], arm.d[0]] : [arm.d[1], -arm.d[0]], sg = Math.sign(p.rx * n1[0] + p.rz * n1[1]) || 1;
    return { x: p.x + p.rx * sg * arm.a, z: p.z + p.rz * sg * arm.a, nx: p.rx * sg, nz: p.rz * sg, y, s: 0 };
  }
  function junction(L, n) {
    const y = L.y, R = RD(), G = chunk(n.x, n.z).G, arms = n.arms2, st = KIND[(arms.find(a => a.e.kind !== 'ramp') || arms[0]).e.kind], ed = { grass: st.grass, walk: st.walk, pavers: st.pavers };
    const P = (x, z, nx, nz) => ({ x, z, nx, nz, y, s: 0 }), lineP = (a, b, step) => { const L2 = Math.hypot(b.x - a.x, b.z - a.z), k = Math.max(1, Math.ceil(L2 / (step || 1))), o = []; for (let i = 0; i <= k; i++) { const t = i / k, nx = W.lerp(a.nx, b.nx, t), nz = W.lerp(a.nz, b.nz, t), l = Math.hypot(nx, nz) || 1; o.push(P(W.lerp(a.x, b.x, t), W.lerp(a.z, b.z, t), nx / l, nz / l)); } return o; };
    const arc = (cx, cz, r0, r1, a0, a1, inward) => { const k = Math.max(3, Math.ceil(Math.abs(a1 - a0) * Math.max(r0, r1) / 0.9)), o = []; for (let i = 0; i <= k; i++) { const t = i / k, a = W.lerp(a0, a1, t), r = W.lerp(r0, r1, t), c = Math.cos(a), s = Math.sin(a); o.push(P(cx + c * r, cz + s * r, inward ? -c : c, inward ? -s : s)); } return o; };
    if (n.bulb) return bulb(L, n, G);
    if (n.rb) return roundabout(L, n, G);
    const corners = [];
    for (let k = 0; k < arms.length; k++) {
      const A = arms[k], B = arms[(k + 1) % arms.length], g = gapOf(A, B), E1 = edgePt(A, Jof(A), 1, y), E2 = edgePt(B, Jof(B), -1, y); let path;
      if (g <= 2.8) { const f = fillet(A.a, B.a, A.d, B.d, n.rf); const T1 = P(n.x + f.T1[0], n.z + f.T1[1], f.n1[0], f.n1[1]), T2 = P(n.x + f.T2[0], n.z + f.T2[1], f.n2[0], f.n2[1]), C = [n.x + f.C[0], n.z + f.C[1]];
        let a0 = Math.atan2(T1.z - C[1], T1.x - C[0]), a1 = Math.atan2(T2.z - C[1], T2.x - C[0]); while (a1 - a0 > Math.PI) a1 -= 2 * Math.PI; while (a0 - a1 > Math.PI) a1 += 2 * Math.PI;
        path = R.joinPaths(lineP(E1, T1), arc(C[0], C[1], n.rf, n.rf, a0, a1, true), lineP(T2, E2)); }
      else if (g <= 3.5) path = R.joinPaths(lineP(E1, E2));
      else { const n1 = [-A.d[1], A.d[0]], n2 = [B.d[1], -B.d[0]], K1 = P(n.x + n1[0] * A.a, n.z + n1[1] * A.a, n1[0], n1[1]), K2 = P(n.x + n2[0] * B.a, n.z + n2[1] * B.a, n2[0], n2[1]);
        let a0 = Math.atan2(n1[1], n1[0]), a1 = Math.atan2(n2[1], n2[0]); while (a1 < a0) a1 += 2 * Math.PI; path = R.joinPaths(lineP(E1, K1), arc(n.x, n.z, A.a, B.a, a0, a1, false), lineP(K2, E2)); }
      if (n.deg >= 3) { for (const [arm, sd] of [[A, 1], [B, -1]]) { const q = edgePt(arm, Jof(arm) + 2.4, sd, y); R.markDrop(path, q.x, q.z, 1.7, false); } }
      R.edge(G, path, ed); corners.push(path);
    }
    const ring = []; for (const p of corners) for (const q of p) ring.push([q.x, q.z]);
    R.fill(G, Rm.asphalt, ring, y, 6); farFill(ring, y); W.Net.addPad(ring, y);
    // crosswalks, stop lines and control
    if (n.deg >= 3) { const signal = arms.some(a => a.e.kind !== 'local') || n.deg === 4 && L.st.road !== 'local';
      for (const A of arms) { const J = Jof(A), c = at(A.e, sOn(A, J + 2.4)), across = [c.rx, c.rz]; R.zebra(G, c.x, c.z, across[0], across[1], 2 * A.a, 3.2, y);
        const rgt = [A.d[1], -A.d[0]], sb = at(A.e, sOn(A, J + 4.6)), sgn = Math.sign(sb.rx * rgt[0] + sb.rz * rgt[1]) || 1, q0 = [sb.x + sb.rx * sgn * 0.2, sb.z + sb.rz * sgn * 0.2], q1 = [sb.x + sb.rx * sgn * (A.a - 0.3), sb.z + sb.rz * sgn * (A.a - 0.3)], ad = A.d;
        G.quad(Rm.white, [q0[0] - ad[0] * 0.25, y + 0.022, q0[1] - ad[1] * 0.25], [q1[0] - ad[0] * 0.25, y + 0.022, q1[1] - ad[1] * 0.25], [q1[0] + ad[0] * 0.25, y + 0.022, q1[1] + ad[1] * 0.25], [q0[0] + ad[0] * 0.25, y + 0.022, q0[1] + ad[1] * 0.25], [0, 1, 0], [0, 0, 1, 1]);
        const off = A.a + 0.25 + Math.max(0.9, st.grass * 0.5), pp = at(A.e, sOn(A, J + 4.4)), post = [pp.x + pp.rx * sgn * off, pp.z + pp.rz * sgn * off];
        if (signal) trafficSignal(G, post[0], y + 0.17, post[1], [-ad[0], -ad[1]], [-pp.rx * sgn, -pp.rz * sgn], A.a); else stopSign(G, post[0], y + 0.17, post[1], ad); }
      const c0 = corners[0][Math.floor(corners[0].length / 2)]; nameSign(G, c0.x + c0.nx * 1.2, y + 0.17, c0.z + c0.nz * 1.2, L.Fm); }
    excludeRing(ring, 6);
  }
  function excludeRing(ring, pad) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of ring) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } W.exclude((x0 + x1) / 2, (z0 + z1) / 2, 0, (x1 - x0) / 2 + pad, (z1 - z0) / 2 + pad); }
  function bulb(L, n, G) {
    const R = RD(), y = L.y, A = n.arms2[0], h = A.a, Rb = n.Rb, d = A.d, nL = [-d[1], d[0]], PP = (al, lat) => [n.x + d[0] * al + nL[0] * lat, n.z + d[1] * al + nL[1] * lat], st = KIND[A.e.kind];
    // the circle sits past the end of the street, centred where the street stops
    const f1 = PP(n.at, h + RF), f2 = PP(n.at, -(h + RF)), t1 = PP(n.at, h), t2 = PP(n.at, -h), E1 = edgePt(A, Jof(A), 1, y), E2 = edgePt(A, Jof(A), -1, y);
    const pt = (x, z, nx, nz) => ({ x, z, nx, nz, y, s: 0 }), arcP = (cx, cz, r, a0, a1, inward) => { const k = Math.max(3, Math.ceil(Math.abs(a1 - a0) * r / 1)), o = []; for (let i = 0; i <= k; i++) { const a = W.lerp(a0, a1, i / k), c = Math.cos(a), s = Math.sin(a); o.push(pt(cx + c * r, cz + s * r, inward ? -c : c, inward ? -s : s)); } return o; };
    const short = (a0, a1) => { let x = a1 - a0; while (x > Math.PI) x -= 2 * Math.PI; while (x < -Math.PI) x += 2 * Math.PI; return a0 + x; };
    const g1 = Math.atan2(f1[1] - n.z, f1[0] - n.x); let g2 = Math.atan2(f2[1] - n.z, f2[0] - n.x); while (g2 < g1) g2 += 2 * Math.PI;
    const fa0 = Math.atan2(t1[1] - f1[1], t1[0] - f1[0]), fb1 = Math.atan2(t2[1] - f2[1], t2[0] - f2[0]);
    const path = R.joinPaths([E1, pt(t1[0], t1[1], nL[0], nL[1])], arcP(f1[0], f1[1], RF, fa0, short(fa0, Math.atan2(n.z - f1[1], n.x - f1[0])), true), arcP(n.x, n.z, Rb, g1, g2, false), arcP(f2[0], f2[1], RF, Math.atan2(n.z - f2[1], n.x - f2[0]), short(Math.atan2(n.z - f2[1], n.x - f2[0]), fb1), true), [pt(t2[0], t2[1], -nL[0], -nL[1]), E2]);
    R.edge(G, path, { grass: st.grass, walk: st.walk, pavers: st.pavers });
    const ring = path.map(p => [p.x, p.z]); R.fill(G, Rm.asphalt, ring, y, 6); farFill(ring, y); W.Net.addPad(ring, y);
    // planted island in the middle of the turning circle
    const isl = []; for (let i = 0; i <= 24; i++) { const t = i / 24 * 6.283; isl.push(pt(n.x + Math.cos(t) * (Rb - 8), n.z + Math.sin(t) * (Rb - 8), -Math.cos(t), -Math.sin(t))); } const ip = R.joinPaths(isl);
    R.ribbon(G, Rm.curb, ip, 0, 0.3, 0.17, 0.17, 1, { faceIn: true, downIn: -0.05 }); R.ribbon(G, Rm.grass, ip, 0.3, Rb - 8, 0.15, 0.15, 3); W.Veg.addStatic('maple', n.x, y + 0.15, n.z, 0.8);
    W.Net.addPad(isl.map(p => [p.x, p.z]), y + 0.17); excludeRing(ring, 6);
  }
  // roundabout at any arm angles: ring, apron, planted island, throats with splitter islands + zebras, filleted corners
  function roundabout(L, n, G) {
    const R = RD(), y = L.y, arms = n.arms2, Ro = n.Ro, Ri = 7, apron = 2, A0 = n.A0, cross = A0 - 4.6, seg = 72, cx = n.x, cz = n.z, st = KIND[arms[0].e.kind];
    const UV = (p) => [p[0] / 6, p[2] / 6], ringQ = (r0, r1, yo, mat, tile) => { for (let i = 0; i < seg; i++) { const a0 = i / seg * 6.2832, a1 = (i + 1) / seg * 6.2832, Q = (rr, a) => [cx + Math.cos(a) * rr, y + yo, cz + Math.sin(a) * rr], A = Q(r0, a0), B = Q(r0, a1), C = Q(r1, a1), D = Q(r1, a0);
      G.tri(mat, A, B, C, [0, 1, 0], [0, 1, 0], [0, 1, 0], [A[0] / tile, A[2] / tile], [B[0] / tile, B[2] / tile], [C[0] / tile, C[2] / tile]); G.tri(mat, A, C, D, [0, 1, 0], [0, 1, 0], [0, 1, 0], [A[0] / tile, A[2] / tile], [C[0] / tile, C[2] / tile], [D[0] / tile, D[2] / tile]); } };
    ringQ(Ri + apron, Ro, 0, Rm.asphalt, 6); ringQ(Ri, Ri + apron, 0.07, Rm.pavers, 2.56); ringQ(0.01, Ri, 0.35, Rm.grass, 3);
    for (let i = 0; i < seg; i++) { const a0 = i / seg * 6.2832, a1 = (i + 1) / seg * 6.2832; for (const [rr, y0, y1] of [[Ri, -0.1, 0.35], [Ri + apron, 0, 0.07]]) { const A = [cx + Math.cos(a0) * rr, y + y0, cz + Math.sin(a0) * rr], B = [cx + Math.cos(a1) * rr, y + y0, cz + Math.sin(a1) * rr]; G.quad(Rm.curb, A, B, [B[0], y + y1, B[2]], [A[0], y + y1, A[2]], [Math.cos(a0), 0, Math.sin(a0)], [0, 0, 1, 1]); } }
    W.Veg.addStatic('maple', cx, y + 0.35, cz, 1.0); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; W.Veg.addStatic('bush', cx + Math.cos(a) * (Ri - 2), y + 0.35, cz + Math.sin(a) * (Ri - 2), 1); }
    const pt = (x, z, nx, nz) => ({ x, z, nx, nz, y, s: 0 }), ring = [];
    for (const A of arms) {   // throat asphalt from the circle out to the street, splitter island, zebra
      const d = A.d, nL = [-d[1], d[0]], h = A.a, K = 12, PP = (al, lat) => [cx + d[0] * al + nL[0] * lat, cz + d[1] * al + nL[1] * lat];
      for (let k = 0; k < K; k++) { const l0 = -h + k / K * 2 * h, l1 = -h + (k + 1) / K * 2 * h, c0 = Math.sqrt(Ro * Ro - l0 * l0) - 0.05, c1 = Math.sqrt(Ro * Ro - l1 * l1) - 0.05, a = PP(c0, l0), b = PP(c1, l1), e0 = edgeLat(A, A0 + 0.05, l0), e1 = edgeLat(A, A0 + 0.05, l1);
        G.quad(Rm.asphalt, [a[0], y, a[1]], [b[0], y, b[1]], [e1[0], y, e1[1]], [e0[0], y, e0[1]], [0, 1, 0], [a[0] / 6, a[1] / 6, e1[0] / 6, e1[1] / 6]); }
      const isw = Math.min(1.0, h * 0.2), i0 = Ro + 2.5, i1 = cross - 2.0;
      if (i1 > i0 + 2) { const q = [PP(i0, 0), PP(i1, -isw), PP(i1, isw)]; for (const [yy, mat] of [[0.17, Rm.curb]]) G.tri(mat, [q[0][0], y + yy, q[0][1]], [q[1][0], y + yy, q[1][1]], [q[2][0], y + yy, q[2][1]], [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 0], [1, 0], [0, 1]); W.Net.addPad(q, y + 0.17); }
      const c = at(A.e, sOn(A, cross)); R.zebra(G, c.x, c.z, c.rx, c.rz, 2 * h, 3.2, y);
      for (let k = 0; k < 7; k++) { const l = -(0.9 + k * 0.6) * (h / 5), al = Math.sqrt(Ro * Ro - l * l) + 0.7, p = PP(al, l); G.tri(Rm.white, [p[0] - nL[0] * 0.2, y + 0.022, p[1] - nL[1] * 0.2], [p[0] + nL[0] * 0.2, y + 0.022, p[1] + nL[1] * 0.2], [p[0] - d[0] * 0.6, y + 0.022, p[1] - d[1] * 0.6], [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 0], [1, 0], [0, 1]); }
    }
    for (let k = 0; k < arms.length; k++) {   // corner returns: arm edge -> fillet -> circle -> fillet -> next arm edge
      const A = arms[k], B = arms[(k + 1) % arms.length], hA = A.a, hB = B.a, nA = [-A.d[1], A.d[0]], nB = [B.d[1], -B.d[0]];
      const atA = Math.sqrt((Ro + RF) ** 2 - (hA + RF) ** 2), atB = Math.sqrt((Ro + RF) ** 2 - (hB + RF) ** 2);
      const f1 = [cx + A.d[0] * atA + nA[0] * (hA + RF), cz + A.d[1] * atA + nA[1] * (hA + RF)], f2 = [cx + B.d[0] * atB + nB[0] * (hB + RF), cz + B.d[1] * atB + nB[1] * (hB + RF)];
      const t1 = [cx + A.d[0] * atA + nA[0] * hA, cz + A.d[1] * atA + nA[1] * hA], t2 = [cx + B.d[0] * atB + nB[0] * hB, cz + B.d[1] * atB + nB[1] * hB];
      const short = (a0, a1) => { let x = a1 - a0; while (x > Math.PI) x -= 2 * Math.PI; while (x < -Math.PI) x += 2 * Math.PI; return a0 + x; };
      const g1 = Math.atan2(f1[1] - cz, f1[0] - cx); let g2 = Math.atan2(f2[1] - cz, f2[0] - cx); while (g2 < g1) g2 += 2 * Math.PI;
      const arcP = (ccx, ccz, r, a0, a1, inward) => { const kk = Math.max(3, Math.ceil(Math.abs(a1 - a0) * r / 0.8)), o = []; for (let i = 0; i <= kk; i++) { const a = W.lerp(a0, a1, i / kk), c = Math.cos(a), s = Math.sin(a); o.push(pt(ccx + c * r, ccz + s * r, inward ? -c : c, inward ? -s : s)); } return o; };
      const lin = (a, b) => { const o = [], kk = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z))); for (let i = 0; i <= kk; i++) { const t = i / kk; o.push(pt(W.lerp(a.x, b.x, t), W.lerp(a.z, b.z, t), a.nx, a.nz)); } return o; };
      const E1 = edgePt(A, A0, 1, y), E2 = edgePt(B, A0, -1, y), fa0 = Math.atan2(t1[1] - f1[1], t1[0] - f1[0]), fb0 = Math.atan2(cz - f2[1], cx - f2[0]);
      const path = R.joinPaths(lin(E1, pt(t1[0], t1[1], nA[0], nA[1])), arcP(f1[0], f1[1], RF, fa0, short(fa0, Math.atan2(cz - f1[1], cx - f1[0])), true), arcP(cx, cz, Ro, g1, g2, false), arcP(f2[0], f2[1], RF, fb0, short(fb0, Math.atan2(t2[1] - f2[1], t2[0] - f2[0])), true), lin(pt(t2[0], t2[1], nB[0], nB[1]), E2));
      for (const [arm, sd] of [[A, 1], [B, -1]]) { const q = edgePt(arm, cross, sd, y); R.markDrop(path, q.x, q.z, 1.7); }
      R.edge(G, path, { grass: st.grass, walk: st.walk, pavers: st.pavers }); for (const q of path) ring.push([q.x, q.z]);
      const mid = path[Math.floor(path.length / 2)]; lampPost(G, mid.x + mid.nx * (0.25 + st.grass + 0.6), y + 0.17, mid.z + mid.nz * (0.25 + st.grass + 0.6), -mid.nx, -mid.nz);
    }
    farFill(ring, y); W.Net.addPad(ring, y); const isl = []; for (let i = 0; i < 24; i++) { const t = i / 24 * 6.283; isl.push([cx + Math.cos(t) * Ri, cz + Math.sin(t) * Ri]); } W.Net.addPad(isl, y + 0.35); excludeRing(ring, 6);
  }
  function edgeLat(arm, J, lat) { const p = at(arm.e, sOn(arm, J)), nL = [-arm.d[1], arm.d[0]], sg = Math.sign(p.rx * nL[0] + p.rz * nL[1]) || 1; return [p.x + p.rx * sg * lat, p.z + p.rz * sg * lat]; }
  function farFill(ring, y) { RD().fill(farG, farMat2(), ring, y - 0.06, 8); }

  // ---------------- street segments (follow the curve) ----------------
  function streetPath(e, s0, s1, extra) {   // resampled centre line between s0..s1, fine through every ramp mark
    const cuts = new Set(); for (let s = s0; s < s1; s += 3) cuts.add(Math.round(s * 10) / 10); cuts.add(Math.round(s1 * 10) / 10);
    for (const m of extra) for (let s = m - 4.5; s <= m + 4.5; s += 0.5) if (s > s0 && s < s1) cuts.add(Math.round(s * 10) / 10);
    return [...cuts].sort((a, b) => a - b).map(s => at(e, s));
  }
  function segment(L, e) {
    const k = KA(e), R = RD(), y = L.y, a = k.a, s0 = e.JA || 0, s1 = e.len - (e.JB || 0); if (s1 - s0 < 2) return;
    const marks = [], dropsAll = e.drops || []; if (e.A.deg >= 3 && !e.A.rb) marks.push(s0 + 2.4); if (e.B.deg >= 3 && !e.B.rb) marks.push(s1 - 2.4); if (e.A.rb) marks.push(s0 - 4.6); if (e.B.rb) marks.push(s1 + 4.6);
    const C = streetPath(e, s0, s1, marks.concat(dropsAll.map(d => d.s))).map(p => ({ x: p.x, z: p.z, nx: p.rx, nz: p.rz, rx: p.rx, rz: p.rz, y, s: p.s })), mid = C[Math.floor(C.length / 2)], G = chunk(mid.x, mid.z).G;
    R.ribbon(G, Rm.asphalt, C, -a, a, 0, 0, 6); R.ribbon(farG, farMat2(), C, -a, a, -0.06, -0.06, 8);
    // markings
    const dash = (lat, w, mat, on, off) => R.ribbon(G, mat, C, lat - w / 2, lat + w / 2, 0.02, 0.02, 1, { skip: (p) => on && ((p.s % (on + off)) > on) });
    if (k.median) { for (const sd of [-1, 1]) { const Cm = C.map(p => Object.assign({}, p, { nx: -sd * p.rx, nz: -sd * p.rz, x: p.x + p.rx * sd * k.median / 2, z: p.z + p.rz * sd * k.median / 2 })), Cj = R.joinPaths(Cm.filter(p => p.s > s0 + 4.8 && p.s < s1 - 4.8)); if (Cj.length > 1) R.ribbon(G, Rm.curb, Cj, 0, 0.3, 0.17, 0.17, 1, { faceIn: true, downIn: -0.05 }); }
      const Cg = R.joinPaths(C.filter(p => p.s > s0 + 4.8 && p.s < s1 - 4.8)); if (Cg.length > 1) R.ribbon(G, Rm.grass, Cg, -k.median / 2 + 0.3, k.median / 2 - 0.3, 0.15, 0.15, 3);
      for (let s = s0 + 10; s < s1 - 8; s += 14) { const p = at(e, s); W.Veg.addStatic('maple', p.x, y + 0.15, p.z, 0.7); }
      for (const sd of [-1, 1]) dash(sd * (k.median / 2 + 3.6), 0.12, Rm.white, 3, 6); }
    else if (k.lines) { dash(-0.12, 0.1, Rm.yellow); dash(0.12, 0.1, Rm.yellow); if (a >= 6.5) for (const sd of [-1, 1]) dash(sd * 3.5, 0.12, Rm.white, 3, 6); }
    // curbs, boulevards, sidewalks with ramps at crosswalks and driveways
    for (const sd of [-1, 1]) {
      const path = R.joinPaths(C.map(p => ({ x: p.x + p.rx * sd * a, z: p.z + p.rz * sd * a, nx: p.rx * sd, nz: p.rz * sd, y, s: 0 }))), sideMarks = marks.slice();
      const toPath = (s) => { const q = at(e, s); return [q.x + q.rx * sd * a, q.z + q.rz * sd * a]; };
      for (const d of dropsAll.filter(d => d.side === sd)) { const q = toPath(d.s); R.markDrop(path, q[0], q[1], d.w / 2, false); sideMarks.push(d.s); }
      for (const m of marks) { if (m < s0 || m > s1) continue; const q = toPath(m); R.markDrop(path, q[0], q[1], 1.7); }
      R.edge(G, path, { grass: k.grass, walk: k.walk, pavers: k.pavers });
      const busy = (s, r) => sideMarks.some(m => Math.abs(m - s) < r) || dropsAll.some(d => d.side === sd && Math.abs(d.s - s) < d.w / 2 + r);
      const lampOff = k.grass ? 0.25 + k.grass / 2 : 0.6, phase = sd > 0 ? 0 : k.lamp / 2;
      for (let s = s0 + 8 + phase; s < s1 - 6; s += k.lamp) { if (!k.pavers && sd < 0 && Math.round(s / k.lamp) % 2) continue; let ss = s; for (let t = 0; t < 10 && busy(ss, 2); t++) ss += 1.5; if (busy(ss, 2) || ss > s1 - 4) continue; const p = at(e, ss); lampPost(G, p.x + p.rx * sd * (a + lampOff), y + 0.17, p.z + p.rz * sd * (a + lampOff), -p.rx * sd, -p.rz * sd); }
      const treeOff = k.grass ? 0.25 + k.grass / 2 : 1.4, tstep = k.grass ? 13 : 15;
      for (let s = s0 + 5 + (sd > 0 ? 0 : 6); s < s1 - 4; s += tstep) { if (busy(s, 3.5)) continue; const p = at(e, s), x = p.x + p.rx * sd * (a + treeOff), z = p.z + p.rz * sd * (a + treeOff); if (!k.grass) G.box(BL().M().dark, x, y + 0.17, z, 1.4, 0.02, 1.4); W.Veg.addStatic(W.hash(Math.round(x), Math.round(z), 9) < 0.7 ? 'maple' : 'oak', x, y + 0.15, z, 0.55 + W.hash(Math.round(z), Math.round(x), 3) * 0.25); }
      for (let s = s0 + 20 + (sd > 0 ? 0 : 45); s < s1 - 10; s += 52 + ((s * 7.13) % 1) * 26) { if (busy(s, 2)) continue; const p = at(e, s); place(F.protos.hydrant, p.x + p.rx * sd * (a + 0.7), y + 0.17, p.z + p.rz * sd * (a + 0.7), (s * 3.7) % 6.283); }
      if (!k.pavers && sd < 0 && k.grass) { const ch = chunk(mid.x, mid.z); let prev = null; for (let s = s0 + 3; s < s1 - 2; s += 36) { let ss = s; for (let t = 0; t < 8 && busy(ss, 1.5); t++) ss += 1.2; const p = at(e, ss), off = a + k.grass + 0.25 + k.walk + 0.6, x = p.x + p.rx * sd * off, z = p.z + p.rz * sd * off, ac = powerPole(G, x, y, z, [p.tx, p.tz]); if (prev) ch.wires.push([prev, [x, y, z], ac]); prev = [x, y, z]; } }
    }
    // the driving surface + keep wild grass and trees off the street
    W.Net.addRoad(C, { road: a, half: a + 0.25 + k.grass + k.walk, raise: 0.17 });
    const hz = a + 0.25 + k.grass + k.walk + 0.6; for (let i = 0; i < C.length - 1; i += 3) { const p = C[i], q = C[Math.min(C.length - 1, i + 3)], L2 = Math.hypot(q.x - p.x, q.z - p.z); W.exclude((p.x + q.x) / 2, (p.z + q.z) / 2, Math.atan2(-(q.z - p.z), q.x - p.x), L2 / 2 + 0.6, hz); }
  }
  // road corridor reserved before any building is placed (so lots never overlap a street)
  function reserve(L, e) { const k = KA(e), hz = k.a + 0.25 + k.grass + k.walk + 0.4; for (let s = 0; s < e.len; s += 4) { const p = at(e, s), q = at(e, Math.min(e.len, s + 4)), L2 = Math.hypot(q.x - p.x, q.z - p.z); if (L2 < 0.1) continue; W.exclude((p.x + q.x) / 2, (p.z + q.z) / 2, Math.atan2(-(q.z - p.z), q.x - p.x), L2 / 2 + 0.4, hz); } }

  // ---------------- buildings along the streets (any curve) ----------------
  function zoneAt(L, x, z) { const [u, v] = L.Fm.toLocal(x, z), i = Math.floor((u - L.OU) / L.st.sx), j = Math.floor((v - L.OV) / L.st.sz), cl = L.ok.get(i + ',' + j); return cl ? cl.type : null; }
  function lotFits(L, ox, oz, rot, x0, x1, z0, z1) {
    const c = Math.cos(rot), s = Math.sin(rot), Wp = (lx, lz) => [ox + lx * c + lz * s, oz - lx * s + lz * c];
    for (let b = 0; b <= 4; b++) for (let a = 0; a <= 4; a++) { const p = Wp(W.lerp(x0 + 0.6, x1 - 0.6, a / 4), W.lerp(z0 + 0.4, z1 - 1.2, b / 4)), h = W.Terrain.height(p[0], p[1]); if (Math.abs(h - L.c.y) > 0.8 || W.blocked(p[0], p[1]) || noBuild(p[0], p[1]) || W.cityWeight(p[0], p[1], 1) < 0.8) return false; }
    return true;
  }
  function frontage(L, e, sd) {
    const k = KA(e), off = k.a + 0.25 + k.grass + k.walk, y = L.y, r = W.rng(Math.round(e.P[0].x * 7 + e.P[0].z * 3 + sd * 11)), s0 = (e.JA || 0) + 9, s1 = e.len - (e.JB || 0) - 9;
    let s = s0;
    while (s < s1 - 12) {
      const probe = at(e, Math.min(s + 10, s1)), zone = zoneAt(L, probe.x + probe.rx * sd * (off + 25), probe.z + probe.rz * sd * (off + 25)) || 'park';
      let choice = null;
      if (zone === 'houses') choice = e.kind === 'arterial' && r() < 0.6 ? { pr: TOWN_PROTOS[Math.floor(r() * TOWN_PROTOS.length)], front: 10, back: 20 } : { pr: HOUSE_PROTOS[Math.floor(r() * HOUSE_PROTOS.length)], front: 12, back: 24 };
      else if (zone === 'townhouses') choice = { pr: TOWN_PROTOS[Math.floor(r() * TOWN_PROTOS.length)], front: 10, back: 20 };
      else if (zone === 'shops') { const pr = SHOP_PROTOS[Math.floor(r() * SHOP_PROTOS.length)]; choice = { pr, front: 8.3, back: 10 }; }
      else if (zone === 'towers' && TOWER_PROTOS.some(p => p.lot + 3 <= s1 - s)) { const pool = TOWER_PROTOS.filter(p => p.lot + 3 <= s1 - s), pr = pool[Math.floor(r() * pool.length)], d = (pr.body[3] - pr.body[2]) || 40; choice = { pr, front: d / 2 + 6, back: d / 2 + 6, plaza: true }; }
      else if (zone === 'apartments' || zone === 'towers') { const pr = APT_PROTOS[Math.floor(r() * APT_PROTOS.length)]; choice = { pr, front: pr.depth / 2 + 4, back: pr.depth / 2 + 6 }; }
      if (!choice) { s += 20; continue; }
      const w = choice.pr.lot + (zone === 'houses' ? r() * 3 : 3), sm = s + w / 2; if (sm + w / 2 > s1) break;
      const p = at(e, sm), nx = p.rx * sd, nz = p.rz * sd, ox = p.x + nx * (off + choice.front), oz = p.z + nz * (off + choice.front), rot = Math.atan2(-nx, -nz);
      if (!lotFits(L, ox, oz, rot, -w / 2, w / 2, -choice.back, choice.front)) { s += 5; continue; }
      const pl = place(choice.pr, ox, y + (choice.plaza ? 0.17 : 0.02), oz, rot); register(pl);
      W.lawns.push({ x: ox, z: oz, c: Math.cos(rot), s: Math.sin(rot), x0: -w / 2, x1: w / 2, z0: -choice.back, z1: choice.front });
      if (choice.plaza) { const c = Math.cos(rot), sn = Math.sin(rot), Wp = (lx, lz) => [ox + lx * c + lz * sn, oz - lx * sn + lz * c], q = [Wp(-w / 2, -choice.back), Wp(w / 2, -choice.back), Wp(w / 2, choice.front), Wp(-w / 2, choice.front)]; RD().fill(chunk(ox, oz).G, Rm.pavers, q, y + 0.17, 2.56); W.Net.addPad(q, y + 0.17); W.pave(ox, oz, rot, -w / 2, w / 2, -choice.back, choice.front); }
      for (const dr of choice.pr.drives) { const wl = L2W(pl, dr.x, choice.front + 1), sd2 = nearestS(e, wl[0], wl[1]); (e.drops = e.drops || []).push({ s: sd2, side: sd, w: dr.w + 1.0 });
        if (r() < 0.7) { const cp = L2W(pl, dr.x, choice.front - 4.2); placeCar(cp[0], y + 0.12, cp[1], rot + (r() < 0.5 ? Math.PI : 0), r); }
        if (r() < 0.3) { const bp = L2W(pl, dr.x + dr.w / 2 + 1.4, choice.front + 0.6); place(F.protos.bins, bp[0], y + 0.17, bp[1], rot); }
        if (r() < 0.15) { const hp = L2W(pl, dr.x - dr.w / 2 - 0.4, choice.front - 1); place(F.protos.hoop, hp[0], y + 0.15, hp[1], rot + Math.PI); } }
      F.stats[zone] = (F.stats[zone] || 0) + 1; s += w;
    }
  }
  function placeCar(x, y, z, rot, r) { const pr = CARS[Math.floor(r() * CARS.length)], p = place(pr, x, y, z, rot); p.solid = W.addSolid({ x, z, c: Math.cos(rot), s: Math.sin(rot), x0: -1.0, x1: 1.0, z0: -2.5, z1: 2.5 }); p.car = true; return p; }

  // ---------------- elevated freeway loop (Tanop) ----------------
  // Same build as the Road Lab highway (highway asphalt, lanes, inner shoulders, jersey barrier) carried on
  // T-piers 10 m up, closed into a loop around the showroom so it never dead-ends. Ramps peel off the outer
  // carriageway and land at real junctions in the street grid; walls open only where a ramp joins.
  const nbIx = { ix: null };
  function noBuild(x, z, layout) { if (layout || !nbIx.ix) return false; for (const e of nbIx.ix.at(x, z)) { const dx = x - e.x, dz = z - e.z, lx = dx * e.c - dz * e.s, lz = dx * e.s + dz * e.c; if (Math.abs(lx) < e.hx && Math.abs(lz) < e.hz) return true; } return false; }
  function reserveNB(P, half) { if (!nbIx.ix) nbIx.ix = new W.RectIndex(); for (let i = 0; i < P.length - 1; i += 2) { const p = P[i], q = P[Math.min(P.length - 1, i + 2)], L2 = Math.hypot(q.x - p.x, q.z - p.z); if (L2 < 0.01) continue; const rt = Math.atan2(-(q.z - p.z), q.x - p.x); nbIx.ix.add({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, c: Math.cos(rt), s: Math.sin(rt), hx: L2 / 2 + 0.5, hz: half }); } }
  const HW = { lanes: 2 }, hwSpec = () => { const Lx = (t, x) => Object.assign({ t }, x || {}), ln = (d) => ({ t: 'lane', d }); return [Lx('parapet'), Lx('shoulder', { w: 2.5 }), ln(-1), ln(-1), Lx('ishoulder'), Lx('barrier'), Lx('ishoulder'), ln(1), ln(1), Lx('shoulder', { w: 2.5 }), Lx('parapet')]; };
  const rampSpec = (d) => [{ t: 'parapet' }, { t: 'shoulder', w: 1.0 }, { t: 'lane', d }, { t: 'shoulder', w: 2.0 }, { t: 'parapet' }];
  KIND.ramp = { a: 3.25, grass: 0, walk: 0, lamp: 40 };
  function freewayPlan(L) {
    const SR = W.Buildings.showroom; if (!SR) return null; const half = SR.len / 2, Aend = half + 470, bA = -46, bB = 370, Rt = (bB - bA) / 2;
    const Wp = (a, b) => [SR.x + SR.dir[0] * a + SR.side[0] * b, SR.z + SR.dir[1] * a + SR.side[1] * b], ctrl = [];
    for (let a = -Aend; a <= Aend; a += 150) ctrl.push(Wp(a, bA));
    for (let k = 1; k < 6; k++) { const t = -Math.PI / 2 + k / 6 * Math.PI; ctrl.push(Wp(Aend + Math.cos(t) * Rt * 1.15, bA + Rt + Math.sin(t) * Rt)); }
    for (let a = Aend; a >= -Aend; a -= 150) ctrl.push(Wp(a, bB + 34 * Math.sin(a / 300)));
    for (let k = 1; k < 6; k++) { const t = Math.PI / 2 + k / 6 * Math.PI; ctrl.push(Wp(-Aend + Math.cos(t) * Rt * 1.15, bA + Rt + Math.sin(t) * Rt)); }
    // closed Catmull-Rom loop
    const pts = [], n = ctrl.length; for (let i = 0; i < n; i++) { const seg = catmull(ctrl[(i - 1 + n) % n], ctrl[i], ctrl[(i + 1) % n], ctrl[(i + 2) % n], 4); seg.pop(); pts.push(...seg); } pts.push(pts[0].slice());
    const F0 = { kind: 'freeway' }; setCurve(F0, pts); F0.closed = true; F0.y = L.y + 10; F0.spec = hwSpec(); F0.width = F0.spec.reduce((s, e) => s + (e.w || ({ parapet: 0.5, shoulder: 2.8, lane: 3.5, ishoulder: 1.2, barrier: 0.8 })[e.t]), 0); F0.rh = F0.width / 2 - 0.5;
    F0.gaps = { l: [], r: [] }; F0.ramps = []; F0.runA = [0, null]; reserveNB(F0.P, F0.width / 2 + 5);
    F0.inShowroom = (x, z) => { const dx = x - SR.x, dz = z - SR.z, a = dx * SR.dir[0] + dz * SR.dir[1], b = dx * SR.side[0] + dz * SR.side[1]; return Math.abs(a) < half + 70 && b > -16 && b < 170; };
    return F0;
  }
  // grid of street sample points for clearance checks
  function streetIndex(L) { const ix = new Map(), C = 20; for (const e of L.E) { if (e.kind === 'ramp') continue; const k = KA(e); for (let i = 0; i < e.P.length; i += 2) { const p = e.P[i], kk = Math.floor(p.x / C) * 100003 + Math.floor(p.z / C); (ix.get(kk) || ix.set(kk, []).get(kk)).push([p.x, p.z, k.a + 0.25 + k.grass + k.walk, e]); } }
    return (x, z, pad, skip) => { const i0 = Math.floor(x / C), j0 = Math.floor(z / C); for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) for (const q of (ix.get(i * 100003 + j) || [])) { if (q[3] === skip) continue; if (Math.hypot(q[0] - x, q[1] - z) < q[2] + pad) return q[3]; } return null; }; }
  function planRamps(L, F0) {
    let near = streetIndex(L); const y0 = L.y, H = F0.y - y0, used = [];
    const fAt = (s) => at(F0, ((s % F0.len) + F0.len) % F0.len);
    const runs = [[60, F0.len * 0.42], [F0.len * 0.52, F0.len * 0.94]];   // straight-ish stretches (away from the end turns)
    let k = 0;
    for (const [r0, r1] of runs) for (let s = r0 + 40; s < r1 - 40; s += 700, k++) {
      const f = fAt(s);
      // which side is the outside of the loop here? (away from the showroom)
      const out = F0.inShowroom(f.x + f.rx * 60, f.z + f.rz * 60) ? -1 : 1, sd = out, ts = sd;   // right side (+) travels +s
      const tryRamp = (isOff, s) => {
        const base = fAt(s), dirS = isOff ? ts : -ts, cands = [];
        for (const e of L.E) { if (e.kind === 'ramp' || e.kind === 'arterial' && false) continue; for (let q = 46; q < e.len - 46; q += 6) { const p = at(e, q), dx = p.x - base.x, dz = p.z - base.z, al = dx * base.tx * dirS + dz * base.tz * dirS, lt = (dx * base.rx + dz * base.rz) * sd;
          if (al < 160 || al > 420 || lt < 20 || lt > 200) continue; const m = [p.rx, p.rz], toF = -(m[0] * base.rx + m[1] * base.rz) * sd, sc = Math.abs(al - 260) * 0.6 + Math.abs(lt - 95) * 1.2;
          cands.push({ e, q, p, m: toF > 0 ? m : [-m[0], -m[1]], sc }); } }
        cands.sort((a, b) => a.sc - b.sc); F.rdbg = F.rdbg || { tries: 0, cands: 0, fail: {}, per: [] }; F.rdbg.tries++; F.rdbg.cands += cands.length; F.rdbg.per.push([Math.round(s), sd, isOff ? 'off' : 'on', cands.length]);
        for (const c of cands.slice(0, 80)) {
          const { p, m } = c, rh = F0.rh + 0.2 + 3.75;
          const S = (ds, lat) => { const g = fAt(s + dirS * ds); return [g.x + g.rx * sd * lat, g.z + g.rz * sd * lat]; };
          // landing point in true freeway coordinates (the freeway may curve between here and there)
          const sQ = nearestS(F0, p.x, p.z), fq = at(F0, sQ); let dsQ = (sQ - s) * dirS; if (dsQ < -F0.len / 2) dsQ += F0.len; if (dsQ > F0.len / 2) dsQ -= F0.len;
          const al0 = dsQ, lt0 = ((p.x - fq.x) * fq.rx + (p.z - fq.z) * fq.rz) * sd, Rr = 32, l1 = rh + 5;
          const rIn = F0.rh + 0.5 - 3.75;   // at the gore nose the ramp's outer wall lines up with the freeway's
          if (al0 < 140 || al0 > 460 || lt0 < 10 || lt0 > 220) continue;
          const AL = [], fw2w = (a, l) => { const g = fAt(s + dirS * a); return [g.x + g.rx * sd * l, g.z + g.rz * sd * l]; }, paral = Math.abs(p.tx * fq.tx + p.tz * fq.tz) > 0.6;
          if (paral) {   // street runs alongside the freeway: hug, ease out, straight, 90 degree turn, straight in
            if (lt0 < l1 + Rr + 12 || al0 < Rr + 150) continue;
            for (let a = 0; a <= al0 - Rr; a += 2) AL.push([a, a < 70 ? W.lerp(rIn, rh, W.smooth(4, 64, a)) : a < 150 ? W.lerp(rh, l1, W.smooth(70, 150, a)) : l1]);
            for (let k = 1; k <= 16; k++) { const t = k / 16 * Math.PI / 2; AL.push([al0 - Rr + Math.sin(t) * Rr, l1 + Rr - Math.cos(t) * Rr]); }
            for (let l = l1 + Rr + 2; l < lt0 - 0.5; l += 2) AL.push([al0, l]);
          } else {       // cross street: hug, then one long S-bend out to the street's line, arriving head-on
            const a1 = al0 - 36; if (a1 - 70 < 1.6 * Math.abs(lt0 - rh) + 40) continue;
            for (let a = 0; a <= al0 - 0.5; a += 2) AL.push([a, a < 70 ? W.lerp(rIn, rh, W.smooth(4, 64, a)) : a < a1 ? W.lerp(rh, lt0, W.smooth(70, a1, a)) : lt0]);
          }
          const pts = AL.map(q => fw2w(q[0], q[1])); pts.push([p.x, p.z]);
          const e = { kind: 'ramp', drops: [], ramp: true }; setCurve(e, isOff ? pts : pts.slice().reverse()); if (e.len < 200) { F.rdbg.fail.short = (F.rdbg.fail.short || 0) + 1; continue; }
          const prof = (sx) => { const gl = isOff ? e.len - sx : sx; const fe = isOff ? sx : e.len - sx; return y0 + H * W.smooth(30, Math.min(e.len - 72, 160), gl) + 0.015 * (1 - W.smooth(40, 70, fe)); };   // flat through the junction, then climbs   // climbs straight away from the street, level for the last 70 m beside the deck
          // validate: low parts must not hit other streets, ramps, the showroom or water; curvature must stay drivable
          let ok = true;
          for (let sx = 0; sx < e.len && ok; sx += 4) { const q = at(e, sx), h = prof(sx) - y0, dEnd = isOff ? e.len - sx : sx;
            if (F0.inShowroom(q.x, q.z)) { ok = false; F.rdbg.fail.show = (F.rdbg.fail.show || 0) + 1; break; }
            if (h < 4.8 && dEnd > 16) { const hit = near(q.x, q.z, 3.5, c.e); if (hit) { ok = false; F.rdbg.fail['street' + (isOff ? 'Off' : 'On')] = (F.rdbg.fail['street' + (isOff ? 'Off' : 'On')] || 0) + 1; (F.rdbg.ex = F.rdbg.ex || []).length < 12 && F.rdbg.ex.push({ sx: Math.round(sx), len: Math.round(e.len), h: +h.toFixed(1), dEnd: Math.round(dEnd), hitKind: hit.kind, hitIsNeighbour: hit.A === c.e.A || hit.B === c.e.B || hit.A === c.e.B || hit.B === c.e.A, isOff }); break; } }
            if (h < 3 && W.Terrain.height(q.x, q.z) < y0 - 1.6) { ok = false; F.rdbg.fail.water = (F.rdbg.fail.water || 0) + 1; break; }
            if (used.some(u => Math.hypot(u[0] - q.x, u[1] - q.z) < 14)) { ok = false; F.rdbg.fail['used' + (isOff ? 'Off' : 'On')] = (F.rdbg.fail['used' + (isOff ? 'Off' : 'On')] || 0) + 1; break; }
          }
          for (let i = 2; i < e.P.length - 2 && ok; i++) { const a = e.P[i - 2], b = e.P[i + 2], ang = Math.acos(W.clamp(a.tx * b.tx + a.tz * b.tz, -1, 1)), ds = b.s - a.s; if (ang / ds > 1 / 22) { ok = false; F.rdbg.fail['curve' + (isOff ? 'Off' : 'On')] = (F.rdbg.fail['curve' + (isOff ? 'Off' : 'On')] || 0) + 1; } }   // min radius ~28 m
          if (!ok) continue;
          // commit: landing node splits the street; the freeway end gets a stub node with no junction
          const sp = splitEdge(L, c.e, [c.q]), land = sp.nodes[0], fw = { id: 'fw' + k + (isOff ? 'o' : 'i'), fw: true, x: e.P[isOff ? 0 : e.P.length - 1].x, z: e.P[isOff ? 0 : e.P.length - 1].z, arms: [] };
          if (isOff) { e.A = fw; e.B = land; } else { e.A = land; e.B = fw; } fw.arms.push(e); land.arms.push(e); L.E.push(e); L.N.push(land);
          e.prof = prof; e.isOff = isOff; e.lane = isOff ? 1 : 1; e.fwSide = sd;
          // where the ramp hugs the deck, both parapets open (the gore)
          const gs = [Math.min(s, s + dirS * 64) - 1, Math.max(s, s + dirS * 64) + 1]; F0.gaps[sd > 0 ? 'r' : 'l'].push(gs);
          const pe = at(e, isOff ? 2 : e.len - 2), fc = fAt(s), rsd = Math.sign(pe.rx * (fc.x - pe.x) + pe.rz * (fc.z - pe.z)) || 1;   // which ramp side faces the deck
          e.gapsL = rsd < 0 ? [isOff ? [-1, 64] : [e.len - 64, e.len + 1]] : []; e.gapsR = rsd > 0 ? [isOff ? [-1, 64] : [e.len - 64, e.len + 1]] : [];
          for (let sx = 0; sx < e.len; sx += 6) { const q = at(e, sx); used.push([q.x, q.z]); }
          reserveNB(e.P, 7); F0.ramps.push({ e, s, sd, isOff }); near = streetIndex(L);   // the landing street was split: refresh
          return true;
        }
        return false;
      };
      // an interchange: exit at s landing ahead, entrance further on whose landing is in the same district
      const wrap = (x) => ((x % F0.len) + F0.len) % F0.len, okOff = tryRamp(true, s) || tryRamp(true, wrap(s + ts * 90)); let okOn = false; for (const d of [560, 500, 620]) if (!okOn) okOn = tryRamp(false, wrap(s + ts * d));
      if (!okOff && !okOn) { tryRamp(true, s + ts * 200); }
    }
  }
  function buildFreeway(L, F0, scene) {
    const R = RD(), near = streetIndex(L), m = Rm, y = F0.y, BLm = BL().M(), spec = F0.spec;
    // the deck, in ~300 m pieces (separate meshes so far pieces are culled)
    const PIECE = 300; for (let s0 = 0; s0 < F0.len - 1; s0 += PIECE) {
      const s1 = Math.min(F0.len, s0 + PIECE + 4), ctrl = []; for (let s = s0; s <= s1 + 0.01; s += 4) { const p = at(F0, Math.min(s, F0.len)); ctrl.push([p.x, p.z]); }
      const mid = at(F0, (s0 + s1) / 2), G = chunk(mid.x, mid.z).G, shift = (g) => g.map(q => [q[0] - s0, q[1] - s0]);
      R.build(G, ctrl, spec, { highway: true, lights: false, trees: false, profile: () => y, elev: true, allWalls: true, deck: 1.5, gapsL: shift(F0.gaps.l), gapsR: shift(F0.gaps.r), step: 4 });
    }
    // T-piers every ~32 m, nudged off the streets below
    for (let s = 10; s < F0.len; s += 32) { let ok = null; for (const d of [0, 6, -6, 11, -11]) { const p = at(F0, (s + d + F0.len) % F0.len); if (!near(p.x, p.z, 2.5)) { ok = p; break; } } if (!ok) continue;
      const p = ok, g = Math.max(W.Terrain.height(p.x, p.z), -6), G = chunk(p.x, p.z).G, rot = Math.atan2(p.tx, p.tz) + Math.PI / 2;
      G.box(BLm.concrete, p.x, g - 0.5, p.z, 2.4, y - 1.5 - 1.3 - g + 0.5, 2.0, rot); G.box(BLm.concrete, p.x, y - 1.5 - 1.3, p.z, F0.width - 2, 1.3, 2.4, rot);
      W.addSolid({ x: p.x, z: p.z, c: Math.cos(rot), s: Math.sin(rot), x0: -1.3, x1: 1.3, z0: -1.1, z1: 1.1, y0: g, y1: y - 1.6 }); }
    // median lighting + overhead exit signs
    for (let s = 20; s < F0.len; s += 46) { const p = at(F0, s), G = chunk(p.x, p.z).G; G.cyl(BLm.frame, p.x, y + 0.85, p.z, 0.13, 10, 8); for (const sd of [-1, 1]) { const hx = p.x + p.rx * sd * 3.2, hz = p.z + p.rz * sd * 3.2; G.box(BLm.frame, p.x + p.rx * sd * 1.6, y + 10.7, p.z + p.rz * sd * 1.6, 3.2, 0.1, 0.1, Math.atan2(p.tx, p.tz) + Math.PI / 2); G.box(BLm.glow, hx, y + 10.55, hz, 0.9, 0.06, 0.45, Math.atan2(p.tx, p.tz) + Math.PI / 2, [2.4, 2.0, 1.4]); RD().lamps.push([hx, y + 10.4, hz, y]); } }
    for (const rp of F0.ramps) { if (!rp.isOff) continue; const ts = rp.sd, ss = (rp.s - ts * 260 + F0.len) % F0.len, p = at(F0, ss), G = chunk(p.x, p.z).G, rot = Math.atan2(p.tx, p.tz) + Math.PI / 2, sd = rp.sd;
      for (const l of [1.6, F0.rh + 0.1]) G.cyl(BLm.frame, p.x + p.rx * sd * l, y, p.z + p.rz * sd * l, 0.18, 7.2, 8);
      const cx = p.x + p.rx * sd * (F0.rh / 2 + 0.8), cz = p.z + p.rz * sd * (F0.rh / 2 + 0.8); G.box(BLm.frame, cx, y + 7.0, cz, F0.rh, 0.3, 0.3, rot);
      G.box(BL().solid('exitgreen', 0x13633a, 0.5, 0, 0x041a0c), cx, y + 5.2, cz, 6.4, 1.8, 0.14, rot); G.box(BL().solid('exitbar', 0xf4f4f4, 0.4, 0, 0x202020), cx - p.tx * ts * 0.08, y + 5.75, cz - p.tz * ts * 0.08, 4.8, 0.14, 0.02, rot);
      G.box(BL().solid('exityel', 0xf2c200, 0.4, 0, 0x201800), cx + p.rx * sd * 2.4 - p.tx * ts * 0.08, y + 6.6, cz + p.rz * sd * 2.4 - p.tz * ts * 0.08, 1.2, 0.45, 0.02, rot); }
  }
  // one ramp: same highway build, smooth vertical profile, walls that turn into retaining walls near the ground
  function buildRamp(L, e) {
    const R = RD(), s1 = e.len - (e.isOff ? (e.JB || 0) : 0), s0 = e.isOff ? 0 : (e.JA || 0), ctrl = []; for (let s = s0; s <= s1 + 0.01; s += 3) { const p = at(e, Math.min(s, e.len)); ctrl.push([p.x, p.z]); }
    const mid = at(e, (s0 + s1) / 2), G = chunk(mid.x, mid.z).G, sh = (g) => g.map(q => [q[0] - s0, q[1] - s0]);
    const r = R.build(G, ctrl, rampSpec(1), { highway: true, lights: false, trees: false, profile: (s) => e.prof(s + s0), elev: true, allWalls: true, deck: 1.1, fillBelow: true, gapsL: sh(e.gapsL), gapsR: sh(e.gapsR), step: 3 });
    // single-column piers where the ramp is up in the air
    const near = L._near || (L._near = streetIndex(L)); const BLm = BL().M();
    for (let s = 12; s < r.P[r.P.length - 1].s - 6; s += 24) { const p = r.P.find(q => q.s >= s); if (!p) continue; const g = Math.max(W.Terrain.height(p.x, p.z), -6); if (p.y - g < 3.2 || near(p.x, p.z, 1.2, e)) continue; G.box(BLm.concrete, p.x, g - 0.4, p.z, 1.5, p.y - 1.1 - g + 0.4, 1.5, Math.atan2(p.tx, p.tz)); W.addSolid({ x: p.x, z: p.z, c: 1, s: 0, x0: -0.85, x1: 0.85, z0: -0.85, z1: 0.85, y0: g, y1: p.y - 1.2 }); }
    // lamps along the ramp
    for (let s = 20; s < r.P[r.P.length - 1].s - 10; s += 40) { const p = r.P.find(q => q.s >= s); if (!p) continue; const l = -3.6; RD().lamp(G, p.x + p.rx * l, p.y + 1.05, p.z + p.rz * l, p.rx, p.rz, 6); }
  }

  function farQuad(ring, y) { const R = RD(); R.fill(farG, farMat2(), ring, y - 0.06, 8); }
  let fm2 = null; const farMat2 = () => fm2 || (fm2 = new THREE.MeshStandardMaterial({ color: 0x55565a, roughness: 0.95, side: THREE.DoubleSide, vertexColors: true }));
  // ---- signs and signals ----
  function plate(G, mat, x, y, z, d, pts) { // flat polygon facing direction d (unit, horizontal) at height y
    const tx = -d[1], tz = d[0], P = (a, b) => [x + tx * a + d[0] * 0.01, y + b, z + tz * a + d[1] * 0.01];
    for (let i = 1; i < pts.length - 1; i++) G.tri(mat, P(...pts[0]), P(...pts[i]), P(...pts[i + 1]), [d[0], 0, d[1]], [d[0], 0, d[1]], [d[0], 0, d[1]], [0, 0], [1, 0], [1, 1]);
  }
  function stopSign(G, x, y, z, d) {
    const { m, s } = boxProps(); G.cyl(m.frame, x, y, z, 0.04, 2.6, 6);
    const oct = (r) => { const o = []; for (let i = 0; i < 8; i++) { const t = (i + 0.5) / 8 * 6.283; o.push([Math.cos(t) * r, Math.sin(t) * r]); } return o; };
    plate(G, s('signwhite', 0xf2f2f2, 0.5), x, y + 2.35, z, d, oct(0.4)); plate(G, s('stopred', 0xc0161b, 0.5, 0, 0x200000), x + d[0] * 0.005, y + 2.35, z + d[1] * 0.005, d, oct(0.36));
    plate(G, s('signwhite', 0xf2f2f2, 0.5), x + d[0] * 0.01, y + 2.35, z + d[1] * 0.01, d, [[-0.24, -0.05], [0.24, -0.05], [0.24, 0.05], [-0.24, 0.05]]);
  }
  function trafficSignal(G, x, y, z, toward, side, h) {
    const { m, s } = boxProps(); G.cyl(m.frame, x, y, z, 0.13, 6.2, 8);
    const reach = h - 1.5, ex = x + side[0] * reach, ez = z + side[1] * reach; G.box(m.frame, (x + ex) / 2, y + 6.0, (z + ez) / 2, 0.14, 0.14, reach, Math.atan2(side[0], side[1]));
    for (const t of [0.45, 0.85]) { const hx = x + side[0] * reach * t, hz = z + side[1] * reach * t; G.box(s('sighead', 0x1b1d1f, 0.6), hx, y + 4.9, hz, 0.4, 1.1, 0.35, Math.atan2(toward[0], toward[1]));
      [[0xff2a1a, 5.75], [0x3a2a10, 5.4], [0x103a18, 5.05]].forEach(([c, yy], i) => G.box(m.glow, hx + toward[0] * 0.19, y + yy - 0.13, hz + toward[1] * 0.19, 0.24, 0.24, 0.02, Math.atan2(toward[0], toward[1]), i === 0 ? [2.6, 0.3, 0.2] : i === 1 ? [0.35, 0.25, 0.05] : [0.1, 0.35, 0.15])); }
  }
  function nameSign(G, x, y, z, Fm) { const { m, s } = boxProps(), g = s('streetgreen', 0x1f6b3a, 0.5, 0, 0x041008); G.cyl(m.frame, x, y, z, 0.04, 3.1, 6); G.box(g, x, y + 2.75, z, 0.9, 0.18, 0.03, -Fm.rot); G.box(g, x, y + 2.98, z, 0.03, 0.18, 0.9, -Fm.rot); }

  function lampPost(G, x, y, z, ax, az) { const m = BL().M(); G.cyl(m.frame, x, y, z, 0.1, 8.5, 8); G.box(m.frame, x + ax * 1.1, y + 8.4, z + az * 1.1, 0.1, 0.1, 2.2, Math.atan2(ax, az)); G.box(m.dark, x + ax * 2.2, y + 8.2, z + az * 2.2, 0.35, 0.18, 0.7, Math.atan2(ax, az)); G.box(m.glow, x + ax * 2.2, y + 8.1, z + az * 2.2, 0.3, 0.02, 0.6, Math.atan2(ax, az), [2.4, 2.0, 1.45]); RD().lamps.push([x + ax * 2.2, y + 8.0, z + az * 2.2, y]); }
  function powerPole(G, x, y, z, d) { const { s } = boxProps(), wood = s('polewood', 0x5a4632, 0.95), l = Math.hypot(d[0], d[1]) || 1, ax = -d[1] / l, az = d[0] / l, r = Math.atan2(ax, az);
    G.cyl(wood, x, y, z, 0.15, 10.5, 8); G.box(wood, x, y + 9.6, z, 0.14, 0.14, 2.6, r); for (const o of [-1.05, 0, 1.05]) G.cyl(s('insul', 0x7a8a7a, 0.3), x + ax * o, y + 9.74, z + az * o, 0.05, 0.16, 6);
    if (W.hash(Math.round(x), Math.round(z), 21) < 0.3) G.cyl(s('transformer', 0x6c7074, 0.5, 0.5), x + ax * 0.45, y + 7.4, z + az * 0.45, 0.32, 1.0, 10); return [ax, az]; }

  function groundRect(B, u0, u1, v0, v1, mat, yo, tile) { const { Fm, y } = B, q = [Fm.w(u0, v0), Fm.w(u1, v0), Fm.w(u1, v1), Fm.w(u0, v1)], G = chunk(...Fm.w((u0 + u1) / 2, (v0 + v1) / 2)).G; RD().fill(G, mat, q, y + (yo || 0), tile || 4); const c = Fm.w((u0 + u1) / 2, (v0 + v1) / 2); W.pave(c[0], c[1], -Fm.rot, -(u1 - u0) / 2, (u1 - u0) / 2, -(v1 - v0) / 2, (v1 - v0) / 2); return G; }
  function parking(B, u0, u1, v0, v1) {
    const G = groundRect(B, u0, u1, v0, v1, Rm.asphalt, 0.03, 6), { Fm, y } = B;
    for (let u = u0 + 2; u + 2.7 < u1 - 1; u += 2.7) for (const [vv, dir] of [[v0 + 0.5, 1], [v1 - 0.5, -1]]) { if (Math.abs(v1 - v0) < 14) continue; const a1 = Fm.w(u, vv), b1 = Fm.w(u, vv + dir * 5.2), n = [Fm.eu[0] * 0.06, Fm.eu[1] * 0.06];
      G.quad(Rm.white, [a1[0] - n[0], y + 0.05, a1[1] - n[1]], [b1[0] - n[0], y + 0.05, b1[1] - n[1]], [b1[0] + n[0], y + 0.05, b1[1] + n[1]], [a1[0] + n[0], y + 0.05, a1[1] + n[1]], [0, 1, 0], [0, 0, 1, 1]);
      if (B.r() < 0.55) { const cp = Fm.w(u + 1.35, vv + dir * 2.6); placeCar(cp[0], y + 0.13, cp[1], Math.atan2(dir * Fm.ev[0], dir * Fm.ev[1]) + (B.r() < 0.5 ? Math.PI : 0), B.r); } }
  }
  function scatterTrees(B, u0, u1, v0, v1, n, kinds) { const { Fm, y } = B; for (let i = 0; i < n; i++) { const p = Fm.w(W.lerp(u0, u1, B.r()), W.lerp(v0, v1, B.r())); W.Veg.addStatic(kinds[Math.floor(B.r() * kinds.length)], p[0], W.Terrain.height(p[0], p[1]) - 0.1, p[1], 0.7 + B.r() * 0.5); } }
  function lawn(B, u0, u1, v0, v1) { const c = B.Fm.w((u0 + u1) / 2, (v0 + v1) / 2); W.lawns.push({ x: c[0], z: c[1], c: Math.cos(-B.Fm.rot), s: Math.sin(-B.Fm.rot), x0: -(u1 - u0) / 2, x1: (u1 - u0) / 2, z0: -(v1 - v0) / 2, z1: (v1 - v0) / 2 }); }
  const FILL = {
    pocketTower(B) { const { Fm, y } = B; groundRect(B, B.u0, B.u1, B.v0, B.v1, Rm.pavers, 0.17, 2.56); const pool0 = TOWER_PROTOS.filter(p => p.lot <= 80), pool = pool0.length ? pool0 : TOWER_PROTOS, pr = pool[Math.floor(B.r() * pool.length)], p = Fm.w((B.u0 + B.u1) / 2, (B.v0 + B.v1) / 2); register(place(pr, p[0], y + 0.17, p[1], Math.floor(B.r() * 4) * Math.PI / 2 - Fm.rot));
      for (let i = 0; i < 4; i++) { const q = Fm.w(i % 2 ? B.u0 + 3 : B.u1 - 3, i < 2 ? B.v0 + 3 : B.v1 - 3); W.Veg.addStatic('maple', q[0], y + 0.17, q[1], 0.6); } },
    court(B) { const { Fm, y } = B, cu = (B.u0 + B.u1) / 2, cv = (B.v0 + B.v1) / 2, g = groundRect(B, cu - 16, cu + 16, cv - 9, cv + 9, BL().solid('courtblue', 0x2d5d8a, 0.7), 0.06, 4);
      const ln = (u0, v0, u1, v1) => { const d = Math.hypot(u1 - u0, v1 - v0), nu = -(v1 - v0) / d * 0.05, nv = (u1 - u0) / d * 0.05, q = [Fm.w(u0 - nu, v0 - nv), Fm.w(u1 - nu, v1 - nv), Fm.w(u1 + nu, v1 + nv), Fm.w(u0 + nu, v0 + nv)]; g.quad(Rm.white, ...q.map(p => [p[0], y + 0.08, p[1]]), [0, 1, 0], [0, 0, 1, 1]); };
      ln(cu - 14, cv - 7.5, cu + 14, cv - 7.5); ln(cu - 14, cv + 7.5, cu + 14, cv + 7.5); ln(cu - 14, cv - 7.5, cu - 14, cv + 7.5); ln(cu + 14, cv - 7.5, cu + 14, cv + 7.5); ln(cu, cv - 7.5, cu, cv + 7.5);
      for (const s of [-1, 1]) { const hp = Fm.w(cu + s * 14.6, cv); place(F.protos.hoop, hp[0], y + 0.06, hp[1], Math.atan2(s * Fm.eu[0], s * Fm.eu[1])); }
      FILL.park(Object.assign({}, B, { u0: B.u0, u1: B.u1, v0: B.v0, v1: cv - 11 })); scatterTrees(B, B.u0, B.u1, cv + 11, B.v1, 6, ['maple', 'oak']); lawn(B, B.u0, B.u1, B.v0, B.v1); },
    parking(B) { parking(B, B.u0 + 1, B.u1 - 1, B.v0 + 1, (B.v0 + B.v1) / 2 - 1); parking(B, B.u0 + 1, B.u1 - 1, (B.v0 + B.v1) / 2 + 1, B.v1 - 1); },
    park(B) {
      const { Fm, y } = B, cu = (B.u0 + B.u1) / 2, cv = (B.v0 + B.v1) / 2; lawn(B, B.u0, B.u1, B.v0, B.v1);
      // diagonal paths
      const R = RD(), G = chunk(...Fm.w(cu, cv)).G;
      for (const [a, b] of [[[B.u0, B.v0], [B.u1, B.v1]], [[B.u0, B.v1], [B.u1, B.v0]]]) { const pa = Fm.w(...a), pb = Fm.w(...b), d = [pb[0] - pa[0], pb[1] - pa[1]], l = Math.hypot(...d); const nx = -d[1] / l, nz = d[0] / l, path = R.joinPaths(R.pathLine(pa[0] - nx * 1.4, pa[1] - nz * 1.4, pb[0] - nx * 1.4, pb[1] - nz * 1.4, nx, nz, y, 4)); R.ribbon(G, Rm.gravel, path, 0, 2.8, 0.05, 0.05, 3); for (let t = 0.06; t < 1; t += 0.06) W.pave(pa[0] + d[0] * t, pa[1] + d[1] * t, 0, -1.6, 1.6, -1.6, 1.6); }
      const big = B.u1 - B.u0 > 105 && B.v1 - B.v0 > 72;
      if (big) { // full-size soccer pitch with lines and goals
        const L2 = 100, Wd = 64, g = groundRect(B, cu - L2 / 2 - 3, cu + L2 / 2 + 3, cv - Wd / 2 - 3, cv + Wd / 2 + 3, Rm.grass, 0.06, 3), line = (u0, v0, u1, v1) => { const n = (u1 - u0) ? [0, 0.06] : [0.06, 0]; const q = [Fm.w(u0 - n[0], v0 - n[1]), Fm.w(u1 - n[0], v1 - n[1]), Fm.w(u1 + n[0], v1 + n[1]), Fm.w(u0 + n[0], v0 + n[1])]; g.quad(Rm.white, [q[0][0], y + 0.08, q[0][1]], [q[1][0], y + 0.08, q[1][1]], [q[2][0], y + 0.08, q[2][1]], [q[3][0], y + 0.08, q[3][1]], [0, 1, 0], [0, 0, 1, 1]); };
        line(cu - 50, cv - 32, cu + 50, cv - 32); line(cu - 50, cv + 32, cu + 50, cv + 32); line(cu - 50, cv - 32, cu - 50, cv + 32); line(cu + 50, cv - 32, cu + 50, cv + 32); line(cu, cv - 32, cu, cv + 32);
        for (const s of [-1, 1]) { line(cu + s * 50, cv - 20, cu + s * 34, cv - 20); line(cu + s * 50, cv + 20, cu + s * 34, cv + 20); line(cu + s * 34, cv - 20, cu + s * 34, cv + 20); const gp = Fm.w(cu + s * 50, cv); place(F.protos.goal, gp[0], y + 0.06, gp[1], Math.atan2(-s * Fm.eu[0], -s * Fm.eu[1])); }
        for (let i = 0; i < 32; i++) { const t = i / 32 * 6.283, t2 = t + 6.283 / 32, P = (tt, rr) => { const q = Fm.w(cu + Math.cos(tt) * rr, cv + Math.sin(tt) * rr); return [q[0], y + 0.08, q[1]]; }; g.quad(Rm.white, P(t, 9.09), P(t2, 9.09), P(t2, 9.21), P(t, 9.21), [0, 1, 0], [0, 0, 1, 1]); }
        scatterTrees(B, B.u0 + 2, B.u1 - 2, B.v0 + 1, B.v0 + 6, 6, ['maple', 'oak']); scatterTrees(B, B.u0 + 2, B.u1 - 2, B.v1 - 6, B.v1 - 1, 6, ['maple', 'oak']);
      } else {
        const pp = Fm.w(cu + 18, cv - 10); place(F.protos.playground, pp[0], y + 0.05, pp[1], -Fm.rot);
        scatterTrees(B, B.u0 + 3, B.u1 - 3, B.v0 + 3, B.v1 - 3, Math.floor((B.u1 - B.u0) * (B.v1 - B.v0) / 450), ['maple', 'oak', 'pine', 'birch']);
      }
      for (let i = 0; i < 4; i++) { const bp = Fm.w(cu + (i - 1.5) * 9, cv + 3); place(F.protos.bench, bp[0], y + 0.05, bp[1], Math.atan2(Fm.ev[0], Fm.ev[1])); }
    },
    plaza(B) { const { Fm, y } = B, cu = (B.u0 + B.u1) / 2, cv = (B.v0 + B.v1) / 2; groundRect(B, B.u0, B.u1, B.v0, B.v1, Rm.pavers, 0.17, 2.56);
      const fp = Fm.w(cu, cv); place(F.protos.fountain, fp[0], y + 0.17, fp[1], 0);
      for (let i = 0; i < 10; i++) { const t = i / 10 * 6.283, p = Fm.w(cu + Math.cos(t) * 22, cv + Math.sin(t) * 16); W.Veg.addStatic('maple', p[0], y + 0.17, p[1], 0.7); const b2 = Fm.w(cu + Math.cos(t + 0.3) * 14, cv + Math.sin(t + 0.3) * 10); place(F.protos.bench, b2[0], y + 0.17, b2[1], Math.atan2(-Math.cos(t) * Fm.eu[0] - Math.sin(t) * Fm.ev[0], -Math.cos(t) * Fm.eu[1] - Math.sin(t) * Fm.ev[1])); } },
  };



  // ---------------- Tanop Stadium (on the peninsula south of downtown) ----------------
  // A real football ground: striped pitch with full markings and goals, a four-sided tiered bowl with
  // corner sections, cantilever roofs, four floodlight masts, a big screen, a glowing facade band at
  // night and a paved plaza around it. Placed before the street grid so the streets wrap round it.
  function stadiumSite(c) {
    const est = [c.x + 70, c.z + 98], LW = 196, LD = 156; let best = null;
    for (let r = 0; r <= 600 && !best; r += 40) for (let a = 0; a < 6.283; a += (r ? 20 / r : 7)) {
      const x = est[0] + Math.cos(a) * r, z = est[1] + Math.sin(a) * r;
      for (let k = 0; k < 12; k++) { const rot = k * Math.PI / 12, cs = Math.cos(rot), sn = Math.sin(rot); let ok = true;
        for (let j = -3; j <= 3 && ok; j++) for (let i = -4; i <= 4 && ok; i++) { const lx = i / 4 * LW / 2, lz = j / 3 * LD / 2, px = x + lx * cs + lz * sn, pz = z - lx * sn + lz * cs, h = W.Terrain.height(px, pz); if (Math.abs(h - c.y) > 0.7 || W.blocked(px, pz) || W.coastDist(px, pz) < 10) ok = false; }
        if (ok) { best = { x, z, rot }; break; } }
      if (best) break;
    }
    return best;
  }
  function buildStadium(scene, c) {
    const site = stadiumSite(c); if (!site) return; const { x, z, rot } = site, y = c.y + 0.3, G = new (BL().Geo)(x, y, z, rot), m = BL().M(), s = BL().solid;
    const PL = 105, PW = 68, RO = 6, ST = 22, OX = PL / 2 + RO, OZ = PW / 2 + RO;   // pitch, run-off, stand depth
    F.stadium = { x, z, rot, y };
    // plaza + pitch (mowing stripes) + markings
    const plaza = s('stadplaza', 0x9a9890, 0.9), g1 = s('pitchA', 0x3f8f3a, 0.95), g2 = s('pitchB', 0x4a9e44, 0.95), wl = s('pitchline', 0xf4f4f4, 0.6);
    G.box(Rm.pavers, 0, -0.3, 0, (OX + ST) * 2 + 24, 0.47, (OZ + ST) * 2 + 24);
    G.box(s('runoff', 0x2f6e2c, 0.95), 0, -0.05, 0, OX * 2, 0.25, OZ * 2);
    for (let i = 0; i < 14; i++) G.box(i % 2 ? g1 : g2, -PL / 2 + (i + 0.5) * PL / 14, 0.2, 0, PL / 14, 0.02, PW);
    const ln = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0); G.box(wl, (x0 + x1) / 2, 0.222, (z0 + z1) / 2, x1 !== x0 ? L : 0.12, 0.005, z1 !== z0 ? L : 0.12); };
    ln(-PL / 2, -PW / 2, PL / 2, -PW / 2); ln(-PL / 2, PW / 2, PL / 2, PW / 2); ln(-PL / 2, -PW / 2, -PL / 2, PW / 2); ln(PL / 2, -PW / 2, PL / 2, PW / 2); ln(0, -PW / 2, 0, PW / 2);
    for (const sd of [-1, 1]) { const gx = sd * PL / 2; ln(gx, -20.16, gx - sd * 16.5, -20.16); ln(gx, 20.16, gx - sd * 16.5, 20.16); ln(gx - sd * 16.5, -20.16, gx - sd * 16.5, 20.16); ln(gx, -9.16, gx - sd * 5.5, -9.16); ln(gx, 9.16, gx - sd * 5.5, 9.16); ln(gx - sd * 5.5, -9.16, gx - sd * 5.5, 9.16); G.box(wl, gx - sd * 11, 0.222, 0, 0.3, 0.005, 0.3); }
    for (let i = 0; i < 40; i++) { const a0 = i / 40 * 6.283, a1 = (i + 1) / 40 * 6.283; G.box(wl, Math.cos((a0 + a1) / 2) * 9.15, 0.222, Math.sin((a0 + a1) / 2) * 9.15, 0.12, 0.005, 1.45, -(a0 + a1) / 2); }
    // goals
    for (const sd of [-1, 1]) { const gx = sd * PL / 2, post = s('goalpost', 0xf4f4f4, 0.4), net = s('goalnet', 0xdddddd, 0.9); G.box(post, gx, 0.22, -3.66, 0.12, 2.44, 0.12); G.box(post, gx, 0.22, 3.66, 0.12, 2.44, 0.12); G.box(post, gx, 2.66, 0, 0.12, 0.12, 7.44); G.box(net, gx + sd * 1.8, 0.22, 0, 0.02, 2.3, 7.3); G.box(net, gx + sd * 0.9, 2.5, 0, 1.8, 0.02, 7.3); }
    // dugouts + advertising boards
    for (const dx of [-12, 12]) G.box(s('dugout', 0x1d2b3a, 0.4, 0.3), dx, 0.2, -OZ + 1.6, 8, 2.2, 2.4);
    const ads = [0xd0342c, 0x1f6fd0, 0xf2c200, 0x18a058, 0x8a2be2]; for (let i = 0; i < 22; i++) { const t = -OX + 4 + i * (2 * OX - 8) / 22; for (const sd of [-1, 1]) G.box(m.glow, t, 0.2, sd * (OZ - 1.0), (2 * OX - 8) / 22 - 0.3, 0.9, 0.1, 0, ads[(i + (sd > 0 ? 2 : 0)) % ads.length].toString(16).match(/../g).map(h => parseInt(h, 16) / 255 * 1.6)); }
    // the bowl: four straight stands + corner sections, two tiers of rows with aisles
    const seatA = s('seatA', 0x14506e, 0.6), seatB = s('seatB', 0x0f3a52, 0.6), conc = m.concrete, rows = 22, rise = 0.55, tread = 0.9;
    const stand = (len, cx, cz, r, n) => { for (let k = 0; k < n; k++) { const d = 1.5 + k * tread, h = 1.2 + k * rise, gapRow = k === 11; const xs = (lx, lz) => [cx + lx * Math.cos(r) + lz * Math.sin(r), cz - lx * Math.sin(r) + lz * Math.cos(r)];
        const p = xs(0, d); G.box(gapRow ? conc : conc, p[0], 0.2, p[1], len + k * 1.6, h, tread, r);
        if (!gapRow) for (let a = -len / 2 - k * 0.8 + 1; a < len / 2 + k * 0.8 - 1; a += 12) { const q = xs(a + 5.4, d - 0.1); G.box((Math.floor(a / 12) + k) % 7 === 0 ? seatB : seatA, q[0], 0.2 + h, q[1], 10.6, 0.45, 0.55, r); } } };
    stand(PL + 2 * RO, 0, OZ, 0, rows); stand(PL + 2 * RO, 0, -OZ, Math.PI, rows); stand(PW + 2 * RO, OX, 0, Math.PI / 2, rows); stand(PW + 2 * RO, -OX, 0, -Math.PI / 2, rows);
    const outer = ST + 2, H = 1.2 + rows * rise + 1.5;
    // outer facade with concourse openings and an LED band
    const band = [0.15, 1.3, 2.2];
    for (const [L, cx, cz, r] of [[2 * (OX + outer), 0, OZ + outer, 0], [2 * (OX + outer), 0, -(OZ + outer), Math.PI], [2 * (OZ + outer), OX + outer, 0, Math.PI / 2], [2 * (OZ + outer), -(OX + outer), 0, -Math.PI / 2]]) {
      G.box(BL().facadeMat('white'), cx, 0.2, cz, L - 26, H, 0.6, r); G.box(m.glow, cx + Math.sin(r) * 0.32, H - 2.2, cz + Math.cos(r) * 0.32, L - 28, 0.7, 0.05, r, band);   // corners stay open: the way in
      for (const o of [-L / 4, L / 4]) G.box(m.dark, cx + Math.cos(r) * o + Math.sin(r) * 0.35, 0.2, cz - Math.sin(r) * o + Math.cos(r) * 0.35, 8, 4.2, 0.05, r); }
    // roofs: cantilevered over the upper rows on all four sides
    const roof = s('stadroof', 0xd9dcdf, 0.5, 0.3);
    for (const [L, cx, cz, r] of [[2 * (OX + outer), 0, OZ + outer - 9, 0], [2 * (OX + outer), 0, -(OZ + outer - 9), Math.PI], [2 * (OZ + outer) - 20, OX + outer - 9, 0, Math.PI / 2], [2 * (OZ + outer) - 20, -(OX + outer - 9), 0, -Math.PI / 2]]) G.box(roof, cx, H + 3.2, cz, L, 0.5, 19, r);
    // floodlight masts at the corners
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const fx = sx * (OX + outer + 4), fz = sz * (OZ + outer + 4); G.cyl(m.frame, fx, 0.2, fz, 0.7, 52, 10); G.box(m.frame, fx, 50, fz, 9, 6, 1.2, Math.atan2(-sx, -sz)); G.box(m.glow, fx - sx * 0.4, 50.4, fz - sz * 0.4, 8.4, 5.2, 0.2, Math.atan2(-sx, -sz), [3, 3, 2.8]); const w = G.tw(fx, 0, fz); RD().lamps.push([w[0], y + 48, w[2], y]); }
    // big screen above the east end
    G.box(m.dark, OX + outer - 4, H + 4, 0, 1.2, 9, 24, 0); G.box(m.glow, OX + outer - 4.65, H + 4.6, 0, 0.05, 7.8, 22.6, 0, [0.4, 0.9, 1.8]);
    G.build(scene, true);
    // physics: the pitch and plaza are walkable/drivable, the bowl is solid (gaps at the four corners to walk in)
    const W2 = (lx, lz) => G.tw(lx, 0, lz), ringOf = (hx, hz) => [W2(-hx, -hz), W2(hx, -hz), W2(hx, hz), W2(-hx, hz)].map(p => [p[0], p[2]]);
    W.Net.addPad(ringOf(OX + ST + 12, OZ + ST + 12), y + 0.17); W.Net.addPad(ringOf(OX, OZ), y + 0.22);
    for (const [hx, hz, cx, cz] of [[OX - 4, ST / 2, 0, OZ + ST / 2 + 1], [OX - 4, ST / 2, 0, -(OZ + ST / 2 + 1)], [ST / 2, OZ - 4, OX + ST / 2 + 1, 0], [ST / 2, OZ - 4, -(OX + ST / 2 + 1), 0]]) { const p = W2(cx, cz); W.addSolid({ x: p[0], z: p[2], c: Math.cos(rot), s: Math.sin(rot), x0: -hx, x1: hx, z0: -hz, z1: hz }); }
    const big = ringOf(OX + ST + 14, OZ + ST + 14); W.pave(x, z, rot, -(OX + ST + 14), OX + ST + 14, -(OZ + ST + 14), OZ + ST + 14); W.exclude(x, z, rot, OX + ST + 18, OZ + ST + 18);
    W.Buildings.blinkers && [[-1, -1], [1, 1]].forEach(([a, b]) => { const p = W2(a * (OX + outer + 4), b * (OZ + outer + 4)); W.Buildings.blinkers.push([p[0], y + 53, p[2]]); });
  }

  // ---------------- build ----------------
  F.build = function (scene) {
    const t0 = performance.now(); Rm = RD().mats(); farG = new (BL().Geo)(0, 0, 0, 0); F.layouts = [];
    // prototypes
    const HS = W.Buildings.HOUSES || [], palette = { sid: [0xb9c2c6, 0xe3d9be, 0x8a9a8a, 0x6d7f91, 0xc7b39a, 0x4f5a62, 0xd8d4c8], sh: [0x6f6f72, 0x4a4a4c, 0x6a5a50, 0x5f6b5c], door: [0x7a1f1f, 0x1d3557, 0x2f5233, 0x222222, 0xb9842e] };
    const lots = { 'Two-Storey Family Home': 25, 'West Coast Modern': 26, 'Vancouver Special': 22, 'Prairie Bungalow': 24 };
    HS.forEach((d) => { if (lots[d.name]) for (let v = 0; v < 3; v++) { const r = W.rng(v * 17 + d.name.length), s = palette.sid[Math.floor(r() * palette.sid.length)], var_ = { sid_gray: s, sid_cream: s, sh_char: palette.sh[Math.floor(r() * 4)], sh_brown: palette.sh[Math.floor(r() * 4)], sh_black: palette.sh[Math.floor(r() * 4)], sh_green: palette.sh[Math.floor(r() * 4)], door: palette.door[Math.floor(r() * 5)] };
        HOUSE_PROTOS.push(proto(d.name + '#' + v, (G) => d.build(G, r), { var: var_, lotW: lots[d.name], col: s, seed: v + 1 })); }
      if (d.name === 'Row Townhouses') for (let v = 0; v < 2; v++) TOWN_PROTOS.push(proto('town#' + v, (G) => d.build(G, W.rng(v + 3)), { var: { sh_brown: palette.sh[v] }, lotW: 44, front: 10, col: 0xb1a28a })); });
    [['concrete', 6, 40, 18, true], ['brick', 5, 34, 16, false], ['white', 8, 42, 20, true], ['concrete', 4, 30, 16, false], ['brick', 7, 44, 18, true], ['green', 10, 36, 22, true]].forEach(([style, fl, w, d, balc], i) => {
      const p = proto('apt#' + i, (G, r) => buildApartment(G, r, { style, floors: fl, w, d, balc }), { kind: 'apartment', lotW: w, front: d / 2 + 4, col: style === 'brick' ? 0x8a4a35 : style === 'white' ? 0xd9d6cf : style === 'green' ? 0x5c7a72 : 0x8f8c86 }); p.depth = d; APT_PROTOS.push(p); });
    [[3, 0xd9cdb5, null, 0], [4, 0xb7c4c9, null, 1], [3, 0, 'brick', 2], [5, 0xe6dfcf, null, 3], [4, 0, 'concrete', 4]].forEach(([units, tone, upper, seed], i) => SHOP_PROTOS.push(proto('shops#' + i, (G, r) => buildShops(G, r, { units, tone, upper, floors: 2, seed }), { kind: 'shop', lotW: units * 9, front: 8, col: tone || 0x8a4a35, seed: seed + 9 })));
    const TW = (W.Buildings.DESIGNS || []).filter(d => /Skyscraper|Condo tower|Hotel tower|Mixed-use|Office|Apartments · 12/.test(d.kind));
    TW.forEach((d, i) => TOWER_PROTOS.push(proto('tower#' + i, (G, r) => d.build(G, r), { kind: 'tower', lotW: d.lot, col: 0x2c3a48, seed: i + 5 })));
    [[0x1d1f22, 'sedan'], [0xb8bcc0, 'sedan'], [0x8a1d1d, 'suv'], [0x1d3a6b, 'sedan'], [0xe8e6e0, 'suv'], [0x2c4a3a, 'pickup'], [0x5a5d62, 'suv'], [0xc9a227, 'sedan'], [0x6b0f1a, 'sedan'], [0xf2f2ee, 'sedan'], [0x2a2d31, 'pickup'], [0x3c5f7d, 'suv'], [0x9aa0a6, 'pickup'], [0x47302a, 'suv'], [0x0f3d2e, 'sedan'], [0xd65a1f, 'sedan'], [0x7d8a99, 'sedan'], [0x111111, 'suv']].forEach(([col, k], i) => CARS.push(proto('car#' + i, (G, r) => buildCar(G, r, col, k), { kind: 'prop', far: 0, col })));
    proto('bins', buildBins, { kind: 'prop', far: 0 }); proto('hoop', buildHoop, { kind: 'prop', far: 0 }); proto('hydrant', buildHydrant, { kind: 'prop', far: 0 });
    try { const r = W.rng(9191); let n = 0; for (const st of (W.City.stalls || [])) { if (r() < 0.42) continue; placeCar(st[0], st[1] + 0.12, st[2], st[3] + (r() < 0.15 ? Math.PI : 0) + (r() - 0.5) * 0.06, r); n++; } F.lotCars = n; } catch (e) { console.warn('lot cars', e); }
    proto('playground', buildPlayground, { kind: 'prop', far: 0 }); proto('goal', buildGoal, { kind: 'prop', far: 0 });
    proto('bench', (G) => { const m = BL().M(); for (let k = 0; k < 3; k++) G.box(m.wood, 0, 0.45, -0.18 + k * 0.17, 1.8, 0.04, 0.12); G.box(m.wood, 0, 0.62, -0.3, 1.8, 0.3, 0.04); for (const x of [-0.75, 0.75]) G.box(m.frame, x, 0, 0, 0.06, 0.45, 0.5); }, { kind: 'prop', far: 0 });
    proto('picnic', (G) => { const m = BL().M(); G.box(m.wood, 0, 0.72, 0, 1.9, 0.06, 0.8); for (const z of [-0.65, 0.65]) G.box(m.wood, 0, 0.42, z, 1.9, 0.05, 0.3); for (const x of [-0.75, 0.75]) { G.box(m.wood, x, 0, 0, 0.08, 0.72, 1.5); } }, { kind: 'prop', far: 0 });
    proto('fountain', (G) => { const m = BL().M(), wtr = BL().solid('fountainwater', 0x3a6f86, 0.05, 0.3, 0x061820); G.cyl(m.concrete, 0, 0, 0, 7, 0.6, 32); G.cyl(wtr, 0, 0.5, 0, 6.6, 0.12, 32); G.cyl(m.concrete, 0, 0, 0, 1.4, 1.6, 16); G.cyl(m.concrete, 0, 1.6, 0, 2.4, 0.3, 16); G.cyl(wtr, 0, 1.9, 0, 0.4, 1.6, 10); }, { kind: 'prop', far: 0 });
    F.stats.protoMs = Math.round(performance.now() - t0);

    // streets + buildings per city
    const typeOf = (L, cl, r) => { const c = L.c, st = L.st, core = Math.hypot(((cl.u0 + cl.u1) / 2) / c.rx, ((cl.v0 + cl.v1) / 2) / c.rz);
      if (c.id === 'tanop') return core < 0.42 ? (r() < 0.75 ? 'towers' : 'plaza') : core < 0.7 ? pick({ apartments: 3, shops: 2, towers: 1, park: 1 }, r()) : pick({ townhouses: 2, apartments: 2, houses: 2, park: 1, shops: 1 }, r());
      if (c.id === 'york' && core < 0.3) return pick({ apartments: 2, shops: 2, plaza: 1 }, r()); return pick(st.mix, r()); };
    if (!W.City) buildStadium(scene, W.CITIES.find(c => c.id === 'tanop'));
    for (const c of W.CITIES) {
      const st = STYLE[c.id]; if (!st || W.City) continue; const tl = performance.now(); const L = layout(c, st); F.layouts.push(L); F.stats.t_layout0 = (F.stats.t_layout0 || 0) + Math.round(performance.now() - tl);
      const r = W.rng(Math.round(c.x + c.z * 3)); for (const cl of L.cells) cl.type = typeOf(L, cl, r);
      let tq = performance.now(); const T = (k) => { const n = performance.now(); F.stats['t_' + k] = (F.stats['t_' + k] || 0) + Math.round(n - tq); tq = n; };
      T('layout'); graph(L); T('graph');
      let F0 = null; if (c.id === 'tanop') { F0 = freewayPlan(L); if (F0) { planRamps(L, F0); F.freeway = F0; } }
      T('freewayPlan'); clearances(L);
      for (const n of L.N) if (n.fw) for (const e of n.arms) { if (e.A === n) e.JA = 0; else e.JB = 0; }
      for (const e of L.E) if (e.kind !== 'ramp') reserve(L, e); T('reserve');
      for (const e of L.E) if (e.kind !== 'ramp' && e.kind !== 'arterial' || e.kind === 'arterial') { if (e.kind === 'ramp') continue; frontage(L, e, 1); frontage(L, e, -1); }
      T('frontage'); for (const e of L.E) { if (e.kind === 'ramp') buildRamp(L, e); else segment(L, e); } T('segments');
      for (const n of L.N) { if (n.fw || n.through) continue; junction(L, n); }
      T('junctions'); if (F0) buildFreeway(L, F0, scene); T('freeway');
      F.stats[c.id] = { cells: L.cells.length, edges: L.E.length, nodes: L.N.length, rb: L.N.filter(n => n.rb).length, bulbs: L.N.filter(n => n.bulb).length, crescents: L.E.filter(e => e.crescent).length, ramps: F0 ? F0.ramps.length : 0 };
    }
    // pocket pass: leftover city land without street frontage: soccer parks first, then smaller parks, plazas, courts, parking, towers
    for (const L of F.layouts) for (const S of [124, 74]) { const { c, Fm } = L, y = L.y, ext = Math.max(c.rx, c.rz); let n = 0;
      const good = (u, v) => { if (Math.hypot(u / c.rx, v / c.rz) > 1.0) return false; const p = Fm.w(u, v), h = W.Terrain.height(p[0], p[1]); return Math.abs(h - c.y) < 0.75 && W.cityWeight(p[0], p[1], 1) >= 0.85 && W._city === c && !W.blocked(p[0], p[1]) && !noBuild(p[0], p[1]); };
      for (let v = -ext; v < ext; v += S / 3) for (let u = -ext; u < ext; u += S / 3) {
        let ok = true; for (let b = 0; b <= 4 && ok; b++) for (let a = 0; a <= 4 && ok; a++) if (!good(u + a / 4 * S, v + b / 4 * S)) ok = false; if (!ok) continue;
        const r = W.rng(Math.round(u * 13 + v * 7 + c.x)), B = { u0: u + 3, u1: u + S - 3, v0: v + 3, v1: v + S - 3, Fm, y, r, c };
        const core = Math.hypot((u + S / 2) / c.rx, (v + S / 2) / c.rz), t = r(), urban = L.st.road !== 'local';
        const type = S > 100 ? 'park' : c.id === 'tanop' ? (core < 0.75 && t < 0.55 ? 'pocketTower' : t < 0.8 ? 'park' : 'plaza') : urban ? (t < 0.35 ? 'parking' : t < 0.6 ? 'court' : t < 0.85 ? 'park' : 'plaza') : t < 0.55 ? 'park' : t < 0.8 ? 'court' : 'plaza';
        (FILL[type] || FILL.park)(B); n++; F.stats[type] = (F.stats[type] || 0) + 1;
      } F.stats['pockets' + S + '_' + c.id] = n; }
    // leftover land inside every city (between the grid, the dyke and the shore): groves, picnic spots, benches
    for (const c of W.CITIES) { if (W.City) continue; const ext = Math.max(c.rx, c.rz) + 200; let n = 0;
      for (let z = c.z - ext; z < c.z + ext; z += 26) for (let x = c.x - ext; x < c.x + ext; x += 26) {
        const jx = x + (W.hash(Math.round(x), Math.round(z), 51) - 0.5) * 20, jz = z + (W.hash(Math.round(z), Math.round(x), 52) - 0.5) * 20;
        if (W.cityWeight(jx, jz, 300) < 0.6 || W._city !== c) continue; const h = W.Terrain.height(jx, jz); if (h < 2.2 || W.blocked(jx, jz) || W.coastDist(jx, jz) < 25) continue;
        const r = W.hash(Math.round(jx), Math.round(jz), 53); if (r < 0.55) { W.Veg.addStatic(['maple', 'oak', 'pine', 'birch', 'maple'][Math.floor(W.hash(Math.round(jz), 7, 54) * 5)], jx, h - 0.1, jz, 0.7 + r * 0.6); n++; }
        else if (r < 0.6) place(F.protos.bench, jx, h, jz, W.hash(Math.round(jx), 3, 55) * 6.28); else if (r < 0.63) place(F.protos.picnic, jx, h, jz, W.hash(Math.round(jx), 4, 56) * 6.28);
      } F.stats['infill_' + c.id] = n; }
    // build chunk meshes
    for (const c of chunkMap.values()) { const g = c.G.build(scene, true); g.children.forEach(m => m.geometry.computeBoundingSphere());
      if (c.wires.length) { const pos = []; for (const [a, b, ac] of c.wires) for (const o of [-1.05, 0, 1.05]) { const k = 10; for (let i = 0; i < k; i++) { const t0 = i / k, t1 = (i + 1) / k, sag = (t) => -4 * 0.9 * t * (1 - t); const P = (t) => [W.lerp(a[0], b[0], t) + ac[0] * o, W.lerp(a[1], b[1], t) + 9.9 + sag(t), W.lerp(a[2], b[2], t) + ac[1] * o]; pos.push(...P(t0), ...P(t1)); } }
        const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const ls = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x1a1a1a })); g.add(ls); }
      F.chunks.push({ g, x: c.x, z: c.z }); }
    const fg = farG.build(scene, false); fg.children.forEach(m => { m.geometry.computeBoundingSphere(); m.receiveShadow = true; m.renderOrder = -1; }); F.farRoads = fg;
    finishInstancing(scene);
    F.stats.places = F.places.length; F.stats.ms = Math.round(performance.now() - t0);
    F.stats.tris = Object.values(F.protos).reduce((a, p) => a + p.tris * p.list.length, 0);
  };
})();

