// =====================================================================
// NEON BAY - Tanop Heights: the rich peninsula across the north channel
//  * finds the peninsula north-east of Tanop City by sampling the terrain
//  * a winding private road down its spine with gated luxury homes on both sides
//  * a working double-leaf bascule drawbridge over the channel: every two
//    minutes the bells ring, the barrier arms drop, the leaves lift so boats can
//    pass, then everything closes again. While it is up the leaves are not
//    drivable (and the arms block the road), when it is down you drive straight over.
// =====================================================================
(function () {
  const W = window.W, PN = (W.Peninsula = { built: false });
  const PERIOD = 150, CLOSE0 = 88, LIFT0 = 95, LIFT1 = 104, DOWN0 = 128, DOWN1 = 137;   // seconds in the cycle

  PN.build = function (scene) {
    const T = W.CITIES.find(c => c.id === 'tanop'); if (!T || !W.City.streetList) return;
    const BX = W.Buildings._, m = W.Roads.MAT(), rnd = W.rng(909);
    const land = (x, z) => W.Terrain.height(x, z) > 2.4;
    const inTanop = (x, z) => W.polyDist(T.poly, x, z) < -6;
    // ---- 1. find the peninsula spine: north of the city, east side, columns of dry land across a water channel ----
    const zMax = Math.min(...T.poly.map(p => p[1]).filter((z, i) => T.poly[i][0] > T.x + 600)) ;   // north-most edge of the city on the east side
    const spine = [];
    for (let x = T.x + 700; x < T.x + 3200; x += 30) {
      // walk north from the city: water first, then the peninsula's land
      let zc = null, z = Math.min(...[0, 1].map(() => zMax)) - 10, wasWater = false, z0 = null;
      for (let k = 0; k < 120; k++, z -= 10) { const L = land(x, z) && !inTanop(x, z); if (!L && !inTanop(x, z)) wasWater = true; if (wasWater && L && z0 === null) z0 = z; if (z0 !== null && !L) { if (z0 - z > 50) { zc = { s: z0, n: z, c: (z0 + z) / 2, w: z0 - z }; } break; } }
      if (zc) spine.push({ x, ...zc });
    }
    if (spine.length < 8) { PN.reason = 'no peninsula found'; return; }
    // keep the longest continuous run (no big jumps)
    let runs = [], cur = [spine[0]]; for (let i = 1; i < spine.length; i++) { if (Math.abs(spine[i].c - spine[i - 1].c) < 60 && spine[i].x - spine[i - 1].x < 45) cur.push(spine[i]); else { runs.push(cur); cur = [spine[i]]; } } runs.push(cur);
    const run = runs.sort((a, b) => b.length - a.length)[0]; if (run.length < 8) { PN.reason = 'peninsula too small'; return; }
    // ---- 2. drawbridge site: narrowest water gap between the city's north shore and the peninsula ----
    let site = null;
    for (const q of run) { let z = q.s + 10, gapS = null; for (let k = 0; k < 80; k++, z += 10) { if (land(q.x, z)) { gapS = z; break; } } if (gapS === null) continue;
      const gap = gapS - q.s; const st = nearestStreet(q.x, gapS + 40); if (!st || st.d > 160) continue;
      const score = gap + st.d * 0.6 + Math.abs(q.x - (run[0].x + run[run.length - 1].x) / 2) * 0.05; if (gap > 70 && gap < 420 && (!site || score < site.score)) site = { x: q.x, zN: q.s, zS: gapS, gap, st, score }; }
    if (!site) { PN.reason = 'no bridge site'; return; }
    const G = new BX.Geo(0, 0, 0, 0), deckY = 9.5;
    // south approach: from the nearest street straight to the shore, rising to the deck height
    const st = site.st, startY = st.y;
    const ctrlS = [[st.px, st.pz], [site.x, site.zS + 60], [site.x, site.zS - 4]];
    const spec = [{ t: 'parapet', w: 0.5 }, { t: 'walk', w: 2 }, { t: 'curb' }, { t: 'lane', d: -1 }, { t: 'lane', d: 1 }, { t: 'curb' }, { t: 'walk', w: 2 }, { t: 'parapet', w: 0.5 }];
    const rS = W.Roads.build(G, ctrlS, spec, { hard: true, startY, profile: W.Roads.smoothProfile(ctrlS, 6, 0.15, 10), endY: deckY, step: 3, lights: true, trees: false, deck: 1.2, fillBelow: true, elev: true, allWalls: true });
    // the water crossing: fixed span + two leaves + fixed span
    const zA = site.zS - 4, zB = site.zN + 4, span = zA - zB, mid = (zA + zB) / 2, leaf = Math.min(32, span * 0.22);
    const seg = (z0, z1) => [[site.x, z0], [site.x, z1]];
    const fixed = { hard: true, profile: () => deckY, step: 3, lights: true, trees: false, deck: 1.6, elev: true, allWalls: true };
    const r1 = W.Roads.build(G, seg(zA, mid + leaf), spec, fixed), r4 = W.Roads.build(G, seg(mid - leaf, zB), spec, fixed);
    // north approach down onto the peninsula
    const sp0 = run.reduce((b, q) => Math.abs(q.x - site.x) < Math.abs(b.x - site.x) ? q : b, run[0]);
    const rN = W.Roads.build(G, [[site.x, zB], [site.x, site.zN - 30], [site.x, sp0.c]], spec, { hard: true, startY: deckY, profile: W.Roads.smoothProfile([[site.x, zB], [site.x, site.zN - 30], [site.x, sp0.c]], 6, 0.15, 10), step: 3, lights: true, trees: false, deck: 1.2, fillBelow: true, elev: true, allWalls: true });
    // piers + bridge towers (machinery houses) at the two hinge points
    const conc = BX.M().concrete, stoneB = BX.solid('dbstone', 0x8e8577, 0.9), copper = BX.solid('dbcopper', 0x4f8f7a, 0.6, 0.4), timber = BX.solid('fender', 0x4a3a2a, 0.95), steel = BX.solid('dbsteel', 0x2b4f6e, 0.45, 0.6), glow = BX.M().glow, red = [2.8, 0.15, 0.1], hw = 6.6;
    for (let z = zB + 10; z < zA - 5; z += 26) { if (Math.abs(z - mid) < leaf + 6) continue; for (const sd of [-1, 1]) G.cyl(conc, site.x + sd * 4, -4, z, 1.0, deckY - 1.6 + 4, 10); G.box(conc, site.x, deckY - 2.4, z, 10, 1, 2, 0); }
    for (const hz of [mid + leaf, mid - leaf]) { for (const sd of [-1, 1]) { const tx = site.x + sd * (hw + 2.2), tz = hz + (hz > mid ? 3 : -3);
        // operator house: concrete pier, rusticated base, steel-blue cabin with a lit window band, copper hip roof, mast + red light
        G.box(conc, tx, -4, tz, 4.4, deckY + 4, 8.4, 0); G.box(stoneB, tx, deckY, tz, 4.4, 3.2, 8.4, 0); G.box(conc, tx, deckY + 3.2, tz, 4.8, 0.3, 8.8, 0);
        G.box(steel, tx, deckY + 3.5, tz, 4, 4.6, 7.6, 0); for (const wz of [-2.6, -0.9, 0.9, 2.6]) G.box(glow, tx - sd * 2.02, deckY + 4.8, tz + wz, 0.06, 2, 1.3, 0, [2.4, 1.9, 1.2]);
        for (const wz of [-3.85, 3.85]) G.box(glow, tx, deckY + 4.8, tz + wz, 2.6, 2, 0.06, 0, [2.4, 1.9, 1.2]);
        G.box(conc, tx, deckY + 8.1, tz, 4.8, 0.35, 8.4, 0); G.box(copper, tx, deckY + 8.45, tz, 4.2, 1.2, 7.6, 0); G.box(copper, tx, deckY + 9.65, tz, 2.6, 1.0, 5.6, 0); G.box(copper, tx, deckY + 10.65, tz, 1, 0.8, 3, 0);
        G.cyl(BX.M().frame, tx, deckY + 11.4, tz, 0.07, 5, 6); W.Buildings.blinkers.push([tx, deckY + 16.6, tz]);
        (W.addSolid || (s => W.solids.push(s)))({ x: tx, z: tz, c: 1, s: 0, x0: -2, x1: 2, z0: -4, z1: 4 }); }
      G.box(conc, site.x, -4, hz + (hz > mid ? 3 : -3), hw * 2 + 8, deckY - 1.6 + 4, 6, 0); }
    // timber fender walls guiding boats through the opening, with red / green navigation lights at their ends
    for (const fz of [mid + leaf + 6.5, mid - leaf - 6.5]) { const fl = 70; G.box(timber, site.x, -3, fz, fl, 4.4, 1.2, 0); for (let k = -fl / 2; k <= fl / 2; k += 5) G.cyl(timber, site.x + k, -4, fz, 0.35, 5.6, 8);
      for (const ex of [-fl / 2, fl / 2]) { G.cyl(BX.M().dark, site.x + ex, 1.4, fz, 0.12, 3, 6); G.box(glow, site.x + ex, 4.3, fz, 0.5, 0.5, 0.5, 0, fz > mid ? [2.8, 0.1, 0.1] : [0.1, 2.8, 0.3]); } }
    // bridge name plates on the operator houses
    { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g2 = c.getContext('2d'); g2.fillStyle = '#10161e'; g2.fillRect(0, 0, 512, 96); g2.strokeStyle = '#c9a227'; g2.lineWidth = 6; g2.strokeRect(4, 4, 504, 88); g2.fillStyle = '#e9d18a'; g2.font = '800 44px Georgia, serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText('HEIGHTS BRIDGE · 1931', 256, 50);
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; for (const [hz, rr] of [[mid + leaf + 3, 0], [mid - leaf - 3, Math.PI]]) for (const sd of [-1, 1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.1), new THREE.MeshBasicMaterial({ map: t })); pl.position.set(site.x + sd * (hw + 2.2), deckY + 2, hz + (rr ? -4.25 : 4.25)); pl.rotation.y = rr; scene.add(pl); } }
    G.build(scene, true);
    // ---- 3. the two leaves: their own meshes pivoting at the hinges, plus their own drivable strips ----
    PN.leaves = []; const Geo = BX.Geo;
    for (const [z0, z1, dir] of [[mid + leaf, mid, -1], [mid - leaf, mid, 1]]) {
      const LG = new Geo(0, 0, 0, 0), r = W.Roads.build(LG, seg(z0, z1 + dir * -0.05), spec, { hard: true, profile: () => deckY, step: 2, lights: false, trees: false, deck: 1.4, elev: true, allWalls: true, noExclude: true });
      // steel underside girders, through-girders with rivet stiffeners + railing along both edges, open steel grating on the lanes
      const Lz = Math.abs(z1 - z0), zc = (z0 + z1) / 2, back = z0 + (z0 - z1) / Lz * 6;
      for (const sd of [-0.6, 0.6]) LG.box(steel, site.x + sd * hw, deckY - 1.4, zc, 0.6, 1.2, Lz, 0);
      for (const sd of [-1, 1]) { const gx = site.x + sd * (hw - 0.1); LG.box(steel, gx, deckY - 1.4, zc, 0.35, 2.7, Lz, 0); LG.box(steel, gx, deckY + 1.3, zc, 0.6, 0.18, Lz, 0);
        for (let z = Math.min(z0, z1) + 1; z < Math.max(z0, z1); z += 2) LG.box(steel, gx + sd * 0.2, deckY - 1.2, z, 0.12, 2.5, 0.18, 0); }
      LG.box(BX.solid('grating', 0x2a2d31, 0.4, 0.8), site.x, deckY + 0.015, zc, hw * 2 - 4.6, 0.02, Lz - 0.4, 0);
      for (let z = Math.min(z0, z1) + 0.5; z < Math.max(z0, z1); z += 0.8) LG.box(BX.solid('gratingbar', 0x4a4e54, 0.4, 0.8), site.x, deckY + 0.03, z, hw * 2 - 4.6, 0.01, 0.08, 0);
      // counterweight: a big concrete block behind the hinge that swings DOWN into the pit as the leaf rises
      LG.box(conc, site.x, deckY - 9, back, hw * 2 - 1, 7.5, 7, 0); for (const sd of [-1, 1]) LG.box(steel, site.x + sd * (hw - 0.6), deckY - 9, (back + z0) / 2, 0.6, 8.6, Math.abs(z0 - back) + 1, 0);
      // lamp posts on the leaf (they tilt up with it)
      for (const sd of [-1, 1]) { const lz = zc; LG.cyl(BX.M().dark, site.x + sd * (hw - 0.2), deckY + 1.3, lz, 0.09, 4.5, 8); LG.box(glow, site.x + sd * (hw - 0.2), deckY + 5.7, lz, 0.5, 0.2, 0.5, 0, [2.6, 2.1, 1.4]); }
      for (let k = -hw; k < hw; k += 1.2) LG.box(BX.solid(k % 2.4 < 1.2 ? 'stripeY' : 'stripeK', k % 2.4 < 1.2 ? 0xe2b33a : 0x151515, 0.6), site.x + k + 0.6, deckY + 0.02, z1 - dir * 0.4, 1.2, 0.03, 0.6, 0);
      const grp = LG.build(scene, true), H = new THREE.Vector3(site.x, deckY - 0.7, z0);
      grp.children.forEach(ch => ch.geometry.translate(-H.x, -H.y, -H.z)); grp.position.copy(H);
      PN.leaves.push({ grp, net: r.net, dir, H });
    }
    // ---- 4. barrier arms + traffic lights + bell posts at both ends of the moving section ----
    PN.gates = [];
    const armM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x330000 }), lightM = new THREE.MeshBasicMaterial({ color: 0x220000 });
    for (const [gz, sgn] of [[mid + leaf + 9, 1], [mid - leaf - 9, -1]]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.3, 0.5), new THREE.MeshStandardMaterial({ color: 0xd9d9d9 })), px = site.x - sgn * (hw - 0.8);
      post.position.set(px, deckY + 0.65, gz); scene.add(post);
      const arm = new THREE.Group(), bar = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 - 1.6, 0.18, 0.18), armM); bar.position.x = sgn * (hw - 0.8); arm.add(bar);
      for (let k = 0; k < 4; k++) { const st2 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, 0.2), new THREE.MeshStandardMaterial({ color: 0xc0151b })); st2.position.x = sgn * (1.2 + k * 2.6); arm.add(st2); }
      arm.position.set(px, deckY + 1.2, gz); scene.add(arm);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.2), lightM.clone()); lamp.position.set(px, deckY + 2.4, gz + sgn * 0.3); scene.add(lamp);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 6), new THREE.MeshStandardMaterial({ color: 0x333333 })); pole.position.set(px, deckY + 1.1, gz + sgn * 0.3); scene.add(pole);
      const sol = { x: site.x, z: gz, c: 1, s: 0, x0: -hw + 0.5, x1: hw - 0.5, z0: -0.4, z1: 0.4, y0: deckY - 1, y1: deckY + 3, dead: true }; (W.addSolid || (s => W.solids.push(s)))(sol);
      PN.gates.push({ arm, lamp, sol, sgn });
    }
    // "BRIDGE OPEN" light boxes, lit only while the gates are down
    { const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g2 = c.getContext('2d'); g2.fillStyle = '#120000'; g2.fillRect(0, 0, 512, 160); g2.fillStyle = '#ff2a1a'; g2.font = '900 64px Impact, Arial Black, sans-serif'; g2.textAlign = 'center'; g2.fillText('BRIDGE OPEN', 256, 78); g2.font = '700 36px Arial'; g2.fillText('STOP HERE', 256, 132);
      const t = new THREE.CanvasTexture(c); PN.signs = [];
      for (const [gz, sgn] of [[mid + leaf + 16, 1], [mid - leaf - 16, -1]]) { const grp = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.6, 8), new THREE.MeshStandardMaterial({ color: 0x333333 })); pole.position.y = 2.3; grp.add(pole);
        const mat = new THREE.MeshBasicMaterial({ map: t, color: 0x330000 }), pl = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1), mat); pl.position.y = 4.6; pl.rotation.y = sgn > 0 ? 0 : Math.PI; grp.add(pl);
        grp.position.set(site.x + sgn * (hw - 0.6), deckY, gz); scene.add(grp); PN.signs.push(mat); } }
    // a sailboat that waits for the bridge and motors through the opening
    { const b = new THREE.Group(), hull = new THREE.Mesh(new THREE.BoxGeometry(11, 1.6, 3.4), new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.4 })); hull.position.y = 0.5; b.add(hull);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(4, 1, 2.4), new THREE.MeshStandardMaterial({ color: 0xdedad0 })); cab.position.set(-0.5, 1.8, 0); b.add(cab);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 19, 6), new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.6 })); mast.position.set(1, 10.8, 0); b.add(mast);
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 15), new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })); sail.position.set(-1.8, 9.5, 0); b.add(sail);
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff2020 })); top.position.set(1, 20.4, 0); b.add(top);
      b.position.set(site.x - 260, 0, mid); scene.add(b); PN.boat = b; }
    // ---- 5. the homes ----
    const homes = buildEstates(scene, run, site, sp0, rnd, m);
    W.exclude(site.x, mid, 0, hw + 6, span / 2 + 10, true);
    PN.site = { x: site.x, z: mid, deckY, gap: Math.round(site.gap), homes, len: Math.round(span) }; PN.built = true;
    PN.spawn = [site.x, deckY, site.zS + 30];
    (W.City.extraPOI = W.City.extraPOI || []).push({ name: 'Tanop Heights', x: (run[0].x + run[run.length - 1].x) / 2, z: run[Math.floor(run.length / 2)].c }, { name: 'Heights Drawbridge', x: site.x, z: mid });
  };

  function nearestStreet(x, z) {
    let best = null;
    for (const s of W.City.streetList || []) { const dx = s.x1 - s.x0, dz = s.z1 - s.z0, L2 = dx * dx + dz * dz || 1, t = W.clamp(((x - s.x0) * dx + (z - s.z0) * dz) / L2, 0.15, 0.85), px = s.x0 + dx * t, pz = s.z0 + dz * t, d = Math.hypot(px - x, pz - z);
      if (!best || d < best.d) { const L = Math.sqrt(L2), nx = -dz / L, nz = dx / L, side = Math.sign((x - px) * nx + (z - pz) * nz) || 1; best = { d, px: px + nx * side * (s.half - 0.5), pz: pz + nz * side * (s.half - 0.5), y: s.y }; } }
    return best;
  }

  // ---------------- luxury homes along a private road ----------------
  function buildEstates(scene, run, site, sp0, rnd, m) {
    const BX = W.Buildings._, Geo = BX.Geo;
    // private road along the spine (both directions from where the bridge lands)
    const pts = run.filter((q, i) => i % 2 === 0).map(q => [q.x, q.c]);
    const G = new Geo(0, 0, 0, 0), spec = [{ t: 'walk', w: 1.8, style: 'pavers' }, { t: 'grass', w: 2 }, { t: 'curb' }, { t: 'lane', d: -1 }, { t: 'lane', d: 1 }, { t: 'curb' }, { t: 'grass', w: 2 }, { t: 'walk', w: 1.8, style: 'pavers' }];
    const r = W.Roads.build(G, pts, spec, { hard: true, profile: (s, p) => Math.max(W.Terrain.height(p.x, p.z), 1.5) + 0.15, step: 4, lights: true, trees: true });
    G.build(scene, true);
    const white = BX.solid('mansionwhite', 0xf1efe9, 0.55), stone = BX.solid('mansionstone', 0xb9ad99, 0.85), wood = BX.solid('mansionwood', 0x8a5a36, 0.7), glass = BX.facadeMat('dark'), pool = BX.solid('mpool', 0x2fb3d6, 0.05, 0.1, 0x06303a), dark = BX.M().dark, glow = BX.M().glow, grass = W.Roads.MAT().grass, pav = W.Roads.MAT().pavers;
    let n = 0;
    for (let i = 3; i < r.P.length - 3; i += 1) {
      const p = r.P[i]; if (i % 11) continue;
      for (const sd of [-1, 1]) {
        const off = 30, x = p.x + p.rx * sd * off, z = p.z + p.rz * sd * off; if (W.Terrain.height(x, z) < 2.6 || Math.abs(x - site.x) < 40) continue;
        let ok = true; for (const [a, b] of [[-18, -18], [18, -18], [-18, 18], [18, 18]]) if (W.Terrain.height(x + a, z + b) < 2.2) ok = false; if (!ok) continue;
        const rot = Math.atan2(-p.rx * sd, -p.rz * sd), y = W.Terrain.height(x, z) + 0.1, H = new Geo(x, y, z, rot), k = rnd();
        // grounds: lawn plinth, driveway, garden walls with a lit gate
        H.box(grass, 0, -0.6, 0, 34, 0.7, 34); H.box(stone, 0, -0.6, 17.2, 34, 1.5, 0.5); H.box(pav, 9, 0.05, 8.5, 6, 0.06, 18);
        for (const gx of [6, 12]) { H.box(stone, gx, 0, 17.2, 0.8, 2.2, 0.8); H.box(glow, gx, 2.2, 17.2, 0.5, 0.25, 0.5, 0, [2.6, 2.0, 1.2]); }
        if (k < 0.5) {   // modern glass villa: two stacked white slabs with a cantilever, glass walls, pool deck
          H.box(white, -2, 0, -1, 20, 0.4, 14); H.box(glass, -2, 0.4, -1, 19, 3.4, 13); H.box(white, -2, 3.8, -1, 21, 0.45, 15);
          H.box(white, 1.5, 4.25, -2, 16, 3.3, 11); H.box(white, 1.5, 7.55, -2, 17.5, 0.45, 12.5); H.box(glass, 1.5, 4.5, 3.55, 15, 2.8, 0.1);
          H.box(BX.M().glassRail, -6, 4.25, 6.2, 9, 1.1, 0.05); H.box(wood, -10, 0.4, -1, 0.3, 3.4, 13);
          H.box(stone, -3, 0, -12, 18, 0.25, 8); H.box(pool, -3, 0.05, -12.2, 14, 0.25, 5); H.box(glow, -3, 0.2, -12.2, 13.6, 0.04, 4.6, 0, [0.4, 1.6, 2.2]);
          for (let w = -10; w <= 6; w += 4) H.box(glow, w, 1, 5.55, 2.6, 2.2, 0.06, 0, [2.2, 1.6, 1.0]);
        } else if (k < 0.8) {   // west-coast timber + stone house: long low wings, big roof overhang
          H.box(stone, -4, 0, 0, 12, 4, 12); H.box(wood, 6, 0, -2, 12, 6.5, 10); H.box(glass, 6, 0.4, 3.05, 10, 5.6, 0.1);
          H.box(dark, -4, 4, 0, 14, 0.35, 14.5); H.box(dark, 6, 6.5, -2, 14, 0.35, 13); H.box(BX.M().frame, 6, 6.85, -2, 1.2, 1.2, 1.2);
          H.box(stone, 0, 0, -13, 20, 0.25, 7); H.box(pool, 2, 0.05, -13, 10, 0.25, 4);
          for (const w of [3, 6, 9]) H.box(glow, w, 1.2, 3.12, 2.2, 4.2, 0.05, 0, [2.3, 1.6, 0.9]);
        } else {   // classic estate: symmetric stone manor, columns, hip roof
          H.box(stone, 0, 0, -1, 24, 8, 13); H.box(BX.M().roof, 0, 8, -1, 25, 0.5, 14); H.box(BX.M().roof, 0, 8.5, -1, 18, 2.4, 8);
          for (let c2 = -5; c2 <= 5; c2 += 2.5) H.cyl(white, c2, 0, 6.4, 0.35, 7, 10); H.box(white, 0, 7, 6.4, 13, 0.6, 1.4); H.box(white, 0, 0, 6.6, 13, 0.3, 2.6);
          for (const wx of [-9, -6, 6, 9]) for (const wy of [1.6, 5]) H.box(glow, wx, wy, 5.52, 1.4, 2, 0.05, 0, [2.4, 1.8, 1.1]);
          H.cyl(stone, 0, 0, 13, 2.8, 0.6, 18); H.cyl(pool, 0, 0.5, 13, 2.4, 0.15, 18);
        }
        // a parked supercar on the driveway
        const carC = [0xd01a1a, 0x111111, 0xf2f2f2, 0xf2c200, 0x1f5fd6][Math.floor(rnd() * 5)], cm = BX.solid('mcar' + carC, carC, 0.25, 0.7);
        H.box(cm, 9, 0.35, 12, 2, 0.75, 4.5); H.box(dark, 9, 1.1, 11.7, 1.7, 0.45, 2.2);
        H.build(scene, true);
        (W.addSolid || (s => W.solids.push(s)))({ x, z, c: Math.cos(rot), s: Math.sin(rot), x0: -12, x1: 12, z0: -8, z1: 6.5 });
        W.exclude(x, z, rot, 17, 17, true); for (let t = 0; t < 4; t++) { const a = rnd() * 6.28, rr = 22 + rnd() * 8; W.Veg.addStatic(rnd() < 0.5 ? 'cypress' : 'maple', x + Math.cos(a) * rr, W.Terrain.height(x + Math.cos(a) * rr, z + Math.sin(a) * rr), z + Math.sin(a) * rr, 0.8 + rnd() * 0.4); }
        n++;
      }
    }
    return n;
  }

  // ---------------- the bridge cycle ----------------
  PN.state = 'closed';
  PN.update = function () {
    if (!PN.built) return;
    const t = (performance.now() / 1000 + (PN.offset || 0)) % PERIOD, sm = (a, b, x) => W.smooth(a, b, x);
    const lift = sm(LIFT0, LIFT1, t) * (1 - sm(DOWN0, DOWN1, t)), gatesDown = t > CLOSE0 && t < DOWN1 + 1.5;
    PN.state = lift > 0.01 ? 'open' : gatesDown ? 'closing' : 'closed'; PN.lift = lift;
    for (const L of PN.leaves) { L.grp.rotation.x = -L.dir * lift * 1.25; if (L.net) L.net.off = lift > 0.01; }
    const blink = gatesDown && Math.floor(t * 2.5) % 2 === 0;
    if (PN.signs) for (const mt of PN.signs) mt.color.setHex(gatesDown ? 0xffffff : 0x2a0000);
    if (PN.boat) { const k = W.clamp((t - LIFT1) / (DOWN0 - 1 - LIFT1), 0, 1), bx = PN.site.x + W.lerp(-260, 260, k); PN.boat.position.x = t < LIFT1 ? PN.site.x - 260 : t > DOWN0 ? PN.site.x + 260 : bx; PN.boat.position.y = Math.sin(performance.now() / 900) * 0.15; PN.boat.rotation.z = Math.sin(performance.now() / 1300) * 0.03; PN.boat.visible = t > CLOSE0 - 20; }
    for (const g of PN.gates) { const k = gatesDown ? Math.min(1, (t - CLOSE0) / 3) : 0; g.arm.rotation.z = g.sgn * (1 - k) * 1.45; g.sol.dead = !gatesDown || k < 0.9; g.lamp.material.color.setHex(blink ? 0xff2010 : 0x220000); }
  };
  // force a cycle (handy for testing / the map): opens in ~5 s
  PN.openSoon = function () { const t = (performance.now() / 1000) % PERIOD; PN.offset = (CLOSE0 - 1 - t + PERIOD) % PERIOD; };
})();
