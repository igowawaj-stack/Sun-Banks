// =====================================================================
// Places: one-off landmarks and secrets around Tanop City.
//  * Tanop FC Arena on the big point in the inlet: bowl stands, roof,
//    floodlights, LED screen, plaza, parking and its own access road.
//  * Run-down spots in odd corners: shacks, a dead trailer, junk, burn
//    barrels, chain-link fences, graffiti.
//  * Stash garages: sports cars locked behind keypads. Each code is
//    spray-painted somewhere at the run-down spot next to it. Walk up to the
//    keypad, press E, type the code.
// =====================================================================
(function () {
  const W = window.W, PL = (W.Places = { garages: [] });
  const BX = () => W.Buildings._;
  const solid = (k, c, r, m) => BX().solid(k, c, r, m);

  // ---------------- helpers ----------------
  function blockedFn(T) {
    return (x, z, sea) => (W.blockedHard && W.blockedHard(x, z)) || W.Terrain.height(x, z) < 2.6 || W.coastDist(x, z) < (sea || 25) || W.roadAt(x, z) || !W.City.ok(x, z) || inBlock(T, x, z);
  }
  function inBlock(T, x, z) { const dx = x - T.x, dq = z - T.z; let u = dx * T.c + dq * T.s, v = -dx * T.s + dq * T.c; if (W.City.fromW && T.id === 'tanop') [u, v] = W.City.fromW(x, z); const B = W.City.built; if (!inBlock.ix || inBlock.ix.src !== B || inBlock.ix.n !== B.length) { const m = new Map(); for (const b of B) for (let i = Math.floor((b.u0 - 3) / 100); i <= Math.floor((b.u1 + 3) / 100); i++) for (let j = Math.floor((b.v0 - 3) / 100); j <= Math.floor((b.v1 + 3) / 100); j++) { const k = i * 100003 + j; let a = m.get(k); if (!a) m.set(k, a = []); a.push(b); } inBlock.ix = { src: B, n: B.length, m }; }   // spatial index: was a loop over every block per call
    const cell = inBlock.ix.m.get(Math.floor(u / 100) * 100003 + Math.floor(v / 100)); if (cell) for (const b of cell) if (u > b.u0 - 3 && u < b.u1 + 3 && v > b.v0 - 3 && v < b.v1 + 3) return true; return false; }
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; };

  // ---------------- stadium ----------------
  function findSite(T, blocked, minR) {
    let best = null; const HP = (W.City && W.City.highway && W.City.highway.P) || [];
    for (let x = T.bb[0] - 500; x < T.bb[1] + 500; x += 25) for (let z = T.bb[2] - 500; z < T.bb[3] + 500; z += 25) {
      if (W.cityWeight(x, z, 420) < 0.8 || W.polyDist(T.poly, x, z) < 30 || W.polyDist(T.poly, x, z) > 700 || blocked(x, z)) continue;
      // clearance to the highway (deck + piers + a margin), so the bowl can never sit on or under it
      let dH = 1e9; for (let i = 0; i < HP.length; i += 2) { const d = Math.hypot(HP[i].x - x, HP[i].z - z); if (d < dH) dH = d; } if (dH < 60) continue;
      // ring samples no more than 6 m apart, so no road can slip between two of them
      let R = 0; for (let r = 20; r <= 150; r += 10) { if (r > dH - 45) break; let ok = true; for (let a = 0; a < 6.283; a += Math.min(0.3, 6 / r)) if (blocked(x + Math.cos(a) * r, z + Math.sin(a) * r)) { ok = false; break; } if (!ok) break; R = r; }
      const score = Math.min(R, 110) - Math.hypot(x - T.x, z - T.z) / 15; if (R >= minR && (!best || score > best.score)) best = { x, z, R, score };
    }
    return best;
  }
  function pitchTex() {
    return canvasTex(1024, 664, (g, w, h) => {
      for (let i = 0; i < 18; i++) { g.fillStyle = i % 2 ? '#2f7d32' : '#3a8f3c'; g.fillRect(i * w / 18, 0, w / 18 + 1, h); }
      const sx = w / 117, sz = h / 80, X = (m) => (m + 58.5) * sx, Z = (m) => (m + 40) * sz; g.strokeStyle = '#f4f4f0'; g.lineWidth = 3.5;
      g.strokeRect(X(-52.5), Z(-34), 105 * sx, 68 * sz); g.beginPath(); g.moveTo(X(0), Z(-34)); g.lineTo(X(0), Z(34)); g.stroke();
      g.beginPath(); g.ellipse(X(0), Z(0), 9.15 * sx, 9.15 * sz, 0, 0, 6.3); g.stroke();
      for (const s of [-1, 1]) { const gx = s * 52.5; g.strokeRect(Math.min(X(gx), X(gx - s * 16.5)), Z(-20.15), 16.5 * sx, 40.3 * sz); g.strokeRect(Math.min(X(gx), X(gx - s * 5.5)), Z(-9.15), 5.5 * sx, 18.3 * sz);
        g.beginPath(); g.arc(X(gx - s * 11), Z(0), 3, 0, 6.3); g.fillStyle = '#f4f4f0'; g.fill(); g.beginPath(); g.ellipse(X(gx - s * 11), Z(0), 9.15 * sx, 9.15 * sz, 0, s > 0 ? 2.2 : -0.93, s > 0 ? 4.07 : 0.93); g.stroke(); }
      g.beginPath(); g.arc(X(0), Z(0), 3, 0, 6.3); g.fill();
    });
  }
  function seatTex() {
    return canvasTex(256, 256, (g, w, h) => { for (let r = 0; r < 16; r++) { g.fillStyle = r % 2 ? '#3a0a0e' : '#2a2a2e'; g.fillRect(0, r * 16, w, 16); for (let c = 0; c < 32; c++) { g.fillStyle = (r + c) % 7 === 0 ? '#1a1a1a' : '#b3191f'; g.fillRect(c * 8 + 1, r * 16 + 3, 6, 9); } } });
  }
  function matchTex() {
    const d = new Date(), sat = new Date(d); sat.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
    const day = sat.toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase();
    return canvasTex(1024, 384, (g, w, h) => {
      g.fillStyle = '#05080d'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b3121b'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#9fb3c8'; g.font = 'bold 40px Arial, sans-serif'; g.fillText('NEXT HOME MATCH', w / 2, 52);
      g.fillStyle = '#ffffff'; g.font = '900 92px Impact, Arial Black, sans-serif'; g.fillText('TANOP FC  vs  YORK UNITED', w / 2, 160);
      g.fillStyle = '#ffd23f'; g.font = 'bold 74px Arial, sans-serif'; g.fillText(day + '  ·  7:30 PM', w / 2, 262);
      g.fillStyle = '#ff3a46'; g.font = 'bold 34px Arial, sans-serif'; g.fillText('TIDE ARENA  ·  KICK-OFF UNDER THE LIGHTS', w / 2, 334);
    });
  }
  function clubSign() {
    return canvasTex(2048, 384, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      // crest: shield with a wave and a star
      const cx = 190, cy = h / 2; g.save(); g.translate(cx, cy);
      g.beginPath(); g.moveTo(-120, -150); g.lineTo(120, -150); g.lineTo(120, 20); g.quadraticCurveTo(120, 120, 0, 165); g.quadraticCurveTo(-120, 120, -120, 20); g.closePath();
      g.fillStyle = '#b3121b'; g.fill(); g.lineWidth = 14; g.strokeStyle = '#f4f4f0'; g.stroke();
      g.beginPath(); g.moveTo(-105, 30); for (let x = -105; x <= 105; x += 5) g.lineTo(x, 30 + Math.sin(x / 22) * 18); g.lineTo(105, 110); g.quadraticCurveTo(0, 175, -105, 110); g.closePath(); g.fillStyle = '#0d2a52'; g.fill();
      g.strokeStyle = '#f4f4f0'; g.lineWidth = 8; g.beginPath(); for (let x = -100; x <= 100; x += 5) g.lineTo(x, 60 + Math.sin(x / 22 + 1) * 14); g.stroke();
      g.fillStyle = '#f4f4f0'; g.beginPath(); for (let q = 0; q < 10; q++) { const a = -Math.PI / 2 + q * Math.PI / 5, r = q % 2 ? 22 : 52; g.lineTo(Math.cos(a) * r, -60 + Math.sin(a) * r); } g.fill();
      g.font = '900 34px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.fillText('EST 1926', 0, -2); g.restore();
      // lettering: bold condensed caps with a red keyline, underline rule, sub line
      g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = '900 230px Impact, Arial Black, sans-serif';
      g.lineJoin = 'round'; g.lineWidth = 18; g.strokeStyle = '#b3121b'; g.strokeText('TANOP FC', 360, h / 2 - 30); g.fillStyle = '#ffffff'; g.fillText('TANOP FC', 360, h / 2 - 30);
      g.fillStyle = '#b3121b'; g.fillRect(366, h - 92, 1620, 10);
      g.fillStyle = '#d8dde4'; g.font = 'bold 62px Arial, sans-serif'; g.fillText('T I D E   A R E N A', 372, h - 42);
    });
  }
  function signTex(text, sub, col) {
    return canvasTex(1024, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.shadowColor = col; g.shadowBlur = 30; g.fillStyle = '#fff'; g.font = '900 150px Impact, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 - 20); g.fillStyle = col; g.font = 'bold 44px Arial, sans-serif'; g.fillText(sub, w / 2, h - 34); });
  }
  function buildStadium(ctx, blocked) {
    const { T, tileG, m, rnd } = ctx, site = findSite(T, blocked, 72); if (!site) return null;
    // orientation: put the long axis where the land is longest
    let rot = 0, bestL = 0;
    for (let a = 0; a < Math.PI; a += Math.PI / 12) { let L = 0; for (const sd of [-1, 1]) for (let r = 10; r < 260; r += 10) { if (blocked(site.x + Math.cos(a) * r * sd, site.z + Math.sin(a) * r * sd)) break; L += 10; } if (L > bestL) { bestL = L; rot = a; } }
    const x = site.x, z = site.z, ca = Math.cos(rot), sa = Math.sin(rot), L2W = (lx, lz) => [x + lx * ca - lz * sa, z + lx * sa + lz * ca], yrot = -rot;
    const y = W.Terrain.height(x, z) + 0.25, G = new (BX().Geo)(0, 0, 0, 0), B = BX(), stands = Math.min(30, site.R - 62);
    // proper rounded rectangle (counter-clockwise, corners bulge outward), offset outward by ox
    const rrect = (w, d, r, seg) => { const o = [], cs = [[w / 2 - r, d / 2 - r, 0], [-w / 2 + r, d / 2 - r, Math.PI / 2], [-w / 2 + r, -d / 2 + r, Math.PI], [w / 2 - r, -d / 2 + r, Math.PI * 1.5]]; for (const [cx, cz, a0] of cs) for (let i = 0; i <= seg; i++) { const a = a0 + i / seg * Math.PI / 2; o.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } return o; };
    const ring = (ox) => { const r0 = rrect(117 + ox * 2, 80 + ox * 2, 14 + ox, 6); return (B.ccw ? B.ccw(r0) : r0).map(p => L2W(p[0], p[1])); };
    // pitch
    const ptx = pitchTex(), pm = new THREE.MeshStandardMaterial({ map: ptx, emissiveMap: ptx, emissive: 0x000000, roughness: 0.95, side: THREE.DoubleSide, vertexColors: true }); PL.pitchMat = pm; W.noFlip && W.noFlip(pm);
    { const A = L2W(-58.5, -40), Bq = L2W(58.5, -40), Cq = L2W(58.5, 40), Dq = L2W(-58.5, 40); G.quad(pm, [A[0], y + 0.06, A[1]], [Bq[0], y + 0.06, Bq[1]], [Cq[0], y + 0.06, Cq[1]], [Dq[0], y + 0.06, Dq[1]], [0, 1, 0], [0, 0, 1, 1]); }
    // goals
    const white = solid('goalw', 0xf4f4f0, 0.4), net = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
    for (const s of [-1, 1]) { for (const t of [-3.66, 3.66]) { const p = L2W(s * 52.5, t); G.box(white, p[0], y, p[1], 0.12, 2.44, 0.12, yrot); } const cb = L2W(s * 52.5, 0); G.box(white, cb[0], y + 2.38, cb[1], 0.12, 0.12, 7.44, yrot); const nb = L2W(s * 54.3, 0); G.box(net, nb[0], y, nb[1], 0.05, 2.4, 7.3, yrot); }
    // stands: lower + upper tiers, concourse, fascia LED ribbon, outer shell, roof
    const st = seatTex(), seats = new THREE.MeshStandardMaterial({ map: st, emissiveMap: st, emissive: 0x666666, roughness: 0.8, side: THREE.DoubleSide, vertexColors: true }); W.noFlip(seats);
    const conc = B.M().concrete, shell = B.facadeMat('silver'), roofM = solid('roofmem', 0xe9e9e6, 0.55), dark = B.M().dark, glow = B.M().glow;
    const d1 = stands * 0.45, d2 = stands;
    // real stepped seating (one riser + tread per row) instead of one stretched textured slope: no smearing, no flicker
    const seatR = solid('seatred', 0xb3191f, 0.7), seatG = solid('seatgrey', 0x3a3d44, 0.7), seatB = solid('seatblue', 0x1f4fb8, 0.6);
    const rows = (oa, ob, ya, yb, mats) => { const n = Math.max(2, Math.round((ob - oa) / 0.9)); for (let i = 0; i < n; i++) { const o0 = oa + (ob - oa) * i / n, o1 = oa + (ob - oa) * (i + 1) / n, h0 = ya + (yb - ya) * i / n, h1 = ya + (yb - ya) * (i + 1) / n, mt = mats[Math.floor(i / 4) % mats.length];
      G.prism(conc, ring(o0), h0, h1); G.annulus(mt, ring(o0), ring(o1), h1, true); } };
    rows(0, d1, y + 1.2, y + 1.2 + d1 * 0.55, [seatR, seatR, seatG]); G.prism(conc, ring(0), y, y + 1.2);
    G.annulus(conc, ring(d1), ring(d1 + 3), y + 1.2 + d1 * 0.55, true); G.prism(glow, ring(d1 + 0.05), y + 1.2 + d1 * 0.55 + 0.1, y + 1.2 + d1 * 0.55 + 0.9, { col: [1, 0.15, 0.2] });
    const y2 = y + 1.2 + d1 * 0.55 + 1.5; rows(d1 + 3, d2, y2, y2 + (d2 - d1 - 3) * 0.62, [seatB, seatB, seatG]);
    const yt = y2 + (d2 - d1 - 3) * 0.62; G.prism(shell, ring(d2), y, yt + 2); G.cap(conc, ring(d2), y + 0.02, true);
    G.annulus(roofM, ring(-9), ring(d2 + 1.5), yt + 6, true); G.annulus(roofM, ring(-9), ring(d2 + 1.5), yt + 5.6, false); G.prism(roofM, ring(d2 + 1.5), yt + 2, yt + 6); G.prism(dark, ring(-9), yt + 5.2, yt + 6);
    for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283, r1 = ring(d2 + 1)[Math.floor(k / 16 * ring(d2 + 1).length)]; G.cyl(conc, r1[0], yt + 1, r1[1], 0.5, 5, 8); }
    // floodlights, name sign, LED screen
    // roof-mounted LED floodlights all round the roof's inner edge (like modern arenas), aimed at the pitch
    const lampRing = ring(6.2), housing = solid('floodhouse', 0x2a2d31, 0.5, 0.6), nL = lampRing.length;
    let acc = 0; for (let k = 0; k < nL; k++) { const a = lampRing[k], b = lampRing[(k + 1) % nL], seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let t = acc; t < seg; t += 4.2) { const f = t / seg, px = W.lerp(a[0], b[0], f), pz = W.lerp(a[1], b[1], f), rr = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
        G.box(housing, px, yt + 4.75, pz, 1.7, 0.55, 0.9, rr); G.box(glow, px, yt + 4.68, pz, 1.5, 0.08, 0.75, rr, [1, 0.98, 0.92]); PL.lampPts = (PL.lampPts || 0) + 1; }
      acc = (acc - seg) % 4.2; if (acc < 0) acc += 4.2; }
    // club sign: backlit fascia with crest and channel lettering, mounted flush on the straight side of the shell
    const signM = new THREE.MeshStandardMaterial({ map: clubSign(), emissiveMap: null, emissive: 0x000000, roughness: 0.4, metalness: 0.2, transparent: true, side: THREE.DoubleSide });
    const signG = new THREE.MeshBasicMaterial({ map: signM.map, transparent: true, toneMapped: false, depthWrite: false, opacity: 0, side: THREE.DoubleSide });
    for (const sd of [-1, 1]) { const sp = L2W(0, sd * (40 + d2 + 0.35)), sw = Math.min(54, 117 + 2 * d2 - 2 * (14 + d2) - 6), sh = sw / 5.33, sy = yt - 1.5 - sh / 2;
      const back = L2W(0, sd * (40 + d2 + 0.12)); G.box(solid('signback', 0x141619, 0.5, 0.4), back[0], sy - sh / 2 - 0.4, back[1], sw + 1.2, sh + 0.8, 0.25, yrot + (sd < 0 ? 0 : 0));
      for (const mat of [signM, signG]) { const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), mat); mesh.position.set(sp[0], sy, sp[1]); mesh.rotation.y = yrot + (sd < 0 ? Math.PI : 0); if (mat === signG) mesh.renderOrder = 2; ctx.scene.add(mesh); } }
    PL.signGlow = signG;
    // BC Place style: inner roof lip with a blue LED band, and a 4-sided scoreboard hung over centre field on cables
    G.prism(glow, ring(-9.2), yt + 5.2, yt + 5.55, { col: [0.25, 0.6, 2.6] });
    { const sy = yt + 5, bw = 22, bh = 8, bd = 16, c0 = L2W(0, 0); G.box(dark, c0[0], sy - bh - 0.6, c0[1], bw + 1, bh + 1.2, bd + 1, yrot);
      for (const [ox, oz] of [[-4, -3], [4, -3], [-4, 3], [4, 3]]) { const q = L2W(ox, oz); G.box(B.M().frame, q[0], sy + 0.6, q[1], 0.12, yt + 6 - sy, 0.12, yrot); }
      // matchday board: next fixture + date, not adverts
      const fx = matchTex(), fm = new THREE.MeshBasicMaterial({ map: fx, toneMapped: false, side: THREE.DoubleSide });
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, ww = k % 2 ? bd : bw, off = (k % 2 ? bw / 2 : bd / 2) + 0.55, f = [Math.sin(a + yrot) * off, Math.cos(a + yrot) * off];
        const me = new THREE.Mesh(new THREE.PlaneGeometry(ww - 0.4, bh - 0.4), fm); me.position.set(c0[0] + f[0], sy - bh / 2, c0[1] + f[1]); me.rotation.y = yrot + a; ctx.scene.add(me); } }
    // plaza + parking
    G.annulus(B.M().concrete, ring(d2), ring(d2 + 16), y + 0.03, true);
    for (let k = 0; k < 24; k++) { const rr = ring(d2 + 12), p = rr[Math.floor(k / 24 * rr.length)]; G.cyl(dark, p[0], y, p[1], 0.12, 7, 6); G.box(glow, p[0], y + 7, p[1], 0.9, 0.2, 0.9, 0, [1, 0.93, 0.8]); }
    // ---- parking all around: lots on every side the land allows (stalls, tree islands, lamps, pay booths) ----
    const lots = [];
    const lotFits = (lx0, lx1, lz0, lz1) => { for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) { const q = L2W(lx0 + (lx1 - lx0) * a / 4, lz0 + (lz1 - lz0) * b / 4); if (blocked(q[0], q[1], 8)) return false; } return true; };
    const OX = 58.5 + d2 + 18, OZ = 40 + d2 + 18;
    for (const side of ['+z', '-z', '+x', '-x']) {
      let got = null;
      for (const depth of [62, 50, 38]) { for (const frac of [1, 0.8, 0.6]) { for (const shift of [0, -0.25, 0.25]) {
        let r;
        if (side === '+z' || side === '-z') { const half = (OX - 8) * frac, c = shift * OX, sz = side === '+z' ? 1 : -1; r = [c - half, c + half, sz > 0 ? OZ : -OZ - depth, sz > 0 ? OZ + depth : -OZ]; }
        else { const half = (OZ - 8) * frac, c = shift * OZ, sx = side === '+x' ? 1 : -1; r = [sx > 0 ? OX : -OX - depth, sx > 0 ? OX + depth : -OX, c - half, c + half]; }
        if (lotFits(r[0], r[1], r[2], r[3])) { got = r; break; } } if (got) break; } if (got) break; }
      if (got) lots.push(got);
    }
    // one big lot: the side closest to the city streets (the one the road reaches)
    if (lots.length > 1) { const st = (W.City.streetList || []).map(s => [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2]), dist = (l) => { const c = L2W((l[0] + l[1]) / 2, (l[2] + l[3]) / 2); let b = 1e9; for (const s of st) b = Math.min(b, Math.hypot(s[0] - c[0], s[1] - c[1])); return b; }; lots.sort((a, b) => dist(a) - dist(b)); lots.length = 1; }
    const P3 = (lx, lz, yy) => { const q = L2W(lx, lz); return [q[0], yy, q[1]]; };
    PL.lotEntrances = [];
    const streets = (W.City.streetList || []).map(s => [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2]), nearStreet = (qx, qz) => { let b = 1e9; for (const s of streets) b = Math.min(b, Math.hypot(s[0] - qx, s[1] - qz)); return b; };
    PL.lotLinks = [];
    lots.forEach(([a0, a1, b0, b1], li) => {
      // the lot sits level at the highest ground under it, with a kerbed edge that steps down to the grass
      let ly = y + 0.05; for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) { const q = L2W(a0 + (a1 - a0) * a / 4, b0 + (b1 - b0) * b / 4); ly = Math.max(ly, W.Terrain.height(q[0], q[1]) + 0.05); }
      // entrance: on the edge that faces away from the stadium and toward the city streets, over dry land
      const edgesL = [[[a0, a1, b0, b0], [0, -1]], [[a0, a1, b1, b1], [0, 1]], [[a0, a0, b0, b1], [-1, 0]], [[a1, a1, b0, b1], [1, 0]]];
      let ent = -1, bestS = 1e9;
      edgesL.forEach(([[e0, e1, f0, f1], [nx, nz]], k) => { const mx = (e0 + e1) / 2, mz = (f0 + f1) / 2; if (mx * nx + mz * nz < 0) return; const out = L2W(mx + nx * 22, mz + nz * 22); if (blocked(out[0], out[1], 8) && !W.roadAt(out[0], out[1])) return; const s = nearStreet(out[0], out[1]); if (s < bestS) { bestS = s; ent = k; } });
      // link edge: faces the neighbouring lot so a driveway can join the lots together
      let link = -1; if (lots.length > 1) { const o = lots[li === 0 ? 1 : 0], ocx = (o[0] + o[1]) / 2, ocz = (o[2] + o[3]) / 2, cx0 = (a0 + a1) / 2, cz0 = (b0 + b1) / 2; let bd = -2; edgesL.forEach(([[e0, e1, f0, f1], [nx, nz]], k) => { if (k === ent) return; const dx = ocx - cx0, dz = ocz - cz0, l = Math.hypot(dx, dz) || 1, dd = (dx * nx + dz * nz) / l; const mx = (e0 + e1) / 2, mz = (f0 + f1) / 2, out = L2W(mx + nx * 14, mz + nz * 14); if (W.Terrain.height(out[0], out[1]) < 2.4) return; if (dd > bd) { bd = dd; link = k; } }); }
      if (link >= 0) { const [[e0, e1, f0, f1], [nx, nz]] = edgesL[link], mx = (e0 + e1) / 2, mz = (f0 + f1) / 2, w0 = L2W(mx, mz), wn = L2W(mx + nx, mz + nz); PL.lotLinks[li] = { x: w0[0], z: w0[1], nx: wn[0] - w0[0], nz: wn[1] - w0[1], y: ly }; }
      if (ent >= 0) { const [[e0, e1, f0, f1], [nx, nz]] = edgesL[ent], mx = (e0 + e1) / 2, mz = (f0 + f1) / 2, w0 = L2W(mx, mz), wn = L2W(mx + nx, mz + nz); PL.lotEntrances.push({ x: w0[0], z: w0[1], nx: wn[0] - w0[0], nz: wn[1] - w0[1], y: ly }); }
      G.quad(m.asphalt, P3(a0, b0, ly), P3(a1, b0, ly), P3(a1, b1, ly), P3(a0, b1, ly), [0, 1, 0], [a0 / 6, b0 / 6, a1 / 6, b1 / 6]);
      // kerb ring (top + face + skirt to the ground), with a gap at the entrance
      const kerb = (x0, z0, x1, z1, ox, oz) => { const A = P3(x0, z0, ly + 0.15), Bq = P3(x1, z1, ly + 0.15), C = P3(x1 + ox, z1 + oz, ly + 0.15), D = P3(x0 + ox, z0 + oz, ly + 0.15); G.quad(m.curb, A, Bq, C, D, [0, 1, 0], [0, 0, 1, 1]);
        const gA = W.Terrain.height(C[0], C[2]) - 0.3, gB = W.Terrain.height(D[0], D[2]) - 0.3; G.quad(m.curb, [D[0], Math.min(gB, ly - 0.2), D[2]], [C[0], Math.min(gA, ly - 0.2), C[2]], C, D, [0, 1, 0], [0, 0, 1, 1]); };
      edgesL.forEach(([[e0, e1, f0, f1], [nx, nz]], k) => { const ox = nx * 0.3, oz = nz * 0.3;
        if (k !== ent) { kerb(e0, f0, e1, f1, ox, oz); return; }
        const mx = (e0 + e1) / 2, mz = (f0 + f1) / 2, tx = Math.sign(e1 - e0), tz = Math.sign(f1 - f0), gap = 6;
        kerb(e0, f0, mx - tx * gap, mz - tz * gap, ox, oz); kerb(mx + tx * gap, mz + tz * gap, e1, f1, ox, oz); });
      const along = (a1 - a0) >= (b1 - b0);     // stall rows run along the long side
      const [s0, s1, t0, t1] = along ? [a0, a1, b0, b1] : [b0, b1, a0, a1]; let t = t0 + 0.5, row = 0;
      const PP = (s, tt) => along ? P3(s, tt, ly + 0.02) : P3(tt, s, ly + 0.02);
      while (t + 5.3 <= t1) {
        for (let s = s0 + 2; s <= s1 - 2; s += 2.7) { const A = PP(s - 0.06, t), Bq = PP(s + 0.06, t), C = PP(s + 0.06, t + 5.2), D = PP(s - 0.06, t + 5.2); G.quad(m.white, A, Bq, C, D, [0, 1, 0], [0, 0, 1, 1]); }
        t += 5.5; row++;
        if (row % 2 === 0 && t + 7 < t1) { for (let s = s0 + 16; s < s1 - 10; s += 28) { const q = along ? L2W(s, t - 0.3) : L2W(t - 0.3, s); G.box(m.curb, q[0], ly, q[1], 2.2, 0.17, 1.6, yrot); W.Veg.addStatic('maple', q[0], ly + 0.17, q[1], 0.6 + rnd() * 0.2); const lp = along ? L2W(s + 1.5, t - 0.3) : L2W(t - 0.3, s + 1.5); G.cyl(dark, lp[0], ly, lp[1], 0.12, 9, 6); G.box(glow, lp[0], ly + 8.9, lp[1], 1.4, 0.15, 0.5, yrot, [1, 0.92, 0.75]); } }
        if (row % 2 === 1) t += 7;
      }
      const bq = L2W(a0 + 4, b0 + 3); G.box(solid('booth', 0xd8d2c4, 0.7), bq[0], ly, bq[1], 2.2, 2.6, 2.2, yrot); G.box(dark, bq[0], ly + 2.6, bq[1], 2.8, 0.2, 2.8, yrot);
      const c = L2W((a0 + a1) / 2, (b0 + b1) / 2); W.exclude(c[0], c[1], yrot, (a1 - a0) / 2 + 1, (b1 - b0) / 2 + 1, true); W.City.claim(c[0], c[1], Math.max(a1 - a0, b1 - b0) / 2 + 2);
      if (W.Net) W.Net.addPad([L2W(a0, b0), L2W(a1, b0), L2W(a1, b1), L2W(a0, b1)], ly);
      for (let s = 0; s < 1; s += 0.025) for (const [ex0, ez0, ex1, ez1, ox, oz] of [[a0, b0, a1, b0, 0, -1], [a0, b1, a1, b1, 0, 1], [a0, b0, a0, b1, -1, 0], [a1, b0, a1, b1, 1, 0]]) {
        const d = 3 + rnd() * 5, q = L2W(W.lerp(ex0, ex1, s) + ox * d, W.lerp(ez0, ez1, s) + oz * d); if (blocked(q[0], q[1], 6)) continue; const h = W.Terrain.height(q[0], q[1]), r = rnd();
        W.Veg.addStatic(r < 0.45 ? 'maple' : r < 0.7 ? 'spruce' : r < 0.88 ? 'bush' : 'rock', q[0], h - 0.1, q[1], r < 0.88 ? 0.6 + rnd() * 0.4 : 0.4 + rnd() * 0.5); }
    });
    PL.stadiumLots = lots.length;
    G.build(ctx.scene, true);
    const outer = 58.5 + d2 + 16, outerZ = 40 + d2 + 16;
    W.exclude(x, z, yrot, 58.5 + d2 + 2, 40 + d2 + 2, true); W.City.claim(x, z, Math.max(outer, outerZ) + 6);
    // collision that follows the real curved outer wall (short wall segments all the way round)
    { const R = ring(d2); for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.2) continue; const ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      (W.addSolid || (s => W.solids.push(s)))({ x: mx, z: mz, c: Math.cos(ang), s: Math.sin(ang), x0: -L / 2 - 0.3, x1: L / 2 + 0.3, z0: -0.6, z1: 0.6 }); } }
    PL.stadium = { x, y, z, rot, R: Math.max(outer, outerZ) };
    let roads = 0; const av = { corners: [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => L2W(sx * (OX + 75), sz * (OZ + 75))), x, z, R: Math.max(outer, outerZ), inside: (qx, qz) => { const dx = qx - x, dz = qz - z, lx = dx * ca + dz * sa, lz = -dx * sa + dz * ca; return Math.abs(lx) < outer + 2 && Math.abs(lz) < outerZ + 2; } }, failed = [];
    for (const e of PL.lotEntrances) if (windyRoad(ctx, e, av)) roads++; else failed.push(e);
    // a lot with no street route branches off the first lot road instead
    for (const e of failed) if (PL.roadPaths && PL.roadPaths[0] && windyRoad(ctx, e, av, spurStarts(PL.roadPaths[0]))) { roads++; PL.spurs = (PL.spurs || 0) + 1; }
    if (!roads) accessRoad(ctx, x, z, y, Math.max(outer, outerZ)); PL.stadiumRoads = roads;

    // parkland: a winding footpath loop round the stadium, benches, picnic tables, a playground and flower beds
    { const G2 = new (BX().Geo)(0, 0, 0, 0), ring2 = []; const RR = PL.stadium.R + 60;
      for (let a = 0; a <= 6.2832 + 0.01; a += 0.12) { const r = RR + Math.sin(a * 3 + 1) * 14, px = x + Math.cos(a) * r * 1.15, pz = z + Math.sin(a) * r * 0.95; if (blocked(px, pz, 12)) { if (ring2.length > 6) { W.Roads.build(G2, ring2.slice(), [{ t: 'walk', w: 3, style: 'pavers' }], { lights: true, trees: false, step: 3, noExclude: false }); } ring2.length = 0; continue; } ring2.push([px, pz]); }
      if (ring2.length > 6) W.Roads.build(G2, ring2, [{ t: 'walk', w: 3, style: 'pavers' }], { lights: true, trees: false, step: 3 });
      const wood = solid('benchwood', 0x7a5a3c, 0.8), frame = BX().M().frame, flowers = [solid('flowers_r', 0xc8264a, 0.9), solid('flowers_y', 0xe8c23a, 0.9), solid('flowers_p', 0x9a3ad0, 0.9)], soil = solid('soil', 0x3a2a1c, 1);
      for (let k = 0; k < 40; k++) { const a = rnd() * 6.283, r = PL.stadium.R + 25 + rnd() * 120, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (blocked(px, pz, 12)) continue; const py = W.Terrain.height(px, pz), rr = rnd() * 6.28, t = rnd();
        if (t < 0.45) { G2.box(wood, px, py + 0.45, pz, 1.8, 0.08, 0.5, rr); for (const s of [-0.75, 0.75]) { const q = BX().rotp([s, 0], rr, px, pz); G2.box(frame, q[0], py, q[1], 0.08, 0.45, 0.45, rr); } const bk = BX().rotp([0, -0.25], rr, px, pz); G2.box(wood, bk[0], py + 0.55, bk[1], 1.8, 0.45, 0.06, rr); }
        else if (t < 0.75) { G2.box(wood, px, py + 0.72, pz, 1.9, 0.06, 0.8, rr); for (const s of [-0.65, 0.65]) { const q = BX().rotp([0, s], rr, px, pz); G2.box(wood, q[0], py + 0.42, q[1], 1.9, 0.05, 0.3, rr); } }
        else { G2.cyl(soil, px, py, pz, 2.4, 0.3, 14); G2.cyl(flowers[Math.floor(rnd() * 3)], px, py + 0.3, pz, 2.1, 0.25, 14); } }
      // playground near the plaza
      for (let tries = 0; tries < 20; tries++) { const a = rnd() * 6.283, r = PL.stadium.R + 30, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (blocked(px, pz, 15)) continue; const py = W.Terrain.height(px, pz);
        G2.box(solid('sandbox', 0xd8c59a, 1), px, py, pz, 12, 0.12, 9, 0); G2.box(solid('play_r', 0xd0442c, 0.6), px - 2, py, pz, 2.4, 2.2, 2.4, 0); G2.box(solid('play_y', 0xe2b33a, 0.6), px - 2, py + 2.2, pz, 2.8, 0.2, 2.8, 0); G2.box(solid('play_b', 0x2f6fb5, 0.6), px + 1.2, py + 0.9, pz, 3.2, 0.12, 0.8, 0);
        for (const s of [-1, 1]) G2.box(frame, px + 3.5, py, pz + s * 1.6, 0.1, 2.4, 0.1, 0); G2.box(frame, px + 3.5, py + 2.4, pz, 0.1, 0.1, 3.3, 0); W.City.claim(px, pz, 8); break; }
      G2.build(ctx.scene, true); }
    // the rest of the point: parkland with tree clusters
    for (let k = 0; k < 6000; k++) { const fx = x + (rnd() - 0.5) * 1100, fz = z + (rnd() - 0.5) * 1100; if (W.polyDist(T.poly, fx, fz) < 10 || W.cityWeight(fx, fz, 420) < 0.5 || blocked(fx, fz, 10)) continue; const r = rnd(), sp = r < 0.35 ? 'spruce' : r < 0.55 ? 'pine' : r < 0.7 ? 'maple' : r < 0.8 ? 'oak' : r < 0.95 ? 'bush' : 'rock'; W.Veg.addStatic(sp, fx, W.Terrain.height(fx, fz) - 0.1, fz, sp === 'rock' ? 0.4 + rnd() * 0.6 : 0.8 + rnd() * 0.7); }
    for (let k = 0; k < 520; k++) { const cl = Math.floor(rnd() * 30), a = cl / 30 * 6.283 + (rnd() - 0.5) * 0.12, r = PL.stadium.R + 40 + (cl * 37 % 220) + (rnd() - 0.5) * 18, tx = x + Math.cos(a) * r, tz = z + Math.sin(a) * r; if (blocked(tx, tz, 12) || W.cityWeight(tx, tz, 420) < 0.6) continue; W.Veg.addStatic(['maple', 'oak', 'spruce', 'cypress', 'birch'][Math.floor(rnd() * 5)], tx, W.Terrain.height(tx, tz) - 0.1, tz, 0.8 + rnd() * 0.5); }
    return PL.stadium;
  }
  // a boulevard from the nearest city street to the stadium plaza
  function accessRoad(ctx, sx, sz, sy, R) {
    const { edges, META, toW, tileG } = ctx; let best = null;
    for (const e of edges) {
      const [ax, az] = toW(e.a.u, e.a.v), [bx, bz] = toW(e.b.u, e.b.v), mx = (ax + bx) / 2, mz = (az + bz) / 2, tx = bx - ax, tz = bz - az, l = Math.hypot(tx, tz), nx = -tz / l, nz = tx / l;
      for (const sd of [-1, 1]) { const off = META[e.k].total + 0.5, px = mx + nx * sd * off, pz = mz + nz * sd * off, d = Math.hypot(px - sx, pz - sz); if (d < R + 10) continue;
        const dirx = (sx - px) / d, dirz = (sz - pz) / d; if (dirx * nx * sd + dirz * nz * sd < 0.5) continue;
        let clear = true; for (let t = 12; t < d - R; t += 10) { const qx = px + dirx * t, qz = pz + dirz * t; if (W.Terrain.height(qx, qz) < 2.2 || W.roadAt(qx, qz) || inBlock(ctx.T, qx, qz)) { clear = false; break; } }
        if (clear && (!best || d < best.d)) best = { e, px, pz, d, dirx, dirz, nx: nx * sd, nz: nz * sd, y: (e.a.y + e.b.y) / 2, k: e.k }; }
    }
    if (!best) return;
    const b = best, half = ctx.META[b.k].total - ctx.META[b.k].half + 0.5, start = [b.px - b.nx * half, b.pz - b.nz * half], end = [sx - b.dirx * (R - 4), sz - b.dirz * (R - 4)];
    const ctrl = [start, [b.px + b.nx * 15, b.pz + b.nz * 15], [W.lerp(b.px, end[0], 0.5), W.lerp(b.pz, end[1], 0.5)], end];
    const G = tileG(start[0], start[1]), spec = [{ t: 'walk', w: 3, trees: true }, { t: 'curb' }, { t: 'lane', d: -1 }, { t: 'lane', d: -1 }, { t: 'median', w: 3 }, { t: 'lane', d: 1 }, { t: 'lane', d: 1 }, { t: 'curb' }, { t: 'walk', w: 3, trees: true }];
    const r = W.Roads.build(G, ctrl, spec, { hard: true, startY: b.y, endY: sy, step: 3 }); for (const p of r.P) W.City.claim(p.x, p.z, 14);
    const p0 = r.P[0], ln = half + 1.2, hw = 8.2; G.quad(ctx.m.asphalt, [p0.x - p0.rx * hw, b.y + 0.19, p0.z - p0.rz * hw], [p0.x + p0.rx * hw, b.y + 0.19, p0.z + p0.rz * hw], [p0.x + p0.rx * hw + p0.tx * ln, b.y + 0.19, p0.z + p0.rz * hw + p0.tz * ln], [p0.x - p0.rx * hw + p0.tx * ln, b.y + 0.19, p0.z - p0.rz * hw + p0.tz * ln], [0, 1, 0], [0, 0, 2, 1]);
  }

  // a winding two-lane road from the nearest city street to a lot entrance; checks water, buildings, the stadium
  function streetStarts(ctx) {
    const { edges, META, toW } = ctx, out = [];
    for (const e of edges) { const [ax, az] = toW(e.a.u, e.a.v), [bx, bz] = toW(e.b.u, e.b.v), tx = bx - ax, tz = bz - az, l = Math.hypot(tx, tz), nx = -tz / l, nz = tx / l;
      for (const f of [0.5, 0.38, 0.62, 0.3, 0.7]) for (const sd of [-1, 1]) { const off = META[e.k].total + 0.5; out.push({ px: W.lerp(ax, bx, f) + nx * sd * off, pz: W.lerp(az, bz, f) + nz * sd * off, nx: nx * sd, nz: nz * sd, y: (e.a.y + e.b.y) / 2, inset: META[e.k].total - META[e.k].half + 0.5 }); } }
    return out;
  }
  function spurStarts(P) {   // T-junctions off one of our own two-lane roads
    const out = [], TOT = 7.35; for (let i = 8; i < P.length - 8; i += 3) { const q = P[i], rx = -q[4], rz = q[3]; for (const sd of [-1, 1]) out.push({ px: q[0] + rx * sd * (TOT + 0.5), pz: q[2] + rz * sd * (TOT + 0.5), nx: rx * sd, nz: rz * sd, y: q[1], inset: TOT - 3.5 + 0.5 }); }
    return out;
  }
  function windyRoad(ctx, tgt, avoid, starts) {
    const { tileG } = ctx, ex = tgt.x + tgt.nx * 2, ez = tgt.z + tgt.nz * 2;
    const okAt = (qx, qz) => { const near = Math.hypot(qx - tgt.x, qz - tgt.z) < 30; return W.Terrain.height(qx, qz) > 2.2 && !inBlock(ctx.T, qx, qz) && (near || !avoid.inside(qx, qz)) && (near || !W.roadAt(qx, qz)); };
    let best = null;
    for (const s of starts || streetStarts(ctx)) {
      const { px, pz, nx, nz } = s, d = Math.hypot(px - ex, pz - ez); if (d < 6 || d > 900) continue;
      const dx = (ex - px) / d, dz = (ez - pz) / d; if (dx * nx + dz * nz < 0.35) continue;
      const lampHit = (W.Roads.lamps || []).some(L => Math.hypot(L[0] - px, L[2] - pz) < 7) || (W.City.hydrants || []).some(h => Math.hypot(h[0] - px, h[1] - pz) < 6);
      let clear = !lampHit; if (clear) for (let t = 14; t < d - 14; t += 8) if (!okAt(px + dx * t, pz + dz * t)) { clear = false; break; }
      if (clear && (!best || d < best.d)) best = Object.assign({ d, dx, dz }, s);
    }
    // no straight shot: go round the outside of the stadium grounds via a corner waypoint
    let via = null;
    if (!best && avoid.corners) for (const s of starts || streetStarts(ctx)) for (const C of avoid.corners) {
      const { px, pz, nx, nz } = s, d1 = Math.hypot(C[0] - px, C[1] - pz), d2 = Math.hypot(ex - C[0], ez - C[1]); if (d1 < 30 || d1 + d2 > 1100) continue;
      if (((C[0] - px) * nx + (C[1] - pz) * nz) / d1 < 0.3) continue;
      if ((W.Roads.lamps || []).some(L => Math.hypot(L[0] - px, L[2] - pz) < 7) || (W.City.hydrants || []).some(h => Math.hypot(h[0] - px, h[1] - pz) < 6)) continue;
      let ok = true; for (const [ax, az, bx, bz, t0] of [[px, pz, C[0], C[1], 14], [C[0], C[1], ex, ez, 0]]) { const L = Math.hypot(bx - ax, bz - az); for (let t = t0; t < L - 14 && ok; t += 8) if (!okAt(ax + (bx - ax) * t / L, az + (bz - az) * t / L)) ok = false; }
      if (ok && (!best || d1 + d2 < best.d)) { best = Object.assign({ d: d1 + d2, dx: (C[0] - px) / d1, dz: (C[1] - pz) / d1 }, s); via = C; }
    }
    if (!best) return false;
    const b = best, inset = b.inset, start = [b.px - b.nx * inset, b.pz - b.nz * inset];
    // waypoints: leave the street square, wind left/right, then line up square with the lot entrance
    const pts = [start, [b.px + b.nx * 12, b.pz + b.nz * 12]], ax0 = b.px + b.nx * 12, az0 = b.pz + b.nz * 12, bx1 = tgt.x + tgt.nx * 16, bz1 = tgt.z + tgt.nz * 16, L = Math.hypot(bx1 - ax0, bz1 - az0), px = -(bz1 - az0) / L, pz = (bx1 - ax0) / L;
    let amp = Math.min(16, L * 0.14); const n = Math.max(2, Math.round(L / 45)), mids = [];
    for (let tries = 0; tries < 3; tries++, amp *= 0.5) { mids.length = 0; let ok = true; for (let k = 1; k < n; k++) { const f = k / n, s = Math.sin(f * Math.PI * (n > 3 ? 2 : 1)) * amp, qx = W.lerp(ax0, bx1, f) + px * s, qz = W.lerp(az0, bz1, f) + pz * s; for (const o of [-6, 0, 6]) if (!okAt(qx + px * o, qz + pz * o)) ok = false; mids.push([qx, qz]); } if (ok) break; if (tries === 2) mids.length = 0; }
    if (via) { mids.length = 0; mids.push(via); }
    if (b.d < 60) { pts.length = 0; pts.push(start, [tgt.x - tgt.nx * 0.3, tgt.z - tgt.nz * 0.3]); mids.length = 0; }
    if (b.d >= 60) pts.push(...mids, [bx1, bz1], [tgt.x - tgt.nx * 0.3, tgt.z - tgt.nz * 0.3]);
    const spec = [{ t: 'walk', w: 2, trees: false }, { t: 'grass', w: 1.6 }, { t: 'curb' }, { t: 'lane', d: -1 }, { t: 'lane', d: 1 }, { t: 'curb' }, { t: 'grass', w: 1.6 }, { t: 'walk', w: 2 }];
    const G = tileG(start[0], start[1]), r = W.Roads.build(G, pts, spec, { hard: true, startY: b.y, endY: tgt.y, step: 3, trees: true, lights: b.d >= 60 });
    for (const p of r.P) W.City.claim(p.x, p.z, 10);
    // curb let-down where it meets the street (covers the street's kerb + sidewalk)
    const p0 = r.P[0], ln = inset + 1.2, hw = 4.2; G.quad(ctx.m.asphalt, [p0.x - p0.rx * hw, b.y + 0.19, p0.z - p0.rz * hw], [p0.x + p0.rx * hw, b.y + 0.19, p0.z + p0.rz * hw], [p0.x + p0.rx * hw + p0.tx * ln, b.y + 0.19, p0.z + p0.rz * hw + p0.tz * ln], [p0.x - p0.rx * hw + p0.tx * ln, b.y + 0.19, p0.z - p0.rz * hw + p0.tz * ln], [0, 1, 0], [0, 0, 1.4, ln / 6]);
    if (W.Net) W.Net.addPad([[p0.x - p0.rx * hw - p0.tx * 2, p0.z - p0.rz * hw - p0.tz * 2], [p0.x + p0.rx * hw - p0.tx * 2, p0.z + p0.rz * hw - p0.tz * 2], [p0.x + p0.rx * hw + p0.tx * ln, p0.z + p0.rz * hw + p0.tz * ln], [p0.x - p0.rx * hw + p0.tx * ln, p0.z - p0.rz * hw + p0.tz * ln]], b.y + 0.01);
    (PL.roadPaths = PL.roadPaths || []).push(r.P.map(q => [q.x, q.y, q.z, q.tx, q.tz]));
    return true;
  }

  // a driveway that swings round the stadium plaza from one lot to the other
  function lotConnector(ctx, A, B, S) {
    const ra = Math.hypot(A.x - S.x, A.z - S.z), rb = Math.hypot(B.x - S.x, B.z - S.z), a0 = Math.atan2(A.z + A.nz * 14 - S.z, A.x + A.nx * 14 - S.x); let a1 = Math.atan2(B.z + B.nz * 14 - S.z, B.x + B.nx * 14 - S.x), da = a1 - a0; da = Math.atan2(Math.sin(da), Math.cos(da));
    const R = Math.max(ra, rb) + 12; let pts = null;
    // go round whichever way stays on dry land and never crosses another road
    for (const dd of [da, da > 0 ? da - Math.PI * 2 : da + Math.PI * 2]) {
      const steps = Math.max(2, Math.round(Math.abs(dd) * R / 30)), cand = [[A.x - A.nx * 0.3, A.z - A.nz * 0.3], [A.x + A.nx * 14, A.z + A.nz * 14]]; let ok = true;
      for (let k = 1; k < steps && ok; k++) { const a = a0 + dd * k / steps, qx = S.x + Math.cos(a) * R, qz = S.z + Math.sin(a) * R; for (const o of [-6, 0, 6]) { const ox = qx + Math.cos(a) * o, oz = qz + Math.sin(a) * o; if (W.Terrain.height(ox, oz) < 2.4 || inBlock(ctx.T, ox, oz) || W.roadAt(ox, oz)) ok = false; } cand.push([qx, qz]); }
      if (ok) { pts = cand; break; }
    }
    if (!pts) return false;
    pts.push([B.x + B.nx * 14, B.z + B.nz * 14], [B.x - B.nx * 0.3, B.z - B.nz * 0.3]);
    const spec = [{ t: 'curb' }, { t: 'lane', d: -1 }, { t: 'lane', d: 1 }, { t: 'curb' }, { t: 'grass', w: 1.6 }];
    const r = W.Roads.build(ctx.tileG(A.x, A.z), pts, spec, { hard: true, startY: A.y, endY: B.y, step: 3, trees: false, lights: true });
    for (const p of r.P) W.City.claim(p.x, p.z, 7); (PL.roadPaths = PL.roadPaths || []).push(r.P.map(q => [q.x, q.y, q.z, q.tx, q.tz])); return true;
  }

  // ---------------- sports cars ----------------
  const CARS = [['Vortex GT', 0xff6a00], ['Kaiju RS', 0xd8141f], ['Nightshade', 0x5b1fb8], ['Venom S', 0x7bff1a], ['Ghost Coupe', 0xf2f2f2], ['Tidebreaker', 0x0a7cff]];
  function sportsCar(color, spoiler) {
    const g = new THREE.Group(), paint = new THREE.MeshStandardMaterial({ color, metalness: 0.6, roughness: 0.25 }), glass = new THREE.MeshStandardMaterial({ color: 0x0b1016, metalness: 0.9, roughness: 0.05 });
    const ext = (pts, depth, mat, z) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 4 }); geo.translate(0, 0, -depth / 2 + (z || 0)); const me = new THREE.Mesh(geo, mat); me.castShadow = true; g.add(me); return me; };
    ext([[-2.25, 0.32], [-2.32, 0.55], [-2.15, 0.78], [-0.95, 0.86], [1.35, 0.84], [2.15, 0.62], [2.3, 0.42], [2.2, 0.3], [1.75, 0.3], [1.55, 0.52], [1.0, 0.52], [0.8, 0.3], [-0.95, 0.3], [-1.15, 0.52], [-1.7, 0.52], [-1.9, 0.3]], 1.82, paint);
    ext([[-0.95, 0.84], [-0.35, 1.13], [0.62, 1.13], [1.32, 0.84]], 1.56, glass);
    ext([[-0.33, 1.12], [0.6, 1.12], [0.55, 1.17], [-0.28, 1.17]], 1.5, paint);
    const tire = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 }), rim = new THREE.MeshStandardMaterial({ color: 0xc9ccd1, metalness: 0.9, roughness: 0.2 });
    for (const wx of [-1.43, 1.28]) for (const wz of [-0.86, 0.86]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.28, 18), tire); t.rotation.x = Math.PI / 2; t.position.set(wx, 0.35, wz); g.add(t); const rm = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.3, 12), rim); rm.rotation.x = Math.PI / 2; rm.position.set(wx, 0.35, wz); g.add(rm); }
    const hl = new THREE.MeshBasicMaterial({ color: 0xf4f6ff }), tl = new THREE.MeshBasicMaterial({ color: 0xff1020 });
    for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.42), hl); h.position.set(2.27, 0.56, s * 0.62); g.add(h); }
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 1.6), tl); t.position.set(-2.33, 0.62, 0); g.add(t);
    if (spoiler) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.05, 1.8), paint); sp.position.set(-2.05, 1.05, 0); g.add(sp); for (const s of [-0.6, 0.6]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.25, 0.06), paint); st.position.set(-2.0, 0.92, s); g.add(st); } }
    return g;
  }

  // the same model as a drivable car (front along +z, transforms baked) for the driving system
  const protoCache = new Map();
  function carProto(color) {
    if (protoCache.has(color)) return protoCache.get(color);
    const g = sportsCar(color, true); g.rotation.y = -Math.PI / 2; g.updateMatrixWorld(true); const parts = [];
    g.traverse(o => { if (o.isMesh) parts.push({ g: o.geometry.clone().applyMatrix4(o.matrixWorld), m: o.material }); });
    const pr = { parts, name: 'stash', kind: 'sports' }; protoCache.set(color, pr); return pr;
  }
  // ---------------- run-down spots + stash garages ----------------
  function codeTex(code) {
    return canvasTex(512, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.font = '900 150px Impact, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = '#111'; g.strokeText(code, w / 2, h / 2 - 10); g.fillStyle = '#ff2fa0'; g.fillText(code, w / 2, h / 2 - 10);
      g.fillStyle = '#ff2fa0'; for (let i = 0; i < 9; i++) { const x = 80 + Math.random() * 350, l = 15 + Math.random() * 50; g.fillRect(x, h / 2 + 40, 4, l); } });
  }
  function shack(G, x, y, z, rot, rnd) {
    const wood = solid('rotwood', 0x5c4a3a, 0.95), wood2 = solid('rotwood2', 0x4a3e33, 0.95), tin = solid('rusttin', 0x7a4a2c, 0.8, 0.4), B = BX(), L = (lx, lz) => B.rotp([lx, lz], rot, x, z);
    const w = 6 + rnd() * 2, d = 4.5 + rnd();
    for (const [lx, lz, ww, dd, rr] of [[0, d / 2, w, 0.12, 0], [0, -d / 2, w, 0.12, 0], [w / 2, 0, 0.12, d, 0], [-w / 2, 0, 0.12, d, 0.04]]) { const p = L(lx, lz); G.box(rnd() < 0.5 ? wood : wood2, p[0], y, p[1], ww, 2.6, dd, rot + rr); }
    for (let i = 0; i < 4; i++) { const p = L(-w / 2 + 1 + i * (w - 2) / 3, 0); if (i !== 2) G.box(tin, p[0], y + 2.7 + i * 0.08, p[1], (w - 2) / 3 + 0.3, 0.05, d + 0.8, rot + (rnd() - 0.5) * 0.12); }
    const door = L(-w / 4, d / 2 + 0.05); G.box(solid('boarded', 0x3a2f26, 0.9), door[0], y, door[1], 1.1, 2.1, 0.08, rot + 0.15);
    for (let i = 0; i < 3; i++) { const p = L(w / 4, d / 2 + 0.1); G.box(wood2, p[0], y + 1.1 + i * 0.35, p[1], 1.6, 0.18, 0.05, rot + (rnd() - 0.5) * 0.4); }
    // junk: tires, barrels, mattress, crates
    const tire = solid('oldtire', 0x161616, 0.9), barrel = solid('rustbarrel', 0x6a3a22, 0.8, 0.3), crate = solid('crate', 0x7a6040, 0.9);
    for (let i = 0; i < 5; i++) { const p = L(w / 2 + 1.5 + rnd() * 3, (rnd() - 0.5) * d * 1.6); G.cyl(tire, p[0], y + i * 0.02, p[1], 0.45, 0.25, 10); }
    for (let i = 0; i < 3; i++) { const p = L(-w / 2 - 1.3, -d / 2 + i * 1.1); G.cyl(barrel, p[0], y, p[1], 0.32, 0.95, 10); }
    const bb = L(-w / 2 - 2.6, d / 2 + 1.5); G.cyl(barrel, bb[0], y, bb[1], 0.33, 0.9, 10); G.box(B.M().glow, bb[0], y + 0.92, bb[1], 0.45, 0.25, 0.45, rot, [1, 0.45, 0.08]);
    const mt = L(1, d / 2 + 2.2); G.box(solid('mattress', 0x9a9077, 1), mt[0], y, mt[1], 2, 0.22, 1.4, rot + 0.5);
    for (let i = 0; i < 3; i++) { const p = L(-1 + i * 0.9, -d / 2 - 1.2); G.box(crate, p[0], y + (i === 1 ? 0.8 : 0), p[1], 0.8, 0.8, 0.8, rot + i * 0.3); }
    // sagging chain-link fence
    const post = solid('fpost', 0x777a7e, 0.5, 0.7), mesh = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.6, roughness: 0.5, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) { const a = L(-w / 2 - 4 + i * 3, d / 2 + 5); G.cyl(post, a[0], y, a[1], 0.05, 2.1 - (i === 3 ? 0.6 : 0), 6); if (i < 5) { const m2 = L(-w / 2 - 2.5 + i * 3, d / 2 + 5); G.box(mesh, m2[0], y + 0.1, m2[1], 3, i === 2 ? 1.3 : 1.9, 0.02, rot + (i === 2 ? 0.2 : 0)); } }
    (W.addSolid || (s => W.solids.push(s)))({ x, z, c: Math.cos(rot), s: Math.sin(rot), x0: -w / 2, x1: w / 2, z0: -d / 2, z1: d / 2 });
    return { wallPos: L(w / 2 + 0.08, 0), wallRot: rot + Math.PI / 2, w, d };
  }
  function trailer(G, x, y, z, rot, rnd) {
    const B = BX(), body = solid('trailer', 0xb7b0a0, 0.7, 0.2), rust = solid('trust', 0x6e4a30, 0.8, 0.2), L = (lx, lz) => B.rotp([lx, lz], rot, x, z);
    G.box(body, x, y + 0.6, z, 2.6, 2.4, 8, rot + 0.04); G.box(rust, x, y + 0.5, z, 2.65, 0.4, 8.05, rot + 0.04);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const p = L(s * 1.32, -2.5 + i * 2.5); G.box(B.M().dark, p[0], y + 1.6, p[1], 0.04, 0.8, 1.1, rot); }
    for (const s of [-1, 1]) { const p = L(s * 1.0, 1.4); G.box(solid('cinder', 0x8a8780, 0.95), p[0], y, p[1], 0.4, 0.6, 0.4, rot); }
    (W.addSolid || (s => W.solids.push(s)))({ x, z, c: Math.cos(rot), s: Math.sin(rot), x0: -1.3, x1: 1.3, z0: -4, z1: 4 });
  }
  function garage(ctx, G, x, y, z, rot, code, car) {
    const B = BX(), block = solid('cblock', 0x7d7a74, 0.95), L = (lx, lz) => B.rotp([lx, lz], rot, x, z), w = 6.4, d = 7.5, h = 3.4;
    G.box(block, L(-w / 2, 0)[0], y, L(-w / 2, 0)[1], 0.3, h, d, rot); G.box(block, L(w / 2, 0)[0], y, L(w / 2, 0)[1], 0.3, h, d, rot); G.box(block, L(0, -d / 2)[0], y, L(0, -d / 2)[1], w, h, 0.3, rot);
    const fr = L(0, d / 2); G.box(block, fr[0], y + 2.9, fr[1], w, 0.5, 0.3, rot); G.box(B.M().concrete, x, y + h, z, w + 0.6, 0.25, d + 0.6, rot); G.box(B.M().concrete, x, y - 0.05, z, w, 0.1, d, rot);
    const lamp = L(0, d / 2 + 0.25); G.box(B.M().glow, lamp[0], y + 3.15, lamp[1], 0.5, 0.12, 0.25, rot, [1, 0.75, 0.4]);
    const inside = L(0, -0.5); G.box(B.M().glow, inside[0], y + 3.3, inside[1], 2, 0.05, 0.3, rot, [0.9, 0.95, 1]);
    // the door (lifts when the code is right)
    const doorM = new THREE.MeshStandardMaterial({ color: 0x8c8f94, metalness: 0.5, roughness: 0.6, map: canvasTex(64, 64, (g) => { g.fillStyle = '#9a9da2'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#6a6d72'; for (let i = 0; i < 8; i++) g.fillRect(0, i * 8, 64, 2); }) });
    const door = new THREE.Mesh(new THREE.BoxGeometry(w - 0.4, 2.85, 0.1), doorM), dp = L(0, d / 2); door.position.set(dp[0], y + 1.43, dp[1]); door.rotation.y = rot; door.castShadow = true; ctx.scene.add(door);
    // keypad
    const kp = L(w / 2 + 0.25, d / 2 - 0.4), pad = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.4, 0.08), new THREE.MeshStandardMaterial({ color: 0x1a1c20, metalness: 0.6, roughness: 0.4 }));
    pad.position.set(kp[0], y + 1.4, kp[1]); pad.rotation.y = rot + Math.PI / 2; ctx.scene.add(pad);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.1), new THREE.MeshBasicMaterial({ color: 0xff2020 })); led.position.set(kp[0], y + 1.55, kp[1]); led.rotation.y = rot + Math.PI / 2; ctx.scene.add(led);
    // the car
    const cg = sportsCar(car[1], ctx.rnd() < 0.6); cg.position.set(x, y + 0.02, z); cg.rotation.y = rot + Math.PI / 2; ctx.scene.add(cg);
    (W.addSolid || (s => W.solids.push(s)))({ x, z, c: Math.cos(rot), s: Math.sin(rot), x0: -w / 2 - 0.2, x1: w / 2 + 0.2, z0: -d / 2, z1: d / 2 });
    PL.garages.push({ x: kp[0], y: y + 1.4, z: kp[1], code, car: car[0], color: car[1], door, doorY: y + 1.43, led, open: false, t: 0, model: cg, gx: x, gz: z, rot });
  }
  function findSpots(ctx, blocked, n, spacing, avoid) {
    const { T, rnd } = ctx, out = [];
    const tries = []; for (let x = T.bb[0] - 300; x < T.bb[1] + 300; x += 30) for (let z = T.bb[2] - 300; z < T.bb[3] + 300; z += 30) if (W.polyDist(T.poly, x, z) < 40 || W.Places.stadium && Math.hypot(x - W.Places.stadium.x, z - W.Places.stadium.z) < W.Places.stadium.R + 250) tries.push([x + (rnd() - 0.5) * 20, z + (rnd() - 0.5) * 20]);
    tries.sort(() => rnd() - 0.5);
    for (const [x, z] of tries) {
      if (out.length >= n) break; if (blocked(x, z, 18)) continue; let ok = true;
      for (let a = 0; a < 6.28; a += 0.8) if (blocked(x + Math.cos(a) * 16, z + Math.sin(a) * 16, 12)) { ok = false; break; }
      if (!ok) continue; for (const o of out.concat(avoid || [])) if (Math.hypot(o[0] - x, o[1] - z) < spacing) { ok = false; break; } if (ok) out.push([x, z]);
    }
    return out;
  }

  // ---------------- hooks called by the city builder ----------------
  PL.beforeSuburbs = function (ctx) {
    ctx.scene = W.scene; const b0 = blockedFn(ctx.T), blocked = (x, z, sea) => b0(x, z, sea || 18);
    try { buildStadium(ctx, blocked); } catch (e) { console.warn('stadium', e); }
  };
  PL.afterSuburbs = function (ctx) {
    ctx.scene = W.scene; const blocked = blockedFn(ctx.T), rnd = ctx.rnd, spots = (W.mark('pl:pre'), findSpots(ctx, blocked, 12, 180)); W.mark('pl:findSpots');
    let codes = 0;
    spots.forEach(([x, z], i) => {
      const y = W.Terrain.height(x, z), rot = rnd() * 6.28, G = new (BX().Geo)(0, 0, 0, 0), sh = shack(G, x, y, z, rot, rnd);
      if (rnd() < 0.5) { const tp = BX().rotp([-10, 4], rot, x, z); trailer(G, tp[0], W.Terrain.height(tp[0], tp[1]), tp[1], rot + 0.6, rnd); }
      for (let k = 0; k < 3; k++) { const p = BX().rotp([(rnd() - 0.5) * 16, -6 - rnd() * 6], rot, x, z); ctx.tag(p[0], y + 1.2, p[1], rot + Math.PI, 2.6, 1.4); }
      if (i < 6) {   // stash garage next to this spot, code sprayed on the shack wall
        const gp = BX().rotp([12, -2], rot, x, z), code = String(1000 + Math.floor(rnd() * 9000));
        garage(ctx, G, gp[0], W.Terrain.height(gp[0], gp[1]) + 0.05, gp[1], rot, code, CARS[i % CARS.length]);
        const cm = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), new THREE.MeshStandardMaterial({ map: codeTex(code), transparent: true, alphaTest: 0.1, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }));
        cm.position.set(sh.wallPos[0] + Math.sin(sh.wallRot) * 0.06, y + 1.5, sh.wallPos[1] + Math.cos(sh.wallRot) * 0.06); cm.rotation.y = sh.wallRot; ctx.scene.add(cm); codes++;
      }
      W.mark('pl:geom'); W.exclude(x, z, -rot, 14, 10, true); W.City.claim(x, z, 20); W.mark('pl:claim');
      G.build(ctx.scene, true); W.mark('pl:gbuild');
    });
    PL.spots = spots;
  };

  // ---------------- keypad interaction (play mode) ----------------
  let ui = null, active = null, entry = '';
  function keypadUI() {
    if (ui) return ui; ui = document.createElement('div');
    ui.style.cssText = 'position:fixed;inset:0;display:none;align-items:center;justify-content:center;z-index:50;background:rgba(0,0,0,.35);font-family:Arial,sans-serif';
    ui.innerHTML = '<div style="background:#14161a;border:2px solid #2a2e35;border-radius:14px;padding:18px 20px;width:230px;box-shadow:0 10px 40px rgba(0,0,0,.6)"><div style="color:#8a93a0;font-size:12px;letter-spacing:2px;margin-bottom:8px">STASH LOCK</div><div id="kpd" style="background:#0a1a0c;color:#5cff7a;font:28px monospace;letter-spacing:10px;text-align:center;padding:10px;border-radius:6px;margin-bottom:12px">____</div><div id="kpk" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px"></div><div style="color:#6a717c;font-size:11px;margin-top:10px;text-align:center">Type the code · Enter · Esc to leave</div></div>';
    document.body.appendChild(ui);
    const kk = ui.querySelector('#kpk'); for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK']) { const b = document.createElement('button'); b.textContent = k; b.style.cssText = 'padding:12px 0;font-size:18px;border-radius:8px;border:none;background:#262a31;color:#e8ecf2;cursor:pointer'; b.onclick = () => press(k); kk.appendChild(b); }
    window.addEventListener('keydown', (e) => { if (!active) return; e.stopImmediatePropagation(); e.preventDefault(); if (/^[0-9]$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('C'); else if (e.key === 'Enter') press('OK'); else if (e.key === 'Escape') close(); }, true);
    return ui;
  }
  const show = () => { ui.querySelector('#kpd').textContent = (entry + '____').slice(0, 4); };
  function press(k) {
    if (!active) return;
    if (k === 'C') entry = entry.slice(0, -1); else if (k === 'OK') { if (entry === active.code) { active.open = true; active.led.material.color.set(0x20ff40); W.toast && W.toast('Unlocked: ' + active.car + ' 🔓'); close(); return; } ui.querySelector('#kpd').textContent = 'WRONG'; entry = ''; setTimeout(show, 700); return; } else if (entry.length < 4) entry += k;
    show();
  }
  function open(g) { keypadUI(); active = g; entry = ''; show(); ui.style.display = 'flex'; if (document.exitPointerLock) document.exitPointerLock(); W.state = 'keypad'; }
  function close() { if (!active) return; active = null; ui.style.display = 'none'; W.state = 'play'; }
  let hintT = 0;
  PL.update = function (dt, pos) {
    if (PL.pitchMat) { const n = W.Sky && W.Sky.cur ? W.smooth(0.1, 0.7, W.Sky.cur.stars || 0) : 0; PL.pitchMat.emissive.setScalar(n * 0.55); if (PL.signGlow) PL.signGlow.opacity = n * 0.9; }
    for (const g of PL.garages) if (g.open && g.t < 1) { g.t = Math.min(1, g.t + dt * 0.7); g.door.position.y = g.doorY + g.t * 2.6; g.door.scale.y = 1 - g.t * 0.85;
      if (g.t >= 1 && W.Car && W.Car.spawn && !g.driven) { g.driven = true; try { W.Car.spawn(carProto(g.color), g.gx, g.gz, g.rot); g.model.visible = false; W.toast && W.toast(g.car + ' is yours · press E to get in'); } catch (e) { console.warn('stash car', e); } } }
    if (W.state !== 'play' || !pos) return;
    let near = null; for (const g of PL.garages) if (!g.open && Math.hypot(g.x - pos.x, g.z - pos.z) < 3.2 && Math.abs(g.y - pos.y) < 4) near = g;
    hintT -= dt; if (near && hintT <= 0) { W.toast && W.toast('Stash lock · press E to enter the code'); hintT = 4; }
    if (near && W.keyHit('interact')) open(near);
  };
})();
