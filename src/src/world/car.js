// =====================================================================
// TANOP ISLANDS - Driving
//  E near any parked car (or the one waiting at spawn) to get in, E again to
//  get out. W/S gas-brake-reverse, A/D steer, Space handbrake, V camera.
//
//  Handling is a real vehicle model, not an arcade turn rate:
//   * dynamic bicycle model: front/rear tyres make lateral force from their
//     slip angle, saturating at mu * load (tanh curve), so the car leans on
//     its tyres, understeers at the limit and settles by itself
//   * load transfer under braking / acceleration, friction circle per axle
//     (brake or drive hard and there's less grip left for turning)
//   * engine torque curve, automatic 6-speed box, aero drag, rolling drag
//   * steering is rate-limited and speed-sensitive like a real rack: at
//     100 km/h a tap of A/D is a lane change, not a 20-degree flick
//   * handbrake locks the rears and drops their grip -> controllable slides
//   * below walking pace it blends into exact low-speed (Ackermann) geometry
//  Physics runs at 240 Hz. The four wheels read the same road surface the
//  roads are drawn from (W.groundAt -> W.Net), walls/piers/buildings push
//  back along their normal, so you slide along a barrier instead of bouncing.
//  The chase camera follows a critically damped copy of the heading, so it
//  never jerks side to side with the steering.
// =====================================================================
(function () {
  const W = window.W, C = (W.Car = { cars: [], active: null, view: 0 });
  const STEP = 1 / 120, SUB = 2, G = 9.81, HALF_W = 0.95;
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

  // ---------------- vehicle specs ----------------
  // shape: L length, Wd width, WB wheelbase, fo front overhang, R wheel radius, tw tyre width, clr ground clearance,
  //  top = lower-body top line [u (0 rear .. 1 front), y], gh = greenhouse [rear base u, front base u], roof = flat roof [u0,u1], roofY
  // physics: mass kg, wf front weight share, cgH, Tpk Nm @ rpmPk, red(line), gears, fd final drive, drive rwd/awd, mu, CdA, lock rad
  const SPECS = {
    sedan: { L: 4.74, Wd: 1.85, WB: 2.82, fo: 0.95, R: 0.335, tw: 0.235, clr: 0.17, roofY: 1.45, ghIn: 0.27,
      top: [[0, 0.80], [0.025, 0.95], [0.1, 1.01], [0.3, 1.0], [0.55, 0.98], [0.76, 0.93], [0.9, 0.86], [0.975, 0.76], [1, 0.62]], gh: [0.13, 0.735], roof: [0.31, 0.56],
      mass: 1520, wf: 0.54, cgH: 0.52, Tpk: 400, rpmPk: 4300, red: 6800, gears: [3.9, 2.35, 1.62, 1.24, 1.0, 0.79], fd: 3.55, drive: 'rwd', mu: 1.12, CdA: 0.66, lock: 0.6, loose: 0.18 },
    suv: { L: 4.86, Wd: 1.96, WB: 2.9, fo: 0.92, R: 0.375, tw: 0.255, clr: 0.24, roofY: 1.78, ghIn: 0.22,
      top: [[0, 0.98], [0.02, 1.12], [0.08, 1.16], [0.3, 1.15], [0.6, 1.13], [0.78, 1.08], [0.92, 1.0], [0.98, 0.9], [1, 0.76]], gh: [0.035, 0.725], roof: [0.075, 0.585],
      mass: 2050, wf: 0.53, cgH: 0.68, Tpk: 540, rpmPk: 3600, red: 6200, gears: [4.2, 2.6, 1.72, 1.3, 1.0, 0.78], fd: 3.7, drive: 'awd', mu: 1.1, CdA: 0.92, lock: 0.6, loose: 0.12 },
    pickup: { L: 5.6, Wd: 2.0, WB: 3.55, fo: 0.95, R: 0.395, tw: 0.265, clr: 0.27, roofY: 1.88, ghIn: 0.2, bed: 0.415,
      top: [[0, 1.12], [0.02, 1.2], [0.4, 1.2], [0.44, 1.22], [0.7, 1.18], [0.86, 1.12], [0.96, 1.04], [1, 0.82]], gh: [0.43, 0.745], roof: [0.455, 0.63],
      mass: 2250, wf: 0.57, cgH: 0.72, Tpk: 620, rpmPk: 3400, red: 5800, gears: [4.0, 2.4, 1.6, 1.2, 0.95, 0.75], fd: 3.73, drive: 'rwd', mu: 1.05, CdA: 1.1, lock: 0.58, loose: 0.15 },
    sports: { L: 4.52, Wd: 1.94, WB: 2.62, fo: 1.0, R: 0.345, tw: 0.275, clr: 0.12, roofY: 1.22, ghIn: 0.3, spoiler: true,
      top: [[0, 0.74], [0.03, 0.88], [0.12, 0.92], [0.3, 0.9], [0.55, 0.86], [0.72, 0.78], [0.88, 0.69], [0.97, 0.58], [1, 0.46]], gh: [0.17, 0.705], roof: [0.33, 0.5],
      mass: 1430, wf: 0.46, cgH: 0.45, Tpk: 620, rpmPk: 5200, red: 8200, gears: [3.3, 2.2, 1.65, 1.3, 1.07, 0.88], fd: 3.7, drive: 'rwd', mu: 0.95, CdA: 0.62, lock: 0.56, loose: 0.3 },
    // ---- new: slow + grippy ----
    compact: { L: 4.05, Wd: 1.76, WB: 2.52, fo: 0.82, R: 0.31, tw: 0.205, clr: 0.15, roofY: 1.5, ghIn: 0.26,
      top: [[0, 0.86], [0.03, 0.98], [0.12, 1.0], [0.4, 0.98], [0.62, 0.95], [0.8, 0.9], [0.93, 0.82], [0.985, 0.72], [1, 0.6]], gh: [0.05, 0.72], roof: [0.1, 0.55],
      mass: 1180, wf: 0.6, cgH: 0.5, Tpk: 215, rpmPk: 4200, red: 6400, gears: [3.6, 2.1, 1.4, 1.05, 0.85], fd: 4.1, drive: 'fwd', mu: 1.42, CdA: 0.64, lock: 0.62, loose: 0.05 },
    van: { L: 5.25, Wd: 1.98, WB: 3.25, fo: 0.8, R: 0.35, tw: 0.235, clr: 0.18, roofY: 2.15, ghIn: 0.14,
      top: [[0, 1.2], [0.02, 1.3], [0.4, 1.32], [0.7, 1.3], [0.86, 1.22], [0.95, 1.05], [1, 0.8]], gh: [0.02, 0.83], roof: [0.04, 0.78],
      mass: 2350, wf: 0.56, cgH: 0.8, Tpk: 380, rpmPk: 3200, red: 5600, gears: [4.4, 2.6, 1.6, 1.15, 0.9, 0.72], fd: 3.9, drive: 'fwd', mu: 1.25, CdA: 1.15, lock: 0.6, loose: 0.06 },
    rally: { L: 4.36, Wd: 1.82, WB: 2.6, fo: 0.88, R: 0.33, tw: 0.235, clr: 0.21, roofY: 1.44, ghIn: 0.26, spoiler: true,
      top: [[0, 0.84], [0.03, 0.97], [0.12, 1.0], [0.4, 0.99], [0.62, 0.96], [0.8, 0.9], [0.93, 0.8], [0.985, 0.7], [1, 0.58]], gh: [0.08, 0.72], roof: [0.14, 0.55],
      mass: 1380, wf: 0.56, cgH: 0.5, Tpk: 450, rpmPk: 4500, red: 7200, gears: [3.4, 2.2, 1.6, 1.25, 1.0, 0.84], fd: 4.0, drive: 'awd', mu: 1.25, CdA: 0.7, lock: 0.62, loose: 0.12 },
    // ---- new: fast + loose ----
    coupe: { L: 4.6, Wd: 1.9, WB: 2.7, fo: 0.98, R: 0.34, tw: 0.255, clr: 0.13, roofY: 1.3, ghIn: 0.29,
      top: [[0, 0.76], [0.03, 0.9], [0.12, 0.94], [0.3, 0.93], [0.55, 0.9], [0.74, 0.83], [0.89, 0.74], [0.97, 0.63], [1, 0.5]], gh: [0.15, 0.7], roof: [0.3, 0.52],
      mass: 1520, wf: 0.52, cgH: 0.47, Tpk: 520, rpmPk: 4800, red: 7400, gears: [3.4, 2.25, 1.65, 1.28, 1.03, 0.84], fd: 3.6, drive: 'rwd', mu: 1.0, CdA: 0.63, lock: 0.57, loose: 0.24 },
    muscle: { L: 4.95, Wd: 1.95, WB: 2.95, fo: 1.0, R: 0.35, tw: 0.275, clr: 0.14, roofY: 1.36, ghIn: 0.28,
      top: [[0, 0.86], [0.03, 0.98], [0.12, 1.0], [0.3, 0.98], [0.55, 0.96], [0.72, 0.94], [0.9, 0.92], [0.975, 0.84], [1, 0.7]], gh: [0.2, 0.66], roof: [0.3, 0.5],
      mass: 1780, wf: 0.56, cgH: 0.5, Tpk: 780, rpmPk: 4600, red: 6600, gears: [3.0, 2.0, 1.45, 1.12, 0.9, 0.74], fd: 3.4, drive: 'rwd', mu: 0.86, CdA: 0.72, lock: 0.56, loose: 0.34 },
    super: { L: 4.62, Wd: 2.02, WB: 2.7, fo: 1.05, R: 0.35, tw: 0.3, clr: 0.1, roofY: 1.13, ghIn: 0.32, spoiler: true,
      top: [[0, 0.82], [0.04, 0.9], [0.15, 0.92], [0.32, 0.86], [0.55, 0.78], [0.72, 0.68], [0.88, 0.58], [0.97, 0.48], [1, 0.4]], gh: [0.25, 0.68], roof: [0.38, 0.52],
      mass: 1460, wf: 0.42, cgH: 0.42, Tpk: 860, rpmPk: 6200, red: 9000, gears: [3.1, 2.15, 1.65, 1.32, 1.1, 0.92], fd: 3.5, drive: 'rwd', mu: 0.9, CdA: 0.58, lock: 0.55, loose: 0.36 }
  };
  C.SPECS = SPECS; C.DA = { b0: 0.45, spin: 7, push: 1.2 };
  C.LINEUP = [['compact', 0xe2b51c, 'Pip Compact'], ['van', 0xe9e6df, 'Carrier Van'], ['sedan', 0x1d3a6b, 'Meridian Sedan'], ['suv', 0x2c2f33, 'Ridge SUV'], ['pickup', 0x7a1d1d, 'Haul Pickup'],
    ['rally', 0x1f5fd6, 'Gravel RS'], ['coupe', 0xf2f2f2, 'Vanta Coupe'], ['sports', 0xd01a1a, 'Stiletto GT'], ['muscle', 0x111111, 'Bruiser V8'], ['super', 0x3aff8a, 'Nova Hyper']];
  const CITY_KINDS = ['sedan', 'compact', 'suv', 'sedan', 'van', 'pickup', 'suv', 'compact'];
  function specFor(pr) {
    let kind = pr && pr.kind === 'sports' ? 'sports' : 'sedan', col = 0x8a1d1d;
    const m = /car#(\d+)/.exec((pr && pr.name) || ''); if (m) kind = CITY_KINDS[+m[1] % CITY_KINDS.length] || 'sedan';
    if (pr && pr.col !== undefined && m) col = pr.col;
    else if (pr && pr.parts) { const p = pr.parts.find(q => q.m && q.m.metalness >= 0.55 && q.m.color) || pr.parts[0]; if (p && p.m && p.m.color) col = p.m.color.getHex(); }
    return { kind, col };
  }

  // ---------------- the car model ----------------
  const hermite = (pts, u) => {   // smooth curve through [u, y] keys
    let i = 0; while (i < pts.length - 2 && u > pts[i + 1][0]) i++;
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)], h = p2[0] - p1[0] || 1e-6, t = W.clamp((u - p1[0]) / h, 0, 1);
    const m1 = (p2[1] - p0[1]) / ((p2[0] - p0[0]) || 1e-6) * h, m2 = (p3[1] - p1[1]) / ((p3[0] - p1[0]) || 1e-6) * h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
  };
  // rings -> indexed BufferGeometry; matOf(i, j) picks the material group for the quad between ring i and i+1
  function loft(rings, closed, matOf, capEnds) {
    const pos = [], n = rings[0].length; for (const r of rings) for (const p of r) pos.push(p[0], p[1], p[2]);
    const idx = [[], []]; const seg = closed ? n : n - 1;
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) { const a = i * n + j, b = i * n + (j + 1) % n, c = a + n, d = b + n, g = matOf ? matOf(i, j) : 0; idx[g].push(a, b, c, b, d, c); }
    if (capEnds) for (const [ri, flip] of [[0, true], [rings.length - 1, false]]) { const r = rings[ri]; let cx = 0, cy = 0, cz = 0; for (const p of r) { cx += p[0]; cy += p[1]; cz += p[2]; } const ci = pos.length / 3; pos.push(cx / n, cy / n, cz / n);
      for (let j = 0; j < n; j++) { const a = ri * n + j, b = ri * n + (j + 1) % n; if (flip) idx[0].push(ci, b, a); else idx[0].push(ci, a, b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx[0].concat(idx[1])); g.addGroup(0, idx[0].length, 0); if (idx[1].length) g.addGroup(idx[0].length, idx[1].length, 1);
    g.computeVertexNormals(); return g;
  }
  function boxAt(mat, x, y, z, w, h, d, parent, ry, rx) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); if (ry) m.rotation.y = ry; if (rx) m.rotation.x = rx; parent.add(m); return m; }
  function stripBetween(mat, a, b, w, t, parent) {   // thin bar from point a to point b
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz), m = new THREE.Mesh(new THREE.BoxGeometry(w, L, t), mat);
    m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / L, dy / L, dz / L)); parent.add(m); return m;
  }
  const sharedMats = {};
  function mats(col) {
    if (!sharedMats.base) sharedMats.base = {
      glass: new THREE.MeshStandardMaterial({ color: 0x0c1218, metalness: 0.3, roughness: 0.06, transparent: true, opacity: 0.78 }),
      black: new THREE.MeshStandardMaterial({ color: 0x0e0f11, roughness: 0.55, metalness: 0.2 }),
      plastic: new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.8 }),
      chrome: new THREE.MeshStandardMaterial({ color: 0xd6dade, metalness: 1, roughness: 0.15 }),
      tyre: new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.92, side: THREE.DoubleSide }),
      rim: new THREE.MeshStandardMaterial({ color: 0xb9bec4, metalness: 0.85, roughness: 0.28, side: THREE.DoubleSide }),
      disc: new THREE.MeshStandardMaterial({ color: 0x56595c, metalness: 0.7, roughness: 0.5 }),
      caliper: new THREE.MeshStandardMaterial({ color: 0xb0181c, roughness: 0.4 }),
      seat: new THREE.MeshStandardMaterial({ color: 0x24211f, roughness: 0.85 }),
      plate: new THREE.MeshStandardMaterial({ color: 0xeceff0, roughness: 0.5 }),
      lens: new THREE.MeshStandardMaterial({ color: 0xdfe6ee, metalness: 0.6, roughness: 0.08, emissive: 0xfff3dc, emissiveIntensity: 0.15 }),
      drl: new THREE.MeshBasicMaterial({ color: 0xeef4ff }),
      rev: new THREE.MeshStandardMaterial({ color: 0xcfd2d6, emissive: 0xffffff, emissiveIntensity: 0 })
    };
    const b = sharedMats.base;
    return Object.assign({}, b, {
      paint: new THREE.MeshStandardMaterial({ color: col, metalness: 0.55, roughness: 0.3 }),
      tail: new THREE.MeshStandardMaterial({ color: 0x5a0608, roughness: 0.3, emissive: 0xff1818, emissiveIntensity: 0.25 })
    });
  }
  function wheel(S, M, side) {
    const R = S.R, tw = S.tw, rr = R * 0.66, spin = new THREE.Group();
    const tp = [[rr, -tw / 2], [R - 0.035, -tw / 2], [R - 0.008, -tw / 2 + 0.03], [R, -tw / 2 + 0.06], [R, tw / 2 - 0.06], [R - 0.008, tw / 2 - 0.03], [R - 0.035, tw / 2], [rr, tw / 2]].map(p => new THREE.Vector2(p[0], p[1]));
    const tyre = new THREE.Mesh(new THREE.LatheGeometry(tp, 28), M.tyre); tyre.rotation.z = -Math.PI / 2; spin.add(tyre);
    const o = side * (tw / 2 - 0.035), rp = [[0.001, o + side * 0.005], [rr * 0.32, o], [rr * 0.42, o - side * 0.025], [rr, o + side * 0.012], [rr + 0.004, o - side * 0.02]].map(p => new THREE.Vector2(p[0], p[1]));
    const dish = new THREE.Mesh(new THREE.LatheGeometry(rp, 24), M.rim); dish.rotation.z = -Math.PI / 2; spin.add(dish);
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2, s = new THREE.Mesh(new THREE.BoxGeometry(0.035, rr * 0.62, 0.05), M.rim); s.position.set(o + side * 0.004, Math.cos(a) * rr * 0.62, Math.sin(a) * rr * 0.62); s.rotation.x = a; spin.add(s); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 10), M.chrome); hub.rotation.z = -Math.PI / 2; hub.position.x = o + side * 0.01; spin.add(hub);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(rr * 0.82, rr * 0.82, 0.03, 24), M.disc); disc.rotation.z = -Math.PI / 2; disc.position.x = o - side * 0.07; spin.add(disc);
    const pivot = new THREE.Group(); pivot.add(spin);
    const cal = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.12), M.caliper); cal.position.set(o - side * 0.05, rr * 0.55, -rr * 0.35); pivot.add(cal);
    return { pivot, spin };
  }
  C.model = function (kind, col) {
    const S = SPECS[kind] || SPECS.sedan, M = mats(col), root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const L = S.L, zOf = (u) => -L / 2 + u * L, zF = L / 2 - S.fo, zR = zF - S.WB, hw0 = S.Wd / 2;
    const hwOf = (u) => hw0 * (0.8 + 0.2 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * u - 1), 4)), 0.25));
    const archR = S.R + 0.07, uFa = (zF + archR * 0.6 + L / 2) / L, uRa = (zR - archR * 0.6 + L / 2) / L;
    const topOf = (u) => hermite(S.top, u), ybOf = (u) => S.clr + (0.2 + S.clr * 0.3) * Math.pow(smooth(uRa, 0, u), 0.8) + (0.17 + S.clr * 0.3) * Math.pow(smooth(uFa, 1, u), 0.8);
    const archTop = (z) => { let best = -1; for (const az of [zF, zR]) { const d = Math.abs(z - az); if (d < archR) best = Math.max(best, S.R + Math.sqrt(archR * archR - d * d) + 0.01); } return best; };
    // lower body: ~64 lofted cross-sections with tumblehome, rounded shoulders, and the wheel arches cut out of the sides
    const rings = [], NS = 64;
    for (let i = 0; i < NS; i++) {
      const t = i / (NS - 1), u = 0.5 - 0.5 * Math.cos(t * Math.PI) * 0.999 + 0, z = zOf(u), hw = hwOf(u), yb = ybOf(u), yt = topOf(u), h = yt - yb;
      const side = [[hw * 0.86, yb], [hw * 0.965, yb + 0.05], [hw, yb + 0.16], [hw, yb + h * 0.55], [hw * 0.985, yb + h * 0.82], [hw * 0.955, yt - 0.03], [hw * 0.87, yt], [hw * 0.5, yt + 0.022], [0, yt + 0.028]];
      const ring = []; const at = archTop(z), cut = (x, y) => (Math.abs(x) > hw - 0.36 && at > 0 && y < at ? Math.min(at, yt - 0.07) : y);
      for (const [x, y] of side) ring.push([x, cut(x, y), z]);
      for (let k = side.length - 2; k >= 0; k--) { const [x, y] = side[k]; ring.push([-x, cut(-x, y), z]); }
      ring.push([0, yb - 0.01, z]);
      if (i === 0 || i === NS - 1) { let cx = 0, cy = 0; for (const p of ring) { cx += p[0]; cy += p[1]; } cx /= ring.length; cy /= ring.length; for (const p of ring) { p[0] = cx + (p[0] - cx) * 0.9; p[1] = cy + (p[1] - cy) * 0.86; } }
      rings.push(ring);
    }
    const lower = new THREE.Mesh(loft(rings, true, null, true), M.paint); lower.castShadow = true; body.add(lower);
    // greenhouse: glass on the sides/ends, painted roof panel
    const [g0, g1] = S.gh, [r0, r1] = S.roof, gr = [], NG = 40, belt = (u) => topOf(u) - 0.004;
    const roofAt = (u) => { const bt = belt(u), rY = S.roofY + 0.025 * Math.sin(W.clamp((u - r0) / (r1 - r0), 0, 1) * Math.PI);
      if (u <= r0) return bt + (rY - bt) * Math.sin(Math.PI / 2 * W.clamp((u - g0) / (r0 - g0), 0, 1));
      if (u >= r1) return bt + (rY - bt) * Math.cos(Math.PI / 2 * W.clamp((u - r1) / (g1 - r1), 0, 1)); return rY; };
    const gu = []; for (let i = 0; i < NG; i++) gu.push(g0 + (g1 - g0) * i / (NG - 1));
    for (const u of gu) { const z = zOf(u), hw = hwOf(u), xb = hw * 0.87, yb = belt(u), yt = Math.max(yb, roofAt(u)), xt = Math.max(0.3, xb - S.ghIn), hh = yt - yb;
      gr.push([[xb, yb, z], [xb - (xb - xt) * 0.78, yb + hh * 0.86, z], [xt, yt - 0.012, z], [xt * 0.55, yt, z], [0, yt + 0.006, z], [-xt * 0.55, yt, z], [-xt, yt - 0.012, z], [-(xb - (xb - xt) * 0.78), yb + hh * 0.86, z], [-xb, yb, z]]); }
    const roofFace = (i, j) => (gu[i] >= r0 - 0.005 && gu[i + 1] <= r1 + 0.005 && j >= 2 && j <= 5 ? 1 : 0);
    const gh = new THREE.Mesh(loft(gr, false, roofFace), [M.glass, M.paint]); gh.castShadow = true; body.add(gh);
    // pillars + window trim
    for (const s of [-1, 1]) {
      const P = (u, f) => { const hw = hwOf(u), xb = hw * 0.87, xt = Math.max(0.3, xb - S.ghIn), yb = belt(u), yt = roofAt(u); return [s * (xb + (xt - xb) * f + 0.006 * s), yb + (yt - yb) * f, zOf(u)]; };
      stripBetween(M.paint, P(g1 - 0.01, 0), P(r1, 1), 0.07, 0.06, body);                        // A pillar
      stripBetween(M.paint, P(g0 + 0.01, 0), P(r0, 1), 0.1, 0.16, body);                         // C pillar
      const ub = r0 + (r1 - r0) * 0.48; stripBetween(M.black, P(ub, 0), P(ub, 0.97), 0.05, 0.11, body);   // B pillar
      for (let k = 0; k < 8; k++) { const ua = g0 + (g1 - g0) * k / 8, ub2 = g0 + (g1 - g0) * (k + 1) / 8; stripBetween(M.chrome, [P(ua, 0)[0], belt(ua) + 0.012, zOf(ua)], [P(ub2, 0)[0], belt(ub2) + 0.012, zOf(ub2)], 0.02, 0.025, body); }
      // door seams + handles
      for (const u of [r0 - 0.03, ub, r1 + 0.04]) { if (u < g0 || u > g1) continue; const hw = hwOf(u), z = zOf(u), yt = topOf(u) - 0.05, yb = ybOf(u) + 0.12; if (kind !== 'sports' || u > ub - 0.01) boxAt(M.black, s * (hw + 0.002), (yt + yb) / 2, z, 0.006, yt - yb, 0.008, body); }
      for (const u of [ub - 0.07, kind === 'sports' ? -1 : r1 - 0.02]) { if (u < 0) continue; boxAt(M.chrome, s * (hwOf(u) + 0.008), topOf(u) - 0.12, zOf(u), 0.02, 0.03, 0.16, body); }
      // mirror
      const um = g1 - 0.03, hm = hwOf(um), mz = zOf(um), my = belt(um) + 0.1; boxAt(M.paint, s * (hm + 0.1), my, mz, 0.2, 0.1, 0.13, body); boxAt(M.black, s * (hm + 0.12), my, mz - 0.07, 0.18, 0.09, 0.01, body);
      // side skirt between the arches
      boxAt(M.plastic, s * (hwOf(0.5) * 0.96), ybOf(0.5) + 0.03, (zF + zR) / 2, 0.04, 0.07, S.WB - 2 * archR - 0.06, body);
    }
    // lights, grille, bumpers, plates, exhaust
    const fy = hermite(S.top, 0.985) - 0.12, fz = zOf(0.993), hwF = hwOf(0.985), ry = hermite(S.top, 0.015) - 0.1, rz = zOf(0.004), hwR = hwOf(0.02);
    C._lastMats = M;
    for (const s of [-1, 1]) {
      boxAt(M.lens, s * hwF * 0.66, fy, fz - 0.02, hwF * 0.5, 0.11, 0.1, body, s * -0.12);
      boxAt(M.drl, s * hwF * 0.66, fy - 0.065, fz - 0.015, hwF * 0.46, 0.018, 0.09, body, s * -0.12);
      boxAt(M.tail, s * hwR * 0.6, ry, rz + 0.02, hwR * 0.66, 0.15, 0.08, body, s * 0.1);
      boxAt(M.tail, s * (hwOf(0.035) - 0.01), ry, zOf(0.035), 0.05, 0.13, 0.22, body);              // wrap-around corner
      boxAt(M.rev, s * hwR * 0.3, ry - 0.07, rz + 0.03, 0.14, 0.04, 0.06, body);
      const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 12), M.chrome); ex.rotation.x = Math.PI / 2; ex.position.set(s * hwR * 0.55, ybOf(0) + 0.06, rz - 0.02); if (kind === 'sports' || s > 0) body.add(ex);
    }
    boxAt(M.black, 0, fy - 0.02, fz + 0.01, hwF * 0.62, 0.14, 0.06, body);                         // grille
    boxAt(M.plastic, 0, ybOf(1) + 0.12, zOf(0.985), hwF * 1.3, 0.12, 0.08, body);                  // lower intake
    boxAt(M.plate, 0, ybOf(1) + 0.17, zOf(0.997) + 0.005, 0.52, 0.12, 0.012, body);
    boxAt(M.plate, 0, ry - 0.18, zOf(0.003) - 0.01, 0.52, 0.12, 0.012, body);
    boxAt(M.tail, 0, ry + 0.03, rz + 0.025, hwR * 0.7, 0.025, 0.05, body);                          // light bar across the boot
    if (S.spoiler) { const sy = hermite(S.top, 0.04) + 0.16, sz = zOf(0.04); boxAt(M.black, 0, sy, sz, S.Wd * 0.86, 0.035, 0.26, body); for (const s of [-0.55, 0.55]) boxAt(M.black, s, sy - 0.08, sz + 0.04, 0.04, 0.16, 0.12, body); }
    if (S.bed) {   // pickup tub
      const u1 = S.bed, z0 = zOf(0.035), z1 = zOf(u1), yb = hermite(S.top, 0.2); boxAt(M.black, 0, yb - 0.25, (z0 + z1) / 2, S.Wd * 0.84, 0.5, z1 - z0, body);
      boxAt(M.black, 0, yb - 0.6, (z0 + z1) / 2, S.Wd * 0.84, 0.02, z1 - z0, body);
    }
    // interior: dash, seats, steering wheel (driver on the left = +x)
    { const ud = g1 - 0.06, zd = zOf(ud), yb = belt(ud), hw = hwOf(0.5) * 0.8;
      boxAt(M.plastic, 0, yb - 0.04, zd - 0.12, hw * 2, 0.14, 0.4, body);
      const zs = zOf((r0 + r1) / 2 + 0.06), ys = ybOf(0.5) + 0.32;
      for (const sx of [-0.4, 0.4]) { boxAt(M.seat, sx, ys, zs, 0.5, 0.14, 0.52, body); boxAt(M.seat, sx, ys + 0.38, zs - 0.27, 0.5, 0.66, 0.12, body, 0, -0.18); }
      if (kind !== 'sports' && kind !== 'pickup') boxAt(M.seat, 0, ys, zOf(r0 + 0.03), hw * 1.8, 0.16, 0.5, body);
      const sw = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.022, 8, 20), M.plastic); sw.position.set(0.4, yb + 0.03, zd - 0.42); sw.rotation.x = -0.35; body.add(sw); root.userData.wheelSteer = sw; }
    // wheels
    const wheels = [], tx = hw0 - S.tw / 2 - 0.04;
    for (const [z, front] of [[zF, true], [zR, false]]) for (const s of [-1, 1]) { const w = wheel(S, M, s); w.pivot.position.set(s * tx, S.R, z); root.add(w.pivot); wheels.push(Object.assign(w, { front, s })); }
    // headlight pool on the road at night (additive, cheap)
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 11), new THREE.MeshBasicMaterial({ color: 0xfff0d0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.08, L / 2 + 5.5); root.add(pool);
    // only the big shells cast shadows (dozens of tiny trim pieces each cost a shadow draw for nothing)
    root.traverse(o => { if (o.isMesh && o !== pool) { o.castShadow = o === lower || o === gh; o.receiveShadow = o !== lower && o !== gh ? false : true; } });
    // crumple zones: the two lofted shells deform; trim pieces get shoved in. Keep the factory shape to reset/limit against.
    const dent = [lower, gh].map(m => ({ m, o: m.geometry.attributes.position.array.slice() }));
    body.children.forEach(o => { if (o.isMesh && o !== lower && o !== gh) o.userData.p0 = o.position.clone(); });
    root.userData = Object.assign(root.userData, { body, wheels, pool, mats: M, spec: S, kind, dent });
    return root;
  };

  // ---------------- spawn ----------------
  C.spawn = function (pr, x, z, heading, opt) {
    const sp = (opt && opt.kind) ? { kind: opt.kind, col: opt.col !== undefined ? opt.col : 0x8a1d1d } : specFor(pr), S = SPECS[sp.kind];
    const mesh = C.model(sp.kind, sp.col);
    const car = { pr, kind: sp.kind, col: sp.col, S, x, z, y: W.groundAt(x, z) + 0.02, heading, vx: 0, vy: 0, r: 0, vY: 0, steer: 0, gear: 1, rpm: 900, shiftT: 0, revHold: 0, ax: 0, ay: 0,
      pitch: 0, roll: 0, bp: 0, bpv: 0, br: 0, brv: 0, spin: 0, ground: true, mesh, brake: 0, stats: { jumps: 0, maxStep: 0, walls: 0, blocked: 0, air: 0 } };
    Object.defineProperty(car, 'v', { get() { return this.vx; }, set(v) { this.vx = v; } });
    const a = S.WB * (1 - S.wf), b = S.WB * S.wf; car.a = a; car.b = b; car.Iz = S.mass * a * b * 1.1; car.track = 2 * (S.Wd / 2 - S.tw / 2 - 0.04); car.halfL = S.L / 2 - 0.15;
    if (opt && opt.dmg) C.applyDamage(car, opt.dmg);
    W.scene.add(mesh); C.cars.push(car); place(car); return car;
  };
  function place(car) {
    const m = car.mesh, u = m.userData; m.position.set(car.x, car.y, car.z); m.rotation.set(0, 0, 0); m.rotateY(car.heading); m.rotateX(-car.pitch); m.rotateZ(car.roll);
    u.body.rotation.set(car.bp, 0, car.br); u.body.position.y = -Math.abs(car.bp) * 0.4;
    for (const w of u.wheels) { if (w.front) w.pivot.rotation.y = car.steer * (1 + w.s * car.steer * 0.25); w.spin.rotation.x = car.spin; }
    if (u.wheelSteer) u.wheelSteer.rotation.z = -car.steer * 12;
    u.mats.tail.emissiveIntensity = car.brake > 0.05 ? 2.4 : 0.25 + 0.5 * ((W.Sky && W.Sky.cur && W.Sky.cur.stars) || 0);
    u.mats.rev.emissiveIntensity = car.gear < 0 ? 1.6 : 0;
  }

  // ---------------- crash damage ----------------
  //  Impact speed (normal to the obstacle) decides what happens:
  //   * under ~16 km/h: nothing but a jolt
  //   * ~16-45 km/h: a dent where you hit, size and depth growing with speed
  //   * over ~45 km/h: the panel crumples hard, lights/bumper/mirror get shoved in, and if the
  //     hit is at the front (engine bay) the engine loses power. Big side hits near a front wheel
  //     bend the steering so the car pulls to one side.
  //  Every hit is recorded (car.dents) so a stored car keeps its damage after a reload.
  const hashf = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
  function dentMesh(car, lx, ly, lz, ix, iz, depth, rad) {
    const u = car.mesh.userData, MAXD = 0.55;
    for (const { m, o } of u.dent) {
      const P = m.geometry.attributes.position, a = P.array; let hit = false;
      for (let i = 0; i < a.length; i += 3) {
        const dx = o[i] - lx, dy = (o[i + 1] - ly) * 1.3, dz = o[i + 2] - lz, dd = Math.sqrt(dx * dx + dy * dy + dz * dz); if (dd >= rad) continue;
        const f = Math.pow(1 - (dd / rad) * (dd / rad), 2) * (0.7 + 0.6 * hashf(o[i], o[i + 1], o[i + 2])), k = depth * f;
        a[i] += ix * k; a[i + 2] += iz * k; a[i + 1] -= k * 0.18;
        // never push a panel further than MAXD from where the factory put it
        const ex = a[i] - o[i], ey = a[i + 1] - o[i + 1], ez = a[i + 2] - o[i + 2], el = Math.sqrt(ex * ex + ey * ey + ez * ez); if (el > MAXD) { const s = MAXD / el; a[i] = o[i] + ex * s; a[i + 1] = o[i + 1] + ey * s; a[i + 2] = o[i + 2] + ez * s; }
        hit = true;
      }
      if (hit) { P.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); }
    }
    // lights, bumper, plates, mirrors near the impact get pushed in with the panel
    for (const o of u.body.children) { const p0 = o.userData.p0; if (!p0) continue; const dd = Math.hypot(p0.x - lx, (p0.y - ly) * 1.3, p0.z - lz); if (dd >= rad * 1.1) continue;
      const k = depth * Math.pow(1 - dd / (rad * 1.1), 1.5); o.position.x += ix * k; o.position.z += iz * k; o.position.y -= k * 0.15;
      if (o.position.distanceTo(p0) > MAXD) o.position.sub(p0).setLength(MAXD).add(p0);
      if (depth > 0.3 && dd < rad * 0.5) o.rotation.z += (hashf(p0.x, p0.y, p0.z) - 0.5) * 0.4; }
  }
  C.applyDamage = function (car, d) {   // restore saved damage: {engine, pull, dents:[...]}
    car.engine = d.engine === undefined ? 1 : d.engine; car.pull = d.pull || 0; car.dents = [];
    for (const q of d.dents || []) { dentMesh(car, ...q); car.dents.push(q); }
  };
  C.damageOf = function (car) { return { engine: car.engine === undefined ? 1 : +car.engine.toFixed(3), pull: +(car.pull || 0).toFixed(4), dents: (car.dents || []).map(q => q.map(v => +v.toFixed(3))) }; };
  C.repairCost = function (car) { const e = car.engine === undefined ? 1 : car.engine, body = (car.dents || []).reduce((a, q) => a + q[5] * q[6], 0);
    return Math.round(((1 - e) * 4200 + Math.min(body, 6) * 650 + Math.abs(car.pull || 0) * 9000) / 10) * 10; };
  C.repair = function (car) {
    const u = car.mesh.userData; for (const { m, o } of u.dent) { m.geometry.attributes.position.array.set(o); m.geometry.attributes.position.needsUpdate = true; m.geometry.computeVertexNormals(); }
    for (const o of u.body.children) if (o.userData.p0) { o.position.copy(o.userData.p0); o.rotation.z = 0; }
    car.engine = 1; car.pull = 0; car.dents = []; car.sputT = 0;
  };
  C.crash = function (car, ux, uz, imp) {
    if (imp < 4.5 || car.flat !== undefined) return;
    car.lastCrash = car.lastCrash || 0; const now = performance.now(); if (now - car.lastCrash < 120 && imp < (car.lastImp || 0) * 1.3) return; car.lastCrash = now; car.lastImp = imp;
    const S = car.S, h = car.heading, c = Math.cos(h), s = Math.sin(h);
    // contact direction in car space (the obstacle is on the -u side), then the point on the body outline
    const wx = -ux, wz = -uz, dlx = wx * c - wz * s, dlz = wx * s + wz * c, hw = S.Wd / 2, hl = S.L / 2;
    const t = Math.min(hw / Math.max(Math.abs(dlx), 1e-3), hl / Math.max(Math.abs(dlz), 1e-3)), lx = dlx * t, lz = dlz * t, ly = S.clr + 0.42;
    const heavy = imp > 12.5, depth = heavy ? Math.min(0.5, 0.15 + (imp - 12.5) * 0.028) : (imp - 4.5) * 0.019, rad = heavy ? Math.min(1.45, 0.85 + (imp - 12.5) * 0.04) : 0.45 + imp * 0.03;
    const q = [lx, ly, lz, -dlx, -dlz, depth, rad]; dentMesh(car, ...q); (car.dents = car.dents || []).push(q);
      // hood / boot lid buckles too on end-on hits (the bumper-height dent alone never reached the bonnet)
      if (Math.abs(lz) > hl * 0.8 && imp > 7) { const q2 = [lx * 0.6, ly + 0.38, lz * 0.97, -dlx, -dlz, depth * 0.8, rad * 1.15]; dentMesh(car, ...q2); car.dents.push(q2); } if (car.dents.length > 40) car.dents.splice(0, car.dents.length - 40);
    // engine: front hits hurt most, sides some, rear a little
    const front = lz / hl, where = front > 0.55 ? 1 : front < -0.55 ? 0.25 : 0.5;
    if (imp > 8) car.engine = Math.max(0.06, (car.engine === undefined ? 1 : car.engine) - (imp - 8) * 0.017 * where * (heavy ? 1.25 : 1));
    // bent steering: hard side/corner hit close to a front wheel
    if (heavy && Math.abs(lz - (hl - S.fo - 0.3)) < 1.2) car.pull = W.clamp((car.pull || 0) + Math.sign(lx || 1) * Math.min(0.03, (imp - 12) * 0.0025), -0.045, 0.045);
    if (car === C.active && heavy) W.toast(car.engine < 0.35 ? 'Engine badly damaged · find a repair shop' : 'Heavy damage');
  };
  // power multiplier for the engine model; a dying engine also misfires
  C.power = function (car, dt) {
    const e = car.engine === undefined ? 1 : car.engine; if (e >= 0.999) return 1;
    car.sputT = Math.max(0, (car.sputT || 0) - dt);
    if (e < 0.35 && !(car.sputT > 0) && Math.random() < dt * (0.35 - e) * 5) car.sputT = 0.15 + Math.random() * 0.3;
    return (0.25 + 0.75 * e) * (car.sputT > 0 ? 0.15 : 1);
  };
  // ---- engine smoke (one shared pool of soft sprites) ----
  let smokeTex = null; const puffs = [];
  function puff(car, black) {
    if (!smokeTex) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); smokeTex = new THREE.CanvasTexture(cv); }
    let p = puffs.find(q => !q.live); if (!p) { if (puffs.length > 90) return; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, color: 0x777777 })); W.scene.add(sp); p = { sp }; puffs.push(p); }
    const S = car.S, fx = Math.sin(car.heading), fz = Math.cos(car.heading), k = S.L / 2 - S.fo * 0.6;
    p.live = true; p.t = 0; p.life = 1.6 + Math.random(); p.sp.visible = true; p.sp.material.color.setHex(black ? 0x1a1a1a : 0x8c8c8c);
    p.sp.position.set(car.x + fx * k + (Math.random() - 0.5) * 0.4, car.y + S.clr + 0.9, car.z + fz * k + (Math.random() - 0.5) * 0.4); p.v = new THREE.Vector3((Math.random() - 0.5) * 0.6, 1.1 + Math.random() * 0.6, (Math.random() - 0.5) * 0.6);
  }
  C.smoke = function (dt) {
    const cp = W.camera && W.camera.position;
    for (const car of C.cars) { const e = car.engine === undefined ? 1 : car.engine; if (e > 0.45 || !cp || Math.hypot(car.x - cp.x, car.z - cp.z) > 160) continue;
      car.smokeAcc = (car.smokeAcc || 0) + dt * (0.45 - e) * 40; while (car.smokeAcc > 1) { car.smokeAcc--; puff(car, e < 0.18); } }
    for (const p of puffs) { if (!p.live) continue; p.t += dt; const f = p.t / p.life; if (f >= 1) { p.live = false; p.sp.visible = false; continue; }
      p.sp.position.addScaledVector(p.v, dt); p.v.multiplyScalar(Math.exp(-0.6 * dt)); const sc = 0.6 + f * 2.6; p.sp.scale.set(sc, sc, 1); p.sp.material.opacity = 0.55 * (1 - f); }
  };

  // ---------------- input ----------------
  const K = (c) => W.Input.down(c);
  function controls(car, dt, auto) {
    if (auto) return auto(car, dt);
    const P = W.Pad && W.Pad.connected ? W.Pad : null, kstr = (K('KeyA') || K('ArrowLeft') ? 1 : 0) - (K('KeyD') || K('ArrowRight') ? 1 : 0);
    // controller: R2 gas, L2 brake / reverse (analog), left stick steers (analog)
    return { thr: Math.max(K('KeyW') || K('ArrowUp') ? 1 : 0, P ? P.r2 : 0), brk: Math.max(K('KeyS') || K('ArrowDown') ? 1 : 0, P ? P.l2 : 0), str: kstr || (P ? -P.lx : 0), hb: K('Space') ? 1 : 0 };
  }

  // ---------------- tyre / drivetrain model ----------------
  C.maxSteer = (car, v) => { const S = car.S; return Math.min(S.lock, Math.max(0.035, Math.atan(S.WB * S.mu * G * 1.5 / Math.max(v * v, 1)))); };
  function torque(S, rpm) { if (rpm > S.red) return 0; const x = rpm / S.rpmPk; return S.Tpk * (x < 1 ? 0.55 + 0.45 * Math.sin(x * Math.PI / 2) : 1 - 0.5 * Math.pow((rpm - S.rpmPk) / (S.red - S.rpmPk), 2)); }
  const tyre = (alpha, Ca, Fmax, loose) => { if (Fmax < 1) return 0; const x = Ca * alpha / Fmax; return Fmax * Math.tanh(x) * (1 - (loose || 0) * smooth(1.2, 3.5, Math.abs(x))); };

  function steerInput(car, inp, dt) {
    const v = Math.abs(car.vx), ms = car.drift > 0 ? Math.max(C.maxSteer(car, v), car.S.lock * 0.8) : C.maxSteer(car, v), target = W.clamp(inp.str, -1, 1) * ms;
    const back = Math.abs(target) < Math.abs(car.steer) - 1e-4 || target * car.steer < 0;
    const tau = back ? 0.16 : W.lerp(0.16, 0.42, smooth(4, 32, v)), rate = Math.max(ms, 0.12) / tau * (back ? 1.6 : 1);
    car.steer += W.clamp(target - car.steer, -rate * dt, rate * dt); car.steer = W.clamp(car.steer, -ms * 1.05, ms * 1.05);
  }

  function dynamics(car, inp, dt, slope) {
    const S = car.S, m = S.mass, a = car.a, b = car.b, Lb = S.WB, R = S.R;
    // gear selection: S at a standstill engages reverse, W puts it back in drive
    if (car.gear > 0 && inp.brk && !inp.thr && car.vx < 0.6) { car.revHold += dt; if (car.revHold > 0.25 && car.vx < 0.25) { car.gear = -1; car.revHold = 0; } } else if (car.gear > 0) car.revHold = 0;
    if (car.gear < 0 && inp.thr && car.vx > -0.6) car.gear = 1;
    const fwd = car.gear > 0, th = fwd ? inp.thr : inp.brk, bk = fwd ? inp.brk : inp.thr;
    car.brake = bk || inp.hb ? 1 : 0;
    // engine + box
    const ratio = car.gear > 0 ? S.gears[car.gear - 1] : 3.2, wheelRpm = Math.abs(car.vx) / R * 60 / (2 * Math.PI);
    let rpm = wheelRpm * ratio * S.fd; rpm = Math.max(rpm, 850 + th * Math.max(0, 2600 - rpm) * 0.5); car.rpm += (rpm - car.rpm) * Math.min(1, dt * 18);
    car.shiftT = Math.max(0, car.shiftT - dt);
    car.thS = (car.thS || 0) + (th - (car.thS || 0)) * Math.min(1, dt * 1.2);
    if (car.gear > 0 && car.shiftT <= 0) {
      const next = car.gear < S.gears.length ? wheelRpm * S.gears[car.gear] * S.fd : 0, lower = car.gear > 1 ? wheelRpm * S.gears[car.gear - 2] * S.fd : 1e9;
      // full throttle: hold to near the redline; cruising / easing off: short-shift like a real automatic
      if (next && (car.rpm > S.red * 0.94 || (car.thS < 0.85 && next > Math.max(1700, S.rpmPk * 0.45)))) { car.gear++; car.shiftT = 0.22; }
      else if (car.gear > 1 && ((car.thS > 0.92 && lower < S.red * 0.8 && car.rpm < S.rpmPk * 0.7) || car.rpm < 1150)) { car.gear--; car.shiftT = 0.18; }
    }
    let Fdrive = car.shiftT > 0.04 ? 0 : torque(S, car.rpm) * ratio * S.fd * 0.86 / R * th * (fwd ? 1 : -1) * C.power(car, dt);
    if (!th && car.gear > 0) Fdrive -= Math.sign(car.vx) * 0.035 * m * G * Math.min(1, car.rpm / S.red) * smooth(0.5, 3, Math.abs(car.vx));   // engine braking
    // loads with longitudinal transfer
    const Wt = m * G, h = S.cgH, ax0 = W.clamp(car.ax, -12, 10);
    let Fzf = Math.max(0.15 * Wt, Wt * b / Lb - m * ax0 * h / Lb), Fzr = Math.max(0.15 * Wt, Wt * a / Lb + m * ax0 * h / Lb);
    const mu = S.mu * (car.wet ? 0.7 : 1), sv = Math.sign(car.vx) || 1;
    // slip angles (front steered); stability control trims the drive when the rear starts to slide
    const d = car.steer + (car.pull || 0), cd = Math.cos(d), sd = Math.sin(d), vxa = Math.max(Math.abs(car.vx), 0.8);
    const af = d - Math.atan2(car.vy + a * car.r, vxa) * sv, ar = -Math.atan2(car.vy - b * car.r, vxa) * sv;
    // drift: a handbrake flick or power-over at speed starts it; holding throttle + slip keeps it going (TC/ESC step aside)
    car.drift = Math.max(0, (car.drift || 0) - dt);
    if (inp.hb && Math.abs(car.vx) > 7) car.drift = 1.4;
    if (car.drift > 0 && Math.abs(ar) > 0.06 && th > 0.25) car.drift = Math.max(car.drift, 0.6);
    if (S.drive !== 'fwd' && th > 0.9 && Math.abs(ar) > 0.09 && Math.abs(car.vx) > 9 && (S.loose || 0) > 0.2) car.drift = Math.max(car.drift, 0.5);
    if (!inp.hb && fwd && !(car.drift > 0)) { const over = Math.abs(ar) - Math.abs(af) * 0.8; Fdrive *= (1 - 0.9 * smooth(0.035, 0.09, Math.abs(ar)) * smooth(-0.02, 0.02, over)) * (car.esc && Fdrive > 0 ? 0.35 : 1); }
    if (!fwd && car.vx < -8) Fdrive = Math.max(0, Fdrive);   // reverse is limited to ~30 km/h
    // longitudinal forces per axle, traction-control limited
    const fs = S.drive === 'awd' ? 0.45 : S.drive === 'fwd' ? 1 : 0;
    let Fxf = Fdrive * fs, Fxr = Fdrive * (1 - fs);
    const Fb = bk * 1.05 * m * G; Fxf -= sv * Fb * 0.66 * smooth(0, 0.4, Math.abs(car.vx)); Fxr -= sv * Fb * 0.34 * smooth(0, 0.4, Math.abs(car.vx));
    if (inp.hb) Fxr -= sv * 0.5 * Fzr * mu * smooth(0, 0.6, Math.abs(car.vx));
    Fxf = W.clamp(Fxf, -mu * Fzf * 0.98, mu * Fzf * 0.98); Fxr = W.clamp(Fxr, -mu * Fzr * 0.98, mu * Fzr * 0.98);
    // lateral capacity left over (friction circle); handbrake drops the rears
    const muR = inp.hb ? mu * 0.5 : mu, FyfMax = Math.sqrt(Math.max(0, (mu * Fzf) ** 2 - Fxf * Fxf)), FyrMax = Math.sqrt(Math.max(0, (muR * Fzr) ** 2 - (inp.hb ? 0 : Fxr * Fxr)));
    const Cf = 15 * Fzf, Cr = 19 * Fzr;
    const Fyf = tyre(af, Cf, FyfMax, (S.loose || 0) * 0.4), Fyr = tyre(ar, Cr, FyrMax, (S.loose || 0) + (car.drift > 0 ? 0.1 : 0));
    const drag = 0.6 * S.CdA * car.vx * Math.abs(car.vx), roll = 0.012 * Wt * Math.tanh(car.vx * 2);
    let ax = (Fxf * cd - Fyf * sd + Fxr - drag - roll) / m - G * slope.p;
    let ay = (Fyf * cd + Fxf * sd + Fyr) / m - G * slope.r;
    let ddr = (a * (Fyf * cd + Fxf * sd) - b * Fyr) / car.Iz;
    // stability control (every modern car has it): when the yaw rate runs past what the steering asks for,
    // brake individual wheels -> a corrective yaw moment and a little speed loss. Off while the handbrake is held.
    if (!inp.hb && car.vx > 4 && !(car.drift > 0)) {
      const v = car.vx, rLim = mu * G * 0.95 / v, rt = W.clamp(v * Math.tan(d) / (Lb * (1 + v * v / 600)), -rLim, rLim), err = car.r - rt;
      const beta = Math.atan2(car.vy, v), ex = Math.abs(err) > 0.04 || Math.abs(beta) > 0.07 ? 1 : 0;
      if (ex && Math.sign(err) === Math.sign(car.r || err)) { const Mmax = mu * (Fzf + Fzr) * car.track * 0.35, Mz = -Math.sign(err) * Math.min(Mmax, Math.abs(err) * car.Iz * 7 + Math.max(0, Math.abs(beta) - 0.07) * car.Iz * 4);
        ddr += Mz / car.Iz; ax -= Math.abs(Mz) / (car.track / 2) / m * 0.5; car.esc = 1; } else car.esc = 0;
    }
    if (car.drift > 0) { const beta = Math.atan2(car.vy, Math.max(1, Math.abs(car.vx))), DA = C.DA; if (Math.abs(beta) > DA.b0 && Math.sign(car.r) === -Math.sign(beta)) ddr -= car.r * DA.spin * smooth(DA.b0, DA.b0 + 0.35, Math.abs(beta)); ax += DA.push * th * smooth(0.1, 0.5, Math.abs(beta)); }
    // integrate (semi-implicit)
    let vx = car.vx + (ax + car.vy * car.r) * dt, vy = car.vy + (ay - car.vx * car.r) * dt, r = car.r + ddr * dt;
    if (bk && !th && Math.abs(vx) < 0.35) vx = 0;                    // brakes hold
    if (!th && !bk && Math.abs(vx) < 0.12 && Math.abs(slope.p) < 0.04) vx = 0;
    if (car.vx * vx < 0 && bk) vx = 0;                                                      // braking never reverses you
    // low-speed: exact rolling geometry (no tyre slip), blended in below ~5 m/s
    const w = (car.gear < 0 || vx < 0) ? 0 : smooth(2.2, 5.5, vx);
    if (w < 1) { const rk = vx * Math.tan(d) / Lb, vyk = rk * b; r = W.lerp(rk, r, w); vy = W.lerp(vyk, vy, w); }
    vx = W.clamp(vx, -14, 95 * (0.35 + 0.65 * (car.engine === undefined ? 1 : car.engine)));   // a wrecked engine can't reach top speed
    car.ax += ((vx - car.vx) / dt - car.vy * car.r - car.ax) * Math.min(1, dt * 20); car.ay += ((Fyf * cd + Fyr) / m - car.ay) * Math.min(1, dt * 20);
    car.vx = vx; car.vy = vy; car.r = r;
  }

  // ---------------- one physics step ----------------
  function ground4(car, x, z, h) {   // wheel contact heights for a pose
    const fx = Math.sin(h), fz = Math.cos(h), rx = fz, rz = -fx, yr = car.y + 0.6, o = [], hb = car.S.WB / 2, ht = car.track / 2;
    for (const [p, q] of [[hb, -ht], [hb, ht], [-hb, -ht], [-hb, ht]]) o.push(car.flat !== undefined ? car.flat : W.groundAt(x + fx * p + rx * q, z + fz * p + rz * q, yr));
    return o;
  }
  function toWorld(car) { const fx = Math.sin(car.heading), fz = Math.cos(car.heading); return [fx * car.vx + fz * car.vy, fz * car.vx - fx * car.vy]; }
  function fromWorld(car, wx, wz) { const fx = Math.sin(car.heading), fz = Math.cos(car.heading); car.vx = wx * fx + wz * fz; car.vy = wx * fz - wz * fx; }
  function step(car, inp, dt) {
    const s = car.stats, S = car.S;
    steerInput(car, inp, dt);
    const slope = { p: Math.sin(car.pitch), r: Math.sin(car.roll) };
    const hd = dt / SUB;
    for (let k = 0; k < SUB; k++) {
      if (car.ground) dynamics(car, inp, hd, slope);
      else { car.r *= Math.exp(-0.5 * hd); car.ax = 0; car.ay = 0; }
      car.heading += car.r * hd;
    }
    car.spin += car.vx * dt / S.R;
    let [wx, wz] = toWorld(car), nx = car.x + wx * dt, nz = car.z + wz * dt;
    let g = ground4(car, nx, nz, car.heading), gy = (g[0] + g[1] + g[2] + g[3]) / 4;
    if (car.flat === undefined) {
      // a vertical face (building step, a kerb higher than a tyre can climb, the side of a deck): stop, don't climb
      if (Math.max(...g) - car.y > 0.75) { { const sp = Math.hypot(wx, wz); if (sp > 4.5) { const fx = Math.sin(car.heading), fz = Math.cos(car.heading), mv = Math.sign(wx * fx + wz * fz) || 1; C.crash(car, -fx * mv, -fz * mv, sp); } } nx = car.x; nz = car.z; wx *= -0.2; wz *= -0.2; car.r *= 0.3; s.blocked++; g = ground4(car, nx, nz, car.heading); gy = (g[0] + g[1] + g[2] + g[3]) / 4; }
      // freeway / ramp walls: slide along them
      W.groundAt(nx, nz, car.y + 0.6); const road = W.Net && W.Net.last && W.Net.last.road, wc = road && W.Net.wallCheck(road, nx, nz, car.y);
      if (wc) { nx -= wc.nx * (wc.over + 0.02); nz -= wc.nz * (wc.over + 0.02); const vn = wx * wc.nx + wz * wc.nz; if (vn > 4.5) C.crash(car, -wc.nx, -wc.nz, vn); if (vn > 0) { wx -= wc.nx * vn * 1.15; wz -= wc.nz * vn * 1.15; wx *= 0.985; wz *= 0.985; car.r *= 0.6; } s.walls++; }
      // centre barrier / median: can't drive across it, you scrape along it instead
      const bc = road && W.Net.barrierCheck && W.Net.barrierCheck(road, car.x, car.z, nx, nz, 1.05);
      if (bc) { nx += bc.dx; nz += bc.dz; const vn = wx * bc.nx + wz * bc.nz; if (vn > 4.5) C.crash(car, -bc.nx, -bc.nz, vn); if (vn > 0) { wx -= bc.nx * vn * 1.15; wz -= bc.nz * vn * 1.15; wx *= 0.985; wz *= 0.985; car.r *= 0.6; } s.walls++; }
      // buildings, piers, parked cars, trees: push out, cancel the velocity into the obstacle
      const P = { x: nx, z: nz }; W.pushOut(P, 1.15, car.y); const T = (W.Veg && W.Veg.trunks) || [];
      for (let i = 0; i < T.length; i += 3) { const dx = P.x - T[i], dz = P.z - T[i + 1]; if (Math.abs(dx) > 3 || Math.abs(dz) > 3) continue; const r = T[i + 2] + 1.1, d = Math.hypot(dx, dz); if (d < r && d > 1e-4) { P.x = T[i] + dx / d * r; P.z = T[i + 1] + dz / d * r; } }
      const px = P.x - nx, pz = P.z - nz, pd = Math.hypot(px, pz);
      if (pd > 0.01) {
        // real impact: bounce off with some restitution, scrub speed with friction along the wall, and get spun by an off-centre hit
        const ux = px / pd, uz = pz / pd, vn = wx * ux + wz * uz;
        if (vn < 0) { const imp = -vn, e = imp > 4 ? 0.22 : 0.05, fx = Math.sin(car.heading), fz = Math.cos(car.heading);
          wx -= ux * vn * (1 + e); wz -= uz * vn * (1 + e);
          const tx = -uz, tz = ux, vt = wx * tx + wz * tz, fr = Math.min(1, imp * 0.06); wx -= tx * vt * fr * 0.5; wz -= tz * vt * fr * 0.5;
          const side = fx * uz - fz * ux;   // which way the hit twists the car
          car.r = car.r * 0.4 + side * imp * 0.09 * (1 + Math.abs(fx * ux + fz * uz));
          car.bpv += (fx * ux + fz * uz) * imp * 0.12; car.brv += side * imp * 0.1;
          if (imp > 4.5) C.crash(car, ux, uz, imp);
          if (imp > 3) { W.shake = Math.min(1, (W.shake || 0) + imp / 22); if (W.Pad) W.Pad.rumble(Math.min(1, imp / 18), Math.min(1, imp / 12), 90 + imp * 12); car.hits = (car.hits || 0) + 1; }
        } else { wx *= 0.98; wz *= 0.98; }
      }
      nx = P.x; nz = P.z;
    }
    fromWorld(car, wx, wz);
    car.x = W.clamp(nx, -W.HALF + 10, W.HALF - 10); car.z = W.clamp(nz, -W.HALF + 10, W.HALF - 10);
    // vertical: ride the surface smoothly, fall when it drops away
    const prevY = car.y, gH = Math.max(gy, -1.6);
    if (gH >= car.y - 0.08) { if (!car.ground && car.vY < -3) { const k = Math.min(1, -car.vY / 14); car.bpv -= k * 2.5; car.vx *= 1 - k * 0.08; W.shake = Math.min(1, (W.shake || 0) + k * 0.6); if (W.Pad) W.Pad.rumble(k, k * 0.6, 160); } const gv = (gH - car.y) / Math.max(dt, 1e-3); car.gVy = W.lerp(car.gVy || 0, W.clamp(gv, -15, 15), Math.min(1, dt * 8)); car.y = gH; car.vY = 0; car.ground = true; car.airT = 0; }
    else { if (car.ground && (car.gVy || 0) > 0.5) car.vY = car.gVy * 0.9;   // crest a ramp at speed -> you actually take off
      car.airT = (car.airT || 0) + dt; car.vY -= G * 1.6 * dt; car.y = Math.max(gH, car.y + car.vY * dt); car.ground = car.y <= gH + 0.01; if (car.ground) car.vY = 0; else s.air += dt; }
    if (gy < -1.2) { car.vx *= Math.exp(-2.5 * dt); car.vy *= Math.exp(-2.5 * dt); }   // in the water
    const st = Math.abs(car.y - prevY); s.maxStep = Math.max(s.maxStep, st); if (st > 0.35) s.jumps++;
    // chassis attitude from the four wheels + sprung body pitch/roll from the accelerations
    const pT = Math.atan2((g[0] + g[1]) / 2 - (g[2] + g[3]) / 2, S.WB), rT = Math.atan2((g[1] + g[3]) / 2 - (g[0] + g[2]) / 2, car.track);
    // in the air the nose follows the flight path instead of snapping to the ground under the wheels
    if (!car.ground && (car.airT || 0) > 0.08) car.pitch += (W.clamp(Math.atan2(car.vY, Math.max(4, Math.abs(car.vx))) * 0.8, -0.6, 0.5) - car.pitch) * Math.min(1, dt * 2.5);
    else car.pitch += (W.clamp(pT, -0.5, 0.5) - car.pitch) * Math.min(1, dt * 12); car.roll += (W.clamp(rT, -0.4, 0.4) - car.roll) * Math.min(1, dt * 10);
    const om = 9, ze = 0.55, kp = S.cgH * 0.0075, kr = S.cgH * 0.011;
    car.bpv += (om * om * (-car.ax * kp - car.bp) - 2 * ze * om * car.bpv) * dt; car.bp += car.bpv * dt;
    car.brv += (om * om * (car.ay * kr - car.br) - 2 * ze * om * car.brv) * dt; car.br += car.brv * dt;
    car.bp = W.clamp(car.bp, -0.08, 0.08); car.br = W.clamp(car.br, -0.09, 0.09);
  }
  C.simulate = function (car, dt, auto) { car.acc = (car.acc || 0) + dt; let n = 0; while (car.acc >= STEP && n < 12) { step(car, controls(car, STEP, auto), STEP); car.acc -= STEP; n++; } if (n === 12) car.acc = 0; place(car); };
  C._step = step;

  // ---------------- camera ----------------
  // the chase cam follows a critically damped copy of the heading (and of the height), so steering
  // corrections, bumps and kerbs never flick the view; it swings round smoothly behind the car
  let camYaw = 0, camPitch = 0.16, cy = 0, cyv = 0, cyY = 0, cyYv = 0, dist = 6.5, primed = false, baseFov = 0;
  const camPos = new THREE.Vector3(), look = new THREE.Vector3();
  C.camStep = function (car, dt, cam, mouse) {
    const [ax, ay] = mouse || W.takeMouse(); camYaw = W.clamp(camYaw - ax * 0.003, -2.6, 2.6); camPitch = W.clamp(camPitch + ay * 0.002, -0.15, 0.9);
    if (Math.abs(ax) < 0.5) camYaw *= Math.exp(-dt * 1.2);
    if (!primed) { cy = car.heading; cyv = 0; cyY = car.y; cyYv = 0; dist = 6.5; primed = true; }
    const om = 5.2; let e = wrap(car.heading - cy); cyv += (om * om * e - 2 * om * cyv) * dt; cy += cyv * dt;
    const om2 = 7; cyYv += (om2 * om2 * (car.y - cyY) - 2 * om2 * cyYv) * dt; cyY += cyYv * dt;
    if (C.view === 1) { const h = car.heading, fx = Math.sin(h), fz = Math.cos(h), L = car.mesh.userData.spec, sx = 0.4, sz = 0.05;
      cam.position.set(car.x + fx * sz + fz * sx, car.y + L.clr + 0.92 + (L.roofY - 1.45) * 0.6, car.z + fz * sz - fx * sx); cam.rotation.set(car.pitch * 0.6 - camPitch * 0.3 + 0.02, h + Math.PI + camYaw, -car.roll * 0.5, 'YXZ'); return; }
    const v = Math.abs(car.vx), want = 6.2 + car.S.L * 0.15 + v * 0.035; dist += (want - dist) * Math.min(1, dt * 2);
    const h = cy + camYaw, fx = Math.sin(h), fz = Math.cos(h), hgt = 1.7 + car.S.roofY * 0.35 + Math.sin(camPitch) * dist * 0.55;
    camPos.set(car.x - fx * dist, cyY + hgt, car.z - fz * dist);
    if (car.flat === undefined) camPos.y = Math.max(camPos.y, W.groundAt(camPos.x, camPos.z, car.y + 1) + 0.6);
    if (W.shake > 0.01) { const k = W.shake * 0.35; camPos.x += (Math.random() - 0.5) * k; camPos.y += (Math.random() - 0.5) * k; camPos.z += (Math.random() - 0.5) * k; W.shake *= Math.exp(-dt * 6); }
    cam.position.copy(camPos); look.set(car.x + fx * 3.5, cyY + 1.05 + car.S.roofY * 0.15, car.z + fz * 3.5); cam.lookAt(look);
    if (cam.isPerspectiveCamera) { if (!baseFov) baseFov = cam.fov; const f = baseFov + Math.min(12, v * 0.2); if (Math.abs(cam.fov - f) > 0.05) { cam.fov += (f - cam.fov) * Math.min(1, dt * 3); cam.updateProjectionMatrix(); } }
  };
  function camera(car, dt, cam) { if (W.Input.hit('KeyV')) { C.view = (C.view + 1) % 2; primed = false; } C.camStep(car, dt, cam); }

  // ---------------- HUD ----------------
  let speedo = null;
  function hud(car) {
    if (!speedo) { speedo = document.createElement('div'); speedo.id = 'speedo'; speedo.style.cssText = 'position:fixed;right:28px;bottom:26px;font:700 44px/1 system-ui,sans-serif;color:#fff;text-shadow:0 2px 8px #000a;text-align:right;pointer-events:none;z-index:20'; document.body.appendChild(speedo); }
    speedo.style.display = car ? 'block' : 'none'; if (!car) return;
    const S = car.S, f = W.clamp(car.rpm / S.red, 0, 1), gear = car.gear < 0 ? 'R' : Math.abs(car.vx) < 0.3 && !W.Input.down('KeyW') ? 'N' : car.gear;
    speedo.innerHTML = Math.round(Math.abs(car.vx) * 3.6) + '<span style="font-size:15px;opacity:.8"> km/h</span><div style="font-size:14px;margin-top:6px;opacity:.9">' + gear +
      ' <span style="display:inline-block;width:120px;height:6px;border-radius:3px;background:#fff3;vertical-align:middle;overflow:hidden"><span style="display:block;height:100%;width:' + (f * 100).toFixed(0) + '%;background:' + (f > 0.9 ? '#ff4a4a' : '#fff') + '"></span></span></div>';
    { const e = car.engine === undefined ? 1 : car.engine; if (e < 0.98) speedo.innerHTML += '<div style="font-size:13px;margin-top:6px;color:' + (e < 0.35 ? '#ff5a4a' : e < 0.7 ? '#ffb347' : '#fff') + '">ENGINE ' + Math.round(e * 100) + '%</div>'; }
  }

  // ---------------- enter / exit ----------------
  function nearestParked(x, z) {
    let best = null, bd = 5.5;
    for (const c of C.cars) { if (c === C.active) continue; const d = Math.hypot(c.x - x, c.z - z); if (d < bd) { bd = d; best = { car: c }; } }
    for (const p of (W.Fill && W.Fill.places) || []) { if (!p.car || p.hidden) continue; const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = { place: p }; } }
    return best;
  }
  C.enter = function (b) {
    let car = b.car; if (b.place) { const p = b.place; p.hidden = true; W.Fill.forceUpdate && W.Fill.forceUpdate(); if (p.solid) p.solid.dead = true; car = C.spawn(p.pr, p.x, p.z, p.rot); }
    C.active = car; primed = false; camYaw = 0; W.toast('Driving · W/S gas & brake (hold S to reverse) · A/D steer · Space handbrake · V camera · E get out');
  };
  C.exit = function () {
    const car = C.active; if (!car) return; const fx = Math.sin(car.heading), fz = Math.cos(car.heading), lx = fz, lz = -fx;
    const ex = car.x + lx * (car.S.Wd / 2 + 0.9), ez = car.z + lz * (car.S.Wd / 2 + 0.9); W.Player.pos.set(ex, W.groundAt(ex, ez, car.y + 0.5) + 1.8, ez); W.Player.vel.set(0, 0, 0); W.Player.yaw = car.heading + Math.PI;
    C.active = null; hud(null); if (W.Garages && W.Garages.onExit) W.Garages.onExit(car); if (W.camera && baseFov) { W.camera.fov = baseFov; W.camera.updateProjectionMatrix(); }
  };
  const parkedAuto = (c) => ({ thr: 0, brk: 1, str: 0, hb: 0 });
  C.update = function (dt, cam) {
    if (W.Input.hit('KeyE')) { if (C.active) { C.exit(); return false; } const b = nearestParked(W.Player.pos.x, W.Player.pos.z); if (b) C.enter(b); }
    for (const c of C.cars) if (c !== C.active && (Math.abs(c.vx) > 0.05 || Math.abs(c.vy) > 0.05 || !c.ground)) C.simulate(c, dt, parkedAuto);
    C.smoke(dt);
    // parked cars far away aren't drawn (each car is ~60 small meshes)
    { const cp = W.camera && W.camera.position; if (cp) for (const c of C.cars) if (c !== C.active) c.mesh.visible = Math.abs(c.x - cp.x) < 320 && Math.abs(c.z - cp.z) < 320; }
    const car = C.active; if (!car) return false;
    C.simulate(car, dt); camera(car, dt, cam); hud(car);
    const night = (W.Sky && W.Sky.cur && W.Sky.cur.stars) || 0; car.mesh.userData.pool.material.opacity = night * 0.22;
    W.Player.pos.set(car.x, car.y + 1.8, car.z);
    return true;
  };

  // ---------------- automated driving (tests) ----------------
  // pure pursuit through the same rate-limited steering a player has
  C.pursuit = function (pts, speed) {
    let idx = 1; const st = { idx: () => idx };
    st.fn = (c) => { const Ld = Math.max(7, Math.abs(c.vx) * 0.9);
      while (idx < pts.length - 1 && Math.hypot(pts[idx][0] - c.x, pts[idx][1] - c.z) < Ld) idx++;
      const q = pts[idx], dx = q[0] - c.x, dz = q[1] - c.z, al = wrap(Math.atan2(dx, dz) - c.heading), dd = Math.max(Ld, Math.hypot(dx, dz));
      const delta = Math.atan(2 * c.S.WB * Math.sin(al) / dd), ms = C.maxSteer(c, Math.abs(c.vx));
      const spd = typeof speed === 'function' ? speed(c, idx) : speed;
      return { thr: c.vx < spd - 0.4 ? 1 : 0, brk: c.vx > spd + 2.5 ? 1 : 0, str: W.clamp(delta / ms, -1, 1), hb: 0 }; };
    return st;
  };
  C.testDrive = function (pts, speed, opt) {
    opt = opt || {}; const p0 = pts[0], p1 = pts[1], car = C.spawn(W.Fill && W.Fill.protos ? W.Fill.protos['car#1'] : null, p0[0], p0[1], Math.atan2(p1[0] - p0[0], p1[1] - p0[1]), opt.kind ? { kind: opt.kind } : undefined);
    if (opt.y !== undefined) car.y = opt.y; car.vx = opt.v0 !== undefined ? opt.v0 : typeof speed === 'function' ? speed(car, 1) : speed;
    const pp = C.pursuit(pts, speed); let t = 0, minD = 1e9, maxLat = 0, maxYawAcc = 0, lastR = 0, sumAbsR = 0;
    const log = { maxDev: 0, yMin: 1e9, yMax: -1e9, falls: 0, track: [] }, end = pts[pts.length - 1];
    while (t < (opt.maxT || 120)) {
      for (let k = 0; k < 6; k++) { step(car, pp.fn(car), STEP); t += STEP; }
      maxLat = Math.max(maxLat, Math.abs(car.ay)); maxYawAcc = Math.max(maxYawAcc, Math.abs(car.r - lastR) / (6 * STEP)); lastR = car.r;
      const sy = opt.surfaceY ? opt.surfaceY(car.x, car.z) : null; if (sy !== null && sy !== undefined) { const dev = car.y - sy; log.maxDev = Math.max(log.maxDev, Math.abs(dev)); if (dev < -0.5) log.falls++; }
      log.yMin = Math.min(log.yMin, car.y); log.yMax = Math.max(log.yMax, car.y); if (log.track.length < 400 && Math.round(t * 20) % 10 === 0) log.track.push([+car.x.toFixed(1), +car.y.toFixed(2), +car.z.toFixed(1)]);
      minD = Math.min(minD, Math.hypot(end[0] - car.x, end[1] - car.z)); if (pp.idx() >= pts.length - 1 && Math.hypot(end[0] - car.x, end[1] - car.z) < 8) break;
    }
    W.scene.remove(car.mesh); C.cars.splice(C.cars.indexOf(car), 1);
    return Object.assign(log, car.stats, { reached: minD < 10, minD: +minD.toFixed(1), t: +t.toFixed(1), endY: +car.y.toFixed(2), maxLatG: +(maxLat / G).toFixed(2), maxYawAcc: +maxYawAcc.toFixed(1), track: opt.track ? log.track : undefined });
  };

  // ---------------- handling test bench (flat virtual ground) ----------------
  // runs scripted inputs and reports how the car behaves; used to tune and to catch regressions
  C.bench = function (kind) {
    const mk = (v) => { const c = C.spawn(null, 0, 0, 0, { kind: kind || 'sedan' }); c.flat = 0; c.y = 0; c.vx = v; W.scene.remove(c.mesh); C.cars.splice(C.cars.indexOf(c), 1); return c; };
    const run = (c, T, inp) => { const tr = []; for (let t = 0; t < T; t += STEP) { step(c, inp(t, c), STEP); tr.push([t, c.r, c.heading, c.vx, c.ay, c.x, c.z, c.vy]); } return tr; };
    const out = {};
    { const c = mk(0); let t100 = null; run(c, 40, (t) => { if (t100 === null && c.vx >= 27.78) t100 = t; return { thr: 1, brk: 0, str: 0, hb: 0 }; }); out.zeroTo100 = +(t100 || 99).toFixed(2); out.vmax40s = Math.round(c.vx * 3.6); }
    { const c = mk(27.78); let stop = null; run(c, 8, (t, c) => { if (stop === null && c.vx <= 0.01) stop = { d: c.z, t }; return { thr: 0, brk: stop ? 0 : 1, str: 0, hb: 0 }; }); out.brake100 = stop ? +stop.d.toFixed(1) : -1; out.brakeT = stop ? +stop.t.toFixed(2) : -1; out.brakeYaw = +Math.abs(c.heading).toFixed(4); }
    // step steer at 90 km/h: hold A 3 s then release
    { const c = mk(25); const tr = run(c, 6, (t, c) => ({ thr: c.vx < 25 ? 1 : 0, brk: 0, str: t < 3 ? 1 : 0, hb: 0 }));
      const hold = tr.filter(p => p[0] < 3), rpk = Math.max(...hold.map(p => p[1])), rss = hold[hold.length - 1][1], t90 = (hold.find(p => p[1] >= 0.9 * rss) || [9])[0];
      const after = tr.filter(p => p[0] > 3), neg = Math.min(...after.map(p => p[1])), tz = (after.find(p => Math.abs(p[1]) < 0.05 * rss) || [9, 0])[0] - 3;
      out.stepSteer90 = { yawRate: +rss.toFixed(3), latG: +(hold[hold.length - 1][4] / G).toFixed(2), overshoot: +(rpk / rss).toFixed(2), t90: +t90.toFixed(2), release0: +tz.toFixed(2), reverseYaw: +(Math.max(0, -neg) / rss).toFixed(3), radius: Math.round(25 / rss) }; }
    // tap A for 0.12 s at 108 km/h
    { const c = mk(30); const tr = run(c, 3, (t, c) => ({ thr: c.vx < 30 ? 1 : 0, brk: 0, str: t < 0.12 ? 1 : 0, hb: 0 })); out.tap108 = { headingDeg: +(c.heading * 180 / Math.PI).toFixed(2), lateralM: +c.x.toFixed(2), peakYaw: +Math.max(...tr.map(p => p[1])).toFixed(3) }; }
    // lane change at 100 km/h: A 0.45 s, D 0.45 s, release; measure residual yaw wobble
    { const c = mk(27.78); const tr = run(c, 6, (t, c) => ({ thr: c.vx < 27.78 ? 1 : 0, brk: 0, str: t < 0.45 ? 1 : t < 0.9 ? -1 : 0, hb: 0 }));
      const late = tr.filter(p => p[0] > 2.5); let flips = 0; for (let i = 1; i < late.length; i++) if (Math.sign(late[i][1]) !== Math.sign(late[i - 1][1]) && Math.abs(late[i][1]) > 0.002) flips++;
      out.laneChange100 = { offsetM: +c.x.toFixed(2), headingDeg: +(c.heading * 180 / Math.PI).toFixed(2), residualYaw: +Math.max(...late.map(p => Math.abs(p[1]))).toFixed(4), signFlips: flips, maxLatG: +(Math.max(...tr.map(p => Math.abs(p[4]))) / G).toFixed(2) }; }
    // straight line, hands off, 20 s at 108 km/h
    { const c = mk(30); run(c, 20, (t, c) => ({ thr: c.vx < 30 ? 1 : 0, brk: 0, str: 0, hb: 0 })); out.straight = { driftM: +c.x.toFixed(3), headingDeg: +(c.heading * 180 / Math.PI).toFixed(3) }; }
    // full lock at walking pace: turning circle
    { const c = mk(4); const tr = run(c, 12, (t, c) => ({ thr: c.vx < 4 ? 1 : 0, brk: 0, str: 1, hb: 0 })); let mx = 1e9, Mx = -1e9; for (const p of tr) { mx = Math.min(mx, p[5]); Mx = Math.max(Mx, p[5]); } out.turnCircleM = +(Mx - mx).toFixed(1); }
    // handbrake turn from 60 km/h: A + Space 0.7 s, then release and steer straight
    { const c = mk(16.7); const tr = run(c, 5, (t) => ({ thr: 0, brk: 0, str: t < 0.9 ? 1 : 0, hb: t < 0.7 ? 1 : 0 })); out.handbrake60 = { turnDeg: Math.round(c.heading * 180 / Math.PI), maxSlipDeg: Math.round(Math.max(...tr.map(p => Math.abs(Math.atan2(p[7], Math.max(1, Math.abs(p[3])))))) * 180 / Math.PI), endYaw: +c.r.toFixed(3), endSpeed: Math.round(c.vx * 3.6) }; }
    // full-throttle, full-lock at 50 km/h: does it stay controllable (no spin)?
    { const c = mk(14); run(c, 4, () => ({ thr: 1, brk: 0, str: 1, hb: 0 })); out.powerTurn50 = { slipDeg: Math.round(Math.abs(Math.atan2(c.vy, Math.max(1, c.vx))) * 180 / Math.PI), speed: Math.round(c.vx * 3.6) }; }
    // reverse: hold S from rest 3 s
    { const c = mk(0); run(c, 4, () => ({ thr: 0, brk: 1, str: 0, hb: 0 })); out.reverse = { speed: +(c.vx * 3.6).toFixed(1), gear: c.gear }; }
    // camera smoothness through the lane change (rad/s^2 of the view direction)
    { const c = mk(27.78), cam = new THREE.PerspectiveCamera(68, 1, 0.1, 100); primed = false; let lastY = null, lastW = 0, maxA = 0, maxW = 0, dirs = [];
      for (let t = 0; t < 4; t += STEP) { step(c, { thr: c.vx < 27.78 ? 1 : 0, brk: 0, str: t < 0.45 ? 1 : t < 0.9 ? -1 : 0, hb: 0 }, STEP); C.camStep(c, STEP, cam, [0, 0]); const d = new THREE.Vector3(); cam.getWorldDirection(d); const y = Math.atan2(d.x, d.z);
        if (lastY !== null) { const w = wrap(y - lastY) / STEP; maxW = Math.max(maxW, Math.abs(w)); maxA = Math.max(maxA, Math.abs(w - lastW) / STEP); lastW = w; } lastY = y; }
      out.camLaneChange = { maxYawRate: +maxW.toFixed(3), maxYawAcc: +maxA.toFixed(2) }; primed = false; }
    return out;
  };
})();
