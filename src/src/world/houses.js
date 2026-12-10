// =====================================================================
// Canadian houses: lap siding, asphalt shingles, brick, stone, cedar;
// roofs with eaves, fascia, soffits, gutters and downspouts; trimmed
// windows with grilles and sills; covered porches with steps; attached
// garages and driveways; chimneys; lawns, hedges, maples, mailbox, blue
// recycling box, wood fence, back deck with BBQ, hockey net, flag.
// Replaces showroom designs #13-#18.
// =====================================================================
(function () {
  const W = window.W, BL = W.Buildings, { M, solid, poly, rotp } = BL._;
  const UV = (w, h) => [0, 0, w / 25.6, h / 57.6]; // matches the wall mapping (texture tile = 2.56 m)

  // ---------------- textures (grey-scale, tinted by material colour) ----------------
  function canvasTex(draw, srgb) { const c = document.createElement('canvas'); c.width = c.height = 512; draw(c.getContext('2d'), 512, W.rng(draw.length * 7 + 3)); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 22.5); t.anisotropy = 8; if (srgb !== false) t.encoding = THREE.sRGBEncoding; return t; }
  const TEX = {
    siding: canvasTex((g, S, r) => { const n = 13, h = S / n; for (let i = 0; i < n; i++) { const y = i * h, gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#e9e9e9'); gr.addColorStop(0.85, '#d2d2d2'); gr.addColorStop(1, '#8a8a8a'); g.fillStyle = gr; g.fillRect(0, y, S, h); for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(0,0,0,${r() * 0.04})`; g.fillRect(r() * S, y + r() * h, 30 + r() * 120, 1); } } }),
    shingle: canvasTex((g, S, r) => { g.fillStyle = '#1e1e1e'; g.fillRect(0, 0, S, S); const rows = 18, h = S / rows; for (let i = 0; i < rows; i++) { const off = (i % 2) * 18; for (let x = -off; x < S; x += 36) { const v = 70 + r() * 50; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x + 1, i * h + 1, 34, h - 2); for (let k = 0; k < 25; k++) { const u = v + (r() - 0.5) * 60; g.fillStyle = `rgb(${u},${u},${u})`; g.fillRect(x + r() * 34, i * h + r() * h, 2, 2); } } g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, i * h + h - 3, S, 3); } }),
    brick: canvasTex((g, S, r) => { g.fillStyle = '#bdb6aa'; g.fillRect(0, 0, S, S); const rows = 34, h = S / rows; for (let i = 0; i < rows; i++) { const off = (i % 2) * 22; for (let x = -off; x < S; x += 44) { const k = 0.8 + r() * 0.35; g.fillStyle = `rgb(${Math.round(150 * k)},${Math.round(72 * k)},${Math.round(52 * k)})`; g.fillRect(x + 1.5, i * h + 1.5, 41, h - 3); } } }),
    stone: canvasTex((g, S, r) => { g.fillStyle = '#6a6762'; g.fillRect(0, 0, S, S); for (let i = 0; i < 160; i++) { const w = 30 + r() * 70, h = 18 + r() * 30, v = 110 + r() * 90; g.fillStyle = `rgb(${v},${v * 0.96},${v * 0.9})`; g.beginPath(); g.ellipse(r() * S, r() * S, w / 2, h / 2, 0, 0, 7); g.fill(); } }),
    cedar: canvasTex((g, S, r) => { const n = 20, w = S / n; for (let i = 0; i < n; i++) { const k = 0.8 + r() * 0.35; g.fillStyle = `rgb(${Math.round(150 * k)},${Math.round(98 * k)},${Math.round(62 * k)})`; g.fillRect(i * w, 0, w, S); for (let j = 0; j < 30; j++) { g.fillStyle = `rgba(60,30,10,${r() * 0.15})`; g.fillRect(i * w + r() * w, 0, 1, S); } g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(i * w, 0, 2, S); } }),
    garage: canvasTex((g, S, r) => { g.fillStyle = '#ececec'; g.fillRect(0, 0, S, S); for (let i = 1; i < 4; i++) { g.fillStyle = '#9a9a9a'; g.fillRect(0, i * S / 4 - 3, S, 6); } for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.strokeStyle = '#c4c4c4'; g.lineWidth = 4; g.strokeRect(j * S / 4 + 14, i * S / 4 + 14, S / 4 - 28, S / 4 - 28); } }),
    asphalt: canvasTex((g, S, r) => { g.fillStyle = '#3a3a3c'; g.fillRect(0, 0, S, S); for (let i = 0; i < 9000; i++) { const v = 40 + r() * 50; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * S, r() * S, 2, 2); } }),
    wood: canvasTex((g, S, r) => { const n = 10, h = S / n; for (let i = 0; i < n; i++) { const k = 0.8 + r() * 0.3; g.fillStyle = `rgb(${Math.round(140 * k)},${Math.round(100 * k)},${Math.round(70 * k)})`; g.fillRect(0, i * h, S, h); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, i * h + h - 3, S, 3); } })
  };
  const BUMP = { siding: 0.035, shingle: 0.05, brick: 0.04, stone: 0.06, cedar: 0.03, wood: 0.025, garage: 0.02 };
  // colour variants: BL.houseVar maps a material key to a replacement colour (used by the neighbourhood generator)
  const tm = (key, tex, color, rough) => { if (BL.houseVar && BL.houseVar[key] !== undefined) { color = BL.houseVar[key]; key = key + '_' + color.toString(16); } return tm0(key, tex, color, rough); };
  const tm0 = (key, tex, color, rough) => { BL._.mats['h_' + key] = BL._.mats['h_' + key] || (() => { const m = new THREE.MeshStandardMaterial({ map: TEX[tex], color, roughness: rough || 0.85, side: THREE.DoubleSide, vertexColors: true }); if (BUMP[tex]) { m.bumpMap = TEX[tex]; m.bumpScale = BUMP[tex]; } m.userData.tint = tex === 'siding'; W.noFlip(m); BL.envMats.push(m); return m; })(); return BL._.mats['h_' + key]; };
  const glassM = () => BL._.mats.h_glass || (BL._.mats.h_glass = (() => { const m = new THREE.MeshStandardMaterial({ color: 0x4e6272, roughness: 0.08, metalness: 0.35, envMapIntensity: 1.4, side: THREE.DoubleSide, vertexColors: true }); BL.envMats.push(m); return m; })());
  const litM = () => BL._.mats.h_lit || (BL._.mats.h_lit = (() => { const m = new THREE.MeshStandardMaterial({ color: 0x1a2530, roughness: 0.1, metalness: 0.3, emissive: 0xffc07a, emissiveIntensity: 1, side: THREE.DoubleSide, vertexColors: true }); BL.emissive.push(m); return m; })());

  // ---------------- parts ----------------
  // gable roof along x with eaves overhang, fascia, soffit, gutters + downspouts
  function gable(G, x, y, z, w, d, pitch, roofM, trimM, o) {
    o = o || {}; const ov = o.ov || 0.5, W2 = w / 2 + ov, D2 = d / 2 + ov, h = pitch * (d / 2 + ov), len = Math.hypot(D2, h), m = M();
    const A = [x - W2, y, z - D2], B = [x + W2, y, z - D2], C = [x + W2, y + h, z], D = [x - W2, y + h, z], E = [x - W2, y, z + D2], F = [x + W2, y, z + D2];
    const n1 = new THREE.Vector3(0, D2, -h).normalize().toArray(), n2 = new THREE.Vector3(0, D2, h).normalize().toArray();
    G.quad(roofM, B, A, D, C, n1, UV(w + 2 * ov, len)); G.quad(roofM, E, F, C, D, n2, UV(w + 2 * ov, len));
    // gable ends (wall material), soffits, fascia, gutters
    const gm = o.gableM || trimM; for (const s of [-1, 1]) { const gx = x + s * w / 2; G.tri(gm, [gx, y, z - d / 2], [gx, y, z + d / 2], [gx, y + pitch * d / 2, z], [s, 0, 0], [s, 0, 0], [s, 0, 0], [0, 0], [d / 25.6, 0], [d / 51.2, pitch * d / 2 / 57.6]); }
    for (const s of [-1, 1]) { G.quad(trimM, [x - W2, y - 0.02, z + s * (d / 2)], [x + W2, y - 0.02, z + s * (d / 2)], [x + W2, y - 0.02, z + s * D2], [x - W2, y - 0.02, z + s * D2], [0, -1, 0], [0, 0, 1, 1]);
      G.box(trimM, x, y - 0.22, z + s * D2, w + 2 * ov, 0.24, 0.05); G.box(m.white, x, y - 0.3, z + s * (D2 + 0.08), w + 2 * ov, 0.14, 0.14);
      for (const e of [-1, 1]) G.box(m.white, x + e * (W2 - 0.1), 0.1, z + s * (d / 2 + 0.12), 0.08, y - 0.4, 0.08); }
    // rake trim on gable ends
    for (const e of [-1, 1]) for (const s of [-1, 1]) { const ax = x + e * W2, p0 = [ax, y - 0.05, z + s * D2], p1 = [ax, y + h - 0.05, z]; G.quad(trimM, p0, p1, [p1[0], p1[1] + 0.22, p1[2]], [p0[0], p0[1] + 0.22, p0[2]], [e, 0, 0], [0, 0, 1, 1]); }
    return y + h;
  }
  // hip roof (all four sides slope)
  function hip(G, x, y, z, w, d, pitch, roofM, trimM) {
    const ov = 0.55, W2 = w / 2 + ov, D2 = d / 2 + ov, h = pitch * D2, ridge = Math.max(0, W2 - D2), m = M();
    const P = { a: [x - W2, y, z - D2], b: [x + W2, y, z - D2], c: [x + W2, y, z + D2], d: [x - W2, y, z + D2], r0: [x - ridge, y + h, z], r1: [x + ridge, y + h, z] };
    const nz = (s) => new THREE.Vector3(0, D2, s * h).normalize().toArray(), nx = (s) => new THREE.Vector3(s * h, W2 - ridge || 1, 0).normalize().toArray(), len = Math.hypot(D2, h);
    G.quad(roofM, P.b, P.a, P.r0, P.r1, nz(-1), UV(2 * W2, len)); G.quad(roofM, P.d, P.c, P.r1, P.r0, nz(1), UV(2 * W2, len));
    G.tri(roofM, P.a, P.d, P.r0, nx(-1), nx(-1), nx(-1), [0, 0], [2 * D2 / 25.6, 0], [D2 / 25.6, len / 57.6]); G.tri(roofM, P.c, P.b, P.r1, nx(1), nx(1), nx(1), [0, 0], [2 * D2 / 25.6, 0], [D2 / 25.6, len / 57.6]);
    for (const s of [-1, 1]) { G.box(trimM, x, y - 0.22, z + s * D2, 2 * W2, 0.24, 0.05); G.box(trimM, x + s * W2, y - 0.22, z, 0.05, 0.24, 2 * D2); G.box(m.white, x, y - 0.3, z + s * (D2 + 0.08), 2 * W2, 0.14, 0.14); }
    G.quad(trimM, P.a, P.b, P.c, P.d, [0, -1, 0], [0, 0, 1, 1]);
    for (const [ex, ez] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) G.box(m.white, x + ex * (W2 - 0.1), 0.1, z + ez * (d / 2 + 0.12), 0.08, y - 0.4, 0.08);
  }
  // window with trim, sill, grille; lit at night on some
  function win(G, x, y, z, w, h, face, o) {
    o = o || {}; const m = M(), trim = o.trim || m.white, rot = face, lit = W.hash(Math.round(x * 13 + z * 7), Math.round(y * 10 + w), 9) < (o.lit || 0.45);
    const P = (lx, lz) => rotp([lx, lz], rot, x, z);
    const c = P(0, 0.06), s = P(0, 0.12);
    G.box(trim, c[0], y - 0.12, c[1], w + 0.3, h + 0.24, 0.1, rot);                    // trim frame
    G.box(lit ? litM() : glassM(), s[0], y, s[1], w, h, 0.04, rot);                    // pane
    const sl = P(0, 0.2); G.box(trim, sl[0], y - 0.2, sl[1], w + 0.45, 0.08, 0.3, rot);  // sill
    if (o.grille !== false) { const g1 = P(0, 0.15); G.box(trim, g1[0], y, g1[1], 0.05, h, 0.03, rot); G.box(trim, g1[0], y + h / 2 - 0.025, g1[1], w, 0.05, 0.03, rot); }
    if (o.shutters) for (const sx of [-1, 1]) { const q = P(sx * (w / 2 + 0.38), 0.08); G.box(o.shutters, q[0], y, q[1], 0.5, h, 0.05, rot); }
  }
  function door(G, x, z, rot, color, o) { if (BL.houseVar && BL.houseVar.door !== undefined) color = BL.houseVar.door;
    o = o || {}; const m = M(), P = (lx, lz) => rotp([lx, lz], rot, x, z), y = o.y || 0.5, c = P(0, 0.06);
    G.box(m.white, c[0], y - 0.05, c[1], 1.35, 2.35, 0.1, rot); const d = P(0, 0.12); G.box(solid('door' + color, color, 0.5, 0.1), d[0], y, d[1], 0.95, 2.1, 0.06, rot);
    const k = P(0.35, 0.17); G.box(solid('brass', 0xc8a24a, 0.3, 0.9), k[0], y + 1.0, k[1], 0.06, 0.06, 0.06, rot);
    if (o.sidelight) for (const sx of [-1, 1]) { const q = P(sx * 0.6, 0.12); G.box(litM(), q[0], y + 0.2, q[1], 0.22, 1.8, 0.04, rot); }
    const l = P(0.85, 0.15); G.box(m.glow, l[0], y + 1.85, l[1], 0.16, 0.3, 0.12, rot, [2.2, 1.6, 0.9]);
  }
  function chimney(G, x, y0, y1, z) { const br = tm('brick', 'brick', 0xffffff); G.box(br, x, y0, z, 1.1, y1 - y0, 0.8); G.box(solid('chcap', 0x6b6b6b, 0.8), x, y1, z, 1.3, 0.15, 1.0); G.box(M().dark, x, y1 + 0.15, z, 0.35, 0.5, 0.35); }
  function porch(G, x, z, w, d, y, roofY, posts, roofM) {
    const m = M(), wd = tm('deck', 'wood', 0xb48a64, 0.8);
    G.box(wd, x, 0, z, w, y, d); for (let i = 1; i <= Math.ceil(y / 0.18); i++) G.box(wd, x, 0, z + d / 2 + i * 0.28 - 0.14, 1.8, y - (i - 1) * 0.18, 0.28);
    for (let i = 0; i < posts; i++) { const px = x - w / 2 + 0.2 + i * (w - 0.4) / (posts - 1); G.box(m.white, px, y, z + d / 2 - 0.2, 0.2, roofY - y, 0.2); }
    for (const s of [-1, 1]) { G.box(m.white, x + s * (w / 2 - 0.1), y + 0.9, z, 0.06, 0.06, d - 0.4); }
    G.box(roofM || m.roof, x, roofY, z, w + 0.4, 0.18, d + 0.4); G.box(m.white, x, roofY - 0.25, z + d / 2 + 0.15, w + 0.4, 0.25, 0.08);
  }
  function yard(G, w, depth, front, o) {
    if (G.lotW) o = Object.assign({}, o, { lot: G.lotW });
    const m = M(), hedge = solid('hedge', 0x2a4a1c, 0.95);
    // lawn (real grass grows here), hedges, mailbox, blue box, fence, maple
    G.lawn = { x0: -o.lot / 2 + 0.5, x1: o.lot / 2 - 0.5, z0: -depth / 2 - 14, z1: front - 0.5 };
    for (let i = 0; i < 4; i++) G.box(hedge, -w / 2 + 1 + i * 1.3, -0.3, depth / 2 + 0.8, 1.3, 1.25, 0.9);
    const mx = o.lot / 2 - 2.5; G.box(m.frame, mx, -0.3, front - 0.8, 0.08, 1.4, 0.08); G.box(solid('mailbox', 0x2c2c2c, 0.5, 0.5), mx, 1.1, front - 0.8, 0.3, 0.3, 0.55);
    G.box(solid('bluebox', 0x1f5fbf, 0.6), mx - 1.2, -0.3, front - 0.9, 0.55, 0.65, 0.4);
    /* backyard fence is draped on the terrain per house (ashino.js buildFences) */
    G.trees = [['maple', -o.lot / 2 + 4, front - 3.5, 0.9], ['oak', o.lot / 2 - 5, -depth / 2 - 9, 0.85]];
    G.solid = { x0: -w / 2 - 0.3, x1: w / 2 + 0.3, z0: -depth / 2 - 0.3, z1: depth / 2 + 0.3 };
  }
  function foundation(G, w, d, x, z) { G.box(solid('found', 0x9a968e, 0.9), x || 0, -0.3, z || 0, w + 0.06, 0.8, d + 0.06); for (const s of [-1, 1]) G.box(glassM(), (x || 0) + s * w / 4, 0.05, (z || 0) + d / 2 + 0.04, 0.9, 0.35, 0.03); }

  // driveway from the garage (local z = zh) to the lot line (G.front, default 12); the street builder cuts the curb there
  function drive(G, x, zh, w) {
    // sloped slab: garage floor level at the house, sidewalk level (G.lineY, default 0.15) at the lot line
    const zf = G.front || 12, yA = 0.02, yB = G.lineY !== undefined ? G.lineY : 0.15, mt = tm('drive', 'asphalt', 0xffffff, 0.9), x0 = x - w / 2, x1 = x + w / 2, n = [0, 1, 0];
    G.quad(mt, [x0, yA, zh], [x0, yB, zf], [x1, yB, zf], [x1, yA, zh], n, [0, 0, w / 25.6, (zf - zh) / 57.6]);
    for (const sx of [x0, x1]) G.quad(mt, [sx, -0.3, zh], [sx, -0.3, zf], [sx, yB, zf], [sx, yA, zh], [sx === x0 ? -1 : 1, 0, 0], [0, 0, 1, 0.1]);
    (G.drives = G.drives || []).push({ x, w }); (G.paved = G.paved || []).push([x - w / 2, x + w / 2, zh - 0.5, zf + 0.2]);
  }
  // front walk: pavers from the porch steps to the driveway or the sidewalk
  function frontWalk(G, x0, z0, x1, z1) {
    const pv = tm('pavers', 'brick', 0xb8ab98, 0.9), dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), a = Math.atan2(dx, dz);
    G.box(pv, (x0 + x1) / 2, -0.23, (z0 + z1) / 2, 1.3, 0.28, L, a); { const ed = tm('paveredge', 'brick', 0x8a7f72, 0.9), c = Math.cos(a), s = Math.sin(a); for (const e of [-1, 1]) G.box(ed, (x0 + x1) / 2 + c * e * 0.7, -0.215, (z0 + z1) / 2 - s * e * 0.7, 0.14, 0.285, L, a); } const n = Math.max(1, Math.ceil(L / 1.5)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, cx = x0 + dx * t, cz = z0 + dz * t; (G.paved = G.paved || []).push([cx - 0.8, cx + 0.8, cz - 0.8, cz + 0.8]); }
  }

  // ---------------- the houses ----------------
  const HOUSES = [
    { name: 'Two-Storey Family Home', kind: 'House · 2 storeys + double garage', lot: 34, setback: 24, build(G) { const m = M(), sid = tm('sid_gray', 'siding', 0xb9c2c6), stone = tm('stone', 'stone', 0xffffff), sh = tm('sh_char', 'shingle', 0x6f6f72), trim = m.white, w = 12, d = 10;
      foundation(G, w, d); G.box(sid, 0, 0.5, 0, w, 5.6, d); G.box(stone, 0, 0.5, d / 2 + 0.03, w, 1.1, 0.06);
      gable(G, 0, 6.1, 0, w, d, 0.55, sh, trim, { gableM: sid });
      // attached double garage (stone front, panelled door, driveway)
      G.box(sid, -w / 2 - 3.5, 0, 0.5, 7, 3.1, 9); gable(G, -w / 2 - 3.5, 3.1, 0.5, 7, 9, 0.4, sh, trim, { gableM: sid, ov: 0.35 });
      G.box(tm('garage', 'garage', 0xffffff, 0.5), -w / 2 - 3.5, 0, 5.02, 5.2, 2.3, 0.06); G.box(m.white, -w / 2 - 3.5, 2.3, 5.04, 5.5, 0.2, 0.08); G.box(m.glow, -w / 2 - 0.4, 2.0, 5.1, 0.15, 0.25, 0.1, 0, [2.2, 1.6, 0.9]);
      drive(G, -w / 2 - 3.5, 5, 6); frontWalk(G, 1.5, d / 2 + 2.9, -w / 2 - 0.4, 9.5);
      porch(G, 1.5, d / 2 + 1.1, 5.5, 2.2, 0.55, 3.2, 3, sh); door(G, 1.5, d / 2, 0, 0x7a1f1f, { sidelight: true });
      for (const x of [-3.5, 4.5]) win(G, x, 1.3, d / 2, 1.6, 1.5, 0); for (const x of [-3.5, 0.5, 4.5]) win(G, x, 4.0, d / 2, 1.4, 1.4, 0);
      for (const x of [-3.5, 0, 3.5]) { win(G, x, 1.3, -d / 2, 1.4, 1.4, Math.PI); win(G, x, 4.0, -d / 2, 1.4, 1.4, Math.PI); } win(G, w / 2, 1.3, 0, 1.2, 1.4, Math.PI / 2); win(G, w / 2, 4.0, 0, 1.2, 1.4, Math.PI / 2);
      chimney(G, w / 2 - 1, 0, 9.5, -1.5);
      const dk = tm('deck', 'wood', 0xb48a64, 0.8); G.box(dk, 2, 0, -d / 2 - 2, 7, 0.6, 4); G.box(m.frame, 4.5, 0.6, -d / 2 - 2.8, 1.2, 1.0, 0.6); // back deck + BBQ
      G.box(solid('hockeynet', 0xd03030, 0.6), -w / 2 - 3.5, -0.27, 10, 1.8, 1.2, 0.08); // driveway hockey net
      yard(G, w, d, 12, { lot: 34 }); G.solid = { x0: -w / 2 - 7.3, x1: w / 2 + 0.3, z0: -d / 2 - 0.3, z1: d / 2 + 0.3 }; } },
    { name: 'West Coast Modern', kind: 'House · cedar + black, carport', lot: 34, setback: 24, build(G) { const m = M(), cedar = tm('cedar', 'cedar', 0xffffff, 0.75), black = tm('sid_black', 'siding', 0x2b2b2d, 0.6), metal = solid('metalroof', 0x2a2c2e, 0.45, 0.6), w = 14, d = 11;
      foundation(G, w, d); G.box(black, -1.5, 0.5, 0, 11, 3.2, d); G.box(cedar, 3, 3.7, -0.5, 10, 3.0, 9);
      // shed roofs with deep overhangs
      const sh = (x, y, z, ww, dd, rise) => { G.quad(metal, [x - ww / 2, y, z + dd / 2], [x + ww / 2, y, z + dd / 2], [x + ww / 2, y + rise, z - dd / 2], [x - ww / 2, y + rise, z - dd / 2], new THREE.Vector3(0, dd, rise).normalize().toArray(), [0, 0, 1, 1]); G.box(m.frame, x, y - 0.15, z + dd / 2, ww, 0.3, 0.1); };
      sh(-1.5, 3.75, 0, 12.4, d + 1.6, 0.9); sh(3, 6.75, -0.5, 11.4, 10.6, 1.2);
      // big glass walls
      G.box(m.frame, -1.5, 0.6, d / 2 + 0.03, 8.2, 2.9, 0.06); G.box(litM(), -1.5, 0.7, d / 2 + 0.07, 7.8, 2.6, 0.04); for (let i = -3; i <= 3; i += 2) G.box(m.frame, -1.5 + i, 0.7, d / 2 + 0.1, 0.08, 2.6, 0.05);
      G.box(glassM(), 3, 4.0, 4.06, 8, 2.3, 0.04); G.box(m.glassRail, 3, 3.7, 4.6, 8, 1.0, 0.04);
      door(G, 4, d / 2, 0, 0x3a2a1c);
      G.box(m.frame, -w / 2 - 3, 2.9, 3, 6.5, 0.25, 7); for (const [x, z] of [[-w / 2 - 6, 6.2], [-w / 2 - 0.3, 6.2]]) G.box(m.frame, x, -0.3, z, 0.15, 3.2, 0.15); // carport
      drive(G, -w / 2 - 3, 4, 6); frontWalk(G, 4, d / 2 + 0.6, 4, G.front || 12);
      for (let i = 0; i < 6; i++) if (i < 2 || i > 3) G.box(solid('planter', 0x5a5a5a, 0.9), 2 + i * 0.9 + (i > 3 ? 0.6 : -0.4), -0.3, d / 2 + 2.5, 0.8, 0.6, 0.8);
      yard(G, w, d, 12, { lot: 34 }); G.solid = { x0: -w / 2 - 0.3, x1: w / 2 + 0.3, z0: -d / 2 - 0.3, z1: d / 2 + 0.3 }; } },
    { name: 'Row Townhouses', kind: 'Townhouses · 3 storeys ×5', lot: 44, setback: 22, build(G) { const m = M(), sh = tm('sh_brown', 'shingle', 0x6a5a50), cols = [0xc9b79c, 0x8fa3ad, 0xb1a28a, 0x9aa38f, 0xc7c0b5];
      for (let i = 0; i < 5; i++) { const x = (i - 2) * 7.6, sid = tm('town' + i, 'siding', cols[i]), br = tm('brick', 'brick', 0xffffff);
        foundation(G, 7.4, 11, x, 0); G.box(br, x, 0.5, 0, 7.4, 3.2, 11); G.box(sid, x, 3.7, 0, 7.4, 6, 11); gable(G, x, 9.7, 0, 7.4, 11, 0.6, sh, m.white, { gableM: sid, ov: 0.3 });
        // bay window + dormer
        G.box(sid, x + 1.6, 3.9, 5.9, 3, 2.6, 0.9); win(G, x + 1.6, 4.4, 6.35, 2.4, 1.6, 0); G.box(sh, x + 1.6, 6.5, 5.9, 3.3, 0.15, 1.2);
        win(G, x + 1.6, 1.3, 5.5, 1.8, 1.5, 0); win(G, x - 1.5, 7.2, 5.5, 1.3, 1.3, 0);
        door(G, x - 2, 5.5, 0, [0x1d3557, 0x2a6f4b, 0x7a1f1f, 0x222222, 0x8a5a1a][i], { y: 1.2 }); for (let k = 0; k < 6; k++) G.box(solid('stoop', 0x9a968e, 0.9), x - 2, -0.3, 5.7 + k * 0.3, 1.6, 1.5 - k * 0.25, 0.3); G.box(m.frame, x - 2.85, 0, 6.5, 0.05, 1.6, 1.9);
        win(G, x, 1.4, -5.5, 1.6, 1.4, Math.PI); win(G, x, 5.0, -5.5, 1.6, 1.4, Math.PI); }
      G.lawn = { x0: -21, x1: 21, z0: -18, z1: 11 }; G.trees = [['maple', -18, 9, 0.8], ['maple', 18, 9, 0.8]]; G.solid = { x0: -19.2, x1: 19.2, z0: -5.8, z1: 6.6 }; } },
    { name: 'Montreal Triplex', kind: 'Triplex · outdoor spiral stairs', lot: 28, setback: 21, build(G) { const m = M(), br = tm('brick', 'brick', 0xffffff), iron = solid('iron', 0x1a1a1a, 0.5, 0.8), w = 10, d = 14;
      foundation(G, w, d); G.box(br, 0, 0.5, 0, w, 10, d); G.box(solid('cornice', 0x6b5a4a, 0.7), 0, 10.5, 0, w + 0.6, 0.6, d + 0.6); G.cap(m.roof, poly.rect(w, d), 10.5);
      // balconies on each floor with iron railings + the famous outdoor stairs
      for (const y of [3.7, 7.0]) { G.box(m.wood, 0, y, d / 2 + 0.8, w, 0.15, 1.6); G.box(iron, 0, y + 0.15, d / 2 + 1.55, w, 0.05, 0.05); G.box(iron, 0, y + 1.05, d / 2 + 1.55, w, 0.05, 0.05); for (let x = -w / 2; x <= w / 2; x += 0.25) G.box(iron, x, y + 0.15, d / 2 + 1.55, 0.03, 0.9, 0.03); }
      for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 1.6, y = 0.3 + i * 0.29; G.box(iron, -2.5 + Math.cos(a) * 0.9, y, d / 2 + 2.2 + Math.sin(a) * 0.9, 0.9, 0.06, 0.35, -a); } G.cyl(iron, -2.5, 0, d / 2 + 2.2, 0.06, 7.2, 8);
      for (const y of [1.3, 4.6, 7.9]) { win(G, 2.5, y, d / 2, 1.3, 1.9, 0, { grille: false }); door(G, -0.8, d / 2, 0, 0x2a4a6a, { y: y - 0.8 }); }
      for (const y of [1.3, 4.6, 7.9]) for (const x of [-2.5, 2.5]) win(G, x, y, -d / 2, 1.3, 1.7, Math.PI);
      G.lawn = { x0: -13, x1: 13, z0: -16, z1: d / 2 + 6.5 }; G.trees = [['maple', 4.5, d / 2 + 4.2, 0.75]]; G.solid = { x0: -w / 2 - 0.3, x1: w / 2 + 0.3, z0: -d / 2 - 0.3, z1: d / 2 + 0.3 }; } },
    { name: 'Vancouver Special', kind: 'House · 2 storeys, brick + stucco', lot: 30, setback: 24, build(G) { const m = M(), stuc = solid('vstucco', 0xd9d2c0, 0.85, 0), br = tm('brick', 'brick', 0xffffff), sh = tm('sh_black', 'shingle', 0x4a4a4c), w = 13, d = 16;
      foundation(G, w, d); G.box(br, 0, 0.5, 0, w, 2.6, d); G.box(stuc, 0, 3.1, 0.4, w + 0.6, 3, d + 0.8); gable(G, 0, 6.1, 0.4, w + 0.6, d + 0.8, 0.22, sh, m.white, { gableM: stuc, ov: 0.6 });
      G.box(m.glassRail, 0, 3.2, d / 2 + 1.0, 10, 1.0, 0.05); G.box(m.white, 0, 3.1, d / 2 + 0.6, 10.5, 0.15, 1.0);
      for (const x of [-4, 0, 4]) win(G, x, 4.0, d / 2 + 0.8, 2.2, 1.6, 0, { grille: false });
      G.box(tm('garage', 'garage', 0xffffff, 0.5), -3, 0.5, d / 2 + 0.04, 3.2, 2.2, 0.06); G.box(tm('garage', 'garage', 0xffffff, 0.5), 1, 0.5, d / 2 + 0.04, 3.2, 2.2, 0.06); door(G, 4.5, d / 2, 0, 0x5a3a2a, { y: 0.5 });
      drive(G, -1, d / 2, 7.5); frontWalk(G, 4.5, d / 2 + 0.4, 4.5, (G.front || 12.5));
      for (const x of [-4, 0, 4]) win(G, x, 4.0, -d / 2 - 0.4, 1.6, 1.4, Math.PI);
      yard(G, w, d, 12.5, { lot: 30 }); } },
    { name: 'Prairie Bungalow', kind: 'House · 1 storey, hip roof', lot: 30, setback: 24, build(G) { const m = M(), sid = tm('sid_cream', 'siding', 0xe3d9be), br = tm('brick', 'brick', 0xffffff), sh = tm('sh_green', 'shingle', 0x5f6b5c), shut = solid('shutter', 0x2f4f3a, 0.7), w = 14, d = 9;
      foundation(G, w, d); G.box(sid, 0, 0.5, 0, w, 2.9, d); G.box(br, -2.5, 0.5, d / 2 + 0.04, 9, 2.9, 0.06);
      hip(G, 0, 3.4, 0, w, d, 0.5, sh, m.white);
      win(G, -3.5, 1.4, d / 2 + 0.05, 3.2, 1.6, 0, { shutters: shut, grille: false }); win(G, 4.2, 1.4, d / 2, 1.3, 1.3, 0, { shutters: shut });
      porch(G, 1.5, d / 2 + 0.9, 3, 1.8, 0.4, 2.8, 2, sh); door(G, 1.5, d / 2, 0, 0x1d3557);
      for (const x of [-4, 0, 4]) win(G, x, 1.4, -d / 2, 1.3, 1.3, Math.PI); chimney(G, -4, 0, 6.4, -1);
      // detached single garage at the back + gravel-edged driveway
      G.box(sid, w / 2 + 3, 0, -2, 4.5, 2.7, 6.5); gable(G, w / 2 + 3, 2.7, -2, 4.5, 6.5, 0.45, sh, m.white, { gableM: sid, ov: 0.3 }); G.box(tm('garage', 'garage', 0xffffff, 0.5), w / 2 + 3, 0, 1.27, 3.2, 2.2, 0.06);
      drive(G, w / 2 + 3, 1.4, 3.6); frontWalk(G, 1.5, d / 2 + 2.3, 1.5, G.front || 12);
      // flagpole
      G.cyl(m.white, -5.5, 0, d / 2 + 4, 0.05, 6, 8); G.box(solid('flagred', 0xd52b1e, 0.8), -5.5 + 0.8, 4.8, d / 2 + 4, 1.5, 0.9, 0.02); G.box(solid('flagwhite', 0xf2f2f2, 0.8), -5.5 + 0.8, 4.8, d / 2 + 4.005, 0.75, 0.9, 0.02);
      yard(G, w, d, 12, { lot: 30 }); G.solid = { x0: -w / 2 - 0.3, x1: w / 2 + 5.4, z0: -d / 2 - 0.3, z1: d / 2 + 0.3 }; } },
    { name: 'Modern Townhomes', kind: 'Townhomes · 3 storeys ×5, rooftop decks', lot: 42, setback: 18, build(G) { const m = M(), ced = tm('cedar', 'cedar', 0xffffff, 0.75), blk = tm('sid_black', 'siding', 0x2b2b2d, 0.6), wht = tm('sid_white', 'siding', 0xe8e6e0, 0.8), troof = solid('troof', 0x3b3b3d, 0.9), plant = solid('planter', 0x56565a, 0.8), hedge = solid('hedge', 0x2a4a1c, 0.95), stoop = solid('stoop', 0x9a968e, 0.9), d = 12, w = 7.8, H = 9.4;
      for (let i = 0; i < 5; i++) { const x = (i - 2) * 8, wall = i % 2 ? blk : wht;
        foundation(G, w, d, x, 0); G.box(wall, x, 0.5, 0, w, H, d); G.box(ced, x + (i % 2 ? 1.9 : -1.9), 0.5, d / 2 + 0.08, 3.4, H, 0.16);
        G.box(m.frame, x + w / 2 + 0.1, 0.4, 0.2, 0.25, H + 0.6, d + 0.6);                                   // party-wall fin
        win(G, x + 1.6, 1.4, d / 2, 2.6, 1.7, 0, { grille: false, trim: m.frame }); door(G, x - 2.1, d / 2 + 0.02, 0, [0x222222, 0xc9a227, 0x1d3557, 0x7a1f1f, 0x2a6f4b][i], { y: 1.0 });
        for (let k = 0; k < 4; k++) G.box(stoop, x - 2.1, -0.3, d / 2 + 0.3 + k * 0.32, 1.7, 1.3 - k * 0.32, 0.32);
        for (const fy of [4.2, 7.2]) { win(G, x - 1.7, fy, d / 2, 2.4, 1.9, 0, { grille: false, trim: m.frame }); win(G, x + 1.8, fy, d / 2, 2.4, 1.9, 0, { grille: false, trim: m.frame }); win(G, x, fy, -d / 2, 3.2, 1.7, Math.PI, { grille: false, trim: m.frame }); }
        // juliet balcony, rooftop deck with glass rail + stair hatch
        G.box(m.frame, x + 1.8, 3.95, d / 2 + 0.35, 2.8, 0.12, 0.6); G.box(m.glassRail, x + 1.8, 4.07, d / 2 + 0.62, 2.8, 1.0, 0.04);
        G.box(troof, x, H + 0.5, 0, w, 0.25, d); G.box(m.glassRail, x, H + 0.75, d / 2 - 0.1, w - 0.2, 1.05, 0.04); G.box(wall, x - 2, H + 0.75, -3.5, 2.4, 2.5, 3); G.box(troof, x - 2, H + 3.25, -3.5, 2.7, 0.15, 3.3);
        G.box(plant, x + 2.2, -0.3, d / 2 + 2.6, 2.6, 0.95, 0.8); G.box(hedge, x + 2.2, 0.65, d / 2 + 2.6, 2.4, 0.35, 0.6); }
      G.lawn = { x0: -21, x1: 21, z0: -18.5, z1: 11.5 }; G.trees = [['maple', -17, 10, 0.75], ['birch', -1, 10.5, 0.6], ['maple', 17, 10, 0.75], ['oak', 10, -12, 0.7]]; G.solid = { x0: -20.1, x1: 20.1, z0: -6.3, z1: 7.6 }; } },
    { name: 'Craftsman Duplex', kind: 'Duplex · 2 storeys, twin porches', lot: 24, setback: 24, build(G) { const m = M(), sid = tm('sid_sage', 'siding', 0x9aa88f), sh = tm('sh_char', 'shingle', 0x6f6f72), w = 16, d = 12;
      foundation(G, w, d, 0, 0); G.box(sid, 0, 0.5, 0, w, 5.6, d); gable(G, 0, 6.1, 0, w, d, 0.55, sh, m.white, { gableM: sid });
      for (const s of [-1, 1]) { porch(G, s * 4, d / 2 + 1.2, 5.6, 2.4, 0.6, 3.1, 3); door(G, s * 5.2, d / 2 + 0.02, 0, s < 0 ? 0x7a1f1f : 0x1d3557, { y: 0.6 });
        win(G, s * 2.6, 1.3, d / 2, 1.6, 1.6, 0, { shutters: solid('shutter', 0x2f4f3a, 0.7) }); win(G, s * 2.8, 3.9, d / 2, 1.4, 1.3, 0); win(G, s * 5.6, 3.9, d / 2, 1.4, 1.3, 0);
        win(G, s * w / 2, 2.0, 0, 1.4, 1.4, s * Math.PI / 2); win(G, s * 3.5, 1.6, -d / 2, 1.6, 1.4, Math.PI); win(G, s * 3.5, 4.0, -d / 2, 1.6, 1.3, Math.PI);
        G.box(solid('bluebox', 0x1f5fbf, 0.6), s * 9.5, -0.3, 11.2, 0.55, 0.65, 0.4); }
      chimney(G, 0, 5, 9.6, -2.5);
      
      G.lawn = { x0: -11.5, x1: 11.5, z0: -18.5, z1: 11.5 }; G.trees = [['maple', -8, 10.5, 0.8], ['oak', 6, -13, 0.8]]; G.solid = { x0: -w / 2 - 0.3, x1: w / 2 + 0.3, z0: -d / 2 - 0.3, z1: d / 2 + 2.6 }; } },
    { name: 'Wood-frame Condo', kind: 'Condo · 4 storeys, brick podium, balconies', lot: 46, setback: 16, build(G) { const m = M(), br = tm('brick_red', 'brick', 0xb46a52), sA = tm('sid_white', 'siding', 0xe8e6e0, 0.8), sB = tm('sid_slate', 'siding', 0x5d6b78, 0.7), troof = solid('troof', 0x3b3b3d, 0.9), w = 42, d = 16, F = 3.0;
      foundation(G, w, d, 0, 0); G.box(br, 0, 0.5, 0, w, 3.6, d);
      for (let b = 0; b < 7; b++) { const x = -w / 2 + 3 + b * 6, wall = (b === 1 || b === 5) ? sB : sA; G.box(wall, x, 4.1, 0, 6, F * 3, d);
        for (let f = 0; f < 3; f++) { const y = 4.1 + f * F + 0.9; win(G, x - 1.3, y, d / 2, 1.5, 1.6, 0, { grille: false, trim: m.frame }); win(G, x + 1.4, y, -d / 2, 2.2, 1.6, Math.PI, { grille: false, trim: m.frame });
          if (b % 2 === 0) { G.box(m.frame, x + 1.3, y - 0.95, d / 2 + 0.75, 3.0, 0.18, 1.5); G.box(m.glassRail, x + 1.3, y - 0.77, d / 2 + 1.48, 3.0, 1.0, 0.04); win(G, x + 1.3, y - 0.3, d / 2, 1.0, 2.2, 0, { grille: false, trim: m.frame }); } else win(G, x + 1.3, y, d / 2, 1.5, 1.6, 0, { grille: false, trim: m.frame }); }
        if (b !== 3) { win(G, x, 1.4, d / 2, 3.6, 1.8, 0, { grille: false, trim: m.frame }); } }
      G.box(troof, 0, 13.1, 0, w + 0.6, 0.35, d + 0.6); G.box(m.white, 0, 13.45, d / 2 + 0.25, w + 0.6, 0.5, 0.1);
      G.box(m.frame, 0, 3.4, d / 2 + 1.1, 6, 0.2, 2.2); door(G, -0.7, d / 2 + 0.02, 0, 0x222222, { y: 0.5, sidelight: true }); door(G, 0.7, d / 2 + 0.02, 0, 0x222222, { y: 0.5 });
      G.box(M().concrete, 8, 13.45, -2, 4, 1.6, 3); G.box(M().concrete, -12, 13.45, 1, 3, 1.2, 2);
      const plant = solid('planter', 0x56565a, 0.8), hedge = solid('hedge', 0x2a4a1c, 0.95); for (const s of [-1, 1]) { G.box(plant, s * 12, -0.3, d / 2 + 2.2, 14, 0.8, 1.2); G.box(hedge, s * 12, 0.5, d / 2 + 2.2, 13.6, 0.5, 1.0); }
      G.lawn = { x0: -23, x1: 23, z0: -20, z1: 11.5 }; G.trees = [['maple', -19, 10, 0.8], ['maple', 19, 10, 0.8], ['oak', -10, -14, 0.8], ['spruce', 12, -15, 0.8]]; G.solid = { x0: -21.3, x1: 21.3, z0: -8.3, z1: 9.8 }; } }
  ];
  // swap them into the showroom catalogue (positions 13-18)
  BL.HOUSES = HOUSES;
  const D = BL.DESIGNS, first = D.findIndex(d => d.name === 'Suburban House');
  if (first >= 0) D.splice(first, 6, ...HOUSES);
})();
