// =====================================================================
// NEON BAY - Repair shops (13 around the islands)
//  Modelled on real collision / auto-body shops: block building with a
//  flat roof and parapet, a lit fascia sign, roll-up bay doors with yellow
//  bollards, a pressurised paint booth behind glass doors, a working bay
//  with a two-post lift, tool chests and tyre racks, a glass customer
//  office, rooftop HVAC and booth exhaust stack, an asphalt forecourt with
//  painted stalls and a pole sign at the road. Four (made-up) chains.
//
//  GTA-style service: drive into the OPEN middle bay and stop. The door
//  rolls down, the screen dips, the car comes out fixed (dents, engine,
//  bent steering) and the bill is taken from your cash.
// =====================================================================
(function () {
  const W = window.W, RS = (W.Repair = { shops: [], busy: null });
  const BRANDS = [
    { name: 'FENDERFIX', label: 'FenderFix Collision', sub: 'COLLISION CENTER', col: 0xd8282a, glow: [2.6, 0.35, 0.3], bg: '#16181c', fg: '#ffffff', ac: '#ff3b3b', wall: 0xdcd8cf },
    { name: 'BAYLIGHT', label: 'Baylight Auto Body', sub: 'AUTO BODY & PAINT', col: 0x18a7b5, glow: [0.25, 2.0, 2.5], bg: '#0d1a20', fg: '#e8fbff', ac: '#2fe3f0', wall: 0xc9ced2 },
    { name: 'IRONCLAD', label: 'Ironclad Body & Paint', sub: 'BODY · FRAME · PAINT', col: 0xf08a1c, glow: [2.8, 1.2, 0.2], bg: '#121212', fg: '#ffb347', ac: '#ff8a1c', wall: 0x8e8a84 },
    { name: 'DENTWORX', label: 'Dentworx Collision', sub: 'COLLISION & GLASS', col: 0x8f3fe0, glow: [1.6, 0.5, 2.8], bg: '#140f1c', fg: '#ffffff', ac: '#b46cff', wall: 0xe4e1dc }
  ];
  const BW = 32, BD = 22, H = 7, APRON = 14;          // building width / depth / wall height, forecourt depth
  const BAY2 = [-7.1, -0.9];                            // the open drive-in bay (local x)

  function signTex(b, w, h, big) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    g.fillStyle = b.bg; g.fillRect(0, 0, w, h);
    g.fillStyle = b.ac; g.fillRect(0, h * 0.86, w, h * 0.14);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = b.fg;
    g.font = `900 ${Math.round(h * (big ? 0.5 : 0.42))}px "Arial Black", Impact, system-ui, sans-serif`; g.fillText(b.name, w / 2, h * (big ? 0.38 : 0.36));
    g.font = `700 ${Math.round(h * 0.17)}px Arial, system-ui, sans-serif`; g.fillStyle = b.ac; g.fillText(b.sub, w / 2, h * 0.7);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
  }
  const texCache = {};
  function signMesh(b, wid, hei, big) {
    const k = b.name + (big ? 'B' : 'S'); const map = texCache[k] || (texCache[k] = signTex(b, 1024, big ? 220 : 320, big));
    return new THREE.Mesh(new THREE.PlaneGeometry(wid, hei), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  }

  // ---------------- finding plots ----------------
  function findSites(n) {
    const BX = W.Buildings._, CT = W.City, rnd = W.rng(7311), cands = [];
    for (const r of W.Net.roads) {
      if (r.elev || r.off || !(r.road >= 3) || r.P.length < 6) continue;
      for (let i = 2; i < r.P.length - 3; i += 4) {
        const a = r.P[i - 2], p = r.P[i], b = r.P[i + 2], L1 = Math.hypot(p.x - a.x, p.z - a.z), L2 = Math.hypot(b.x - p.x, b.z - p.z); if (L1 < 1 || L2 < 1) continue;
        if (((p.x - a.x) * (b.x - p.x) + (p.z - a.z) * (b.z - p.z)) / (L1 * L2) < 0.985) continue;      // straight road only
        if (Math.abs(p.y - W.Terrain.height(p.x, p.z)) > 1.2) continue;                                   // not a bridge / cutting
        const rl = Math.hypot(p.rx, p.rz) || 1; cands.push({ r, x: p.x, z: p.z, y: p.y, nx: p.rx / rl, nz: p.rz / rl, k: rnd() });
      }
    }
    cands.sort((A, B) => A.k - B.k);
    const fits = (x, z, rot, y) => {
      for (let a = -BW / 2 - 2; a <= BW / 2 + 2; a += 4) for (let b = -BD / 2 - 2; b <= BD / 2 + APRON - 1; b += 4) {
        const q = BX.rotp([a, b], rot, x, z), th = W.Terrain.height(q[0], q[1]);
        if (th > y + 0.3 || th < y - 3 || th < 1.5) return false;
        if (W.blockedHard(q[0], q[1]) || (CT && CT.ok && !CT.ok(q[0], q[1]))) return false;
        if (b < BD / 2 + APRON - 4 && W.Net.hitsAt(q[0], q[1]).length) return false;                      // another road crosses the plot
        for (const s of W.solidIx.at(q[0], q[1])) { if (s.dead) continue; const dx = q[0] - s.x, dz = q[1] - s.z, lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c; if (lx > s.x0 && lx < s.x1 && lz > s.z0 && lz < s.z1) return false; }
      }
      return true;
    };
    const picks = [], avoid = ((W.Garages && W.Garages.list) || []).map(g => [g.x, g.z]);
    for (let sep = 1500; sep > 250 && picks.length < n; sep *= 0.78) {
      for (const c of cands) {
        if (picks.length >= n) break;
        if (picks.some(p => Math.hypot(p.x - c.x, p.z - c.z) < sep) || avoid.some(q => Math.hypot(q[0] - c.x, q[1] - c.z) < 120)) continue;
        for (const sd of [1, -1]) {
          const off = c.r.half + APRON + BD / 2, x = c.x + c.nx * sd * off, z = c.z + c.nz * sd * off, rot = Math.atan2(-c.nx * sd, -c.nz * sd), y = c.y + 0.05;
          if (picks.some(p => Math.hypot(p.x - x, p.z - z) < sep)) continue;
          if (fits(x, z, rot, y)) { picks.push({ x, z, rot, y }); break; }
        }
      }
    }
    return picks;
  }

  // ---------------- one shop ----------------
  function buildShop(scene, P, idx) {
    const BX = W.Buildings._, m = BX.M(), b = BRANDS[idx % BRANDS.length], S = BX.solid, G = new BX.Geo(P.x, P.y, P.z, P.rot);
    const wall = S('rs_wall' + (idx % BRANDS.length), b.wall, 0.92), trim = S('rs_trim' + (idx % BRANDS.length), b.col, 0.5, 0.1), epoxy = S('rs_epoxy', 0x6f747a, 0.35, 0.05), steel = S('rs_steel', 0xa9adb2, 0.45, 0.7);
    const asph = W.Roads.MAT().asphalt, paint = S('rs_line', 0xe9e7df, 0.6), yel = S('rs_yellow', 0xf2c21b, 0.55), red = S('rs_red', 0xb3201c, 0.4, 0.3), rubber = S('rs_rubber', 0x151516, 0.9), booth = S('rs_booth', 0xf1f1ef, 0.4);
    const green = S('rs_dumpster', 0x2f5d3a, 0.7, 0.3), glass = m.glassRail, hw = BW / 2, hd = BD / 2, fz = hd;
    // foundation (hides any drop in the ground), floor slab, forecourt
    G.box(m.concrete, 0, -3, APRON / 2, BW + 0.4, 3, BD + APRON + 0.4);
    G.box(epoxy, 0, 0, 0, BW, 0.12, BD); G.box(asph, 0, 0, fz + APRON / 2, BW + 0.4, 0.1, APRON);
    // walls: back, sides, interior partitions between the bays
    G.box(wall, 0, 0, -hd + 0.15, BW, H, 0.3); for (const sx of [-1, 1]) G.box(wall, sx * (hw - 0.15), 0, 0, 0.3, H, BD);
    G.box(wall, -8, 0, 0, 0.25, H, BD - 0.4); G.box(wall, 0, 0, 0, 0.25, H, BD - 0.4); G.box(wall, 8.25, 0, -2, 0.25, H, BD - 4.4);
    // front: piers between openings, lintel over the bays, lower lintel over the office glass
    for (const [x0, x1] of [[-hw, -15], [-9, BAY2[0]], [BAY2[1], 1], [7, 8.5], [15.5, hw]]) G.box(wall, (x0 + x1) / 2, 0, fz - 0.15, x1 - x0, 4.8, 0.3);
    G.box(wall, -4, 4.8, fz - 0.15, 24, H - 4.8, 0.3); G.box(wall, 12, 3.4, fz - 0.15, 8, H - 3.4, 0.3);
    G.box(m.concrete, 0, 0, fz - 0.1, BW + 0.1, 0.5, 0.42);                                               // block base course
    for (let y = 0.8; y < H; y += 0.8) G.box(S('rs_joint', 0x000000, 1), 0, y, fz + 0.005, BW, 0.02, 0.02, 0, [0.82, 0.82, 0.82]);   // block coursing lines
    // roof, parapet, coping in brand colour
    G.box(m.roof, 0, H, 0, BW, 0.25, BD);
    for (const [x, z, w, d] of [[0, -hd + 0.15, BW, 0.3], [0, fz - 0.15, BW, 0.3], [-hw + 0.15, 0, 0.3, BD], [hw - 0.15, 0, 0.3, BD]]) { G.box(wall, x, H, z, w, 0.9, d); G.box(trim, x, H + 0.9, z, w + 0.1, 0.12, d + 0.1); }
    // fascia: dark band with neon edges (the text sign goes on it), wall-pack lights over each door
    G.box(m.dark, -4, 5.05, fz + 0.15, 23.5, 1.6, 0.25); G.box(m.glow, -4, 4.95, fz + 0.3, 23.5, 0.06, 0.05, 0, b.glow); G.box(m.glow, -4, 6.7, fz + 0.3, 23.5, 0.06, 0.05, 0, b.glow);
    for (const x of [-12, -4, 4, 12]) { G.box(m.dark, x, 4.85, fz + 0.2, 0.5, 0.3, 0.25); G.box(m.glow, x, 4.82, fz + 0.33, 0.4, 0.06, 0.05, 0, [2.6, 2.4, 2.0]); }
    // bay 1: pressurised paint booth behind glass doors
    G.box(booth, -12, 0.12, 0, 7.4, 0.02, BD - 1.2); G.box(booth, -12, 0, -hd + 0.4, 7.2, 4.6, 0.1); for (const x of [-15.6, -8.4]) G.box(booth, x, 0, 0, 0.1, 4.6, BD - 1);
    G.box(booth, -12, 4.6, 0, 7.4, 0.15, BD - 1); for (const z of [-7, -2, 3, 8]) for (const x of [-14.6, -9.4]) G.box(m.glow, x, 4.45, z, 0.5, 0.1, 3.6, 0, [3, 3, 3]);
    G.box(m.dark, -12, 0.13, 0, 1.2, 0.02, BD - 3);                                                            // floor exhaust grate
    G.box(steel, -12, 0, fz - 0.05, 6.1, 0.12, 0.1); G.box(steel, -12, 4.7, fz - 0.05, 6.1, 0.12, 0.12); for (const x of [-15, -12, -9]) G.box(steel, x, 0, fz - 0.05, 0.12, 4.8, 0.12);
    for (const x of [-13.5, -10.5]) G.box(glass, x, 0.12, fz - 0.05, 2.9, 4.55, 0.04);
    G.box(m.glow, -12, 4.25, fz + 0.06, 1.8, 0.3, 0.04, 0, [0.4, 2.8, 0.6]);                                   // "BOOTH IN USE" style lamp
    // bay 2: the open drive-in bay. Lift, tool chests, tyre rack, compressor, lights
    G.box(S('rs_bay', 0xb7bcc1, 0.85), -4, 0, -hd + 0.31, 6.9, H, 0.02);
    for (const x of [-7.3, -0.7]) { G.box(red, x, 0.12, -4.5, 0.45, 3.9, 0.45); G.box(steel, x, 0.12, -4.5, 0.7, 0.08, 0.7); G.box(steel, x + (x < -4 ? 0.9 : -0.9), 0.25, -4.5 + 0.9, 1.6, 0.1, 0.18, x < -4 ? 0.6 : -0.6); G.box(steel, x + (x < -4 ? 0.9 : -0.9), 0.25, -4.5 - 0.9, 1.6, 0.1, 0.18, x < -4 ? -0.6 : 0.6); }
    G.box(red, -4, 4.0, -4.5, 7.1, 0.3, 0.3);                                                                   // overhead bar of the two-post lift
    for (const [x, z] of [[-6.9, -8], [-1.1, -8]]) { G.box(paint, x, 0.13, z + 3.5, 0.12, 0.01, 7); }           // lane lines
    G.box(yel, -4, 0.13, fz - 1.3, 6, 0.01, 0.25);                                                              // stop line inside the door
    G.box(red, -6.4, 0.12, -hd + 0.75, 1.5, 1.05, 0.65); G.box(red, -6.4, 1.17, -hd + 0.7, 1.4, 0.4, 0.55); G.box(m.dark, -6.4, 0.5, -hd + 1.08, 1.3, 0.02, 0.02, 0, [0.6, 0.6, 0.6]);   // tool chest
    G.box(S('rs_bench', 0x55585c, 0.6, 0.4), -3.3, 0.12, -hd + 0.65, 2.4, 0.9, 0.7); G.box(m.wood, -3.3, 1.02, -hd + 0.65, 2.5, 0.06, 0.75);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) G.cyl(rubber, -1.6, 0.2 + j * 0.75 + i * 0.26, -hd + 0.7, 0.33, 0.24, 14);   // tyre rack
    G.box(steel, -1.6, 0.12, -hd + 0.7, 0.9, 2.4, 0.05);
    G.cyl(S('rs_comp', 0xc22a22, 0.4, 0.4), -7.4, 0.12, -hd + 2.2, 0.3, 1.5, 12); G.cyl(yel, -1.0, 2.2, -1.5, 0.22, 0.12, 12);   // compressor, hose reel
    for (const z of [-7, -1, 5]) G.box(m.glow, -4, H - 0.4, z, 0.25, 0.08, 3.6, 0, [2.8, 2.8, 2.6]);            // fluorescent tubes
    G.box(m.dark, -4, 4.8, fz - 0.35, 6.4, 0.45, 0.45);                                                         // roll-up door drum
    // bay 3: closed ribbed roll-up door
    G.box(steel, 4, 0.12, fz - 0.05, 6, 4.68, 0.08); for (let y = 0.4; y < 4.8; y += 0.32) G.box(S('rs_rib', 0x7c8086, 0.5, 0.6), 4, y, fz + 0.01, 6, 0.05, 0.04);
    G.box(glass, 4, 2.4, fz + 0.03, 4.6, 0.5, 0.02); G.box(m.dark, 4, 0.6, fz + 0.04, 0.5, 0.1, 0.04);
    // bollards at the open bays and the closed one
    for (const x of [-15.3, -8.7, BAY2[0] - 0.25, BAY2[1] + 0.25, 1.3, 6.7]) { G.cyl(yel, x, 0, fz + 0.55, 0.15, 1.1, 10); G.cyl(m.dark, x, 1.1, fz + 0.55, 0.16, 0.06, 10); }
    // customer office: storefront glass, door, counter, chairs, a lit interior
    G.box(S('rs_office', 0xd8d2c4, 0.8), 12, 0.12, -2, 7.2, 0.02, BD - 4.4); G.box(m.glow, 12, 3.15, 3, 6.5, 0.05, 6, 0, [1.8, 1.7, 1.5]);
    G.box(S('rs_counter', 0x2b2f35, 0.5, 0.2), 12, 0.12, 2.5, 4.5, 1.1, 0.7); G.box(b.col === 0xd8282a ? red : trim, 12, 1.0, 2.86, 4.5, 0.15, 0.02);
    for (let i = 0; i < 3; i++) { G.box(m.dark, 10 + i * 0.7, 0.12, 8.6, 0.55, 0.45, 0.55); G.box(m.dark, 10 + i * 0.7, 0.57, 8.85, 0.55, 0.5, 0.08); }
    G.box(steel, 12, 0, fz - 0.05, 7.1, 0.1, 0.1); G.box(steel, 12, 3.3, fz - 0.05, 7.1, 0.1, 0.12); for (const x of [8.55, 10.4, 13.6, 15.45]) G.box(steel, x, 0, fz - 0.05, 0.1, 3.4, 0.1);
    for (const [x, w] of [[9.5, 1.75], [14.5, 1.75]]) G.box(glass, x, 0.1, fz - 0.05, w, 3.2, 0.04); G.box(glass, 12, 0.1, fz - 0.05, 3.1, 2.3, 0.04); G.box(glass, 12, 2.5, fz - 0.05, 3.1, 0.75, 0.04);
    G.box(m.glow, 12, 2.85, fz + 0.12, 2.2, 0.24, 0.03, 0, b.glow);                                             // OFFICE strip
    // rooftop: HVAC units, booth exhaust stack, vent pipes
    for (const [x, z] of [[8, -5], [12, 3]]) { G.box(S('rs_hvac', 0xb9b6ae, 0.6, 0.3), x, H + 0.25, z, 2.4, 1.3, 1.6); G.cyl(m.dark, x, H + 1.55, z, 0.55, 0.06, 16); }
    G.cyl(steel, -12, H + 0.25, -5, 0.55, 3.4, 16); G.cyl(steel, -12, H + 3.65, -5, 0.7, 0.15, 16); G.box(steel, -12, H + 0.25, -2, 1.6, 0.9, 2.2);
    for (const x of [-3, 2]) G.cyl(m.dark, x, H + 0.25, -8, 0.12, 1.0, 8);
    // forecourt: painted stalls, chevrons into the open bay, dumpster, used-tyre stacks, pole sign
    for (let i = 0; i <= 4; i++) G.box(paint, 8.6 + i * 1.75, 0.11, fz + 4, 0.12, 0.01, 5.2);
    for (let k = 0; k < 3; k++) { const z = fz + 3 + k * 2.6; for (const s of [-1, 1]) G.box(m.glow, -4 + s * 0.85, 0.11, z, 2.1, 0.012, 0.28, s * 0.62, b.glow.map(v => v * 0.35)); }
    G.box(green, -14.2, 0.1, fz + 2.2, 2.2, 1.3, 1.5); G.box(S('rs_lid', 0x1c1d1f, 0.8), -14.2, 1.4, fz + 2.2, 2.3, 0.08, 1.6);
    for (const [x, n] of [[-11.6, 5], [-10.8, 3], [-11.2, 4]]) for (let j = 0; j < n; j++) G.cyl(rubber, x, 0.1 + j * 0.25, fz + 1.4 + (n === 3 ? 0.9 : n === 4 ? 1.7 : 0), 0.34, 0.24, 14);
    const px = 13.5, pz = fz + APRON - 1.5; G.cyl(steel, px, 0.1, pz, 0.22, 6.0, 12); G.box(m.concrete, px, 0, pz, 1, 0.5, 1);
    G.box(m.dark, px, 6.0, pz, 4.4, 2.6, 0.45); G.box(m.glow, px, 5.92, pz, 4.5, 0.08, 0.5, 0, b.glow); G.box(m.glow, px, 8.6, pz, 4.5, 0.08, 0.5, 0, b.glow);
    G.build(scene, true);
    // text signs (canvas): fascia + both faces of the pole sign
    const put = (mesh, x, y, z, ry) => { const q = G.tw(x, y, z); mesh.position.set(q[0], q[1], q[2]); mesh.rotation.y = P.rot + (ry || 0); scene.add(mesh); };
    put(signMesh(b, 20, 1.35, true), -4, 5.85, fz + 0.29); put(signMesh(b, 4.1, 2.3), px, 7.3, pz + 0.24); put(signMesh(b, 4.1, 2.3), px, 7.3, pz - 0.24, Math.PI);
    // roll-up door for the drive-in bay (animated during a repair)
    const door = new THREE.Mesh(new THREE.BoxGeometry(6.2, 4.7, 0.08), new THREE.MeshStandardMaterial({ color: 0x9da1a6, roughness: 0.45, metalness: 0.65 }));
    door.position.copy(new THREE.Vector3(...G.tw(-4, 2.35 + 4.7, fz - 0.25))); door.rotation.y = P.rot; door.visible = false; door.castShadow = true; scene.add(door);
    // collision: shell walls (front only beside the open bay), partitions, dumpster, pole
    const sol = (x0, x1, z0, z1) => W.addSolid({ x: P.x, z: P.z, c: Math.cos(P.rot), s: Math.sin(P.rot), x0, x1, z0, z1 });
    sol(-hw, hw, -hd, -hd + 0.3); sol(-hw, -hw + 0.3, -hd, hd); sol(hw - 0.3, hw, -hd, hd);
    sol(-hw, BAY2[0], hd - 0.3, hd); sol(BAY2[1], 8.5, hd - 0.3, hd);                                       // bay 1 + bay 3 + piers (office front stays walkable: door)
    sol(-8.15, -7.85, -hd, hd - 0.3); sol(-0.15, 0.15, -hd, hd - 0.3);
    sol(-15.3, -13.1, fz + 1.4, fz + 3.0); sol(px - 0.3, px + 0.3, pz - 0.3, pz + 0.3);
    // driving / walking surface over the slab and forecourt
    const ring = [[-hw, -hd], [hw, -hd], [hw, hd + APRON + 0.6], [-hw, hd + APRON + 0.6]].map(q => W.Buildings._.rotp(q, P.rot, P.x, P.z));
    if (W.Net) W.Net.addPad(ring, P.y + 0.12);
    W.exclude(P.x + Math.sin(P.rot) * APRON / 2, P.z + Math.cos(P.rot) * APRON / 2, P.rot, hw + 2, (BD + APRON) / 2 + 2, true); if (W.City && W.City.claim) W.City.claim(P.x, P.z, 30);
    const shop = { x: P.x, z: P.z, y: P.y, rot: P.rot, c: Math.cos(P.rot), s: Math.sin(P.rot), brand: b, door, name: b.label, region: W.regionAt ? W.regionAt(P.x, P.z) : '' };
    // a customer's damaged car waiting in the lot
    try { const q = G.tw(10.4, 0, fz + 4.2), kinds = ['sedan', 'compact', 'suv', 'pickup', 'van'], cols = [0x1d3a6b, 0x7a1d1d, 0xe9e6df, 0x2c2f33, 0x5a6b3c];
      const car = W.Car.spawn(null, q[0], q[2], P.rot + Math.PI, { kind: kinds[idx % kinds.length], col: cols[(idx * 3) % cols.length] });
      for (let k = 0; k < 3; k++) { const a = W.hash(idx, k, 9) * 6.28; W.Car.crash(car, Math.cos(a), Math.sin(a), 9 + W.hash(idx, k, 10) * 9); } car.lastCrash = 0; car.customer = true; } catch (e) { console.warn('repair car', e); }
    return shop;
  }

  RS.build = function (scene) {
    const sites = findSites(13); sites.forEach((p, i) => { try { RS.shops.push(buildShop(scene, p, i)); } catch (e) { console.warn('repair shop', e); } });
    (W.City.extraPOI = W.City.extraPOI || []).push(...RS.shops.map(s => ({ name: s.name, x: s.x, z: s.z, icon: '🔧' })));
    RS.fade = document.createElement('div'); RS.fade.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:none;z-index:30'; document.body.appendChild(RS.fade);
    RS.stats = { shops: RS.shops.length };
    console.log('repair shops', RS.shops.length, RS.shops.map(s => s.region));
  };

  // is the car parked inside the open bay of this shop?
  const inBay = (s, car) => { const dx = car.x - s.x, dz = car.z - s.z, lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c; return lx > BAY2[0] && lx < BAY2[1] && lz > -BD / 2 + 1 && lz < BD / 2 - 1 && Math.abs(car.y - s.y) < 2.5; };
  const money = (v) => '$' + Math.round(v).toLocaleString();
  RS.update = function (dt) {
    const C = W.Car, car = C && C.active, B = RS.busy;
    if (B) {   // repair sequence: door down, screen dips, fixed, door up
      B.t += dt; const s = B.shop, d = s.door, top = 2.35 + 4.7, shut = 2.35, rc = B.car;
      rc.vx = rc.vy = rc.r = 0;
      const lift = B.t < 1 ? 1 - B.t : B.t < 2.6 ? 0 : Math.min(1, (B.t - 2.6) / 1.1);
      const q = new THREE.Vector3(...[s.x + (-4) * s.c + (BD / 2 - 0.25) * s.s, s.y + shut + (top - shut) * lift, s.z - (-4) * s.s + (BD / 2 - 0.25) * s.c]); d.position.copy(q); d.visible = lift < 0.999;
      RS.fade.style.opacity = B.t < 1 ? 0 : B.t < 1.4 ? (B.t - 1) / 0.4 : B.t < 2.2 ? 1 : B.t < 2.7 ? 1 - (B.t - 2.2) / 0.5 : 0;
      if (B.t > 1.6 && !B.done) { B.done = true; W.Weapons.cash -= B.cost; C.repair(rc); W.toast('Repaired at ' + s.name + ' · -' + money(B.cost)); if (W.Pad) W.Pad.rumble(0.3, 0.3, 120); }
      if (B.t > 3.8) { d.visible = false; RS.busy = null; s.cool = true; }
      return;
    }
    for (const s of RS.shops) {
      if (!car) { s.cool = false; continue; }
      const here = inBay(s, car); if (!here) { s.cool = false; if (Math.hypot(car.x - s.x, car.z - s.z) < 40 && !s.told) { const cost = C.repairCost(car); if (cost > 0) { s.told = true; W.toast(s.name + ' · drive into the open bay · ' + money(cost)); } } else if (Math.hypot(car.x - s.x, car.z - s.z) > 80) s.told = false; continue; }
      if (s.cool || Math.abs(car.vx) > 1.2) continue;
      const cost = C.repairCost(car); s.cool = true;
      if (cost <= 0) { W.toast('Nothing to fix on this car'); continue; }
      if (W.Weapons.cash < cost) { W.toast('Repair costs ' + money(cost) + ' · you have ' + money(W.Weapons.cash)); continue; }
      RS.busy = { shop: s, t: 0, cost, car };
    }
  };
})();
