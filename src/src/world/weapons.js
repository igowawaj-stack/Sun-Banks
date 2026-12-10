// =====================================================================
// Weapons: 15 guns. Buy them at the gun stores (Ammo Nation), then:
//  1-9 / 0 / mouse wheel (on foot, not flying) pick a gun, left click
//  fire (hold for automatics), right click aim down sights, R reload,
//  G holster. Hitscan with tracers, muzzle flash, recoil, impact sparks
//  and dust; animals react (and drop) when hit.
// =====================================================================
(function () {
  const W = window.W, WP = (W.Weapons = { owned: [], cur: -1, ammo: {} });
  // cash is saved on this computer and survives reloads; every change refreshes the HUD
  { const K = 'neonbay.cash.v1'; let c = 25000; try { const v = localStorage.getItem(K); if (v !== null && !isNaN(+v)) c = +v; } catch (e) {}
    Object.defineProperty(WP, 'cash', { enumerable: true, get() { return c; }, set(v) { c = Math.max(0, Math.round(+v || 0)); try { localStorage.setItem(K, String(c)); } catch (e) {} if (WP.hudUpdate) WP.hudUpdate(); } }); }
  // name, class, damage, rounds/min, mag, spread (rad), auto, price, model {len, barrel, stock, mag, scope, col}
  WP.LIST = [
    { id: 'pistol', name: 'Service Pistol', cls: 'Pistol', dmg: 26, rpm: 300, mag: 12, spread: 0.012, auto: false, price: 400, m: { len: 0.2, barrel: 0.04, grip: 1, col: 0x1b1c1f } },
    { id: 'combat', name: 'Combat Pistol', cls: 'Pistol', dmg: 28, rpm: 360, mag: 16, spread: 0.011, auto: false, price: 900, m: { len: 0.22, barrel: 0.05, grip: 1, col: 0x2c2f33 } },
    { id: 'revolver', name: 'Heavy Revolver', cls: 'Pistol', dmg: 70, rpm: 90, mag: 6, spread: 0.008, auto: false, price: 1800, m: { len: 0.3, barrel: 0.14, grip: 1, drum: 1, col: 0x9a9da2 } },
    { id: 'hand', name: '.50 Hand Cannon', cls: 'Pistol', dmg: 58, rpm: 140, mag: 7, spread: 0.014, auto: false, price: 2600, m: { len: 0.29, barrel: 0.06, grip: 1, col: 0xb8a77a } },
    { id: 'micro', name: 'Micro SMG', cls: 'SMG', dmg: 16, rpm: 1000, mag: 30, spread: 0.035, auto: true, price: 3200, m: { len: 0.28, barrel: 0.04, grip: 1, mag: 0.18, col: 0x1e1f22 } },
    { id: 'smg', name: 'SMG', cls: 'SMG', dmg: 20, rpm: 850, mag: 30, spread: 0.025, auto: true, price: 4800, m: { len: 0.5, barrel: 0.08, stock: 0.16, mag: 0.2, col: 0x26282c } },
    { id: 'ar', name: 'Assault Rifle', cls: 'Rifle', dmg: 30, rpm: 620, mag: 30, spread: 0.016, auto: true, price: 8500, m: { len: 0.82, barrel: 0.18, stock: 0.24, mag: 0.22, curved: 1, wood: 1, col: 0x2b2a27 } },
    { id: 'carbine', name: 'Carbine Rifle', cls: 'Rifle', dmg: 30, rpm: 700, mag: 30, spread: 0.013, auto: true, price: 11000, m: { len: 0.8, barrel: 0.16, stock: 0.24, mag: 0.2, rail: 1, col: 0x1c1d20 } },
    { id: 'bullpup', name: 'Bullpup Rifle', cls: 'Rifle', dmg: 29, rpm: 720, mag: 30, spread: 0.014, auto: true, price: 12500, m: { len: 0.66, barrel: 0.08, mag: 0.2, bull: 1, col: 0x4d5a3f } },
    { id: 'lmg', name: 'Combat MG', cls: 'Machine Gun', dmg: 32, rpm: 750, mag: 100, spread: 0.03, auto: true, price: 18000, m: { len: 1.0, barrel: 0.26, stock: 0.26, box: 1, col: 0x2a2c26 } },
    { id: 'pump', name: 'Pump Shotgun', cls: 'Shotgun', dmg: 11, pellets: 8, rpm: 70, mag: 8, spread: 0.07, auto: false, price: 3500, m: { len: 0.95, barrel: 0.4, stock: 0.26, pump: 1, wood: 1, col: 0x232323 } },
    { id: 'auto', name: 'Assault Shotgun', cls: 'Shotgun', dmg: 10, pellets: 8, rpm: 280, mag: 12, spread: 0.08, auto: true, price: 9500, m: { len: 0.85, barrel: 0.2, stock: 0.22, drum: 1, mag: 0.1, col: 0x1d1d1d } },
    { id: 'marksman', name: 'Marksman Rifle', cls: 'Sniper', dmg: 75, rpm: 140, mag: 10, spread: 0.004, auto: false, price: 15000, m: { len: 1.0, barrel: 0.3, stock: 0.26, mag: 0.14, scope: 1, col: 0x3d3a33 } },
    { id: 'sniper', name: 'Heavy Sniper', cls: 'Sniper', dmg: 200, rpm: 45, mag: 5, spread: 0.002, auto: false, price: 32000, m: { len: 1.3, barrel: 0.5, stock: 0.3, mag: 0.1, scope: 1, bipod: 1, col: 0x232524 } },
    { id: 'minigun', name: 'Minigun', cls: 'Heavy', dmg: 24, rpm: 2400, mag: 500, spread: 0.04, auto: true, price: 60000, m: { len: 1.0, barrel: 0.5, spin: 1, box: 1, col: 0x3b3d40 } }
  ];
  const byId = (id) => WP.LIST.find(g => g.id === id);

  // ---------------- models ----------------
  const matCache = {}; const MAT = (col, r, m) => matCache[col + '_' + r] || (matCache[col + '_' + r] = new THREE.MeshStandardMaterial({ color: col, roughness: r, metalness: m === undefined ? 0.6 : m }));
  function box(g, mat, w, h, d, x, y, z, rx) { const m = new THREE.Mesh(new THREE.BoxGeometry(Math.max(w, 0.001), Math.max(h, 0.001), Math.max(d, 0.001)), mat); m.position.set(x, y, z); if (rx) m.rotation.x = rx; g.add(m); return m; }
  function cyl(g, mat, r, len, x, y, z, seg) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg || 10), mat); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); g.add(m); return m; }
  // gun points down -z, origin at the grip. Parts are side-profile silhouettes extruded with bevelled
  // edges (real gun outlines: slides, trigger guards, angled grips, stocks, curved mags), plus turned
  // barrels, muzzle devices, rails, sights and optics with glass.
  const POLY = () => MAT(0x17181a, 0.62, 0.15), STEEL = () => MAT(0x2a2c30, 0.32, 0.9), BLUED = () => MAT(0x15171b, 0.28, 0.85), WOOD = () => MAT(0x6a3f1f, 0.5, 0), CHROME = () => MAT(0xb9bcc0, 0.18, 1);
  const GLASS = () => matCache.glass || (matCache.glass = new THREE.MeshStandardMaterial({ color: 0x0d2433, roughness: 0.05, metalness: 0.9, emissive: 0x05121a }));
  // pts: [[len (+ = forward), y], ...] side outline in metres; w: thickness
  function prof(g, mat, pts, w, x, bev) {
    const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]); sh.closePath();
    const b = bev === undefined ? Math.min(0.006, w * 0.18) : bev, geo = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.001, w - b * 2), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 6 });
    geo.translate(0, 0, -(w - b * 2) / 2); geo.rotateY(Math.PI / 2); const m = new THREE.Mesh(geo, mat); m.position.x = x || 0; g.add(m); return m;
  }
  function tube(g, mat, r0, r1, z0, z1, y, seg, x) { const L = Math.abs(z1 - z0), m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, L, seg || 16), mat); m.rotation.x = -Math.PI / 2; m.position.set(x || 0, y, -(z0 + z1) / 2); g.add(m); return m; }
  function rail(g, z0, z1, y) { box(g, BLUED(), 0.022, 0.008, z1 - z0, 0, y, -(z0 + z1) / 2); for (let z = z0 + 0.005; z < z1; z += 0.01) box(g, BLUED(), 0.024, 0.005, 0.005, 0, y + 0.006, -z); }
  function serr(g, mat, z0, z1, y0, h, w) { for (let z = z0; z < z1; z += 0.006) box(g, mat, w + 0.002, h, 0.0025, 0, y0, -z); }
  function scope(g, z0, len, y, big) { const r = big ? 0.026 : 0.019; tube(g, BLUED(), r, r, z0, z0 + len, y, 20); tube(g, BLUED(), r * 1.5, r, z0 + len, z0 + len + 0.05, y, 20); tube(g, BLUED(), r, r * 1.35, z0 - 0.05, z0, y, 20);
    tube(g, GLASS(), r * 1.4, r * 1.4, z0 + len + 0.049, z0 + len + 0.051, y, 20); tube(g, GLASS(), r * 1.25, r * 1.25, z0 - 0.051, z0 - 0.049, y, 20); box(g, BLUED(), 0.024, 0.024, 0.03, 0, y + r, -(z0 + len / 2)); box(g, BLUED(), 0.03, 0.02, 0.02, 0.025, y, -(z0 + len / 2));
    for (const z of [z0 + len * 0.2, z0 + len * 0.8]) box(g, BLUED(), 0.022, y - 0.09, 0.016, 0, 0.09, -z); }
  function redDot(g, z, y) { box(g, BLUED(), 0.03, 0.012, 0.05, 0, y, -z); tube(g, BLUED(), 0.017, 0.017, z - 0.03, z + 0.02, y + 0.03, 16); tube(g, GLASS(), 0.015, 0.015, z + 0.019, z + 0.021, y + 0.03, 16); }
  const grip = (g, mat, z, y, ang, len, w) => prof(g, mat, [[z + 0.012, y], [z - 0.024, y], [z - 0.03 - Math.sin(ang) * len, y - len], [z + 0.008 - Math.sin(ang) * len, y - len - 0.004], [z + 0.02 - Math.sin(ang) * len * 0.5, y - len * 0.5]], w || 0.03);
  const guard = (g, z, y) => { prof(g, POLY(), [[z, y], [z + 0.055, y], [z + 0.055, y - 0.045], [z + 0.045, y - 0.05], [z + 0.002, y - 0.05], [z + 0.002, y - 0.004]], 0.014, 0, 0.002); box(g, STEEL(), 0.006, 0.026, 0.008, 0, y - 0.03, -(z + 0.028)); };
  WP.model = function (def) {
    const g = new THREE.Group(), o = def.m, id = def.id, body = MAT(o.col, 0.45, 0.6), L = o.len;
    let muzzle = -L;
    if (def.cls === 'Pistol' && id !== 'revolver') {
      const sl = o.col === 0xb8a77a ? MAT(0xa8946a, 0.3, 0.9) : id === 'combat' ? STEEL() : BLUED(), big = id === 'hand' ? 1.25 : 1, len = 0.19 * big + (id === 'combat' ? 0.01 : 0);
      prof(g, sl, [[0.035, 0.05], [len - 0.03, 0.05], [len - 0.012, 0.042 * big], [len, 0.028], [len, 0.018], [0.03, 0.018]].map(p => [p[0] - 0.045, p[1] + 0.01]), 0.03 * big);
      serr(g, sl, -0.008, 0.02, 0.032, 0.03, 0.03 * big); box(g, MAT(0x0a0a0a, 0.5), 0.012, 0.01, 0.03, 0.0151 * big, 0.05, -0.04);   // ejection port
      prof(g, POLY(), [[-0.02, 0.028], [len - 0.06, 0.028], [len - 0.06, 0.01], [-0.03, 0.005]].map(p => [p[0] - 0.01, p[1]]), 0.028 * big);
      rail(g, len - 0.12, len - 0.07, 0.003); guard(g, 0.0, 0.006); grip(g, POLY(), -0.005, 0.01, 0.28, 0.105 * big, 0.031 * big);
      for (let y = -0.02; y > -0.09; y -= 0.008) box(g, POLY(), 0.034 * big, 0.003, 0.03, 0, y, 0.02 + (y + 0.02) * -0.28);
      tube(g, BLUED(), 0.0075, 0.0075, len - 0.05, len - 0.042, 0.033, 12); box(g, BLUED(), 0.012, 0.01, 0.006, 0, 0.068 * (big > 1 ? 1.05 : 1), -(len - 0.055)); box(g, BLUED(), 0.022, 0.01, 0.006, 0, 0.068, 0.0);
      box(g, sl, 0.01, 0.012, 0.012, 0, 0.065, 0.012);   // hammer
      muzzle = -(len - 0.04);
    } else if (id === 'revolver') {
      const st = CHROME(); tube(g, st, 0.011, 0.011, 0.04, 0.24, 0.05, 16); prof(g, st, [[0.04, 0.072], [0.24, 0.072], [0.24, 0.058], [0.04, 0.058]], 0.012);   // barrel + rib
      const cy = tube(g, st, 0.026, 0.026, -0.005, 0.045, 0.045, 6); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; tube(g, MAT(0x0a0a0a, 0.4), 0.006, 0.006, -0.006, 0.046, 0.045 + Math.sin(a) * 0.016, 10, Math.cos(a) * 0.016); }
      prof(g, st, [[-0.05, 0.07], [0.0, 0.07], [0.0, 0.02], [-0.03, 0.0], [-0.05, 0.02]], 0.026); guard(g, -0.01, 0.0); grip(g, WOOD(), -0.035, 0.03, 0.45, 0.11, 0.034);
      box(g, st, 0.008, 0.02, 0.014, 0, 0.07, 0.05); box(g, st, 0.004, 0.012, 0.006, 0, 0.075, -0.235); muzzle = -0.245;
    } else if (id === 'minigun') {
      const sp = new THREE.Group(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; tube(sp, BLUED(), 0.011, 0.011, 0, 0.75, Math.sin(a) * 0.04, 12, Math.cos(a) * 0.04); } for (const z of [0.05, 0.4, 0.7]) tube(sp, STEEL(), 0.058, 0.058, z, z + 0.025, 0, 20);
      sp.position.set(0, 0.06, -0.25); g.add(sp); g.userData.spin = sp; tube(g, body, 0.075, 0.075, -0.15, 0.25, 0.06, 20); box(g, MAT(0x3c4232, 0.7, 0.1), 0.16, 0.2, 0.22, 0.13, -0.06, -0.05);
      prof(g, BLUED(), [[-0.2, 0.2], [0.0, 0.2], [0.0, 0.17], [-0.2, 0.17]], 0.02); grip(g, POLY(), -0.12, 0.06, 0.15, 0.1, 0.03); muzzle = -1.0;
    } else {
      // long guns: receiver, lower + grip, stock, handguard, barrel, magazine by type
      const rx = id === 'bullpup' ? 0.12 : 0, wood = o.wood ? WOOD() : null, pol = id === 'bullpup' ? MAT(0x4d5a3f, 0.7, 0.05) : POLY();
      const rL = id === 'lmg' ? 0.3 : id === 'sniper' || id === 'marksman' ? 0.24 : id === 'smg' || id === 'micro' ? 0.17 : 0.2;
      prof(g, id === 'bullpup' ? pol : body, [[-0.06 + rx * -1, 0.085], [rL - 0.06 - rx, 0.085], [rL - 0.05 - rx, 0.075], [rL - 0.05 - rx, 0.035], [-0.07 - rx, 0.035], [-0.07 - rx, 0.075]], 0.044);
      prof(g, pol, [[-0.04 - rx, 0.036], [rL - 0.09 - rx, 0.036], [rL - 0.1 - rx, 0.005], [-0.035 - rx, 0.0]], 0.038);
      box(g, MAT(0x0a0a0a, 0.5), 0.01, 0.018, 0.05, 0.0225, 0.06, -(0.04 - rx));   // ejection port
      if (!o.scope && id !== 'micro') rail(g, -0.04 - rx, rL - 0.06 - rx, 0.085);
      const gz = id === 'bullpup' ? 0.06 : 0; guard(g, gz - 0.005, 0.003); grip(g, wood || POLY(), gz - 0.02, 0.005, id === 'pump' || id === 'auto' ? 0.45 : 0.3, 0.1, 0.032);
      // stock
      const sx0 = -0.07 - rx;
      if (id === 'bullpup') prof(g, pol, [[-0.07, 0.085], [-0.3, 0.085], [-0.32, 0.06], [-0.32, -0.06], [-0.27, -0.06], [-0.2, 0.0], [-0.07, 0.0]], 0.05);
      else if (id === 'micro') prof(g, BLUED(), [[sx0, 0.06], [sx0 - 0.12, 0.06], [sx0 - 0.12, 0.0], [sx0 - 0.11, 0.0], [sx0 - 0.11, 0.05], [sx0, 0.05]], 0.012);
      else if (wood) prof(g, wood, [[sx0, 0.075], [sx0 - (o.stock || 0.24), 0.06], [sx0 - (o.stock || 0.24) - 0.02, 0.06], [sx0 - (o.stock || 0.24) - 0.02, -0.07], [sx0 - (o.stock || 0.24), -0.075], [sx0 - 0.05, 0.0], [sx0, 0.02]], 0.04);
      else if (o.stock) { tube(g, BLUED(), 0.013, 0.013, sx0 - (o.stock || 0.2) * 0.8, sx0, 0.055, 12); prof(g, pol, [[sx0 - (o.stock || 0.2) * 0.35, 0.085], [sx0 - (o.stock || 0.2), 0.08], [sx0 - (o.stock || 0.2) - 0.015, 0.08], [sx0 - (o.stock || 0.2) - 0.015, -0.055], [sx0 - (o.stock || 0.2), -0.06], [sx0 - (o.stock || 0.2) * 0.35, 0.03]], 0.042); box(g, MAT(0x0a0a0a, 0.8, 0), 0.044, 0.14, 0.012, 0, -0.055, -(sx0 - (o.stock || 0.2) - 0.02)); }
      // handguard + barrel
      const hz0 = rL - 0.05 - rx, hLen = id === 'lmg' ? 0.32 : id === 'sniper' ? 0.36 : id === 'marksman' ? 0.32 : id === 'pump' ? 0.0 : id === 'auto' ? 0.2 : id === 'smg' ? 0.12 : id === 'micro' ? 0.05 : 0.26;
      if (hLen) { if (wood && id === 'ar') prof(g, wood, [[hz0, 0.075], [hz0 + hLen, 0.07], [hz0 + hLen, 0.035], [hz0, 0.03]], 0.05); else { tube(g, pol, 0.026, 0.026, hz0, hz0 + hLen, 0.058, 8); if (o.rail || id === 'lmg' || id === 'marksman') { rail(g, hz0, hz0 + hLen, 0.084); for (let z = hz0 + 0.03; z < hz0 + hLen - 0.02; z += 0.04) box(g, MAT(0x050505, 0.8), 0.054, 0.006, 0.018, 0, 0.055, -z); } } }
      const bL = (o.barrel || 0.15) + (id === 'pump' ? 0.25 : 0.04), b0 = hz0 + hLen, rad = id === 'sniper' ? 0.012 : id === 'pump' || id === 'auto' ? 0.013 : 0.009;
      tube(g, BLUED(), rad * 1.2, rad * 0.9, b0 - 0.02, b0 + bL, 0.058, 16);
      if (id === 'ar') { tube(g, STEEL(), 0.006, 0.006, hz0, b0 + 0.06, 0.082, 10); prof(g, BLUED(), [[b0 + 0.05, 0.06], [b0 + 0.07, 0.06], [b0 + 0.065, 0.1], [b0 + 0.06, 0.1]], 0.008); }
      if (id === 'carbine' || id === 'lmg') { prof(g, BLUED(), [[b0 - 0.01, 0.07], [b0 + 0.02, 0.07], [b0 + 0.01, 0.12], [b0 + 0.0, 0.12]], 0.012); }
      // muzzle device: flash hider / brake / shotgun bead
      if (id === 'sniper' || id === 'marksman') { tube(g, BLUED(), 0.018, 0.018, b0 + bL, b0 + bL + 0.06, 0.058, 8); for (const z of [0.015, 0.035]) box(g, MAT(0x050505, 0.6), 0.04, 0.012, 0.008, 0, 0.052, -(b0 + bL + z)); }
      else if (!o.pump && id !== 'auto') { tube(g, BLUED(), 0.013, 0.013, b0 + bL, b0 + bL + 0.045, 0.058, 6); }
      muzzle = -(b0 + bL + 0.05);
      // magazines
      const mz = id === 'bullpup' ? -0.15 : 0.065 - rx;
      if (id === 'ar') { const c = []; for (let i = 0; i <= 8; i++) { const t = i / 8, a = t * 0.55; c.push([mz + 0.035 + Math.sin(a) * 0.18 * t, 0.035 - t * 0.2]); } const back = c.map(p => [p[0] - 0.045, p[1]]).reverse(); prof(g, MAT(0x8a5a2a, 0.55, 0.1), c.concat(back), 0.026); }
      else if (o.mag && !o.box && !o.drum) { const mh = o.mag, cur = o.curved ? 0.05 : 0.012; prof(g, BLUED(), [[mz, 0.036], [mz + 0.04, 0.036], [mz + 0.04 + cur, 0.036 - mh], [mz + cur - 0.005, 0.036 - mh - 0.008]], 0.024); box(g, BLUED(), 0.028, 0.01, 0.05, 0, 0.036 - mh - 0.01, -(mz + 0.02 + cur)); }
      if (o.drum) { tube(g, BLUED(), 0.06, 0.06, mz - 0.01, mz + 0.05, -0.03, 24); }
      if (o.box) { prof(g, MAT(0x3c4232, 0.7, 0.1), [[0.01, 0.03], [0.13, 0.03], [0.12, -0.1], [0.0, -0.1]], 0.09, 0.02); box(g, BLUED(), 0.02, 0.01, 0.05, 0.03, 0.04, -0.06); prof(g, BLUED(), [[0.1, 0.1], [0.24, 0.1], [0.24, 0.12], [0.1, 0.12]], 0.012); }
      // shotguns: tube magazine + pump with grooves
      if (o.pump) { tube(g, BLUED(), 0.011, 0.011, hz0, b0 + bL - 0.05, 0.03, 14); const pz = hz0 + 0.06; prof(g, wood || POLY(), [[pz, 0.05], [pz + 0.17, 0.05], [pz + 0.17, 0.012], [pz, 0.012]], 0.05); for (let z = pz + 0.02; z < pz + 0.16; z += 0.018) box(g, MAT(0x2a1a0e, 0.7), 0.052, 0.006, 0.004, 0, 0.03, -z); box(g, CHROME(), 0.006, 0.006, 0.006, 0, 0.075, -(b0 + bL - 0.01)); }
      if (id === 'auto') tube(g, BLUED(), 0.011, 0.011, hz0, b0 + bL * 0.8, 0.03, 14);
      // optics / sights
      if (o.scope) scope(g, id === 'sniper' ? -0.02 : 0.0, id === 'sniper' ? 0.24 : 0.18, 0.13, id === 'sniper');
      else if (id === 'carbine' || id === 'bullpup' || id === 'smg') redDot(g, id === 'bullpup' ? -0.02 : 0.05, 0.095);
      else if (id === 'lmg') prof(g, BLUED(), [[0.02, 0.085], [0.2, 0.085], [0.18, 0.13], [0.04, 0.13]], 0.012);
      // bolt handle on bolt guns, bipods
      if (id === 'sniper') { tube(g, STEEL(), 0.005, 0.005, 0.0, 0.05, 0.075, 8, 0.04).rotation.set(0, Math.PI / 2, 0); const k = new THREE.Mesh(new THREE.SphereGeometry(0.011, 12, 8), STEEL()); k.position.set(0.065, 0.075, -0.0); g.add(k); }
      if (o.bipod || id === 'lmg') for (const s of [-1, 1]) { const leg = tube(g, BLUED(), 0.006, 0.005, 0, 0.2, 0, 8); leg.rotation.set(0.25, 0, s * 0.35); leg.position.set(s * 0.03, -0.04, -(b0 - 0.05)); }
    }
    g.userData.muzzle = new THREE.Vector3(0, 0.06, muzzle);
    g.traverse(m => { if (m.isMesh) { m.castShadow = false; } });
    return g;
  };

  // ---------------- view model, effects ----------------
  let cam, scene, hold, gunMesh = null, flash, flashT = 0, recoil = 0, coolT = 0, reloadT = 0, aim = 0, firing = false, spinV = 0;
  const tracers = [], sparks = [];
  WP.build = function (sc) {
    scene = sc; cam = W.camera; if (!cam.parent) scene.add(cam);
    hold = new THREE.Group(); cam.add(hold);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, map: radial() }));
    flash = fl; hold.add(fl); const pl = new THREE.PointLight(0xffb34d, 0, 8); fl.add(pl); flash.userData.light = pl;
    WP.hud = document.createElement('div'); WP.hud.id = 'weaponhud'; document.getElementById('hud').appendChild(WP.hud);
    addEventListener('mousedown', (e) => { if (W.state !== 'play') return; if (e.button === 0 && (W.Input.locked || e.fromPad)) { firing = true; } if (e.button === 2) aim = 1; });
    addEventListener('mouseup', (e) => { if (e.button === 0) firing = false; if (e.button === 2) aim = 0; });
    addEventListener('contextmenu', (e) => { if (W.state === 'play') e.preventDefault(); });
    addEventListener('keydown', (e) => { if (W.state !== 'play' || W.Car && W.Car.active) return; const n = e.code.startsWith('Digit') ? +e.code.slice(5) : -1; if (n >= 0) { WP.select(n === 0 ? 9 : n - 1); }
      if (e.code === 'KeyR') reload(); if (e.code === 'KeyG') WP.select(-1); });
    addEventListener('wheel', (e) => { if (W.state !== 'play' || W.Player.fly || !WP.owned.length || W.Car && W.Car.active) return; const i = WP.owned.indexOf(WP.curId), n = (i + (e.deltaY > 0 ? 1 : -1) + WP.owned.length) % WP.owned.length; WP.selectId(WP.owned[n]); });
    hudUpdate();
  };
  function radial() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(0.3, 'rgba(255,200,120,0.8)'); gr.addColorStop(1, 'rgba(255,120,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
  WP.give = function (id) { if (!WP.owned.includes(id)) WP.owned.push(id); const d = byId(id); WP.ammo[id] = WP.ammo[id] || { mag: d.mag, res: d.mag * 6 }; WP.selectId(id); };
  WP.select = function (i) { if (i < 0) { WP.curId = null; setGun(null); return; } const id = WP.owned[i]; if (id) WP.selectId(id); };
  WP.selectId = function (id) { WP.curId = id; setGun(byId(id)); };
  function setGun(d) {
    if (gunMesh) { hold.remove(gunMesh); gunMesh = null; } WP.def = d; reloadT = 0;
    if (d) { gunMesh = WP.model(d); gunMesh.scale.setScalar(0.62); hold.add(gunMesh); flash.position.copy(gunMesh.userData.muzzle).multiplyScalar(0.62); flash.position.z -= 0.05; W.toast(d.name + ' · ' + d.cls); }
    hudUpdate();
  }
  function reload() { const d = WP.def; if (!d) return; const a = WP.ammo[d.id]; if (a.mag >= d.mag || a.res <= 0 || reloadT > 0) return; reloadT = d.cls === 'Heavy' ? 3 : d.cls === 'Shotgun' ? 2.2 : d.cls === 'Pistol' ? 1.2 : 1.8; }
  function hudUpdate() {
    if (!WP.hud) return; const d = WP.def, a = d && WP.ammo[d.id];
    WP.hud.innerHTML = `<div class="cash">$${WP.cash.toLocaleString()}</div>` + (d ? `<div class="gun">${d.name}</div><div class="ammo">${reloadT > 0 ? 'RELOADING' : a.mag + ' <span>/ ' + a.res + '</span>'}</div>` : (WP.owned.length ? '<div class="gun dim">Holstered · 1-9 to draw</div>' : ''));
  }
  WP.hudUpdate = hudUpdate;

  // ---------------- shooting ----------------
  const ray = new THREE.Vector3(), org = new THREE.Vector3(), tmp = new THREE.Vector3();
  function sound(d) {
    try { const ctx = WP.ac || (WP.ac = new (window.AudioContext || window.webkitAudioContext)()), t = ctx.currentTime, n = ctx.sampleRate * 0.25, buf = ctx.createBuffer(1, n, ctx.sampleRate), ch = buf.getChannelData(0), heavy = d.dmg > 50 || d.pellets;
      for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, heavy ? 2 : 4);
      const s = ctx.createBufferSource(); s.buffer = buf; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = heavy ? 1600 : d.cls === 'Pistol' ? 3200 : 2400; const g = ctx.createGain(); g.gain.value = 0.35 * ((W.Settings.data.master || 0.8));
      s.connect(f); f.connect(g); g.connect(ctx.destination); s.start(t); } catch (e) {}
  }
  function trace(o, dir, range) {
    // march along the ray: terrain / roads, building footprints, animals
    let best = range, hitA = null;
    for (const a of (W.Wildlife && W.Wildlife.animals) || []) { tmp.set(a.x - o.x, a.y + 0.3 - o.y, a.z - o.z); const t = tmp.dot(dir); if (t < 0 || t > best) continue; const d2 = tmp.lengthSq() - t * t, r = a.kind === 'deer' || a.kind === 'buck' ? 0.7 : 0.35; if (d2 < r * r) { best = t; hitA = a; } }
    let hit = null;
    for (let t = 0.5; t < best; t += t < 30 ? 0.5 : 1.5) { const x = o.x + dir.x * t, y = o.y + dir.y * t, z = o.z + dir.z * t;
      if (y < W.groundAt(x, z, y) + 0.02) { hit = { t, kind: 'ground' }; break; }
      if (W.solidIx) { let inS = false; for (const s of W.solidIx.at(x, z)) { if (s.dead || s.y1 !== undefined && (y > s.y1 || y < s.y0)) continue; const b = s._p, dx = x - s.x, dz = z - s.z, lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c; if (lx > b[0] && lx < b[1] && lz > b[2] && lz < b[3]) { inS = true; break; } } if (inS) { hit = { t, kind: 'wall' }; break; } } }
    if (hitA && (!hit || hitA && best < hit.t)) return { t: best, kind: 'animal', a: hitA };
    return hit || { t: range, kind: 'air' };
  }
  function shoot(d) {
    const a = WP.ammo[d.id]; if (a.mag <= 0) { reload(); return; } a.mag--; coolT = 60 / d.rpm; recoil = Math.min(1, recoil + (d.dmg > 50 ? 0.9 : d.pellets ? 0.8 : 0.35)); flashT = 0.05; sound(d);
    cam.getWorldPosition(org); gunMesh.localToWorld(tmp.copy(gunMesh.userData.muzzle)); const muzzle = tmp.clone();
    for (let k = 0; k < (d.pellets || 1); k++) {
      ray.set(0, 0, -1).applyQuaternion(cam.quaternion); const sp = d.spread * (aim ? 0.4 : 1) * (1 + recoil * 0.6); ray.x += (Math.random() - 0.5) * sp * 2; ray.y += (Math.random() - 0.5) * sp * 2; ray.z += (Math.random() - 0.5) * sp * 2; ray.normalize();
      const h = trace(org, ray, d.cls === 'Sniper' ? 1500 : 600), end = org.clone().addScaledVector(ray, h.t);
      tracer(muzzle, end); if (h.kind !== 'air') spark(end, h.kind);
      if (h.kind === 'animal') { const an = h.a; an.hp = (an.hp === undefined ? 60 : an.hp) - d.dmg; an.st = 'flee'; an.t = 0; an.fleeT = 8; if (an.hp <= 0) { an.dead = true; } }
    }
    // scare wildlife nearby
    for (const an of (W.Wildlife && W.Wildlife.animals) || []) if (Math.hypot(an.x - org.x, an.z - org.z) < 80) { if (an.st === 'peck' || an.st === 'walk' && an.kind === 'pigeon') { an.st = 'takeoff'; an.t = 0; an.v = 4; an.alt = an.y + 18; } else if (!['fly', 'soar', 'takeoff', 'land', 'swim'].includes(an.st)) { an.st = 'flee'; an.t = 0; an.fleeT = 6; } }
    hudUpdate();
  }
  const trMat = new THREE.LineBasicMaterial({ color: 0xffe3a0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  function tracer(a, b) { const g = new THREE.BufferGeometry().setFromPoints([a.clone(), b.clone()]), l = new THREE.Line(g, trMat.clone()); scene.add(l); tracers.push({ l, t: 0.07 }); }
  const spMat = new THREE.PointsMaterial({ size: 0.12, color: 0xffc070, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), duMat = new THREE.PointsMaterial({ size: 0.25, color: 0x9a8f80, transparent: true, depthWrite: false });
  function spark(p, kind) { const n = 10, pos = new Float32Array(n * 3), vel = []; for (let i = 0; i < n; i++) { pos.set([p.x, p.y, p.z], i * 3); vel.push([(Math.random() - 0.5) * 5, Math.random() * 4, (Math.random() - 0.5) * 5]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const pts = new THREE.Points(g, (kind === 'ground' ? duMat : kind === 'animal' ? new THREE.PointsMaterial({ size: 0.1, color: 0x7a1010 }) : spMat).clone()); scene.add(pts); sparks.push({ pts, vel, t: 0.45 }); }

  WP.update = function (dt) {
    if (!hold) return;
    for (let i = tracers.length - 1; i >= 0; i--) { const tr = tracers[i]; tr.t -= dt; tr.l.material.opacity = Math.max(0, tr.t / 0.07); if (tr.t <= 0) { scene.remove(tr.l); tr.l.geometry.dispose(); tracers.splice(i, 1); } }
    for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i], P = s.pts.geometry.attributes.position; s.t -= dt; for (let k = 0; k < s.vel.length; k++) { s.vel[k][1] -= 12 * dt; P.setXYZ(k, P.getX(k) + s.vel[k][0] * dt, P.getY(k) + s.vel[k][1] * dt, P.getZ(k) + s.vel[k][2] * dt); } P.needsUpdate = true; s.pts.material.opacity = s.t / 0.45; if (s.t <= 0) { scene.remove(s.pts); sparks.splice(i, 1); } }
    // dead animals lie down and fade
    if (W.Wildlife) for (const a of W.Wildlife.animals) if (a.dead) { a.v = 0; a.st = 'dead'; a.anim = [0, 0, 0, 0.6]; a.bank = W.damp(a.bank || 0, 1.5, 6, dt); a.y = W.damp(a.y, W.groundAt(a.x, a.z) + 0.1, 4, dt); }
    const d = WP.def, show = W.state === 'play' && d && !(W.Car && W.Car.active); hold.visible = !!show; if (!show) { firing = false; return; }
    coolT -= dt; recoil = Math.max(0, recoil - dt * 4); aim = aim ? 1 : 0; flashT -= dt;
    if (reloadT > 0) { reloadT -= dt; if (reloadT <= 0) { const a = WP.ammo[d.id], need = d.mag - a.mag, take = Math.min(need, a.res); a.mag += take; a.res -= take; hudUpdate(); } }
    if (d.m.spin) { spinV = W.damp(spinV, firing ? 40 : 0, 5, dt); gunMesh.userData.spin.rotation.z += spinV * dt; }
    if (firing && coolT <= 0 && reloadT <= 0 && (!d.m.spin || spinV > 25)) { shoot(d); if (!d.auto) firing = false; }
    // pose: hip -> aim down sights, recoil kick, walk sway
    const bob = W.Player.bob || 0, sway = Math.hypot(W.Player.vel.x, W.Player.vel.z) > 0.5 ? 1 : 0, A = WP.aimT = W.damp(WP.aimT || 0, aim, 12, dt);
    hold.position.set(W.lerp(0.17, 0, A) + Math.sin(bob * 0.5) * 0.008 * sway, W.lerp(-0.17, -0.07, A) - Math.abs(Math.cos(bob * 0.5)) * 0.008 * sway - (reloadT > 0 ? 0.12 : 0), W.lerp(-0.4, -0.3, A) + recoil * 0.06);
    hold.rotation.set(recoil * 0.12 + (reloadT > 0 ? -0.5 : 0), 0, 0);
    cam.fov = W.lerp(W.Settings.q.fov, W.Settings.q.fov * (d.m.scope ? 0.35 : 0.75), A); cam.updateProjectionMatrix();
    if (d.m.scope) hold.visible = A < 0.85; document.body.classList.toggle('scoped', !!d.m.scope && A > 0.85);
    flash.material.opacity = flashT > 0 ? 1 : 0; flash.rotation.z = Math.random() * 6; flash.userData.light.intensity = flashT > 0 ? 3 : 0;
    if (recoil > 0.3 && firing) W.Player.pitch = Math.min(1.4, W.Player.pitch + dt * recoil * 0.6);
  };
})();
