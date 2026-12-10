// =====================================================================
// Places you can walk into. Glowing doors on downtown storefronts:
//  Ammo Nation gun stores (buy all 15 guns + ammo), nightclubs (pulsing
//  dance floor, DJ booth, moving lights, bar), 24/7 stores, bars, diners,
//  clothing stores, barbershops. Press E at a door to go in, E at the
//  EXIT door to come back out where you were.
//  The tallest tower in Tanop City has an express elevator at its base:
//  E takes you to the roof deck at the very top (rails, helipad, view).
//  Rooms live high above the far ocean corner, each with its own floor,
//  walls and lights that only switch on while you're inside.
// =====================================================================
(function () {
  const W = window.W, IN = (W.Interiors = { doors: [], rooms: [], inside: null });
  const TYPES = [
    { id: 'gun', name: 'Ammo Nation', col: [1, 0.25, 0.15], icon: '🔫', mapCol: '#ff5a3c', iconTxt: 'G' },
    { id: 'club', name: 'Club', col: [1, 0.15, 0.85], icon: '🎵', mapCol: '#ff2bd6', iconTxt: 'C' },
    { id: 'store', name: '24/7', col: [0.2, 1, 0.5], icon: '🛒', mapCol: '#3cff8a', iconTxt: 'S' },
    { id: 'bar', name: 'Bar', col: [1, 0.65, 0.15], icon: '🍺', mapCol: '#ffb02e', iconTxt: 'B' },
    { id: 'diner', name: 'Diner', col: [0.2, 0.8, 1], icon: '🍔', mapCol: '#26c7ff', iconTxt: 'D' },
    { id: 'clothes', name: 'Clothing', col: [0.7, 0.5, 1], icon: '👕', mapCol: '#b48cff', iconTxt: 'W' },
    { id: 'barber', name: 'Barber', col: [1, 1, 1], icon: '💈', mapCol: '#ffffff', iconTxt: 'H' },
    { id: 'tech', name: 'Volt Electronics', col: [0.2, 0.7, 1], icon: '📺', mapCol: '#39d7ff', iconTxt: 'E' },
    { id: 'coffee', name: 'Moonbrew Coffee', col: [1, 0.7, 0.35], icon: '☕', mapCol: '#c98a4a', iconTxt: 'K' },
    { id: 'kicks', name: 'Rush Runners', col: [0.65, 1, 0.24], icon: '👟', mapCol: '#a8ff3c', iconTxt: 'R' }
  ];
  const CLUB_NAMES = ['Pulse', 'Neon Grave', 'Vortex', 'Bassline'], BAR_NAMES = ['The Rusty Anchor', 'Low Tide', 'Harbour Tap'], DINER_NAMES = ["Mo's Diner", 'Night Owl Grill', 'Bay Burger'];
  const RX = 4300, RZ = 5300, RY = 1500;
  const UVX = 25.6, UVY = 57.6;   // Geo wall uv: 1 unit = 25.6 m across, 57.6 m up; caps: 1 unit = 10 m   // room area: high over the south-east ocean
  let BX, G0, scene, lights = [];
  const rnd = W.rng(4242);
  const solid = (k, c, r, m, e) => BX.solid(k, c, r === undefined ? 0.7 : r, m || 0, e);

  // ---------------- a room ----------------
  function room(type, k, label, variant) {
    const XT = EXTRA[type.id], ox = RX + (k % 6) * 70, oz = RZ + Math.floor(k / 6) * 60, y = RY, Wd = XT ? XT.dim[0] : type.id === 'club' ? 34 : 26, Dp = XT ? XT.dim[1] : type.id === 'club' ? 28 : 20, H = XT ? XT.dim[2] : type.id === 'club' ? 7 : 4.2;
    const G = new BX.Geo(0, 0, 0, 0), m = BX.M(), R = { type, ox, oz, y, Wd, Dp, H, label, G, anim: [] };
    let floorM = { gun: solid('gunfloor', 0x3a3a3c, 0.6), club: solid('clubfloor', 0x0c0c10, 0.3, 0.4), store: texMat('tiles', 0.6, 0.35, { cap: true }), tech: solid('techfloor', 0xe9e9ec, 0.25), coffee: texMat('wood', 1.2, 0.7, { cap: true }), kicks: solid('kfloor', 0x2b2d31, 0.4), bar: solid('barfloor', 0x5a3a22, 0.6), diner: solid('dinerfloor', 0xe8e6e0, 0.4), clothes: solid('clfloor', 0xcfc6b8, 0.5), barber: solid('bbfloor', 0x22252a, 0.4) }[type.id];
    let wallM = { gun: solid('gunwall', 0x6a6f66, 0.8), club: solid('clubwall', 0x111018, 0.8), store: solid('storewall', 0xe6e4de, 0.8), tech: solid('techwall', 0xf4f4f6, 0.7), coffee: texMat('brick', 2.5, 0.85), kicks: solid('kwall', 0x1a1b1e, 0.8), bar: solid('barwall', 0x4a2e1c, 0.8), diner: solid('dinerwall', 0xb8302a, 0.7), clothes: solid('clwall', 0xf0efea, 0.8), barber: solid('bbwall', 0x2f4a5a, 0.8) }[type.id];
    if (XT) { const v = variant || 0; floorM = XT.floor(v); wallM = XT.wall(v); } else if (variant) { wallM = solid('wallv' + type.id + variant, [0xe6e1d6, 0xd6dde2, 0x2a2c30, 0xe9dcc8][variant % 4], 0.8); }
    // shell: floor, ceiling, four walls
    G.box(floorM, ox, y - 0.2, oz, Wd, 0.2, Dp); G.box(solid('ceil', 0x2a2a2c, 0.9), ox, y + H, oz, Wd, 0.2, Dp);
    for (const [cx, cz, w, d] of [[0, -Dp / 2, Wd, 0.3], [0, Dp / 2, Wd, 0.3], [-Wd / 2, 0, 0.3, Dp], [Wd / 2, 0, 0.3, Dp]]) { G.box(wallM, ox + cx, y, oz + cz, w, H, d); W.addSolid({ x: ox + cx, z: oz + cz, c: 1, s: 0, x0: -w / 2, x1: w / 2, z0: -d / 2, z1: d / 2, y0: y - 5, y1: y + H + 5 }); }
    W.addSurface({ x: ox, z: oz, c: 1, s: 0, x0: -Wd / 2, x1: Wd / 2, z0: -Dp / 2, z1: Dp / 2, y: y, flat: 0, elev: true });
    // ceiling light panels
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j += 2) G.box(m.glow, ox + i * Wd / 3.2, y + H - 0.06, oz + j * Dp / 4, 2.4, 0.05, 0.6, 0, type.id === 'club' ? [0.3, 0.1, 0.6] : [2, 1.9, 1.7]);
    // exit door on the south wall (+z)
    const ez = oz + Dp / 2 - 0.2; G.box(solid('exitdoor', 0x2a2d31, 0.5, 0.4), ox, y, ez, 1.6, 2.4, 0.1); G.box(m.glow, ox, y + 2.55, ez - 0.05, 1.0, 0.3, 0.04, 0, [0.2, 2.4, 0.6]);
    R.exit = { x: ox, z: ez - 1.4 }; R.spawn = { x: ox, z: ez - 2.2, yaw: 0 };
    const add = (fn) => fn(G, ox, y, oz, Wd, Dp, H, R);
    R.variant = variant || 0; (XT ? XT.fill : ({ gun: gunShop, club: club, store: store, bar: bar, diner: diner, clothes: clothes, barber: barber, tech: tech, coffee: coffee, kicks: kicks })[type.id])(G, ox, y, oz, Wd, Dp, H, R);
    R.group = G.build(scene, false); R.group.visible = false; return R;   // hidden until you walk in
  }
  function counter(G, x, y, z, w, d, top, front) { G.box(front, x, y, z, w, 1.0, d); G.box(top, x, y + 1.0, z, w + 0.1, 0.06, d + 0.1); W.addSolid({ x, z, c: 1, s: 0, x0: -w / 2, x1: w / 2, z0: -d / 2, z1: d / 2, y0: y - 1, y1: y + 2 }); }
  function person(G, x, y, z, rot, shirt) { const sk = solid('skin', 0xc69c7c, 0.7), pants = solid('pants', 0x22252c, 0.8); G.box(pants, x, y, z, 0.38, 0.9, 0.22, rot); G.box(solid('shirt' + shirt.toString(16), shirt, 0.8), x, y + 0.9, z, 0.46, 0.62, 0.26, rot); G.box(sk, x, y + 1.55, z, 0.2, 0.24, 0.22, rot); G.box(solid('hair', 0x1c1612, 0.9), x, y + 1.76, z, 0.21, 0.06, 0.23, rot); }
  function gunShop(G, ox, y, oz, Wd, Dp, H, R) {
    const m = BX.M(), peg = solid('pegboard', 0x8a8270, 0.9), glassC = solid('glasscase', 0x9fc4d6, 0.05, 0.3);
    counter(G, ox, y, oz - 2, 12, 1.2, solid('ctop', 0x2b2b2b, 0.4, 0.3), solid('cfront', 0x4a4f48, 0.7)); G.box(glassC, ox, y + 1.06, oz - 2, 11.6, 0.3, 1.0);
    person(G, ox + 2, y, oz - 4, 0, 0x3d4a2e);
    G.box(peg, ox, y + 0.3, oz - Dp / 2 + 0.25, Wd - 2, 3.4, 0.1);
    // all 15 guns on the back wall, each with a lit price tag
    W.Weapons.LIST.forEach((g, i) => { const col = i % 5, row = Math.floor(i / 5), gx = ox - 9 + col * 4.5, gy = y + 3.1 - row * 0.95, gz = oz - Dp / 2 + 0.45;
      const mdl = W.Weapons.model(g); mdl.rotation.y = Math.PI / 2; mdl.position.set(gx, gy, gz); scene.add(mdl); R.anim.push({ obj: mdl, hide: true });
      G.box(m.glow, gx + 0.9, gy - 0.25, gz - 0.12, 0.5, 0.16, 0.02, 0, [2.2, 2.2, 2.0]); });
    G.box(m.glow, ox, y + 3.7, oz - Dp / 2 + 0.3, 6, 0.5, 0.05, 0, [2.6, 0.5, 0.3]);
    // ammo crates + target range lane on the side
    for (let i = 0; i < 5; i++) G.box(solid('crate', 0x4f5b3a, 0.8), ox + Wd / 2 - 1.5, y + i * 0.42, oz + 4 - (i % 2) * 0.4, 1.2, 0.4, 0.8);
    R.shop = { x: ox, z: oz - 0.8 };
  }
  function club(G, ox, y, oz, Wd, Dp, H, R) {
    const m = BX.M();
    // LED dance floor: an instanced grid whose colours pulse to the beat
    const n = 10, s = 1.4, geo = new THREE.BoxGeometry(s * 0.95, 0.05, s * 0.95), mat = new THREE.MeshBasicMaterial({ toneMapped: false }), im = new THREE.InstancedMesh(geo, mat, n * n), M4 = new THREE.Matrix4();
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { M4.makeTranslation(ox - (n - 1) * s / 2 + i * s, y + 0.03, oz - 1 - (n - 1) * s / 2 + j * s); im.setMatrixAt(i * n + j, M4); im.setColorAt(i * n + j, new THREE.Color(0, 0, 0)); }
    scene.add(im); R.anim.push({ obj: im, floor: n });
    // DJ booth on a riser, speakers, bar along the side, booths, crowd
    G.box(solid('riser', 0x1a1a22, 0.5), ox, y, oz - Dp / 2 + 3, 10, 0.8, 5); counter(G, ox, y + 0.8, oz - Dp / 2 + 3.5, 4, 1.2, solid('djtop', 0x111111, 0.3, 0.5), solid('djfront', 0x1d1d28, 0.4));
    G.box(m.glow, ox, y + 1.2, oz - Dp / 2 + 4.15, 3.8, 0.4, 0.02, 0, [0.3, 1.8, 2.6]); person(G, ox, y + 0.8, oz - Dp / 2 + 2.6, 0, 0x111111);
    for (const sx of [-1, 1]) { G.box(solid('speaker', 0x0b0b0b, 0.6), ox + sx * 6, y, oz - Dp / 2 + 2, 1.6, 3.4, 1.4); for (const yy of [0.9, 2.4]) G.cyl(solid('cone', 0x26262a, 0.4), ox + sx * 6, y + yy, oz - Dp / 2 + 2.71, 0.5, 0.02, 16); }
    counter(G, ox + Wd / 2 - 2.5, y, oz + 2, 1.2, 14, solid('bartop', 0x101010, 0.15, 0.6), solid('barfront', 0x2a1030, 0.5));
    G.box(m.glow, ox + Wd / 2 - 1.9, y + 0.1, oz + 2, 0.04, 0.12, 14, 0, [2.4, 0.3, 2]);
    for (let i = 0; i < 18; i++) G.box(BX.M().glow, ox + Wd / 2 - 0.4, y + 1.6 + (i % 3) * 0.5, oz - 4 + Math.floor(i / 3) * 1.6, 0.12, 0.35, 0.12, 0, [[2, 1.2, 0.3], [0.4, 2, 0.6], [0.4, 0.8, 2.4]][i % 3]);
    const shirts = [0xd0302a, 0x2a6ad0, 0xe8e8e8, 0x111111, 0xf2c200, 0x8a2be2];
    for (let i = 0; i < 26; i++) person(G, ox + (rnd() - 0.5) * 12, y + 0.05, oz - 1 + (rnd() - 0.5) * 12, rnd() * 6, shirts[i % shirts.length]);
    for (const sx of [-1, 1]) { G.box(solid('booth', 0x5a1040, 0.6), ox + sx * (Wd / 2 - 2), y, oz + Dp / 2 - 4, 3, 1.0, 5); }
    // moving coloured beams
    for (let i = 0; i < 6; i++) { const beam = new THREE.Mesh(new THREE.ConeGeometry(1.6, 7, 16, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(i / 6, 1, 0.5), transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      beam.geometry.translate(0, -3.5, 0); const piv = new THREE.Group(); piv.position.set(ox - 7.5 + i * 3, y + H - 0.2, oz - 2); piv.add(beam); scene.add(piv); R.anim.push({ obj: piv, beam: i }); }
    R.music = true;
  }
  function shelves(G, ox, y, oz, rows, len, colors) { for (let r = 0; r < rows; r++) { const z = oz - 4 + r * 3; G.box(solid('shelf', 0xdcdcdc, 0.5, 0.2), ox - 2, y, z, len, 1.8, 0.8); W.addSolid({ x: ox - 2, z, c: 1, s: 0, x0: -len / 2, x1: len / 2, z0: -0.4, z1: 0.4, y0: y - 1, y1: y + 3 });
      for (let k = 0; k < len * 2.5; k++) for (const lvl of [0.5, 1.05, 1.6]) for (const sd of [-1, 1]) { const c = colors[(k * 7 + r + Math.round(lvl * 3)) % colors.length]; G.box(solid('prod' + c.toString(16), c, 0.6), ox - 2 - len / 2 + 0.25 + k * 0.4, y + lvl, z + sd * 0.25, 0.3, 0.32, 0.24); } } }
  function storeOld(G, ox, y, oz, Wd, Dp, H, R) {
    const m = BX.M(); shelves(G, ox, y, oz, 3, 12, [0xd0302a, 0xf2c200, 0x2a6ad0, 0x3aa04a, 0xe86a1a, 0xffffff, 0x8a2be2]);
    for (let i = 0; i < 5; i++) { G.box(solid('fridge', 0x2a2d31, 0.4, 0.5), ox - Wd / 2 + 0.9, y, oz - 7 + i * 2.2, 1.2, 2.3, 2.0); G.box(m.glow, ox - Wd / 2 + 1.52, y + 0.2, oz - 7 + i * 2.2, 0.02, 1.9, 1.8, 0, [1.4, 1.8, 2.0]); }
    counter(G, ox + Wd / 2 - 3, y, oz + 4, 1.2, 5, solid('ctop2', 0x6a6a6a, 0.4), solid('cfront2', 0x2f7a3a, 0.6)); person(G, ox + Wd / 2 - 1.8, y, oz + 4, -Math.PI / 2, 0x2f7a3a);
  }

  // ---------------- procedural textures (packaging, floor tiles, brick, wood, screens) ----------------
  const texCache = {};
  function canvasTex(key, w, h, draw) { if (texCache[key]) return texCache[key]; const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return (texCache[key] = t); }
  const DRAW = {
    goods: (g, w, h) => { const r = W.rng(11), P = ['#d0302a', '#f2c200', '#2a6ad0', '#3aa04a', '#e86a1a', '#ffffff', '#8a2be2', '#1a1a1a', '#ff7ab8', '#20b2aa'], rows = 4;
      g.fillStyle = '#ddd'; g.fillRect(0, 0, w, h);
      for (let rI = 0; rI < rows; rI++) { const y0 = rI * h / rows; g.fillStyle = '#9a9a9a'; g.fillRect(0, y0 + h / rows - 10, w, 10); let x = 0;
        while (x < w) { const pw = 26 + r() * 34, ph = h / rows * (0.45 + r() * 0.42), c = P[Math.floor(r() * P.length)], n = 1 + Math.floor(r() * 3);
          for (let k = 0; k < n && x < w; k++) { g.fillStyle = c; g.fillRect(x + 1, y0 + h / rows - 10 - ph, pw - 2, ph); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(x + 4, y0 + h / rows - 10 - ph * 0.62, pw - 8, ph * 0.2); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + pw - 5, y0 + h / rows - 10 - ph, 3, ph); x += pw; } x += 2; } } },
    drinks: (g, w, h) => { const r = W.rng(5), P = ['#e01b24', '#1c71d8', '#f6d32d', '#2ec27e', '#ff7800', '#ffffff', '#813d9c', '#000000']; g.fillStyle = '#20262c'; g.fillRect(0, 0, w, h);
      for (let rI = 0; rI < 5; rI++) { const y0 = rI * h / 5; g.fillStyle = '#3a4048'; g.fillRect(0, y0 + h / 5 - 6, w, 6); for (let x = 2; x < w; x += 18) { const c = P[Math.floor(r() * P.length)]; g.fillStyle = c; g.fillRect(x, y0 + h / 5 - 6 - 56, 14, 56); g.fillRect(x + 4, y0 + h / 5 - 6 - 66, 6, 10); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(x + 1, y0 + h / 5 - 40, 12, 10); } } },
    tiles: (g, w, h) => { g.fillStyle = '#e8e6e1'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9c6bf'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); } g.fillStyle = 'rgba(0,0,0,.03)'; for (let k = 0; k < 400; k++) g.fillRect(Math.random() * w, Math.random() * h, 2, 2); },
    wood: (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = ['#7a5232', '#6b4529', '#85603c', '#5f3d24'][i % 4]; g.fillRect(0, i * h / 8, w, h / 8); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, i * h / 8, w, 2); g.fillRect((i * 97) % w, i * h / 8, 2, h / 8); } },
    brick: (g, w, h) => { g.fillStyle = '#d8d2c8'; g.fillRect(0, 0, w, h); for (let r = 0; r < 16; r++) for (let c = 0; c < 8; c++) { g.fillStyle = ['#8a3e2a', '#7a3422', '#94482f', '#6e2e1e'][(r * 3 + c) % 4]; g.fillRect(c * w / 8 + (r % 2 ? w / 16 : 0) + 2, r * h / 16 + 2, w / 8 - 4, h / 16 - 4); } },
    shoes: (g, w, h) => { const r = W.rng(3), P = ['#ffffff', '#111111', '#e01b24', '#1c71d8', '#a8ff3c', '#f6d32d', '#ff7ab8', '#888888']; g.fillStyle = '#1a1b1e'; g.fillRect(0, 0, w, h);
      for (let rI = 0; rI < 4; rI++) { const y0 = rI * h / 4; g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(0, y0 + h / 4 - 8, w, 4); for (let x = 10; x < w - 60; x += 80) { const c = P[Math.floor(r() * P.length)]; g.fillStyle = c; g.beginPath(); g.moveTo(x, y0 + h / 4 - 10); g.lineTo(x + 64, y0 + h / 4 - 10); g.quadraticCurveTo(x + 66, y0 + h / 4 - 32, x + 40, y0 + h / 4 - 34); g.lineTo(x + 18, y0 + h / 4 - 52); g.lineTo(x, y0 + h / 4 - 44); g.closePath(); g.fill(); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y0 + h / 4 - 15, 64, 5); } } },
    menu: (g, w, h) => { g.fillStyle = '#111'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2e6c9'; g.font = '700 40px Georgia'; g.fillText('MOONBREW', 30, 60); g.font = '24px Georgia'; ['Espresso   3.50', 'Flat White   5.25', 'Latte   5.50', 'Cold Brew   5.00', 'Matcha   6.00', 'Night Owl Mocha   6.25', 'Croissant   4.25'].forEach((l, i) => g.fillText(l, 30, 110 + i * 34)); },
    screen: (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#0a3a7a'); gr.addColorStop(0.5, '#ff2bd6'); gr.addColorStop(1, '#26f7ff'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.9)'; g.font = '900 60px Arial Black'; g.fillText('VOLT 8K', 40, h / 2 + 20); }
  };
  function texMat(key, tileM, rough, opt) { const k = 'tm_' + key + tileM + (opt && opt.cap ? 'c' : '') + (opt && opt.glow ? 'g' : ''); if (texCache[k]) return texCache[k]; const t = canvasTex(key, 512, 512, DRAW[key]).clone(); t.needsUpdate = true; t.repeat.set(opt && opt.cap ? 10 / tileM : UVX / tileM, opt && opt.cap ? 10 / tileM : UVY / tileM);
    const m = new THREE.MeshStandardMaterial({ map: t, roughness: rough, metalness: 0, side: THREE.DoubleSide, vertexColors: true, emissive: opt && opt.glow ? 0xffffff : 0x000000, emissiveMap: opt && opt.glow ? t : null, emissiveIntensity: opt && opt.glow ? 0.8 : 0 }); return (texCache[k] = m); }
  // a stocked shelf face: product texture on both long faces
  function gondola(G, x, y, z, len, h, mat, both) { const m = BX.M(); G.box(solid('gond', 0xcfd2d6, 0.4, 0.5), x, y, z, len, 0.12, 1.0); G.box(solid('gond', 0xcfd2d6, 0.4, 0.5), x, y + h, z, len, 0.05, 1.0); G.box(solid('gondback', 0xb9bcc0, 0.5, 0.4), x, y, z, len, h, 0.1);
    for (const sd of both ? [-1, 1] : [1]) G.box(mat, x, y + 0.12, z + sd * 0.3, len - 0.1, h - 0.15, 0.36); W.addSolid({ x, z, c: 1, s: 0, x0: -len / 2, x1: len / 2, z0: -0.5, z1: 0.5, y0: y - 1, y1: y + 3 }); }
  function plant(G, x, y, z) { G.cyl(solid('pot', 0x2b2b2b, 0.6), x, y, z, 0.3, 0.5, 10); for (let k = 0; k < 5; k++) G.cyl(solid('leaf', 0x2f7a3a, 0.8), x + Math.cos(k * 1.3) * 0.15, y + 0.5 + k * 0.18, z + Math.sin(k * 1.3) * 0.15, 0.35 - k * 0.05, 0.22, 8); }
  function pendant(G, x, y, z, col) { G.cyl(BX.M().dark, x, y - 1.2, z, 0.015, 1.2, 4); G.cyl(solid('shade', 0x1a1a1a, 0.5, 0.6), x, y - 1.45, z, 0.22, 0.25, 12); G.box(BX.M().glow, x, y - 1.5, z, 0.16, 0.06, 0.16, 0, col || [2.6, 1.9, 1.1]); }

  // ---------------- 24/7 convenience store (rebuilt in detail) ----------------
  function store(G, ox, y, oz, Wd, Dp, H, R) {
    const m = BX.M(), goods = texMat('goods', 2, 0.7), drinks = texMat('drinks', 1.6, 0.4, { glow: true });
    for (let r = 0; r < 3; r++) gondola(G, ox - 3, y, oz - 5 + r * 3.4, 11, 1.7, goods, true);
    // end caps with promo signs
    for (let r = 0; r < 3; r++) { const z = oz - 5 + r * 3.4; G.box(goods, ox - 9, y, z, 0.9, 1.5, 1.0); G.box(m.glow, ox - 9, y + 2.0, z, 1.0, 0.4, 0.04, 0, [2.6, 0.4, 0.3]); G.box(solid('aisle', 0x1f5fd6, 0.5), ox - 3, y + H - 1.1, z, 1.2, 0.5, 0.04); }
    // glass-door coolers along the back wall
    for (let i = 0; i < 6; i++) { const cz = oz - Dp / 2 + 0.6, cx = ox - 10 + i * 2.6; G.box(solid('coolerframe', 0x2a2d31, 0.4, 0.6), cx, y, cz, 2.5, 2.4, 1.1); G.box(drinks, cx, y + 0.15, cz + 0.4, 2.2, 2.0, 0.1); G.box(m.glassRail, cx, y + 0.1, cz + 0.56, 2.3, 2.2, 0.03); G.box(solid('handle', 0xc0c0c0, 0.2, 0.9), cx + 0.9, y + 0.9, cz + 0.6, 0.05, 0.6, 0.05); }
    W.addSolid({ x: ox - 3.5, z: oz - Dp / 2 + 0.6, c: 1, s: 0, x0: -8, x1: 8, z0: -0.6, z1: 0.6, y0: y - 1, y1: y + 3 });
    // checkout: counter, register screen, lottery case, cigarettes behind, impulse rack, clerk
    counter(G, ox + Wd / 2 - 3.2, y, oz + 3.5, 1.2, 5, solid('ctop2', 0x6a6a6a, 0.4), solid('cfront2', 0x2f7a3a, 0.6));
    G.box(solid('register', 0x1a1a1a, 0.4), ox + Wd / 2 - 3.2, y + 1.06, oz + 2.4, 0.5, 0.25, 0.4); G.box(m.glow, ox + Wd / 2 - 3.45, y + 1.35, oz + 2.4, 0.02, 0.3, 0.38, 0, [0.4, 1.6, 2.4]);
    G.box(m.glassRail, ox + Wd / 2 - 3.2, y + 1.06, oz + 4.6, 0.8, 0.35, 1.2); G.box(goods, ox + Wd / 2 - 0.6, y + 1.2, oz + 3.5, 0.3, 1.6, 4.6); G.box(goods, ox + Wd / 2 - 4.1, y, oz + 3.5, 0.4, 0.9, 1.4);
    person(G, ox + Wd / 2 - 1.8, y, oz + 3.5, -Math.PI / 2, 0x2f7a3a);
    // coffee + slushie station, ice freezer, ATM, magazine rack, security mirror, entrance mat
    G.box(solid('coffeec', 0x3a2a1e, 0.6), ox + Wd / 2 - 1, y, oz - 6, 1.6, 0.95, 3); for (let k = 0; k < 3; k++) { G.box(solid('brewer', 0x1a1a1a, 0.3, 0.6), ox + Wd / 2 - 1, y + 0.95, oz - 7 + k, 0.5, 0.7, 0.5); G.box(m.glow, ox + Wd / 2 - 1.26, y + 1.4, oz - 7 + k, 0.02, 0.1, 0.2, 0, [2.6, 0.3, 0.2]); }
    for (let k = 0; k < 2; k++) { G.box(solid('slush', 0xd8d8d8, 0.3, 0.6), ox + Wd / 2 - 1, y + 0.95, oz - 4.6 + k * 0.6, 0.5, 0.4, 0.5); G.box(m.glow, ox + Wd / 2 - 1, y + 1.35, oz - 4.6 + k * 0.6, 0.45, 0.55, 0.45, 0, k ? [2.6, 0.2, 0.6] : [0.2, 0.9, 2.6]); }
    G.box(solid('icebox', 0xf0f0f0, 0.5), ox - Wd / 2 + 1, y, oz + 6, 1.2, 1.1, 2.4); G.box(m.glow, ox - Wd / 2 + 1.62, y + 0.6, oz + 6, 0.02, 0.3, 1.4, 0, [0.3, 1.4, 2.6]);
    G.box(solid('atm', 0x3a3f46, 0.4, 0.6), ox - Wd / 2 + 0.8, y, oz + 3.2, 0.8, 1.7, 0.8); G.box(m.glow, ox - Wd / 2 + 1.22, y + 1.25, oz + 3.2, 0.02, 0.3, 0.4, 0, [0.4, 1.8, 0.6]);
    G.box(goods, ox + 4, y, oz + Dp / 2 - 1.2, 3, 1.3, 0.4); G.cyl(solid('secmirror', 0xd0dde4, 0.05, 1), ox - Wd / 2 + 0.5, y + H - 0.9, oz - Dp / 2 + 0.5, 0.35, 0.1, 12);
    G.box(solid('mat', 0x2a2a2a, 0.95), ox, y + 0.005, oz + Dp / 2 - 1.2, 2.2, 0.01, 1.6);
  }
  // ---------------- electronics store ----------------
  function tech(G, ox, y, oz, Wd, Dp, H, R) {
    const m = BX.M(), scr = texMat('screen', 4, 0.2, { glow: true }), white = solid('techtable', 0xf8f8f8, 0.3), dark = solid('techdark', 0x1d1f23, 0.3, 0.4);
    // TV wall: rows of screens of different sizes
    for (let r = 0; r < 2; r++) for (let k = 0; k < 7; k++) { const sw = r ? 1.6 : 2.4, x = ox - Wd / 2 + 2.2 + k * (sw + 0.9), yy = y + 1.1 + r * 1.6; if (x > ox + Wd / 2 - 2) continue; G.box(dark, x, yy, oz - Dp / 2 + 0.35, sw + 0.1, sw * 0.58 + 0.1, 0.08); G.box(scr, x, yy + 0.05, oz - Dp / 2 + 0.41, sw, sw * 0.58, 0.02); }
    // display tables with phones + laptops, a blue LED strip, demo stools
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const tx = ox - 6 + i * 6, tz = oz - 2 + j * 4.5; G.box(white, tx, y, tz, 3.6, 0.9, 1.3); W.addSolid({ x: tx, z: tz, c: 1, s: 0, x0: -1.8, x1: 1.8, z0: -0.65, z1: 0.65, y0: y - 1, y1: y + 2 }); G.box(m.glow, tx, y + 0.05, tz + 0.66, 3.4, 0.04, 0.02, 0, [0.2, 1.2, 2.8]);
      for (let k = 0; k < 4; k++) { const px = tx - 1.3 + k * 0.85; if ((i + j) % 2) { G.box(dark, px, y + 0.9, tz, 0.34, 0.015, 0.24); G.box(dark, px, y + 0.9, tz - 0.12, 0.34, 0.22, 0.015); G.box(scr, px, y + 0.92, tz - 0.11, 0.3, 0.18, 0.005); } else { G.box(dark, px, y + 0.9, tz, 0.08, 0.01, 0.16); G.box(scr, px, y + 0.912, tz, 0.07, 0.003, 0.14); } } }
    // headphone wall, service counter, staff
    for (let k = 0; k < 10; k++) for (let r = 0; r < 3; r++) { const cz = oz - 6 + k * 1.2; G.box(solid('hp' + (k % 3), [0x111111, 0xf2f2f2, 0xd01a1a][(k + r) % 3], 0.4), ox + Wd / 2 - 0.35, y + 0.8 + r * 0.6, cz, 0.15, 0.35, 0.3); }
    counter(G, ox + Wd / 2 - 3.5, y, oz + 5.5, 1.2, 4, white, dark); G.box(m.glow, ox + Wd / 2 - 3.5, y + H - 0.7, oz + 5.5, 0.05, 0.5, 3, 0, [0.2, 1.4, 2.8]); person(G, ox + Wd / 2 - 2.2, y, oz + 5.5, -Math.PI / 2, 0x1f5fd6); person(G, ox - 3, y, oz + 0.3, 0.4, 0x1f5fd6);
    for (let k = -2; k <= 2; k++) G.box(m.glow, ox + k * 4.5, y + H - 0.08, oz, 0.2, 0.04, Dp - 2, 0, [2.2, 2.2, 2.4]);
  }
  // ---------------- coffee shop ----------------
  function coffee(G, ox, y, oz, Wd, Dp, H, R) {
    const m = BX.M(), wood = texMat('wood', 1.2, 0.6), marble = solid('marble', 0xefece6, 0.2), steel = solid('csteel', 0xc9ccd0, 0.25, 0.9), menu = texMat('menu', 4.5, 0.6, { glow: true });
    // bar: wood front, marble top, espresso machine, grinders, pastry case, cups, POS
    const bz = oz - Dp / 2 + 3; counter(G, ox - 1, y, bz, 12, 1.2, marble, wood);
    G.box(steel, ox - 3, y + 1.06, bz, 1.6, 0.6, 0.6); G.box(BX.M().dark, ox - 3, y + 1.66, bz, 1.6, 0.06, 0.6); for (const gx of [-1.6, -1.2]) { G.cyl(BX.M().dark, ox + gx, y + 1.06, bz, 0.12, 0.5, 10); G.cyl(solid('beans', 0x3a2212, 0.8), ox + gx, y + 1.56, bz, 0.14, 0.18, 10); }
    G.box(m.glassRail, ox + 2.8, y + 1.06, bz, 2.6, 0.7, 1.0); for (let k = 0; k < 8; k++) G.cyl(solid('pastry' + (k % 3), [0xd8a058, 0x8a4a22, 0xf2d6a0][k % 3], 0.7), ox + 1.8 + (k % 4) * 0.6, y + 1.15 + Math.floor(k / 4) * 0.3, bz - 0.2 + (k % 2) * 0.3, 0.13, 0.08, 10);
    for (let k = 0; k < 6; k++) G.cyl(solid('cup', 0xffffff, 0.4), ox - 6 + k * 0.25, y + 1.06, bz - 0.35, 0.05, 0.11, 8);
    G.box(menu, ox - 1, y + 2.1, oz - Dp / 2 + 0.2, 6, 1.6, 0.04); person(G, ox - 2, y, bz - 1.2, 0, 0x2b2b2b); person(G, ox + 1, y, bz - 1.2, 0, 0x2b2b2b);
    // seating: small round tables, a long communal table, a window bench, plants, pendant lamps
    for (let i = 0; i < 4; i++) { const tx = ox - 8 + i * 3.2, tz = oz + 2; G.cyl(BX.M().dark, tx, y, tz, 0.06, 0.74, 6); G.cyl(marble, tx, y + 0.74, tz, 0.4, 0.04, 14); for (const sd of [-1, 1]) G.cyl(wood, tx + sd * 0.7, y, tz, 0.2, 0.46, 10); pendant(G, tx, y + H, tz); W.addSolid({ x: tx, z: tz, c: 1, s: 0, x0: -0.4, x1: 0.4, z0: -0.4, z1: 0.4, y0: y - 1, y1: y + 2 }); }
    G.box(wood, ox + 6, y + 0.72, oz + 2, 1.1, 0.06, 6); for (const lz of [-2.5, 2.5]) G.box(BX.M().dark, ox + 6, y, oz + 2 + lz, 0.9, 0.72, 0.1); for (const sd of [-1, 1]) G.box(wood, ox + 6 + sd * 0.9, y, oz + 2, 0.4, 0.45, 5.6); for (let k = 0; k < 3; k++) pendant(G, ox + 6, y + H, oz + k * 2);
    G.box(solid('bench', 0x3a3d42, 0.8), ox, y, oz + Dp / 2 - 1.2, 14, 0.45, 0.6); for (const px of [-8, 8]) plant(G, ox + px, y, oz + Dp / 2 - 1.5); plant(G, ox + Wd / 2 - 1, y, oz - 2);
    person(G, ox - 8.7, y, oz + 2, Math.PI / 2, 0x7a2a2a); person(G, ox + 5.1, y, oz + 3, Math.PI / 2, 0x3a6a8a);
  }
  // ---------------- sneaker store ----------------
  function kicks(G, ox, y, oz, Wd, Dp, H, R) {
    const m = BX.M(), wall = texMat('shoes', 3, 0.5, { glow: true }), plinth = solid('kplinth', 0xf4f4f4, 0.3), green = [0.65, 2.8, 0.3];
    // lit shoe walls on three sides
    G.box(wall, ox, y + 0.6, oz - Dp / 2 + 0.25, Wd - 1, 2.6, 0.05); for (const sd of [-1, 1]) G.box(wall, ox + sd * (Wd / 2 - 0.25), y + 0.6, oz - 2, 0.05, 2.6, Dp - 7);
    for (let k = 0; k < 5; k++) G.box(m.glow, ox, y + 0.62 + k * 0.62, oz - Dp / 2 + 0.3, Wd - 1.2, 0.03, 0.06, 0, green);
    // centre: plinths with hero shoes, try-on benches, mirrors, checkout, stock-room door
    for (let i = 0; i < 4; i++) { const px = ox - 6 + i * 4, pz = oz - 1; G.box(plinth, px, y, pz, 1.2, 0.9 + (i % 2) * 0.3, 1.2); G.box(m.glow, px, y + 0.9 + (i % 2) * 0.3, pz, 1.22, 0.02, 1.22, 0, green); G.box(solid('hero' + i, [0xffffff, 0xd01a1a, 0x111111, 0xa8ff3c][i], 0.4), px, y + 0.92 + (i % 2) * 0.3, pz, 0.32, 0.12, 0.12); W.addSolid({ x: px, z: pz, c: 1, s: 0, x0: -0.6, x1: 0.6, z0: -0.6, z1: 0.6, y0: y - 1, y1: y + 2 }); }
    for (let i = 0; i < 2; i++) G.box(solid('kbench', 0x8a6a4a, 0.6), ox - 4 + i * 8, y, oz + 3, 3, 0.45, 0.7); G.box(solid('mirror', 0xbfd4dc, 0.02, 1), ox, y + 0.1, oz + 3.6, 1.2, 1.8, 0.04);
    counter(G, ox + Wd / 2 - 3, y, oz + 6, 3.5, 1, solid('kct', 0x111111, 0.3), solid('kcf', 0x2b2d31, 0.5)); G.box(m.glow, ox + Wd / 2 - 3, y + 0.4, oz + 5.48, 3.4, 0.3, 0.02, 0, green); person(G, ox + Wd / 2 - 3, y, oz + 6.7, Math.PI, 0x111111); person(G, ox - 2, y, oz + 1.5, 0.8, 0xa8ff3c);
    for (let k = -2; k <= 2; k++) G.box(m.glow, ox + k * 4, y + H - 0.08, oz, 0.12, 0.04, Dp - 2, 0, [2.4, 2.4, 2.4]);
  }
  function bar(G, ox, y, oz, Wd, Dp, H, R) {
    const m = BX.M(); counter(G, ox, y, oz - 5, 14, 1.2, solid('bt', 0x3a2414, 0.3, 0.1), solid('bf', 0x5a361e, 0.6));
    for (let i = 0; i < 24; i++) G.box(m.glow, ox - 7 + i * 0.6, y + 1.5 + (i % 2) * 0.5, oz - Dp / 2 + 0.5, 0.1, 0.32, 0.1, 0, [[1.6, 0.9, 0.2], [0.4, 1.2, 0.3], [1.2, 0.3, 0.2]][i % 3]);
    for (let i = 0; i < 8; i++) G.cyl(solid('stool', 0x222222, 0.4, 0.6), ox - 6 + i * 1.7, y, oz - 3.8, 0.22, 0.75, 10);
    for (let i = 0; i < 4; i++) { const tx = ox - 7 + i * 4.6, tz = oz + 3; G.cyl(solid('table', 0x4a2c18, 0.5), tx, y, tz, 0.6, 0.75, 14); for (let k = 0; k < 3; k++) G.cyl(solid('stool', 0x222222, 0.4, 0.6), tx + Math.cos(k * 2.1) * 1, y, tz + Math.sin(k * 2.1) * 1, 0.2, 0.5, 8); }
    G.box(solid('pool', 0x1d6b3a, 0.9), ox + 6, y, oz + 4, 2.6, 0.85, 1.4); person(G, ox - 2, y, oz - 6.3, 0, 0x222222); person(G, ox - 4, y, oz - 3.6, Math.PI, 0x7a2a2a);
    G.box(m.glow, ox, y + 3.2, oz - Dp / 2 + 0.25, 5, 0.6, 0.04, 0, [2.6, 1.4, 0.3]);
  }
  function diner(G, ox, y, oz, Wd, Dp, H, R) {
    const m = BX.M(), red = solid('vinyl', 0xb8211e, 0.4), chrome = solid('chromeD', 0xd8d8d8, 0.2, 0.9);
    counter(G, ox, y, oz - 5, 12, 1.0, solid('dct', 0xe8e8e8, 0.3), chrome); for (let i = 0; i < 8; i++) { G.cyl(chrome, ox - 5 + i * 1.4, y, oz - 3.8, 0.06, 0.7, 8); G.cyl(red, ox - 5 + i * 1.4, y + 0.7, oz - 3.8, 0.25, 0.1, 12); }
    for (let i = 0; i < 4; i++) { const bz = oz - 1 + i * 2.8, bx = ox - Wd / 2 + 2; G.box(red, bx, y, bz - 0.8, 2.4, 1.1, 0.5); G.box(red, bx, y, bz + 0.8, 2.4, 1.1, 0.5); G.box(solid('dtab', 0xf2f2ee, 0.3), bx, y + 0.72, bz, 2, 0.06, 0.9); }
    // checkerboard strip, menu board, cook
    for (let i = 0; i < 20; i++) G.box(i % 2 ? solid('chkB', 0x111111, 0.4) : solid('chkW', 0xf2f2f2, 0.4), ox - 9.5 + i, y + 0.01, oz + 6, 1, 0.01, 1);
    G.box(m.glow, ox, y + 2.6, oz - Dp / 2 + 0.25, 6, 1.2, 0.04, 0, [2.2, 2, 1.6]); person(G, ox + 2, y, oz - 6.5, 0, 0xffffff);
  }
  function clothes(G, ox, y, oz, Wd, Dp, H, R) {
    const cols = [0x1d1d1d, 0xe8e8e8, 0x2a4a8a, 0x8a2a2a, 0xd8b84a, 0x3a6a3a, 0xd08ab0];
    for (let r = 0; r < 4; r++) { const z = oz - 5 + r * 3.2; G.box(solid('rail', 0xc0c0c0, 0.3, 0.9), ox - 3, y + 1.5, z, 8, 0.05, 0.05); for (let k = 0; k < 18; k++) G.box(solid('cloth' + cols[(k + r) % 7].toString(16), cols[(k + r) % 7], 0.9), ox - 6.8 + k * 0.42, y + 0.55, z, 0.08, 0.9, 0.5); }
    for (let i = 0; i < 4; i++) { const mx = ox + 6, mz = oz - 5 + i * 3; G.box(solid('plinth', 0xffffff, 0.4), mx, y, mz, 1, 0.3, 1); person(G, mx, y + 0.3, mz, -Math.PI / 2, cols[i + 2]); }
    G.box(solid('mirror', 0xbfd4dc, 0.02, 1), ox - Wd / 2 + 0.25, y + 0.3, oz, 0.05, 2.2, 3);
    counter(G, ox + Wd / 2 - 3, y, oz + 5, 3, 1, solid('ct3', 0x111111, 0.3), solid('cf3', 0xf0f0f0, 0.5));
  }
  function barber(G, ox, y, oz, Wd, Dp, H, R) {
    const m = BX.M(), leather = solid('bchair', 0x5a1a14, 0.4);
    for (let i = 0; i < 4; i++) { const cx = ox - 6 + i * 4, cz = oz - Dp / 2 + 3; G.cyl(solid('chrome2', 0xdcdcdc, 0.2, 0.9), cx, y, cz, 0.3, 0.5, 12); G.box(leather, cx, y + 0.5, cz, 0.8, 0.25, 0.8); G.box(leather, cx, y + 0.75, cz - 0.35, 0.8, 0.8, 0.15);
      G.box(solid('mirror', 0xbfd4dc, 0.02, 1), cx, y + 1.2, oz - Dp / 2 + 0.25, 1.4, 1.4, 0.04); person(G, cx + 0.7, y, cz + 0.4, 0, 0xffffff); }
    // barber pole by the door
    for (let i = 0; i < 8; i++) G.cyl(i % 2 ? solid('pr', 0xc0201a, 0.4) : solid('pw', 0xf2f2f2, 0.4), ox + 3, y + i * 0.2, oz + Dp / 2 - 1, 0.12, 0.2, 10);
    for (let i = 0; i < 5; i++) G.box(leather, ox + Wd / 2 - 1, y, oz - 2 + i * 1.2, 0.8, 0.45, 0.9);
  }

  // ---------------- rooftop of the tallest tower ----------------
  function rooftop(T) {
    // the tower's own footprint must not push you off its roof: limit it to below the deck
    for (const so of W.solidIx.at(T.x, T.z)) if (so.y1 === undefined && Math.hypot(so.x - T.x, so.z - T.z) < 3) { so.y0 = -1000; so.y1 = T.y - 3; }
    const G = new BX.Geo(0, 0, 0, 0), m = BX.M(), y = T.y, c = Math.cos(T.rot), s = Math.sin(T.rot), deck = Math.max(T.w, T.d, 14) + 6;
    // a steel deck cantilevered round the crown, glass rails, helipad
    const ring = BX.poly.rect(deck, deck).map(p => BX.rotp(p, T.rot, T.x, T.z));
    G.prism(solid('deck', 0x3a3d42, 0.6, 0.4), ring, y - 0.4, y); G.cap(solid('decktop', 0x55585e, 0.7, 0.2), ring, y);
    for (const [ax, az, lx, lz] of [[0, deck / 2, deck, 0.1], [0, -deck / 2, deck, 0.1], [deck / 2, 0, 0.1, deck], [-deck / 2, 0, 0.1, deck]]) { const p = BX.rotp([ax, az], T.rot, T.x, T.z); G.box(solid('railglass', 0x9fc4d6, 0.05, 0.3), p[0], y, p[1], lx, 1.2, lz, T.rot); G.box(m.glow, p[0], y + 1.2, p[1], lx + 0.05, 0.05, lz + 0.05, T.rot, [0.3, 1.8, 2.6]);
      W.addSolid({ x: p[0], z: p[1], c: Math.cos(T.rot), s: Math.sin(T.rot), x0: -lx / 2, x1: lx / 2, z0: -lz / 2 - 0.2, z1: lz / 2 + 0.2, y0: y - 2, y1: y + 3 }); }
    G.cyl(solid('helipad', 0x2a2c30, 0.6), T.x, y + 0.01, T.z, deck * 0.32, 0.02, 32); G.box(m.glow, T.x, y + 0.04, T.z, 0.6, 0.02, deck * 0.25, T.rot, [2.2, 2.2, 2]); G.box(m.glow, T.x, y + 0.04, T.z, deck * 0.2, 0.02, 0.6, T.rot, [2.2, 2.2, 2]);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; G.box(m.glow, T.x + Math.cos(a) * deck * 0.34, y + 0.05, T.z + Math.sin(a) * deck * 0.34, 0.3, 0.08, 0.3, 0, [2.6, 1.6, 0.2]); }
    // elevator hut with a glowing door back down
    const hut = BX.rotp([deck / 2 - 2.5, -deck / 2 + 2.5], T.rot, T.x, T.z); G.box(solid('hut', 0x2b2e33, 0.5, 0.4), hut[0], y, hut[1], 3, 3, 3, T.rot); const hd = BX.rotp([deck / 2 - 2.5, -deck / 2 + 4.05], T.rot, T.x, T.z); G.box(m.glow, hd[0], y + 0.1, hd[1], 1.4, 2.3, 0.05, T.rot, [0.3, 2.2, 1.2]);
    W.addSolid({ x: hut[0], z: hut[1], c, s, x0: -1.5, x1: 1.5, z0: -1.5, z1: 1.5, y0: y - 1, y1: y + 4 });
    W.addSurface({ x: T.x, z: T.z, c, s, x0: -deck / 2, x1: deck / 2, z0: -deck / 2, z1: deck / 2, y, flat: 0, elev: true });
    G.build(scene, true);
    const out = BX.rotp([deck / 2 - 2.5, -deck / 2 + 5.4], T.rot, T.x, T.z);
    // ground-floor elevator lobby door on the tower's front
    const fd = BX.rotp([0, T.bd / 2 + 0.3], T.rot, T.x, T.z), Gd = new BX.Geo(0, 0, 0, 0); Gd.box(m.glow, fd[0], T.baseY, fd[1], 2.2, 2.6, 0.05, T.rot, [2.6, 2.2, 1]); Gd.box(m.glow, fd[0], T.baseY + 3, fd[1], 3.4, 0.4, 0.06, T.rot, [0.3, 2, 2.6]); Gd.build(scene, false);
    const fo = BX.rotp([0, T.bd / 2 + 2.2], T.rot, T.x, T.z);
    IN.roof = { x: T.x, z: T.z, y };
    IN.doors.push({ x: fo[0], z: fo[1], label: 'Express elevator to the roof · ' + Math.round(y - T.baseY) + ' m', go: () => { W.Player.pos.set(out[0], y + 1.8, out[1]); W.Player.vel.set(0, 0, 0); W.Player.yaw = T.rot + Math.PI; W.toast('Roof of the tallest tower · ' + Math.round(y) + ' m up'); } });
    IN.doors.push({ x: out[0], z: out[1], y, label: 'Elevator down', go: () => { W.Player.teleport(fo[0], fo[1]); W.Player.yaw = T.rot; } });
    if (W.MapUI) W.MapUI.addPoi({ x: T.x, z: T.z, col: '#ffd23c', iconTxt: '▲', icon: '▲', name: 'Tallest tower (roof)' });
  }

  // ---------------- more walk-in interiors: every building opens into one of these ----------------
  const S2 = (k, c, r, me) => solid(k, c, r === undefined ? 0.7 : r, me || 0);
  const blk = (x, z, w, d, y) => W.addSolid({ x, z, c: 1, s: 0, x0: -w / 2, x1: w / 2, z0: -d / 2, z1: d / 2, y0: y - 1, y1: y + 2.5 });
  const chair = (G, x, y, z, rot, col) => { const c = S2('chair' + col.toString(16), col, 0.7), L = BX.M().dark; G.box(c, x, y + 0.44, z, 0.44, 0.06, 0.44, rot); const b = BX.rotp([0, -0.2], rot, x, z); G.box(c, b[0], y + 0.5, b[1], 0.44, 0.5, 0.05, rot); for (const [a, bb] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) { const q = BX.rotp([a, bb], rot, x, z); G.box(L, q[0], y, q[1], 0.04, 0.44, 0.04, 0); } };
  const sofa = (G, x, y, z, rot, col, len) => { const c = S2('sofa' + col.toString(16), col, 0.9), L = len || 2.2; G.box(c, x, y + 0.12, z, L, 0.32, 0.9, rot); const b = BX.rotp([0, -0.36], rot, x, z); G.box(c, b[0], y + 0.12, b[1], L, 0.75, 0.2, rot); for (const sd of [-1, 1]) { const a = BX.rotp([sd * (L / 2 - 0.1), 0], rot, x, z); G.box(c, a[0], y + 0.12, a[1], 0.2, 0.55, 0.9, rot); } for (let i = 0; i < Math.round(L / 0.75); i++) { const q = BX.rotp([-L / 2 + 0.45 + i * 0.75, 0.05], rot, x, z); G.box(S2('cush' + col.toString(16), col + 0x0a0a0a, 0.95), q[0], y + 0.44, q[1], 0.68, 0.12, 0.7, rot); } };
  const rug = (G, x, y, z, w, d, c1, c2) => { G.box(S2('rug' + c1.toString(16), c1, 0.98), x, y, z, w, 0.012, d); G.box(S2('rug' + c2.toString(16), c2, 0.98), x, y, z, w - 0.4, 0.014, d - 0.4); };
  const frame = (G, x, y, z, rot, w, h, seed) => { G.box(BX.M().dark, x, y, z, w, h, 0.04, rot); const r = W.rng(seed); G.box(S2('art' + (seed % 9), [0xc06040, 0x406080, 0x80a060, 0xd0b060, 0x604080, 0x30a0a0, 0xe0e0d0, 0x905030, 0x2a3a5a][seed % 9], 0.8), x, y + 0.06, z, w - 0.12, h - 0.12, 0.05, rot); };
  const ceilGrid = (G, ox, y, oz, Wd, Dp, H, col) => { for (let i = -Wd / 2 + 3; i < Wd / 2 - 1; i += 4) for (let j = -Dp / 2 + 3; j < Dp / 2 - 1; j += 4) G.box(BX.M().glow, ox + i, y + H - 0.06, oz + j, 1.2, 0.04, 1.2, 0, col || [1.9, 1.85, 1.7]); };
  function lobby(G, ox, y, oz, Wd, Dp, H, R) {
    const v = R.variant, m = BX.M(), brass = S2('brass', 0xc9a24a, 0.25, 0.9), stone = S2('lobstone' + v, [0x2b2b2e, 0xd9d2c4][v % 2], 0.3), wood = texMat('wood', 1.6, 0.5);
    // columns, coffered light grid
    for (const cx of [-Wd / 4, Wd / 4]) for (const cz of [-Dp / 4, Dp / 6]) { G.box(stone, ox + cx, y, oz + cz, 0.9, H, 0.9); blk(ox + cx, oz + cz, 0.9, 0.9, y); }
    ceilGrid(G, ox, y, oz, Wd, Dp, H);
    // reception desk with logo wall behind
    const dz = oz - Dp / 2 + 4; counter(G, ox, y, dz, 7, 1.1, S2('desktop', 0xf2efe8, 0.2), stone); G.box(m.glow, ox, y + 0.3, dz + 0.56, 6.6, 0.05, 0.02, 0, [1.6, 1.3, 0.8]);
    for (const px of [-1.5, 1.5]) { G.box(m.dark, ox + px, y + 1.1, dz - 0.2, 0.5, 0.32, 0.04); person(G, ox + px, y, dz - 1.1, 0, [0x1e2430, 0x3a3a3a][px > 0 ? 1 : 0]); }
    G.box(wood, ox, y, oz - Dp / 2 + 0.3, 12, H, 0.2); G.box(m.glow, ox, y + 3.0, oz - Dp / 2 + 0.45, 6, 0.9, 0.05, 0, [2.2, 2.0, 1.6]); G.box(brass, ox, y + 2.9, oz - Dp / 2 + 0.42, 6.4, 1.1, 0.03);
    // elevator bank on the west wall: brass doors, floor indicators, call buttons
    for (let i = 0; i < 4; i++) { const ez = oz - Dp / 2 + 4 + i * 3.2; G.box(brass, ox - Wd / 2 + 0.22, y, ez, 0.08, 2.6, 1.5); G.box(m.dark, ox - Wd / 2 + 0.25, y, ez, 0.06, 2.6, 0.04); G.box(stone, ox - Wd / 2 + 0.2, y, ez, 0.12, 3.0, 1.9); G.box(m.glow, ox - Wd / 2 + 0.3, y + 2.75, ez, 0.03, 0.14, 0.5, 0, [2.4, 0.9, 0.3]); G.box(m.glow, ox - Wd / 2 + 0.3, y + 1.2, ez + 1.05, 0.03, 0.1, 0.06, 0, [0.6, 1.6, 2.4]); }
    // security turnstiles between the door and the lifts
    for (let i = 0; i < 4; i++) { const tx = ox - 6 + i * 1.3, tz = oz + 1; G.box(S2('turn', 0xb9bdc2, 0.2, 0.9), tx, y, tz, 0.25, 1.0, 1.4); G.box(m.glassRail, tx + 0.6, y + 0.4, tz, 0.9, 0.6, 0.02); G.box(m.glow, tx, y + 1.0, tz - 0.5, 0.2, 0.02, 0.2, 0, [0.4, 2, 0.8]); blk(tx, tz, 0.3, 1.4, y); }
    // waiting area: sofas, rug, table, plants, magazines
    const sx = ox + Wd / 2 - 6, sz = oz + 1; rug(G, sx, y, sz, 6, 4.4, 0x3a3f4a, 0x8a8f9a); sofa(G, sx, y, sz - 1.6, 0, [0x23262c, 0x7a5a3a][v % 2], 3); sofa(G, sx + 2.6, y, sz + 0.4, -Math.PI / 2, [0x23262c, 0x7a5a3a][v % 2], 2.2); G.box(S2('ctable', 0x2a2a2a, 0.3, 0.4), sx, y, sz + 0.2, 1.6, 0.42, 0.8); G.box(S2('mag', 0xd04040, 0.8), sx - 0.3, y + 0.42, sz + 0.2, 0.3, 0.02, 0.4, 0.3);
    blk(sx, sz - 1.6, 3, 1, y); for (const [px, pz] of [[ox + Wd / 2 - 1, oz - Dp / 2 + 1], [ox - Wd / 2 + 1.2, oz + Dp / 2 - 1.4], [ox + Wd / 2 - 1, oz + Dp / 2 - 1.4], [ox - 3, dz]]) plant(G, px, y, pz);
    // directory board + a courier waiting
    G.box(m.dark, ox + Wd / 2 - 0.25, y + 1.0, oz - 4, 0.06, 1.8, 1.4); G.box(m.glow, ox + Wd / 2 - 0.3, y + 1.1, oz - 4, 0.02, 1.6, 1.2, 0, [0.9, 0.95, 1.1]);
    person(G, ox + 2, y, oz + 4, Math.PI * 0.9, 0x3a6a3a); person(G, ox - 3.5, y, oz + 2.5, 0.4, 0x6a2a2a);
  }
  function apts(G, ox, y, oz, Wd, Dp, H, R) {
    const v = R.variant, m = BX.M(), brass = S2('brass', 0xc9a24a, 0.25, 0.9), rail = S2('srail', 0x2a2a2a, 0.4, 0.6), step = S2('step' + v, [0x7a5a3a, 0x9a9690][v % 2], 0.7);
    ceilGrid(G, ox, y, oz, Wd, Dp, H, [1.6, 1.5, 1.2]);
    // mailbox wall: 6 x 8 little brass doors
    for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) G.box(brass, ox - Wd / 2 + 0.2, y + 0.6 + j * 0.3, oz - 4 + i * 0.36, 0.06, 0.26, 0.32);
    G.box(S2('mbframe', 0x3a2a1a, 0.6), ox - Wd / 2 + 0.15, y + 0.5, oz - 2.6, 0.06, 2.0, 3.1);
    // stairs up the back with a rail and landing
    for (let k = 0; k < 12; k++) { G.box(step, ox + Wd / 2 - 2, y + k * 0.2, oz - Dp / 2 + 1 + k * 0.28, 2.2, 0.2, 0.3); } G.box(step, ox + Wd / 2 - 2, y + 2.4, oz - Dp / 2 + 0.5, 2.2, 0.12, 1.2); for (let k = 0; k < 12; k += 2) G.box(rail, ox + Wd / 2 - 3.05, y + k * 0.2, oz - Dp / 2 + 1 + k * 0.28, 0.04, 0.95, 0.04); blk(ox + Wd / 2 - 2, oz - Dp / 2 + 2.5, 2.2, 4, y);
    // elevator, notice board with flyers, bench, parcels, a bike, radiator, doormat
    G.box(S2('elev', 0x9aa0a6, 0.3, 0.8), ox - 1, y, oz - Dp / 2 + 0.22, 1.5, 2.3, 0.06); G.box(m.glow, ox - 1, y + 2.5, oz - Dp / 2 + 0.26, 0.4, 0.12, 0.02, 0, [2.4, 1.2, 0.4]);
    G.box(S2('cork', 0xb58a5a, 0.9), ox + 2, y + 1.2, oz - Dp / 2 + 0.2, 1.8, 1.1, 0.04); const r = W.rng(77 + v); for (let k = 0; k < 9; k++) G.box(S2('flyer' + (k % 4), [0xffffff, 0xffe680, 0x9fd0ff, 0xff9fb0][k % 4], 0.9), ox + 1.3 + r() * 1.3, y + 1.3 + r() * 0.8, oz - Dp / 2 + 0.23, 0.22, 0.28, 0.01, (r() - 0.5) * 0.2);
    G.box(S2('bench', 0x5a3a22, 0.7), ox - Wd / 2 + 1.0, y, oz + 2, 0.5, 0.45, 2); for (let k = 0; k < 4; k++) G.box(S2('parcel', 0xa8845a, 0.95), ox + 3 + (k % 2) * 0.5, y + Math.floor(k / 2) * 0.3, oz + 2.5 + (k % 3) * 0.2, 0.45, 0.3, 0.35, k * 0.3);
    G.box(m.dark, ox + Wd / 2 - 0.4, y + 0.35, oz + 3, 0.04, 0.7, 1.7, 0.2); G.cyl(m.dark, ox + Wd / 2 - 0.45, y, oz + 2.4, 0.33, 0.04, 14); G.cyl(m.dark, ox + Wd / 2 - 0.45, y, oz + 3.6, 0.33, 0.04, 14);
    G.box(S2('radiator', 0xe8e6e0, 0.5), ox - Wd / 2 + 0.3, y + 0.1, oz + Dp / 2 - 3, 0.2, 0.7, 1.4); G.box(S2('doormat', 0x2a2a2a, 0.98), ox, y, oz + Dp / 2 - 1.2, 1.6, 0.015, 1.0); plant(G, ox - Wd / 2 + 0.8, y, oz - Dp / 2 + 0.9);
    person(G, ox - Wd / 2 + 1.0, y, oz - 2, Math.PI / 2, 0x4a4a6a);
  }
  function restaurant(G, ox, y, oz, Wd, Dp, H, R) {
    const v = R.variant, m = BX.M(), cloth = S2('cloth' + v, [0xf4f2ec, 0x7a1f22][v % 2], 0.9), wood = texMat('wood', 1.2, 0.6), glassW = S2('wglass', 0xd8e6ea, 0.05, 0.2), bottle = [S2('bot1', 0x2a5a2a, 0.1, 0.3), S2('bot2', 0x6a3a1a, 0.1, 0.3), S2('bot3', 0xd8d8c8, 0.1, 0.3)];
    // bar + back shelf of bottles
    const bz = oz - Dp / 2 + 2.6; counter(G, ox + 5, y, bz, 8, 1.0, S2('bartop', 0x2a1a10, 0.25), wood); for (let k = 0; k < 3; k++) G.box(wood, ox + 5, y + 1.3 + k * 0.55, oz - Dp / 2 + 0.4, 7.5, 0.05, 0.4);
    const r = W.rng(31 + v); for (let k = 0; k < 3; k++) for (let i = 0; i < 26; i++) G.cyl(bottle[Math.floor(r() * 3)], ox + 1.5 + i * 0.28, y + 1.35 + k * 0.55, oz - Dp / 2 + 0.4, 0.05, 0.26 + r() * 0.08, 6);
    for (let i = 0; i < 5; i++) { G.cyl(m.dark, ox + 2 + i * 1.5, y, bz + 1.0, 0.05, 0.75, 6); G.cyl(S2('stool', 0x7a1f22, 0.6), ox + 2 + i * 1.5, y + 0.75, bz + 1.0, 0.2, 0.06, 10); } person(G, ox + 5, y, bz - 0.8, 0, 0x111111);
    // kitchen pass with heat-lamp glow and a cook behind it
    G.box(m.dark, ox - 6, y, oz - Dp / 2 + 0.25, 6, H, 0.2); G.box(m.glow, ox - 6, y + 1.2, oz - Dp / 2 + 0.4, 4, 0.8, 0.02, 0, [2.6, 1.6, 0.8]); G.box(S2('pass', 0xc9ccd0, 0.3, 0.8), ox - 6, y + 1.1, oz - Dp / 2 + 0.6, 4.2, 0.06, 0.5); for (let k = 0; k < 4; k++) G.cyl(S2('plate', 0xffffff, 0.4), ox - 7.5 + k, y + 1.16, oz - Dp / 2 + 0.6, 0.15, 0.03, 12);
    // tables: cloth, plates, glasses, candle, chairs; some guests
    let g = 0; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const tx = ox - 9 + i * 4, tz = oz + 0.5 + j * 4; G.box(cloth, tx, y + 0.72, tz, 1.3, 0.05, 1.0); G.box(cloth, tx, y + 0.3, tz, 1.32, 0.44, 1.02); G.cyl(m.dark, tx, y, tz, 0.05, 0.3, 6);
      for (const sd of [-1, 1]) { chair(G, tx, y, tz + sd * 0.85, sd > 0 ? Math.PI : 0, 0x3a2a1a); G.cyl(S2('plate', 0xffffff, 0.4), tx, y + 0.77, tz + sd * 0.3, 0.14, 0.02, 12); G.cyl(glassW, tx + 0.35, y + 0.77, tz + sd * 0.3, 0.04, 0.14, 8); }
      G.cyl(m.glow, tx, y + 0.77, tz, 0.03, 0.06, 6); pendant(G, tx, y + H, tz); blk(tx, tz, 1.3, 1.0, y); if ((i + j + v) % 3 === 0) { person(G, tx, y - 0.45, tz - 0.85, 0, [0x7a2a5a, 0x2a4a7a, 0x5a5a2a][g++ % 3]); } }
    // booths along the east wall + host stand by the door + menu board
    for (let k = 0; k < 3; k++) { const bz2 = oz - 2 + k * 3; G.box(S2('booth' + v, [0x6a1a1a, 0x1f3a2a][v % 2], 0.8), ox + Wd / 2 - 1.0, y, bz2 - 1.0, 1.6, 1.2, 0.4); G.box(wood, ox + Wd / 2 - 1.0, y + 0.72, bz2, 1.4, 0.05, 1.0); blk(ox + Wd / 2 - 1, bz2, 1.6, 2.2, y); }
    G.box(wood, ox + 2.5, y, oz + Dp / 2 - 2.2, 0.7, 1.15, 0.5); person(G, ox + 2.5, y, oz + Dp / 2 - 2.9, Math.PI, 0x111111);
    for (const p of [[ox - Wd / 2 + 1, oz + Dp / 2 - 1.3], [ox + Wd / 2 - 1, oz + Dp / 2 - 1.3]]) plant(G, p[0], y, p[1]);
  }
  function pharmacy(G, ox, y, oz, Wd, Dp, H, R) {
    const m = BX.M(), goods = texMat('goods', 6, 0.6), drinks = texMat('drinks', 6, 0.5, { glow: true });
    ceilGrid(G, ox, y, oz, Wd, Dp, H, [2.1, 2.1, 2.2]);
    for (let i = 0; i < 4; i++) { gondola(G, ox - 7 + i * 3.6, y, oz - 1, 7, 1.6, goods, true); blk(ox - 7 + i * 3.6, oz - 1, 1, 7, y); }
    // pharmacy counter at the back with its sign, shelves of boxes behind
    counter(G, ox + 4, y, oz - Dp / 2 + 3, 9, 1.0, S2('rxtop', 0xf0f0f0, 0.3), S2('rxfront', 0x1f6f5f, 0.6)); G.box(m.glow, ox + 4, y + 3.0, oz - Dp / 2 + 0.3, 5, 0.7, 0.05, 0, [0.4, 2.4, 1.2]);
    G.box(goods, ox + 4, y + 0.2, oz - Dp / 2 + 0.4, 9, 2.4, 0.3); person(G, ox + 3, y, oz - Dp / 2 + 1.8, 0, 0xffffff); person(G, ox + 5.5, y, oz - Dp / 2 + 1.8, 0, 0xffffff);
    // cooler wall, checkout with belt, BP kiosk, cart corral
    G.box(drinks, ox - Wd / 2 + 0.4, y, oz - 2, 0.4, 2.2, 9); G.box(m.glassRail, ox - Wd / 2 + 0.65, y, oz - 2, 0.04, 2.2, 9);
    counter(G, ox - 4, y, oz + Dp / 2 - 3.5, 3, 0.9, S2('chk', 0x2a2a2a, 0.4), S2('chkf', 0xd8d8d8, 0.5)); G.box(m.dark, ox - 4.8, y + 1.0, oz + Dp / 2 - 3.5, 1.6, 0.02, 0.5); G.box(m.dark, ox - 3, y + 1.0, oz + Dp / 2 - 3.5, 0.4, 0.35, 0.3); person(G, ox - 4, y, oz + Dp / 2 - 4.5, 0, 0x2a6a8a);
    G.box(S2('kiosk', 0xe8e8e8, 0.4), ox + Wd / 2 - 1, y, oz + 2, 0.8, 1.2, 0.8); G.box(m.glow, ox + Wd / 2 - 1.42, y + 1.0, oz + 2, 0.02, 0.3, 0.4, 0, [0.6, 1.4, 2]); chair(G, ox + Wd / 2 - 1, y, oz + 3, Math.PI, 0x8a8a8a);
    person(G, ox - 5, y, oz + 2, 1.2, 0x7a5a2a);
  }
  function bank(G, ox, y, oz, Wd, Dp, H, R) {
    const m = BX.M(), marble = S2('bmarble', 0xe9e5dc, 0.15), wood = texMat('wood', 1.2, 0.5), brass = S2('brass', 0xc9a24a, 0.25, 0.9);
    ceilGrid(G, ox, y, oz, Wd, Dp, H, [1.9, 1.7, 1.3]);
    // teller line: marble counter, glass partitions, four windows, tellers, little lamps
    const tz = oz - Dp / 2 + 4; counter(G, ox, y, tz, 16, 1.0, marble, wood); for (let i = 0; i <= 4; i++) G.box(m.glassRail, ox - 8 + i * 4, y + 1.05, tz, 0.04, 1.2, 1.0); G.box(m.glassRail, ox, y + 1.6, tz + 0.48, 16, 0.65, 0.02);
    for (let i = 0; i < 4; i++) { const px = ox - 6 + i * 4; person(G, px, y, tz - 1.0, 0, [0x1e2430, 0x3a2a4a, 0x2a3a2a, 0x4a1e1e][i]); G.box(m.dark, px, y + 1.05, tz - 0.2, 0.5, 0.35, 0.05); G.box(m.glow, px + 1, y + 1.2, tz + 0.4, 0.3, 0.12, 0.02, 0, [0.4, 2.4, 0.6]); }
    // queue stanchions with ropes
    for (let i = 0; i < 6; i++) { const sx = ox - 5 + i * 2, sz = oz + 0.5; G.cyl(brass, sx, y, sz, 0.05, 0.95, 8); G.cyl(brass, sx, y, sz, 0.18, 0.03, 10); if (i < 5) G.box(S2('rope', 0x8a1a1a, 0.9), sx + 1, y + 0.85, sz, 2, 0.05, 0.05); }
    // vault door, ATMs, advisors' desks, plants, waiting customers
    G.cyl(S2('vault', 0x9aa0a6, 0.25, 0.9), ox + Wd / 2 - 0.5, y + 1.5, oz - Dp / 2 + 0.5, 1.4, 0.3, 24); G.cyl(brass, ox + Wd / 2 - 0.5, y + 1.8, oz - Dp / 2 + 0.5, 0.3, 0.1, 12);
    for (let i = 0; i < 3; i++) { const az = oz + 1 + i * 1.4; G.box(S2('atm', 0x2a3340, 0.4, 0.5), ox - Wd / 2 + 0.5, y, az, 0.6, 1.6, 1.0); G.box(m.glow, ox - Wd / 2 + 0.82, y + 1.1, az, 0.02, 0.3, 0.45, 0, [0.4, 1.4, 2.4]); }
    for (const dx of [6, 10]) { const dz = oz + 3; G.box(wood, ox + dx, y + 0.72, dz, 1.6, 0.05, 0.8); G.box(m.dark, ox + dx, y, dz, 1.5, 0.72, 0.05); G.box(m.dark, ox + dx, y + 0.77, dz - 0.2, 0.5, 0.32, 0.04); chair(G, ox + dx, y, dz - 0.8, 0, 0x222222); chair(G, ox + dx - 0.4, y, dz + 0.9, Math.PI, 0x5a2a2a); person(G, ox + dx, y - 0.45, dz - 0.8, 0, 0x1e2430); blk(ox + dx, dz, 1.6, 0.8, y); }
    for (const p of [[ox - Wd / 2 + 1, oz + Dp / 2 - 1.3], [ox + Wd / 2 - 1, oz + Dp / 2 - 1.3], [ox - Wd / 2 + 1, oz - Dp / 2 + 1]]) plant(G, p[0], y, p[1]);
    person(G, ox - 1, y, oz + 0, Math.PI, 0x6a6a2a); person(G, ox + 1, y, oz + 0.2, Math.PI, 0x2a5a6a);
  }
  function gym(G, ox, y, oz, Wd, Dp, H, R) {
    const m = BX.M(), steel = S2('gsteel', 0x8f969c, 0.3, 0.9), black = S2('gblack', 0x151618, 0.5), acc = S2('gacc' + R.variant, [0xe0302a, 0xf2c200][R.variant % 2], 0.4);
    ceilGrid(G, ox, y, oz, Wd, Dp, H, [2.0, 2.0, 2.1]);
    G.box(S2('mirror', 0xc8d4dc, 0.02, 1.0), ox, y + 0.3, oz - Dp / 2 + 0.2, Wd - 2, 2.4, 0.03);
    // treadmills facing the mirror with little screens
    for (let i = 0; i < 6; i++) { const tx = ox - Wd / 2 + 2.5 + i * 1.6, tz = oz - Dp / 2 + 2.6; G.box(black, tx, y, tz, 0.8, 0.22, 2.0); G.box(S2('belt', 0x222428, 0.95), tx, y + 0.22, tz, 0.6, 0.02, 1.8); for (const sd of [-1, 1]) G.box(steel, tx + sd * 0.38, y + 0.22, tz - 0.85, 0.05, 1.1, 0.05); G.box(black, tx, y + 1.25, tz - 0.9, 0.8, 0.35, 0.12); G.box(m.glow, tx, y + 1.32, tz - 0.83, 0.5, 0.2, 0.02, 0, [0.4, 1.4, 2.4]); blk(tx, tz, 0.8, 2, y); if (i % 2 === 0) person(G, tx, y + 0.22, tz, Math.PI, [0x2a2a2a, 0xe0302a, 0x2a4a8a][i / 2]); }
    // dumbbell rack + benches + squat rack + rubber plates + mats
    G.box(black, ox + Wd / 2 - 1, y, oz - 2, 0.8, 0.7, 6); for (let k = 0; k < 10; k++) for (const sd of [-0.18, 0.18]) G.cyl(black, ox + Wd / 2 - 1 + sd, y + 0.72, oz - 4.6 + k * 0.6, 0.1 + k * 0.006, 0.12, 8); blk(ox + Wd / 2 - 1, oz - 2, 0.8, 6, y);
    for (const bx of [2, 5]) { G.box(black, ox + bx, y + 0.35, oz + 1, 0.35, 0.1, 1.3); G.box(steel, ox + bx, y, oz + 1, 0.1, 0.35, 0.1); }
    const sx = ox - 5, sz = oz + 2; for (const [a, b] of [[-0.9, -0.6], [0.9, -0.6], [-0.9, 0.6], [0.9, 0.6]]) G.box(acc, sx + a, y, sz + b, 0.08, 2.4, 0.08); G.box(acc, sx, y + 2.35, sz, 1.9, 0.08, 1.3); G.box(steel, sx, y + 1.45, sz - 0.5, 2.2, 0.04, 0.04); for (const sd of [-1, 1]) G.cyl(black, sx + sd * 1.0, y + 1.25, sz - 0.5, 0.22, 0.06, 14); blk(sx, sz, 2, 1.4, y);
    for (let k = 0; k < 4; k++) G.box(S2('gmat', 0x2a4a3a, 0.98), ox - 9 + k * 1.1, y, oz + 4, 1.0, 0.02, 2.0); person(G, ox + 2, y, oz + 2.5, 2, 0x1a1a1a);
    counter(G, ox + 6, y, oz + Dp / 2 - 3, 4, 0.9, black, acc); person(G, ox + 6, y, oz + Dp / 2 - 4, 0, 0xe0302a);
  }
  function laundry(G, ox, y, oz, Wd, Dp, H, R) {
    const m = BX.M(), white = S2('washer', 0xf2f2ee, 0.3, 0.2), chrome = S2('chrome', 0xbfc4c8, 0.2, 0.9), win = S2('porthole', 0x23313c, 0.05, 0.3);
    ceilGrid(G, ox, y, oz, Wd, Dp, H, [2.2, 2.2, 2.3]);
    for (let i = 0; i < 9; i++) { const wx = ox - Wd / 2 + 1.2 + i * 1.0; G.box(white, wx, y, oz - Dp / 2 + 0.6, 0.9, 1.0, 0.75); G.box(win, wx, y + 0.3, oz - Dp / 2 + 0.98, 0.5, 0.5, 0.02); G.box(chrome, wx, y + 0.25, oz - Dp / 2 + 0.97, 0.6, 0.6, 0.01); G.box(m.glow, wx + 0.3, y + 0.9, oz - Dp / 2 + 0.98, 0.12, 0.05, 0.01, 0, i % 3 ? [0.3, 2.2, 0.5] : [2.4, 0.4, 0.2]); }
    blk(ox, oz - Dp / 2 + 0.6, Wd - 2, 0.75, y);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) { const dz = oz - Dp / 2 + 2 + i * 1.0; G.box(S2('dryer', 0xd8d8d2, 0.3, 0.2), ox + Wd / 2 - 0.5, y + j * 1.0, dz, 0.8, 0.95, 0.95); G.box(win, ox + Wd / 2 - 0.92, y + j * 1.0 + 0.2, dz, 0.02, 0.6, 0.6); }
    blk(ox + Wd / 2 - 0.5, oz - 1, 0.8, 6, y);
    G.box(S2('fold', 0xc9b48a, 0.5), ox - 1, y + 0.85, oz + 1, 4, 0.06, 1.2); G.box(m.dark, ox - 1, y, oz + 1, 3.8, 0.85, 0.1); blk(ox - 1, oz + 1, 4, 1.2, y); for (let k = 0; k < 3; k++) G.box(S2('towel' + k, [0x8ab4e0, 0xffffff, 0xe08aa0][k], 0.98), ox - 2.2 + k * 0.6, y + 0.91, oz + 1, 0.4, 0.12, 0.3);
    for (let i = 0; i < 4; i++) chair(G, ox - Wd / 2 + 1 + i * 0.6, y, oz + Dp / 2 - 2, Math.PI, 0xe0a020);
    G.box(S2('vend', 0x1f3a6a, 0.4), ox - Wd / 2 + 0.5, y, oz + 0.5, 0.8, 1.9, 0.9); G.box(m.glow, ox - Wd / 2 + 0.92, y + 1.0, oz + 0.5, 0.02, 0.8, 0.6, 0, [1.6, 1.6, 2]);
    person(G, ox - 1, y, oz + 0.2, 0, 0x6a3a8a); person(G, ox - Wd / 2 + 1.6, y - 0.45, oz + Dp / 2 - 2, Math.PI, 0x3a6a3a);
  }
  function home(G, ox, y, oz, Wd, Dp, H, R) {
    const v = R.variant, m = BX.M(), wood = texMat('wood', 1.0, 0.6), cab = S2('cab' + v, [0xf2f0ea, 0x2f4a5a, 0x7a5a3a][v % 3], 0.5), top = S2('ctop' + v, [0x2a2a2a, 0xe8e6e0, 0x9a8a7a][v % 3], 0.2), steel = S2('appl', 0xc0c4c8, 0.25, 0.8);
    G.box(m.glow, ox - 3, y + H - 0.05, oz, 1.0, 0.03, 1.0, 0, [1.8, 1.6, 1.3]); G.box(m.glow, ox + 3.5, y + H - 0.05, oz - 2, 1.0, 0.03, 1.0, 0, [1.8, 1.7, 1.5]);
    // kitchen along the back wall: base + upper cabinets, counter, sink, stove, fridge, island
    const kz = oz - Dp / 2 + 0.6; G.box(cab, ox + 3, y, kz, 6, 0.88, 0.6); G.box(top, ox + 3, y + 0.88, kz, 6.1, 0.05, 0.65); G.box(cab, ox + 3, y + 1.55, kz - 0.1, 6, 0.75, 0.35); G.box(steel, ox + 1.2, y + 0.9, kz, 0.6, 0.05, 0.45); G.box(steel, ox + 1.2, y + 0.92, kz - 0.25, 0.04, 0.3, 0.04);
    G.box(m.dark, ox + 3.6, y + 0.93, kz, 0.75, 0.02, 0.55); for (const a of [-0.2, 0.2]) for (const b of [-0.15, 0.15]) G.cyl(S2('burner', 0x3a3a3a, 0.5), ox + 3.6 + a, y + 0.95, kz + b, 0.08, 0.01, 10);
    G.box(steel, ox + 6.5, y, kz, 0.9, 2.0, 0.75); G.box(m.dark, ox + 6.5, y + 1.2, kz + 0.38, 0.85, 0.01, 0.01); blk(ox + 3.6, kz, 7.4, 0.8, y);
    G.box(cab, ox + 3, y, oz - 1.5, 2.4, 0.9, 1.0); G.box(top, ox + 3, y + 0.9, oz - 1.5, 2.6, 0.05, 1.1); for (const sx of [-0.7, 0, 0.7]) chair(G, ox + 3 + sx, y + 0.2, oz - 0.7, Math.PI, 0x2a2a2a); blk(ox + 3, oz - 1.5, 2.4, 1, y);
    for (let k = 0; k < 3; k++) G.cyl(S2('fruit' + k, [0xd8402a, 0xf2c200, 0x6ab04a][k], 0.5), ox + 2.6 + k * 0.15, y + 0.95, oz - 1.5, 0.05, 0.08, 8);
    // living room: sofa, rug, coffee table, TV on a stand, lamp, bookshelf, family photos, plant
    const lx = ox - 3.5, lz = oz + 1; rug(G, lx, y, lz, 3.6, 2.8, [0x8f2e3a, 0x3a4a6a, 0xc9b48a][v % 3], 0xd8cfc0); sofa(G, lx, y, lz + 1.4, Math.PI, [0x55606e, 0x7a5a3a, 0x3a5a4a][v % 3], 2.4); G.box(wood, lx, y, lz, 1.2, 0.42, 0.6); blk(lx, lz + 1.4, 2.4, 1, y);
    G.box(m.dark, lx, y, oz - Dp / 2 + 0.5, 1.8, 0.5, 0.45); G.box(S2('tv', 0x0a0a0a, 0.2), lx, y + 0.5, oz - Dp / 2 + 0.5, 1.5, 0.85, 0.05); G.box(m.glow, lx, y + 0.55, oz - Dp / 2 + 0.53, 1.42, 0.77, 0.01, 0, [0.15, 0.25, 0.5]);
    G.box(wood, ox - Wd / 2 + 0.3, y, oz - 1, 0.35, 1.9, 1.0); const r = W.rng(13 + v); for (let s2 = 0; s2 < 4; s2++) for (let b = 0; b < 6; b++) G.box(S2('book' + ((s2 + b) % 5), [0x8f2e3a, 0x2f5f8f, 0xd8b56a, 0x3f8a3a, 0x55606e][(s2 + b) % 5], 0.8), ox - Wd / 2 + 0.33, y + 0.1 + s2 * 0.45, oz - 1.38 + b * 0.14, 0.25, 0.28 + r() * 0.08, 0.1);
    for (let k = 0; k < 4; k++) frame(G, ox - Wd / 2 + 0.2 + 0.02, y + 1.4 + (k % 2) * 0.55, oz + 2 + Math.floor(k / 2) * 0.7, Math.PI / 2, 0.45, 0.4, 3 + k + v * 4);
    G.cyl(m.dark, ox - 1.2, y, oz + 2.4, 0.15, 0.03, 10); G.cyl(m.dark, ox - 1.2, y, oz + 2.4, 0.02, 1.45, 5); G.cyl(m.glow, ox - 1.2, y + 1.45, oz + 2.4, 0.2, 0.28, 10); plant(G, ox + Wd / 2 - 0.8, y, oz + Dp / 2 - 1.2);
    // dining table by the window, stairs up, coat hooks + shoes at the door
    G.box(wood, ox + 3, y + 0.74, oz + 2.5, 1.8, 0.05, 1.0); for (const [a, b] of [[-0.8, -0.4], [0.8, -0.4], [-0.8, 0.4], [0.8, 0.4]]) G.box(wood, ox + 3 + a, y, oz + 2.5 + b, 0.06, 0.74, 0.06); for (const [a, b, rr] of [[-0.45, -0.75, 0], [0.45, -0.75, 0], [-0.45, 0.75, Math.PI], [0.45, 0.75, Math.PI]]) chair(G, ox + 3 + a, y, oz + 2.5 + b, rr, 0x6b4a33); blk(ox + 3, oz + 2.5, 1.8, 1, y);
    for (let k = 0; k < 10; k++) G.box(wood, ox + Wd / 2 - 0.8, y + k * 0.2, oz - 3 + k * 0.26, 1.0, 0.2, 0.28); blk(ox + Wd / 2 - 0.8, oz - 1.8, 1, 2.6, y);
    for (let k = 0; k < 3; k++) G.box(S2('shoe' + k, [0x222222, 0xffffff, 0x8a2a2a][k], 0.6), ox + 1.2 + k * 0.35, y, oz + Dp / 2 - 0.5, 0.12, 0.1, 0.28);
    if (v === 1) person(G, lx, y - 0.45, lz + 1.3, Math.PI, 0x7a5a8a);
  }
  const fl = (k, c, r) => () => S2(k, c, r);
  const EXTRA = {
    lobby: { dim: [30, 22, 6.5], floor: (v) => S2('lobfl' + v, [0xe8e4dc, 0x3a3a3c][v % 2], 0.12, 0.1), wall: (v) => S2('lobwl' + v, [0xd9d2c4, 0x2b2b2e][v % 2], 0.6), fill: lobby },
    apts: { dim: [20, 14, 3.8], floor: (v) => texMat('tiles', 0.5, 0.5, { cap: true }), wall: (v) => S2('aptwl' + v, [0xe8dcc8, 0xc9d4cf][v % 2], 0.85), fill: apts },
    restaurant: { dim: [28, 20, 4.4], floor: (v) => texMat('wood', 0.35, 0.6, { cap: true }), wall: (v) => v % 2 ? S2('rwall', 0x2a3a34, 0.8) : texMat('brick', 2.5, 0.85), fill: restaurant },
    pharmacy: { dim: [24, 18, 4], floor: (v) => texMat('tiles', 0.6, 0.35, { cap: true }), wall: () => S2('phwl', 0xf4f4f2, 0.7), fill: pharmacy },
    bank: { dim: [28, 20, 5.5], floor: () => S2('bkfl', 0xd9d2c4, 0.12, 0.1), wall: (v) => S2('bkwl' + v, [0xe9e5dc, 0x3a2a1e][v % 2], 0.6), fill: bank },
    gym: { dim: [28, 20, 5], floor: () => S2('gymfl', 0x1e1f21, 0.95), wall: (v) => S2('gymwl' + v, [0x2a2c30, 0xe6e6e2][v % 2], 0.8), fill: gym },
    laundry: { dim: [18, 12, 3.8], floor: () => texMat('tiles', 0.5, 0.4, { cap: true }), wall: () => S2('lwl', 0xcfe2ea, 0.7), fill: laundry },
    home: { dim: [16, 12, 2.9], floor: () => texMat('wood', 0.3, 0.6, { cap: true }), wall: (v) => S2('hmwl' + v, [0xece6da, 0xd8e0e4, 0xe6dcc6][v % 3], 0.85), fill: home }
  };
  const XTYPES = { lobby: { name: 'Lobby', col: [1, 0.95, 0.85] }, apts: { name: 'Apartments', col: [1, 0.85, 0.6] }, restaurant: { name: 'Restaurant', col: [1, 0.6, 0.3] }, pharmacy: { name: 'Pharmacy', col: [0.3, 1, 0.6] }, bank: { name: 'Bank', col: [0.6, 0.8, 1] }, gym: { name: 'Gym', col: [1, 0.3, 0.3] }, laundry: { name: 'Laundromat', col: [0.5, 0.9, 1] }, home: { name: 'House', col: [1, 0.8, 0.5] } };
  const NAMES = {
    restaurant: ["Sal's Trattoria", 'Golden Wok', 'Harbour Grill', 'La Palma', 'Kin Sushi', 'Ember & Oak', 'Pho Bay', 'Taco Loco', 'Bistro 21', 'The Curry Leaf', 'Greek Corner', 'Smoke Pit BBQ'],
    pharmacy: ['CarePlus Pharmacy', 'Bayside Drugs', 'Corner Rx', 'Wellness Pharmacy'], bank: ['Tanop Trust', 'Pacific Union Bank', 'Northshore Credit Union', 'Harbour Savings'],
    gym: ['Iron District', 'Pulse Fitness', 'Harbour Athletic', 'Grind Gym'], laundry: ['Suds City', 'Spin Cycle', 'Clean Bay Laundromat', 'Wash & Fold'],
    store: ['24/7', 'QuickMart', 'Corner Store', 'Bay Grocer', 'Night Market'], coffee: ['Moonbrew Coffee', 'Grind House', 'Daily Bean', 'Harbour Roasters', 'Cup & Saucer'], diner: DINER_NAMES.concat(['Sunny Side Diner', 'Route 9 Diner']), bar: BAR_NAMES.concat(['The Drift', "O'Malley's", 'Last Call']),
    clothes: ['Thread & Co.', 'Urban Fit', 'Northline Apparel', 'Vogue Street'], barber: ['Fade Factory', 'Sharp Cuts', "Tony's Barbers"], tech: ['Volt Electronics', 'Circuit City', 'Byte Shop'], kicks: ['Rush Runners', 'Sole Supply', 'Kicks Lab']
  };
  const pickName = (t, r) => { const L = NAMES[t]; return L ? L[Math.floor(r() * L.length)] : t; };
  const TOWERNAME = () => ['Meridian', 'Harbourview', 'Atlas', 'Granite', 'Sterling', 'Beacon', 'Crescent', 'Pinnacle', 'Wexford', 'Halcyon', 'Northgate', 'Cobalt'][Math.floor(rnd() * 12)] + ' ' + ['Tower', 'Place', 'Centre', 'Plaza', 'House', 'Building'][Math.floor(rnd() * 6)];
  const APTNAME = () => 'The ' + ['Alder', 'Maple', 'Cedar', 'Hollis', 'Granville', 'Davie', 'Bute', 'Nelson', 'Arbutus', 'Fir', 'Comox', 'Haro'][Math.floor(rnd() * 12)] + ' ' + ['Apartments', 'Residences', 'Lofts', 'Court'][Math.floor(rnd() * 4)];
  // every remaining storefront, building lobby and house gets a door into a pooled room of its type
  function allDoors(k0) {
    const pool = {}; let k = k0; const r = W.rng(5150), MT = BX.M();
    const getRoom = (id, label) => { const n = id === 'home' ? 3 : 2, L = pool[id] || (pool[id] = []), vi = Math.floor(r() * n); if (!L[vi]) { const t = TYPES.find(tt => tt.id === id) || Object.assign({ id }, XTYPES[id]); L[vi] = room(t, k++, label, vi); IN.rooms.push(L[vi]); } return L[vi]; };
    const taken = IN.doors.map(d => [d.x, d.z]), free = (x, z, d) => taken.every(t => Math.abs(t[0] - x) > d || Math.abs(t[1] - z) > d);
    const Gd = new BX.Geo(0, 0, 0, 0), frameM = BX.solid('doorframe2', 0x1a1b1d, 0.4, 0.6), glassD = BX.solid('doorglass', 0x2a3a44, 0.05, 0.4);
    const add = (id, label, x, z, y, rot, visual) => { const out = BX.rotp([0, 1.8], rot, x, z); if (!free(out[0], out[1], 6)) return; taken.push(out);
      const Rm = getRoom(id, label), D = { x: out[0], z: out[1], label: 'Enter ' + label, room: Rm, yaw: rot, name: label }; IN.doors.push(D);
      if (visual) { const dp = BX.rotp([0, 0.1], rot, x, z); Gd.box(frameM, dp[0], y, dp[1], 1.9, 2.6, 0.1, rot); Gd.box(glassD, dp[0], y + 0.05, dp[1], 1.6, 2.4, 0.14, rot); const h = BX.rotp([0, 0.18], rot, x, z); Gd.box(BX.M().glow, h[0], y + 2.7, h[1], 1.4, 0.22, 0.04, rot, (XTYPES[id] || TYPES.find(t => t.id === id)).col.map(c => c * 1.6)); } };
    const RET = ['store', 'coffee', 'diner', 'bar', 'clothes', 'barber', 'tech', 'kicks', 'restaurant', 'restaurant', 'restaurant', 'pharmacy', 'bank', 'gym', 'laundry', 'coffee', 'store'];
    for (const f of (W.City && W.City.fronts) || []) { const id = RET[Math.floor(r() * RET.length)]; add(id, pickName(id, r), f.x, f.z, f.y, f.rot, true); }
    for (const f of (W.City && W.City.lobbies) || []) { const id = f.floors > 6 ? 'lobby' : 'apts'; add(id, id === 'lobby' ? TOWERNAME() : APTNAME(), f.x, f.z, f.y, f.rot, true); }
    for (const b of (W.City && W.City.instDoors) || []) { const fr = BX.rotp([0, b.so.z1 + 0.05], b.rot, b.x, b.z), y = W.Terrain.height(fr[0], fr[1]);
      if (b.house) { const multi = /Townhouse|Townhome|Condo|Duplex|Triplex/.test(b.kind + b.name); add(multi ? 'apts' : 'home', multi ? APTNAME() : 'house', fr[0], fr[1], y, b.rot, false); }
      else if (/Supertall|Skyscraper|Office|Mixed|skyscraper|floors/.test(b.kind)) add('lobby', TOWERNAME(), fr[0], fr[1], y, b.rot, true); }
    Gd.build(scene, false); IN.allDoors = IN.doors.length;
  }
  // ---------------- build: rooms + doors on storefronts ----------------
  IN.build = function (sc) {
    scene = sc; BX = W.Buildings._;
    const fronts = (W.City && W.City.fronts || []).filter(f => f.core || rnd() < 0.5).sort(() => rnd() - 0.5);
    // spread doors out: at least 140 m apart
    const picked = []; for (const f of fronts) { if (picked.length >= 28) break; if (picked.every(p => Math.hypot(p.x - f.x, p.z - f.z) > 140)) picked.push(f); }
    const order = ['store', 'tech', 'coffee', 'kicks', 'gun', 'club', 'bar', 'diner', 'clothes', 'barber', 'store', 'coffee', 'tech', 'gun', 'club', 'kicks', 'store', 'bar', 'diner', 'coffee', 'gun', 'clothes', 'store', 'tech', 'barber', 'club', 'coffee', 'kicks'];
    let k = 0; const per = {};
    picked.forEach((f, i) => {
      const t = TYPES.find(tt => tt.id === order[i % order.length]); per[t.id] = (per[t.id] || 0) + 1;
      const label = t.id === 'club' ? CLUB_NAMES[(per[t.id] - 1) % CLUB_NAMES.length] : t.id === 'bar' ? BAR_NAMES[(per[t.id] - 1) % BAR_NAMES.length] : t.id === 'diner' ? DINER_NAMES[(per[t.id] - 1) % DINER_NAMES.length] : t.name;
      const R = room(t, k++, label); IN.rooms.push(R);
      // the door: glowing entrance + neon sign over it
      const Gd = new BX.Geo(0, 0, 0, 0), m = BX.M(), out = BX.rotp([0, 2.2], f.rot, f.x, f.z), dp = BX.rotp([0, 0.12], f.rot, f.x, f.z), sg = BX.rotp([0, 0.3], f.rot, f.x, f.z);
      Gd.box(BX.solid('doorframe', 0x111214, 0.5, 0.4), dp[0], f.y, dp[1], 2.4, 2.8, 0.12, f.rot); Gd.box(m.glow, dp[0], f.y + 0.05, dp[1], 1.8, 2.5, 0.16, f.rot, t.col.map(c => c * 0.8 + 0.2));
      Gd.box(m.glow, sg[0], f.y + 4.9, sg[1], Math.min(f.w - 2, 7), 0.9, 0.12, f.rot, t.col.map(c => c * 2.6)); Gd.build(scene, false);
      const D = { x: out[0], z: out[1], label: 'Enter ' + label, room: R, yaw: f.rot }; IN.doors.push(D); R.door = D;
      if (W.MapUI) W.MapUI.addPoi({ x: f.x, z: f.z, col: t.mapCol, icon: t.iconTxt, name: label });
    });
    if (W.City && W.City.tallest) rooftop(W.City.tallest);
    try { allDoors(k); } catch (e) { console.warn('allDoors', e); }
    // room lights (only on while you're inside one)
    for (let i = 0; i < 3; i++) { const l = new THREE.PointLight(0xffffff, 0, 30, 2); l.visible = false; scene.add(l); lights.push(l); }
    const hint = document.createElement('div'); hint.id = 'doorhint'; hint.className = 'hidden'; document.getElementById('hud').appendChild(hint); IN.hint = hint;
    IN.shopEl = document.createElement('div'); IN.shopEl.id = 'shop'; IN.shopEl.className = 'hidden'; document.body.appendChild(IN.shopEl);
    for (const R of IN.rooms) for (const a of R.anim) a.obj.visible = false;
    IN.stats = { doors: IN.doors.length, rooms: IN.rooms.length, roof: IN.roof ? Math.round(IN.roof.y) : null, types: per };
  };
  function enter(R, D) {
    IN.back = { x: W.Player.pos.x, z: W.Player.pos.z, yaw: W.Player.yaw }; IN.inside = R; if (W.Car && W.Car.active) W.Car.exit();
    W.Player.pos.set(R.spawn.x, R.y + 1.8, R.spawn.z); W.Player.vel.set(0, 0, 0); W.Player.yaw = 0; W.Player.fly = false;
    const c = R.type.id === 'club' ? [0xff40d0, 0x40c0ff, 0xffb040] : R.type.id === 'bar' ? [0xffb060, 0xff9040, 0xffd090] : [0xfff4e0, 0xfff4e0, 0xfff4e0];
    lights.forEach((l, i) => { l.visible = true; l.color.setHex(c[i]); l.intensity = R.type.id === 'club' ? 1.2 : 0.45; l.position.set(R.ox + (i - 1) * R.Wd / 3, R.y + R.H - 0.8, R.oz); });
    for (const Q of IN.rooms) if (Q.group) Q.group.visible = Q === R; for (const a of R.anim) a.obj.visible = true;
    IN.curName = (D && D.name) || R.label; W.toast(IN.curName + (R.type.id === 'gun' ? ' · walk to the counter and press E to buy' : ''));
  }
  function leave() { const R = IN.inside; IN.inside = null; if (R) { if (R.group) R.group.visible = false; for (const a of R.anim) a.obj.visible = false; } lights.forEach(l => { l.visible = false; }); W.Player.teleport(IN.back.x, IN.back.z); W.Player.yaw = IN.back.yaw + Math.PI; closeShop(); }
  // ---------------- gun store menu ----------------
  function openShop() {
    const el = IN.shopEl, WP = W.Weapons; W.state = 'shop'; document.exitPointerLock && document.exitPointerLock();
    const row = (g) => { const own = WP.owned.includes(g.id); return `<div class="srow"><div><b>${g.name}</b><small>${g.cls} · dmg ${g.dmg}${g.pellets ? '×' + g.pellets : ''} · ${g.rpm} rpm · mag ${g.mag}${g.auto ? ' · auto' : ''}</small></div>${own ? `<button data-ammo="${g.id}">Ammo ×${g.mag * 3} · $${Math.round(g.price * 0.08)}</button>` : `<button data-buy="${g.id}" ${WP.cash < g.price ? 'disabled' : ''}>$${g.price.toLocaleString()}</button>`}</div>`; };
    el.innerHTML = `<div class="sbox"><h2>AMMO NATION</h2><p class="cashl">Cash: <b>$${WP.cash.toLocaleString()}</b></p><div class="slist">${WP.LIST.map(row).join('')}</div><button class="sclose">Close (Esc)</button><p class="small">After buying: 1-9 / 0 or mouse wheel to pick · left click fire · right click aim · R reload · G holster</p></div>`;
    el.classList.remove('hidden');
    el.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => { const g = WP.LIST.find(x => x.id === b.dataset.buy); if (WP.cash < g.price) return; WP.cash -= g.price; WP.give(g.id); openShop(); });
    el.querySelectorAll('[data-ammo]').forEach(b => b.onclick = () => { const g = WP.LIST.find(x => x.id === b.dataset.ammo), cost = Math.round(g.price * 0.08); if (WP.cash < cost) return; WP.cash -= cost; WP.ammo[g.id].res += g.mag * 3; WP.hudUpdate(); openShop(); });
    el.querySelector('.sclose').onclick = closeShop;
  }
  function closeShop() { if (!IN.shopEl || IN.shopEl.classList.contains('hidden')) return; IN.shopEl.classList.add('hidden'); W.state = 'play'; W.tryLock(); W.Weapons.hudUpdate(); }
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && W.state === 'shop') { e.stopImmediatePropagation(); closeShop(); } }, true);

  // rooms stay hidden unless the player (or a cutscene camera) is actually in one; called every frame from game.js
  IN.vis = function () { if (!IN.rooms.length) return; { const P = W.Player.pos, cp = W.camera ? W.camera.position : P; for (const Q of IN.rooms) if (Q.group) { const inR = (q) => Math.abs(q.y - Q.y - 2) < 12 && Math.abs(q.x - Q.ox) < Q.Wd / 2 + 4 && Math.abs(q.z - Q.oz) < Q.Dp / 2 + 4; const v = Q === IN.inside || inR(P) || inR(cp); if (Q.group.visible !== v) { Q.group.visible = v; for (const a of Q.anim) a.obj.visible = v; } } } };
  // ---------------- per frame ----------------
  IN.update = function (dt) {
    if (!IN.hint) return; const P = W.Player.pos, T = performance.now() / 1000; let near = null, msg = '';
    if (W.state === 'play' && !(W.Car && W.Car.active)) {
      if (IN.inside) { const R = IN.inside; if (Math.hypot(P.x - R.exit.x, P.z - R.exit.z) < 2.2) { near = 'exit'; msg = 'E · Leave ' + (IN.curName || R.label); } else if (R.shop && Math.hypot(P.x - R.shop.x, P.z - R.shop.z) < 3.2) { near = 'shop'; msg = 'E · Buy guns'; } }
      else for (const d of IN.doors) { if (Math.abs(P.x - d.x) > 3 || Math.abs(P.z - d.z) > 3) continue; if (d.y !== undefined && Math.abs(P.y - 1.8 - d.y) > 3) continue; if (d.y === undefined && P.y - 1.8 > W.Terrain.height(P.x, P.z) + 20) continue; if (Math.hypot(P.x - d.x, P.z - d.z) < 2.4) { near = d; msg = 'E · ' + d.label; break; } }
    }
    IN.hint.textContent = msg; IN.hint.classList.toggle('hidden', !msg);
    if (near && W.Input.hit('KeyE')) { W.Input.eat('KeyE'); if (near === 'exit') leave(); else if (near === 'shop') openShop(); else if (near.room) enter(near.room, near); else near.go(); }
    // animate the club
    const R = IN.inside; if (R) for (const a of R.anim) {
      if (a.floor) { const n = a.floor, beat = T * 2.1, C = new THREE.Color(); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = Math.sin(i * 0.9 + beat * 3.1) + Math.cos(j * 0.8 - beat * 2.3) + Math.sin((i + j) * 0.5 + beat * 1.7), pulse = Math.pow(Math.max(0, Math.sin(beat * Math.PI)), 4); C.setHSL(((v + 3) / 6 + T * 0.05) % 1, 1, 0.25 + 0.3 * pulse); a.obj.setColorAt(i * n + j, C); } a.obj.instanceColor.needsUpdate = true; }
      if (a.beam !== undefined) { a.obj.rotation.z = Math.sin(T * 0.9 + a.beam) * 0.7; a.obj.rotation.x = Math.cos(T * 0.7 + a.beam * 1.3) * 0.5; }
    }
    if (R && R.type.id === 'club') lights.forEach((l, i) => { l.intensity = 0.6 + 1.2 * Math.pow(Math.max(0, Math.sin(T * 2.1 * Math.PI + i)), 3); });
  };
})();
