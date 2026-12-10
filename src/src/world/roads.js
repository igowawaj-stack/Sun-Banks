// =====================================================================
// Roads: cross-section driven road builder (lanes, turn lanes, medians,
// barriers, shoulders, bike lanes, parking, curbs, sidewalks, grass
// boulevards), real lane markings, streetlights, splines draped on the
// terrain, roundabouts and highway exits. The Road Lab shows every
// variant side by side, 1 to 8 lanes.
// =====================================================================
(function () {
  const W = window.W, RD = (W.Roads = { list: [] });

  // ---------------- textures ----------------
  function tex(draw, rep) { const c = document.createElement('canvas'); c.width = c.height = 512; draw(c.getContext('2d'), 512, W.rng(rep * 31 + 7)); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.encoding = THREE.sRGBEncoding; return t; }
  const T = {};
  function textures() {
    if (T.asphalt) return;
    T.asphalt = tex((g, S, r) => { g.fillStyle = '#4a4b4f'; g.fillRect(0, 0, S, S); for (let i = 0; i < 26000; i++) { const v = 55 + r() * 55; g.fillStyle = `rgb(${v},${v},${v + 2})`; g.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2); }
      for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(40,40,44,${0.08 + r() * 0.08})`; g.fillRect(r() * S, r() * S, 40 + r() * 140, 30 + r() * 90); } // patches
      g.strokeStyle = 'rgba(10,10,12,0.6)'; g.lineWidth = 1.2; for (let i = 0; i < 10; i++) { let x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 50; y += (r() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); } }, 1);
    T.concrete = tex((g, S, r) => { g.fillStyle = '#98948c'; g.fillRect(0, 0, S, S); for (let i = 0; i < 16000; i++) { const v = 140 + r() * 50; g.fillStyle = `rgba(${v},${v - 4},${v - 10},0.5)`; g.fillRect(r() * S, r() * S, 2, 2); } g.fillStyle = 'rgba(60,60,60,0.7)'; g.fillRect(0, 0, S, 3); g.fillRect(0, S / 2, S, 3); g.fillRect(0, 0, 3, S); }, 2);
    T.pavers = tex((g, S, r) => { g.fillStyle = '#6f6a62'; g.fillRect(0, 0, S, S); const h = S / 16; for (let i = 0; i < 16; i++) for (let x = -(i % 2) * h; x < S; x += h * 2) { const k = 0.8 + r() * 0.35; g.fillStyle = `rgb(${Math.round(150 * k)},${Math.round(84 * k)},${Math.round(62 * k)})`; g.fillRect(x + 2, i * h + 2, h * 2 - 4, h - 4); } }, 3);
    T.grass = tex((g, S, r) => { g.fillStyle = '#2c4119'; g.fillRect(0, 0, S, S); for (let i = 0; i < 30000; i++) { const k = r(); g.fillStyle = `rgb(${Math.round(30 + k * 34)},${Math.round(50 + k * 40)},${Math.round(18 + k * 16)})`; g.fillRect(r() * S, r() * S, 1, 3); } }, 4);
    T.gravel = tex((g, S, r) => { g.fillStyle = '#7d766a'; g.fillRect(0, 0, S, S); for (let i = 0; i < 20000; i++) { const v = 80 + r() * 110; g.fillStyle = `rgb(${v},${v * 0.95},${v * 0.86})`; g.fillRect(r() * S, r() * S, 2 + r() * 3, 2 + r() * 3); } }, 5);
    T.hwy = tex((g, S, r) => { g.fillStyle = '#74716b'; g.fillRect(0, 0, S, S); for (let i = 0; i < 20000; i++) { const v = 92 + r() * 40; g.fillStyle = `rgba(${v},${v},${v - 4},0.5)`; g.fillRect(r() * S, r() * S, 2, 2); } g.fillStyle = 'rgba(40,40,40,0.6)'; g.fillRect(0, S - 3, S, 3); g.fillStyle = 'rgba(30,30,30,0.18)'; for (const x of [0.3, 0.7]) g.fillRect(S * x - 18, 0, 36, S); }, 6);
  }
  const mats = {};
  function M(key, t, opts) { if (mats[key]) return mats[key]; const m = new THREE.MeshStandardMaterial(Object.assign({ map: t ? T[t] : null, roughness: 0.92, metalness: 0, vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }, opts || {})); W.noFlip(m); if (W.Buildings) W.Buildings.envMats.push(m); return (mats[key] = m); }
  const MAT = () => ({
    asphalt: M('asphalt', 'asphalt', { roughness: 0.88 }), hwy: M('hwy', 'hwy', { roughness: 0.85 }), concrete: M('concrete', 'concrete'), pavers: M('pavers', 'pavers'), grass: M('grassr', 'grass', { roughness: 1 }), gravel: M('gravel', 'gravel', { roughness: 1 }),
    curb: M('curb', 'concrete', { color: 0xdedad2 }), white: M('mwhite', null, { color: 0xe8e8e2, roughness: 0.6, polygonOffsetFactor: -3, polygonOffsetUnits: -3, emissive: 0x111111 }),
    yellow: M('myellow', null, { color: 0xe3b23c, roughness: 0.6, polygonOffsetFactor: -3, polygonOffsetUnits: -3, emissive: 0x110800 }), green: M('mgreen', null, { color: 0x2f7a3a, roughness: 0.8, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    barrier: M('barrier', 'concrete', { color: 0xd8d4cc, polygonOffset: false }), metal: M('rmetal', null, { color: 0x9aa0a6, roughness: 0.35, metalness: 0.8, polygonOffset: false }), dark: M('rdark', null, { color: 0x222428, roughness: 0.5, metalness: 0.5, polygonOffset: false }),
    glow: mats.glow || (mats.glow = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })) });

  // ---------------- centreline: spline, samples, frames, heights ----------------
  function sampleLine(ctrl, step, half) {
    const out = [];
    for (let i = 0; i < ctrl.length - 1; i++) {
      const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)], L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), n = Math.max(1, Math.ceil(L / step));
      for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t, f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]); }
    }
    out.push(ctrl[ctrl.length - 1]);
    // frames + smoothed heights (roads never follow every bump)
    const P = out.map((p, i) => { const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1; return { x: p[0], z: p[1], tx: tx / l, tz: tz / l, rx: -tz / l, rz: tx / l, h: W.Terrain.height(p[0], p[1]) }; });
    for (let it = 0; it < 4; it++) { const H = P.map(p => p.h); for (let i = 1; i < P.length - 1; i++) P[i].h = (H[i - 1] + 2 * H[i] + H[i + 1]) / 4; }
    let acc = 0; P.forEach((p, i) => { if (i) acc += Math.hypot(p.x - P[i - 1].x, p.z - P[i - 1].z); p.s = acc;
      let g = p.h; for (const l of [-half, -half / 2, 0, half / 2, half]) g = Math.max(g, W.Terrain.height(p.x + p.rx * l, p.z + p.rz * l)); p.y = Math.max(g, 0.6) + 0.12; });
    // smooth the raised profile again so it stays a road, then re-check clearance
    for (let it = 0; it < 3; it++) { const Y = P.map(p => p.y); for (let i = 1; i < P.length - 1; i++) P[i].y = Math.max(Y[i], (Y[i - 1] + 2 * Y[i] + Y[i + 1]) / 4); }
    return P;
  }
  // ribbon between lateral offsets l0..l1 at height yo (+ optional vertical faces), UVs in metres / tile
  function strip(G, m, P, l0, l1, yo, tile, o) {
    o = o || {};
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1], y0 = a.y + yo, y1 = b.y + yo;
      const A = [a.x + a.rx * l0, y0, a.z + a.rz * l0], B = [a.x + a.rx * l1, y0, a.z + a.rz * l1], C = [b.x + b.rx * l1, y1, b.z + b.rz * l1], D = [b.x + b.rx * l0, y1, b.z + b.rz * l0];
      const u0 = l0 / tile, u1 = l1 / tile, v0 = a.s / tile, v1 = b.s / tile;
      G.tri(m, A, C, B, [0, 1, 0], [0, 1, 0], [0, 1, 0], [u0, v0], [u1, v1], [u1, v0]); G.tri(m, A, D, C, [0, 1, 0], [0, 1, 0], [0, 1, 0], [u0, v0], [u0, v1], [u1, v1]);
      if (o.sides) for (const [l, s] of [[l0, -1], [l1, 1]]) { if (o.sides !== true && o.sides !== s) continue; const n = [a.rx * s, 0, a.rz * s], E = [a.x + a.rx * l, y0, a.z + a.rz * l], F = [b.x + b.rx * l, y1, b.z + b.rz * l], Ed = [E[0], a.y + (o.down || -0.6), E[2]], Fd = [F[0], b.y + (o.down || -0.6), F[2]];
        if (s > 0) G.quad(m, Ed, Fd, F, E, n, [0, 0, 1, 1]); else G.quad(m, Fd, Ed, E, F, n, [0, 0, 1, 1]); }
    }
  }
  function dashed(G, m, P, l, w, dash, gap, yo) {
    let i = 0; const period = dash + gap;
    while (i < P.length - 1) { const s0 = P[i].s; if (s0 % period < dash) { let j = i; while (j < P.length - 1 && P[j + 1].s - s0 <= dash - (s0 % period)) j++; if (j === i) j = i + 1; strip(G, m, P.slice(i, j + 1), l - w / 2, l + w / 2, yo, 1); i = j; } else i++; }
  }

  // ---------------- edge paths: curb / boulevard / sidewalk bands that follow any line or arc ----------------
  // path point: { x, z, nx, nz (unit normal pointing AWAY from the road), y, s (arclength), drop (0..1 curb ramp) }
  RD.mats = () => { textures(); return MAT(); };
  RD.layout = (spec) => layout(spec); RD.textures = () => textures(); RD.MAT = () => (textures(), MAT());
  RD.RAISE = 0.17;
  const hv = (f, p) => (typeof f === 'function' ? f(p) : f);
  function ribbon(G, m, path, l0, l1, y0, y1, tile, o) {
    o = o || {};
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i], b = path[i + 1]; if (o.skip && o.skip(a, b)) continue;
      const pa = (p, l, y) => [p.x + p.nx * l, p.y + hv(y, p), p.z + p.nz * l];
      const A = pa(a, l0, y0), B = pa(a, l1, y1), C = pa(b, l1, y1), D = pa(b, l0, y0);
      const u0 = l0 / tile, u1 = l1 / tile, v0 = a.s / tile, v1 = b.s / tile;
      const nrm = (P, Q, R) => { const ux = Q[0] - P[0], uy = Q[1] - P[1], uz = Q[2] - P[2], vx = R[0] - P[0], vy = R[1] - P[1], vz = R[2] - P[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; } return [nx / l, ny / l, nz / l]; };
      const N = nrm(A, B, C);
      G.tri(m, A, C, B, N, N, N, [u0, v0], [u1, v1], [u1, v0]); G.tri(m, A, D, C, N, N, N, [u0, v0], [u0, v1], [u1, v1]);
      if (o.faceIn) { const n = [-a.nx, 0, -a.nz], Ad = [A[0], a.y + (o.downIn || -0.12), A[2]], Dd = [D[0], b.y + (o.downIn || -0.12), D[2]]; if (A[1] - Ad[1] > 0.01 || D[1] - Dd[1] > 0.01) G.quad(m, Dd, Ad, A, D, n, [0, 0, 1, 1]); }
      if (o.faceOut) { const n = [a.nx, 0, a.nz], Bd = [B[0], a.y + (o.downOut || -0.8), B[2]], Cd = [C[0], b.y + (o.downOut || -0.8), C[2]]; G.quad(m, Bd, Cd, C, B, n, [0, 0, 1, 1]); }
    }
  }
  RD.ribbon = ribbon;
  // standard urban edge: curb, optional grass boulevard, sidewalk. `drop` on path points lowers the curb and ramps
  // the walk to road level (crosswalk curb ramps / driveway crossings) with no overlapping geometry.
  RD.edge = function (G, path, o) {
    o = o || {}; const m = MAT(), R = RD.RAISE, cw = 0.25, gw = o.grass || 0, ww = o.walk === undefined ? 2 : o.walk, lo = 0.03;
    const top = (p) => W.lerp(R, lo, p.drop || 0);
    ribbon(G, m.curb, path, 0, cw, top, top, 1, { faceIn: true, downIn: -0.05 });
    let l = cw;
    if (gw > 0) {
      // boulevard: grass, but concrete where it ramps (driveway aprons / curb ramps)
      const isDrop = (a, b) => (a.drop || 0) + (b.drop || 0) > 0.05;
      ribbon(G, m.grass, path, l, l + gw, R - 0.03, R - 0.03, 3, { skip: isDrop });
      ribbon(G, m.concrete, path, l, l + gw, top, R, 1.6, { skip: (a, b) => !isDrop(a, b) });
      l += gw;
      ribbon(G, o.pavers ? m.pavers : m.concrete, path, l, l + ww, R, R, o.pavers ? 2.56 : 1.6, { faceOut: o.faceOut !== false });
    } else if (ww > 0) {
      const ramp = Math.min(1.2, ww * 0.5);
      ribbon(G, o.pavers ? m.pavers : m.concrete, path, l, l + ramp, top, R, o.pavers ? 2.56 : 1.6);
      ribbon(G, o.pavers ? m.pavers : m.concrete, path, l + ramp, l + ww, R, R, o.pavers ? 2.56 : 1.6, { faceOut: o.faceOut !== false });
    }
    // yellow tactile pads at the top of every curb ramp
    if (o.tactile !== false) for (let i = 1; i < path.length - 1; i++) {
      const p = path[i]; if (!p.tactile) continue; const tx = -p.nz, tz = p.nx, rw = gw > 0 ? gw : Math.min(1.2, ww * 0.5), t0 = top(p);
      const hAt = (l) => p.y + W.lerp(t0, R, W.clamp((l - cw) / rw, 0, 1)) + 0.014;   // height of the ramp surface at offset l
      const P = (l, b) => [p.x + p.nx * l + tx * b, hAt(l), p.z + p.nz * l + tz * b], l0 = cw + 0.08, l1 = l0 + 0.6;
      G.quad(m.yellow, P(l0, -0.9), P(l0, 0.9), P(l1, 0.9), P(l1, -0.9), [0, 1, 0], [0, 0, 1, 1]);
    }
    return cw + gw + ww;
  };
  // path builders (all return points with outward normals and running arclength)
  RD.pathLine = function (x0, z0, x1, z1, nx, nz, y, step) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / (step || 2))), out = [];
    for (let i = 0; i <= n; i++) { const t = i / n; out.push({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, nx, nz, y, s: 0 }); } return out;
  };
  // arc around (cx, cz) radius r from angle a0 to a1; inward = true when the walk side faces the centre (fillets)
  RD.pathArc = function (cx, cz, r, a0, a1, inward, y, step) {
    const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) * r / (step || 1.2))), out = [];
    for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, c = Math.cos(a), s = Math.sin(a), k = inward ? -1 : 1; out.push({ x: cx + c * r, z: cz + s * r, nx: c * k, nz: s * k, y, s: 0 }); } return out;
  };
  RD.joinPaths = function (...parts) { const out = []; for (const p of parts) for (const q of p) { const l = out[out.length - 1]; if (l && Math.hypot(l.x - q.x, l.z - q.z) < 0.05) continue; out.push(q); } let s = 0; out.forEach((p, i) => { if (i) s += Math.hypot(p.x - out[i - 1].x, p.z - out[i - 1].z); p.s = s; }); return out; };
  // mark a curb ramp: points within `half` metres (path-distance) of the point nearest (x, z) get drop = 1, eased
  RD.markDrop = function (path, x, z, half, tactile) {
    let bi = 0, bd = 1e9; path.forEach((p, i) => { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; bi = i; } });
    const s0 = path[bi].s, ease = 1.2;
    for (const p of path) { const d = Math.abs(p.s - s0); p.drop = Math.max(p.drop || 0, 1 - W.smooth(half, half + ease, d)); }
    if (tactile !== false) path[bi].tactile = true;
    // make sure the ramp has enough vertices to bend
    return path;
  };
  RD.densify = function (path, step) { const out = []; for (let i = 0; i < path.length - 1; i++) { const a = path[i], b = path[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(L / step)); for (let k = 0; k < n; k++) { const t = k / n; out.push({ x: W.lerp(a.x, b.x, t), z: W.lerp(a.z, b.z, t), nx: W.lerp(a.nx, b.nx, t), nz: W.lerp(a.nz, b.nz, t), y: W.lerp(a.y, b.y, t), s: W.lerp(a.s, b.s, t) }); } } out.push(Object.assign({}, path[path.length - 1])); for (const p of out) { const l = Math.hypot(p.nx, p.nz) || 1; p.nx /= l; p.nz /= l; } return out; };
  // continental zebra crosswalk: centre, unit vector across the road (ux, uz), curb-to-curb length, band width
  RD.zebra = function (G, cx, cz, ux, uz, len, wide, y) {
    const m = MAT(), vx = -uz, vz = ux, yy = y + 0.022;
    for (let t = -len / 2 + 0.5; t <= len / 2 - 0.5; t += 1.1) { const P = (a, b) => [cx + ux * (t + a) + vx * b, yy, cz + uz * (t + a) + vz * b]; G.quad(m.white, P(-0.3, -wide / 2), P(0.3, -wide / 2), P(0.3, wide / 2), P(-0.3, wide / 2), [0, 1, 0], [0, 0, 1, 1]); }
  };
  // simple polygon fill (asphalt patches inside junctions), world-space UVs
  RD.fill = function (G, mat, ring, y, tile) {
    const tris = THREE.ShapeUtils.triangulateShape(ring.map(p => new THREE.Vector2(p[0], p[1])), []);
    for (const [a, b, c] of tris) { const A = [ring[a][0], y, ring[a][1]], B = [ring[b][0], y, ring[b][1]], C = [ring[c][0], y, ring[c][1]], uv = (p) => [p[0] / tile, p[2] / tile]; G.tri(mat, A, C, B, [0, 1, 0], [0, 1, 0], [0, 1, 0], uv(A), uv(C), uv(B)); }
  };
  // pedestrian street lamp (shorter, warm) used along walks and the dyke
  RD.lamp = function (G, x, y, z, ax, az, h) {
    const m = MAT(); h = h || 6; G.cyl(m.dark, x, y, z, 0.09, h, 8); const hx = x + ax * 0.9, hz = z + az * 0.9;
    G.box(m.dark, x + ax * 0.45, y + h - 0.08, z + az * 0.45, 0.08, 0.08, 0.9, Math.atan2(-az, ax) + Math.PI / 2);
    G.box(m.dark, hx, y + h - 0.32, hz, 0.42, 0.24, 0.42); G.box(m.glow, hx, y + h - 0.34, hz, 0.34, 0.03, 0.34, 0, [2.4, 2.0, 1.4]); RD.lamps.push([hx, y + h - 0.45, hz, y]);
  };

  // ---------------- cross-sections ----------------
  // elements left -> right. widths in metres. lane: d=-1 travels against the line direction, +1 with it
  const WIDTH = { parapet: 0.5, lane: 3.5, turn: 3.6, park: 2.4, bike: 1.8, buffer: 0.9, curb: 0.25, shoulder: 2.8, ishoulder: 1.2, barrier: 0.8, gravel: 1.5 };
  function layout(spec) {
    let x = 0; const els = spec.map(e => { const w = e.w || WIDTH[e.t] || 2; const o = Object.assign({}, e, { l0: x, l1: x + w }); x += w; return o; });
    const half = x / 2; for (const e of els) { e.l0 -= half; e.l1 -= half; } return { els, width: x };
  }
  const isLane = (e) => e && (e.t === 'lane');
  // a smooth vertical profile that rides over everything underneath (terrain, dyke berms, other roads), ramping gently
  RD.smoothProfile = function (ctrl, halfW, lift, passes, grade) { const gr = (grade || 0.12) * 2;
    const pts = []; let tot = 0; for (let i = 0; i < ctrl.length - 1; i++) { const A = ctrl[i], B = ctrl[i + 1], L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / (L || 1), uz = (B[1] - A[1]) / (L || 1);
      for (let t = 0; t < L; t += 2) { const x = A[0] + ux * t, z = A[1] + uz * t; let h = -1e9; for (let l = -halfW; l <= halfW; l += Math.max(1, halfW / 2)) { const qx = x - uz * l, qz = z + ux * l; h = Math.max(h, W.Terrain.height(qx, qz), W.Net ? W.Net.height(qx, qz) : -1e9); } pts.push(h + (lift || 0)); } tot += L; }
    const B = ctrl[ctrl.length - 1]; pts.push(Math.max(W.Terrain.height(B[0], B[1]), W.Net ? W.Net.height(B[0], B[1]) : -1e9) + (lift || 0));
    for (let k = 0; k < (passes || 6); k++) { for (let i = 1; i < pts.length - 1; i++) pts[i] = Math.max(pts[i], (pts[i - 1] + pts[i] * 2 + pts[i + 1]) / 4); }
    // limit the grade to ~12 %: walking up, then back down
    for (let i = 1; i < pts.length; i++) pts[i] = Math.max(pts[i], pts[i - 1] - gr); for (let i = pts.length - 2; i >= 0; i--) pts[i] = Math.max(pts[i], pts[i + 1] - gr);
    return (sv) => { const f = W.clamp(sv / 2, 0, pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)); return W.lerp(pts[i], pts[i + 1], f - i); };
  };
  RD.build = function (G, ctrl, spec, o) {
    o = o || {}; textures(); const m = MAT(), { els, width } = layout(spec), P = sampleLine(ctrl, o.step || 4, width / 2 + 0.5), road = o.highway ? m.hwy : m.asphalt;
    if (o.lift) for (const p of P) p.y += o.lift;
    if (o.profile) for (const p of P) p.y = o.profile(p.s, p);
    if (o.matchY) for (const p of P) { const k = 1 - W.smooth(o.matchLen || 70, (o.matchLen || 70) + 45, p.s), my = o.matchY(p.x, p.z); if (my !== null) p.y = W.lerp(p.y, my, k); }
    // a road that starts or ends on another road / junction picks up its exact height (no steps where streets meet)
    if (W.Net && !o.highway && o.net !== false) { const snap = (p) => { let best = null; for (const h of W.Net.hitsAt(p.x, p.z)) if (Math.abs(h.h - p.y) < 1.6 && (!best || Math.abs(h.h - p.y) < Math.abs(best - p.y))) best = h.h; return best; };
      if (o.startY === undefined) { const h = snap(P[0]); if (h !== null) o = Object.assign({}, o, { startY: h }); }
      if (o.endY === undefined) { const h = snap(P[P.length - 1]); if (h !== null) o = Object.assign({}, o, { endY: h }); } }
    if (o.startY !== undefined) { const n = P.length; for (let i = 0; i < n; i++) { const k = 1 - W.smooth(0, Math.min(11, n - 1), i); P[i].y = W.lerp(P[i].y, o.startY, k); } }
    if (o.endY !== undefined) { const n = P.length; for (let i = 0; i < n; i++) { const k = W.smooth(Math.max(0, n - 12), n - 1, i); P[i].y = W.lerp(P[i].y, o.endY, k); } }
    if (!o.noGuard) { const half = Math.min(layout(spec).width / 2, 30), n = P.length; for (let i = 0; i < n; i++) { const p = P[i]; let h = -1e9; for (let l = -half; l <= half; l += Math.max(1.2, half / 4)) h = Math.max(h, W.Terrain.height(p.x + p.rx * l, p.z + p.rz * l)); const want = h + 0.04, kS = o.startY !== undefined || o.matchY ? i / 6 : 1, kE = o.endY !== undefined ? (n - 1 - i) / 6 : 1, k = Math.min(1, kS, kE); if (p.y < want) p.y = W.lerp(p.y, want, k); } }
    const RAISE = 0.17;
    for (const e of els) {
      const L0 = e.l0, L1 = e.l1;
      if (['lane', 'turn', 'park', 'bike', 'buffer', 'shoulder', 'ishoulder'].includes(e.t)) strip(G, road, P, L0, L1, 0, o.highway ? 3.7 : 6);
      if (e.t === 'bike') strip(G, m.green, P, L0 + 0.1, L1 - 0.1, 0.012, 1);
      if (e.t === 'curb') strip(G, m.curb, P, L0, L1, RAISE, 1, { sides: true });
      if (e.t === 'walk') strip(G, e.style === 'pavers' ? m.pavers : m.concrete, P, L0, L1, RAISE, e.style === 'pavers' ? 2.56 : 1.6, { sides: true, down: -0.8 });
      if (e.t === 'grass' || e.t === 'median') strip(G, m.grass, P, L0, L1, e.t === 'median' ? RAISE : RAISE - 0.03, 3, { sides: true, down: -0.8 });
      if (e.t === 'gravel') strip(G, m.gravel, P, L0, L1, -0.02, 2, { sides: true, down: -0.8 });
      if (e.t === 'barrier') { strip(G, road, P, L0, L1, 0, 4); jersey(G, m, P, (L0 + L1) / 2); }
      if (e.t === 'parapet') parapet(G, m, P, L0, L1, (e === els[0] ? o.gapsL : o.gapsR) || [], o);
      if (e.t === 'rail') { const gaps = (e.gap ? [e.gap] : []).concat((e === els[0] ? o.gapsL : e === els[els.length - 1] ? o.gapsR : null) || []); let run = []; for (const p of P) { if (gaps.some(g => p.s > g[0] && p.s < g[1])) { if (run.length > 1) guardrail(G, m, run, (L0 + L1) / 2); run = []; } else run.push(p); } if (run.length > 1) guardrail(G, m, run, (L0 + L1) / 2); }
      if (e.t === 'median') { strip(G, m.curb, P, L0 - 0.02, L0 + 0.25, RAISE + 0.005, 1, { sides: -1 }); strip(G, m.curb, P, L1 - 0.25, L1 + 0.02, RAISE + 0.005, 1, { sides: 1 }); }
    }
    // markings between neighbours
    const Y = 0.02;
    for (let k = 0; k < els.length - 1; k++) {
      const a = els[k], b = els[k + 1], x = a.l1;
      if (isLane(a) && isLane(b)) { if (a.d === b.d) dashed(G, m.white, P, x, 0.12, 3, 9, Y); else { strip(G, m.yellow, P, x - 0.2, x - 0.08, Y, 1); strip(G, m.yellow, P, x + 0.08, x + 0.2, Y, 1); } }
      if ((isLane(a) && b.t === 'turn') || (a.t === 'turn' && isLane(b))) { const out = a.t === 'turn' ? x + 0.12 : x - 0.12, inn = a.t === 'turn' ? x - 0.12 : x + 0.12; strip(G, m.yellow, P, out - 0.06, out + 0.06, Y, 1); dashed(G, m.yellow, P, inn, 0.12, 3, 3, Y); }
      if ((isLane(a) && ['park', 'bike', 'buffer', 'shoulder', 'ishoulder'].includes(b.t)) || (isLane(b) && ['park', 'bike', 'buffer', 'shoulder', 'ishoulder'].includes(a.t))) {
        const inner = (a.t === 'ishoulder' || b.t === 'ishoulder'); strip(G, inner ? m.yellow : m.white, P, x - 0.08, x + 0.08, Y, 1); }
    }
    for (const e of els) if (e.t === 'buffer') for (let s = 2; s < P[P.length - 1].s - 2; s += 6) { const i = P.findIndex(p => p.s >= s); if (i < 1) continue; strip(G, m.white, P.slice(i - 1, i + 1), e.l0 + 0.1, e.l1 - 0.1, Y, 1); } // buffer hatching
    for (const e of els) if (e.t === 'turn' && o.arrows !== false) for (let s = 20; s < P[P.length - 1].s - 20; s += 45) turnArrow(G, m, P, s, (e.l0 + e.l1) / 2);
    for (const e of els) if (e.t === 'bike') for (let s = 15; s < P[P.length - 1].s - 10; s += 60) bikeSymbol(G, m, P, s, (e.l0 + e.l1) / 2);
    // lights
    if (o.lights !== false) lights(G, m, P, els, o);
    // trees on medians / grass strips / tree pits
    if (o.trees !== false) for (const e of els) if (e.t === 'median' && e.w >= 3 || e.t === 'grass' && e.w >= 1.8 || e.t === 'walk' && e.trees) for (let s = 10; s < P[P.length - 1].s - 6; s += e.t === 'median' ? 14 : 18) {
      const p = P.find(q => q.s >= s), l = e.t === 'walk' ? e.l0 + 1.2 : (e.l0 + e.l1) / 2; if (!p) continue;
      if (e.t === 'walk') G.box(m.dark, p.x + p.rx * l, p.y + 0.18, p.z + p.rz * l, 1.6, 0.03, 1.6, Math.atan2(-p.tz, p.tx));
      W.Veg.addStatic(o.treeKind || (e.t === 'median' ? 'maple' : 'oak'), p.x + p.rx * l, p.y + 0.15, p.z + p.rz * l, 0.75);
    }
    const r = { P, els, width, spec };
    // embankment: grass slopes from the road edges (and its two ends) down to the ground, so a raised road never floats
    if (o.embank) { const L0 = els[0].l0, L1 = els[els.length - 1].l1, gm = m.grass;
      for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1];
        for (const [edge, sd] of [[L0, -1], [L1, 1]]) { const A = [a.x + a.rx * edge, a.y + 0.15, a.z + a.rz * edge], B = [b.x + b.rx * edge, b.y + 0.15, b.z + b.rz * edge], fa = [a.x + a.rx * (edge + sd * 4), 0, a.z + a.rz * (edge + sd * 4)], fb = [b.x + b.rx * (edge + sd * 4), 0, b.z + b.rz * (edge + sd * 4)];
          fa[1] = Math.min(a.y, W.Terrain.height(fa[0], fa[2])) - 0.3; fb[1] = Math.min(b.y, W.Terrain.height(fb[0], fb[2])) - 0.3; if (a.y - fa[1] < 0.5 && b.y - fb[1] < 0.5) continue;
          if (sd > 0) G.quad(gm, A, B, fb, fa, [a.rx * 0.6, 0.8, a.rz * 0.6], [0, 0, 1, 1]); else G.quad(gm, B, A, fa, fb, [-a.rx * 0.6, 0.8, -a.rz * 0.6], [0, 0, 1, 1]); } }
      for (const [p, dir] of [[P[0], -1], [P[P.length - 1], 1]]) { const g = W.Terrain.height(p.x + p.tx * dir * 6, p.z + p.tz * dir * 6); if (p.y - g < 0.5) continue;
        const A = [p.x + p.rx * L0, p.y + 0.15, p.z + p.rz * L0], B = [p.x + p.rx * L1, p.y + 0.15, p.z + p.rz * L1], C2 = [B[0] + p.tx * dir * 6, g - 0.3, B[2] + p.tz * dir * 6], D2 = [A[0] + p.tx * dir * 6, g - 0.3, A[2] + p.tz * dir * 6];
        if (dir > 0) G.quad(gm, B, A, D2, C2, [p.tx, 0.8, p.tz], [0, 0, 1, 1]); else G.quad(gm, A, B, C2, D2, [-p.tx, 0.8, -p.tz], [0, 0, 1, 1]); } }
    // deck underside + fascia for elevated roads
    if (o.deck) { const sl = o.deck; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], L0 = els[0].l0, L1 = els[els.length - 1].l1, Q = (p, l, d) => [p.x + p.rx * l, p.y - d, p.z + p.rz * l];
      if (a.y - W.Terrain.height(a.x, a.z) < 0.6 && b.y - W.Terrain.height(b.x, b.z) < 0.6) continue;
      G.quad(m.barrier, Q(a, L0, sl), Q(b, L0, sl), Q(b, L1, sl), Q(a, L1, sl), [0, -1, 0], [0, 0, 1, 1]); } }
    // register the driving surface (one smooth profile shared by drawing, walking and driving)
    if (o.net !== false && W.Net) { const drive = ['lane', 'turn', 'park', 'bike', 'buffer', 'shoulder', 'ishoulder', 'barrier'], dr = els.filter(e => drive.includes(e.t)), rh = dr.length ? Math.max(...dr.map(e => Math.max(Math.abs(e.l0), Math.abs(e.l1)))) : width / 2;
      const par = els.filter(e => e.t === 'parapet' || e.t === 'rail');
      r.net = W.Net.addRoad(P, { road: rh + 0.01, half: width / 2, raise: els.some(e => e.t === 'walk') ? 0.17 : 0, elev: !!o.elev, walls: par.length ? { l: (els[0].gap && els[0].t === 'rail' ? [els[0].gap] : []).concat(o.gapsL || []), r: (els[els.length - 1].gap && els[els.length - 1].t === 'rail' ? [els[els.length - 1].gap] : []).concat(o.gapsR || []) } : null, wallAt: rh - 0.9, wallsOnlyElev: !o.allWalls,
        // centre barriers / raised medians cars cannot drive across: [centre lateral, half width]
        bars: els.filter(e => e.t === 'barrier' || e.t === 'median').map(e => [(e.l0 + e.l1) / 2, (e.l1 - e.l0) / 2]) }); }
    // keep grass and wild trees off the road
    if (!o.noExclude) for (let i = 0; i < P.length - 1; i += 4) { const a = P[i], b = P[Math.min(P.length - 1, i + 4)], mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, L = Math.hypot(b.x - a.x, b.z - a.z), rot = Math.atan2(-(b.z - a.z), b.x - a.x); if (o.hard) W.pave(mx, mz, rot, -(L / 2 + 1), L / 2 + 1, -(width / 2 + 0.2), width / 2 + 0.2); else W.exclude(mx, mz, rot, L / 2 + 1, width / 2 + 1.5); }
    RD.list.push(r); return r;
  };
  function jersey(G, m, P, l) {
    const prof = [[-0.4, 0], [-0.33, 0.08], [-0.12, 0.33], [-0.08, 0.85], [0.08, 0.85], [0.12, 0.33], [0.33, 0.08], [0.4, 0]];
    for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1];
      for (let k = 0; k < prof.length - 1; k++) { const p = prof[k], q = prof[k + 1], A = [a.x + a.rx * (l + p[0]), a.y + p[1], a.z + a.rz * (l + p[0])], B = [a.x + a.rx * (l + q[0]), a.y + q[1], a.z + a.rz * (l + q[0])], C = [b.x + b.rx * (l + q[0]), b.y + q[1], b.z + b.rz * (l + q[0])], D = [b.x + b.rx * (l + p[0]), b.y + p[1], b.z + b.rz * (l + p[0])];
        const nl = (q[1] - p[1]), nh = -(q[0] - p[0]), nn = Math.hypot(nl, nh) || 1, N = [a.rx * nh / nn * -1, nl / nn * 0 + Math.abs(nh) / nn * 0 + (nh / nn > 0 ? 0 : 0) + Math.abs(q[0] - p[0]) / nn, a.rz * nh / nn * -1];
        G.quad(m.barrier, A, B, C, D, [a.rx * -Math.sign(p[0] + q[0]) * 0.8, 0.6, a.rz * -Math.sign(p[0] + q[0]) * 0.8], [0, 0, 1, 1]); } }
  }
  // concrete parapet wall between l0..l1 (both faces + top), with openings where ramps join
  function parapet(G, m, P, l0, l1, gaps, o) {
    const open = (s) => gaps.some(g => s > g[0] && s < g[1]), h = 1.05, deck = o.deck;
    for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1];
      // near the ground the outer face becomes a retaining wall that reaches the terrain (no see-through gap)
      const dn = (p, l) => { const g = W.Terrain.height(p.x + p.rx * l, p.z + p.rz * l), above = p.y - g; return o.fillBelow && above < (deck || 0) + 1.8 ? -above - 0.3 : deck ? -deck : -0.6; };
      const Q = (p, l, y) => [p.x + p.rx * l, p.y + (y === 'dn' ? dn(p, l) : y), p.z + p.rz * l]; const down = 'dn';
      if (open((a.s + b.s) / 2)) { G.quad(m.barrier, Q(a, l1, down), Q(b, l1, down), Q(b, l1, 0.02), Q(a, l1, 0.02), [a.rx, 0, a.rz], [0, 0, 1, 1]); G.quad(m.barrier, Q(a, l0, down), Q(b, l0, down), Q(b, l0, 0.02), Q(a, l0, 0.02), [-a.rx, 0, -a.rz], [0, 0, 1, 1]); continue; }
      G.quad(m.barrier, Q(a, l0, down), Q(b, l0, down), Q(b, l0, h), Q(a, l0, h), [-a.rx, 0, -a.rz], [a.s / 4, 0, b.s / 4, 0.3]);
      G.quad(m.barrier, Q(a, l1, down), Q(b, l1, down), Q(b, l1, h), Q(a, l1, h), [a.rx, 0, a.rz], [a.s / 4, 0, b.s / 4, 0.3]);
      G.quad(m.barrier, Q(a, l0, h), Q(b, l0, h), Q(b, l1, h), Q(a, l1, h), [0, 1, 0], [0, 0, 1, 1]); }
  }
  function guardrail(G, m, P, l) {
    strip(G, m.metal, P.map(p => Object.assign({}, p, { y: p.y + 0.55 })), l - 0.02, l + 0.02, 0, 1, { sides: true, down: -0.3 });
    for (let s = P[0].s + 1; s < P[P.length - 1].s; s += 2) { const p = P.find(q => q.s >= s); if (p) G.box(m.dark, p.x + p.rx * (l + 0.1), p.y, p.z + p.rz * (l + 0.1), 0.12, 0.75, 0.12); }
  }
  function turnArrow(G, m, P, s, l) {
    const i = P.findIndex(p => p.s >= s); if (i < 1 || i > P.length - 6) return;
    for (const dir of [1, -1]) { const k = dir > 0 ? i : i + 4, p = P[k], q = P[k + dir * 2] || p, tx = (q.x - p.x), tz = (q.z - p.z), L = Math.hypot(tx, tz) || 1, ux = tx / L, uz = tz / L, rx = -uz, rz = ux, y = p.y + 0.016, ox = p.x + p.rx * l, oz = p.z + p.rz * l;
      const pt = (a, b) => [ox + ux * a + rx * b, y, oz + uz * a + rz * b];
      G.quad(m.white, pt(0, -0.12), pt(2.2, -0.12), pt(2.2, 0.12), pt(0, 0.12), [0, 1, 0], [0, 0, 1, 1]); G.quad(m.white, pt(2.2, -0.12), pt(3.0, -0.95), pt(3.3, -0.75), pt(2.45, 0.12), [0, 1, 0], [0, 0, 1, 1]); }
  }
  function bikeSymbol(G, m, P, s, l) { const p = P.find(q => q.s >= s); if (!p) return; const y = p.y + 0.016; for (const k of [-0.5, 0.5]) { const cx = p.x + p.tx * k + p.rx * l, cz = p.z + p.tz * k + p.rz * l; for (let a = 0; a < 12; a++) { const a0 = a / 12 * 6.283, a1 = (a + 1) / 12 * 6.283; G.tri(m.white, [cx, y, cz], [cx + Math.cos(a1) * 0.32, y, cz + Math.sin(a1) * 0.32], [cx + Math.cos(a0) * 0.32, y, cz + Math.sin(a0) * 0.32], [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 0], [1, 0], [0, 1]); } } }
  function lights(G, m, P, els, o) {
    const walks = els.filter(e => e.t === 'walk' || e.t === 'gravel'), sh = els.filter(e => e.t === 'shoulder'), sp = o.highway ? 50 : 34;
    // highways: twin-arm poles standing ON the centre barrier (never out past the deck edge, so nothing floats)
    const bar = o.medianLights && els.find(e => e.t === 'barrier');
    if (bar) { const l = (bar.l0 + bar.l1) / 2, h = 13, arm = 5.5;
      for (let s = 20; s < P[P.length - 1].s - 4; s += 55) { const p = P.find(q => q.s >= s); if (!p) continue; const x = p.x + p.rx * l, z = p.z + p.rz * l, y = p.y + 0.85, ang = Math.atan2(-p.tz, p.tx);
        G.cyl(m.dark, x, p.y, z, 0.2, h + 0.85, 8);
        for (const sd of [-1, 1]) { G.box(m.dark, x + p.rx * sd * arm / 2, y + h - 0.12, z + p.rz * sd * arm / 2, 0.14, 0.14, arm, ang);
          const hx = x + p.rx * sd * arm, hz = z + p.rz * sd * arm; G.box(m.dark, hx, y + h - 0.4, hz, 0.55, 0.28, 1.0, ang); G.box(m.glow, hx, y + h - 0.42, hz, 0.45, 0.03, 0.85, ang, [2.4, 2.0, 1.4]); RD.lamps.push([hx, y + h - 0.55, hz, p.y]); } }
      return; }
    let k = 0;
    for (let s = 8; s < P[P.length - 1].s - 4; s += sp, k++) {
      const p = P.find(q => q.s >= s); if (!p) continue; const sides = o.highway ? [-1, 1] : [k % 2 ? 1 : -1];
      for (const sd of sides) {
        const edge = sd > 0 ? els[els.length - 1] : els[0]; if (edge.gap && p.s > edge.gap[0] - 10 && p.s < edge.gap[1] + 10) continue; const l = sd > 0 ? (walks.length ? edge.l1 - 0.6 : edge.l1 + 0.6) : (walks.length ? edge.l0 + 0.6 : edge.l0 - 0.6);
        const x = p.x + p.rx * l, z = p.z + p.rz * l, h = o.highway ? 12 : 9, arm = o.highway ? 3.5 : 2.6, y = p.y + (walks.length ? 0.17 : 0);
        G.cyl(m.dark, x, y, z, o.highway ? 0.16 : 0.12, h, 8); G.box(m.dark, x - p.rx * sd * arm / 2, y + h - 0.1, z - p.rz * sd * arm / 2, 0.12, 0.12, arm, Math.atan2(-p.tz, p.tx));
        const hx = x - p.rx * sd * arm, hz = z - p.rz * sd * arm; G.box(m.dark, hx, y + h - 0.35, hz, 0.5, 0.25, 0.9, Math.atan2(-p.tz, p.tx)); G.box(m.glow, hx, y + h - 0.37, hz, 0.4, 0.03, 0.75, Math.atan2(-p.tz, p.tx), [2.4, 2.0, 1.4]);
        RD.lamps.push([hx, y + h - 0.5, hz, p.y]);
      }
    }
  }
  RD.lamps = [];
  // warm light pools on the ground under every street lamp (one instanced, additive draw)
  RD.finishLights = function (scene) {
    const all = RD.lamps.concat((W.Buildings.lamps || []).map(l => [l[0], l[1], l[2], l[1] - 8.6]));
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,214,160,1)'); gr.addColorStop(0.35, 'rgba(255,190,120,0.55)'); gr.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c), geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -6 });
    const im = new THREE.InstancedMesh(geo, m, Math.max(1, all.length)), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(24, 1, 24), V = new THREE.Vector3();
    all.forEach((l, i) => { V.set(l[0], l[3] + 0.06, l[2]); M4.compose(V, Q, S); im.setMatrixAt(i, M4); }); im.frustumCulled = false; im.renderOrder = 3; scene.add(im); RD.pools = im;
    // lamp heads glow brighter too
    const halo = new THREE.InstancedMesh(new THREE.SphereGeometry(0.45, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe2b8, transparent: true, opacity: 0.6 }), Math.max(1, all.length));
    all.forEach((l, i) => { V.set(l[0], l[1] + 0.1, l[2]); M4.compose(V, Q, new THREE.Vector3(1, 0.4, 1)); halo.setMatrixAt(i, M4); }); halo.frustumCulled = false; scene.add(halo); RD.halo = halo;
  };
  RD.update = function () { if (!RD.pools) return; const n = W.Sky.cur.stars, k = W.smooth(0.15, 0.8, n); RD.pools.material.color.setScalar(k * 0.55 * (1 - (W.Weather.fog || 0) * 0.3)); RD.pools.visible = k > 0.02; RD.halo.material.opacity = 0.15 + 0.6 * k; };

  // ---------------- roundabout ----------------
  RD.roundabout = function (G, cx, cz, o) {
    textures(); const RAISE = RD.RAISE, m = MAT(), Ri = o.island || 11, apron = 2, lanes = o.lanes || 2, Ro = Ri + apron + lanes * 4.6, seg = 96;
    const h = 8.25, rf = 8, A0 = Ro + 14, walkW = 2.25, at = Math.sqrt((Ro + rf) ** 2 - (h + rf) ** 2), cross = Ro + 9.5, crossW = 3.2;
    let y = 0.6; for (let r = 0; r <= A0 + 6; r += 3) for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832; y = Math.max(y, W.Terrain.height(cx + Math.cos(a) * r, cz + Math.sin(a) * r)); } y += 0.12;
    const arms = (o.arms || [0, Math.PI / 2, Math.PI, Math.PI * 1.5]).slice().sort((a, b) => a - b);
    const UVw = (p, tile) => [p[0] / tile, p[2] / tile];
    const ring = (r0, r1, yo, mat, tile) => { for (let i = 0; i < seg; i++) { const a0 = i / seg * 6.2832, a1 = (i + 1) / seg * 6.2832;
      const P = (rr, a) => [cx + Math.cos(a) * rr, y + yo, cz + Math.sin(a) * rr], A = P(r0, a0), B = P(r0, a1), C = P(r1, a1), D = P(r1, a0);
      G.tri(mat, A, B, C, [0, 1, 0], [0, 1, 0], [0, 1, 0], UVw(A, tile), UVw(B, tile), UVw(C, tile)); G.tri(mat, A, C, D, [0, 1, 0], [0, 1, 0], [0, 1, 0], UVw(A, tile), UVw(C, tile), UVw(D, tile)); } };
    const wallR = (rr, y0, y1, mat, out) => { for (let i = 0; i < seg; i++) { const a0 = i / seg * 6.2832, a1 = (i + 1) / seg * 6.2832, n = [Math.cos(a0) * out, 0, Math.sin(a0) * out], A = [cx + Math.cos(a0) * rr, y + y0, cz + Math.sin(a0) * rr], B = [cx + Math.cos(a1) * rr, y + y1 - y1 + y0, cz + Math.sin(a1) * rr]; G.quad(mat, A, B, [B[0], y + y1, B[2]], [A[0], y + y1, A[2]], n, [0, 0, 1, 1]); } };
    // circulating carriageway, truck apron, central island
    ring(Ri + apron, Ro, 0, m.asphalt, 6); ring(Ri, Ri + apron, 0.07, m.pavers, 2.56); wallR(Ri + apron, 0, 0.07, m.curb, 1);
    ring(0.01, Ri, 0.35, m.grass, 3); wallR(Ri, -0.2, 0.35, m.curb, 1);
    for (let i = 0; i < seg; i++) { const a0 = i / seg * 6.2832, a1 = (i + 1) / seg * 6.2832, P = (rr, a) => [cx + Math.cos(a) * rr, y + 0.02, cz + Math.sin(a) * rr];
      if (i % 2 === 0) { const rr = Ri + apron + 4.6; G.quad(m.white, P(rr - 0.07, a0), P(rr - 0.07, a1), P(rr + 0.07, a1), P(rr + 0.07, a0), [0, 1, 0], [0, 0, 1, 1]); }
      const ri = Ri + apron + 0.25; G.quad(m.yellow, P(ri - 0.07, a0), P(ri - 0.07, a1), P(ri + 0.07, a1), P(ri + 0.07, a0), [0, 1, 0], [0, 0, 1, 1]); }
    W.Veg.addStatic('maple', cx, y + 0.35, cz, 1.1); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; W.Veg.addStatic('bush', cx + Math.cos(a) * (Ri - 2.2), y + 0.35, cz + Math.sin(a) * (Ri - 2.2), 1); }
    W.exclude(cx, cz, 0, A0 + 6, A0 + 6);
    const frame = (ang) => { const dx = Math.cos(ang), dz = Math.sin(ang); return { dx, dz, rx: -dz, rz: dx, pt: (al, lat) => [cx + dx * al - dz * lat, cz + dz * al + dx * lat] }; };
    // ---- each approach: asphalt throat from the circle out to the arm, crosswalk, splitter island, then the arm road ----
    for (const ang of arms) {
      const F = frame(ang), N = 16;
      for (let k = 0; k < N; k++) { const l0 = -h + k / N * 2 * h, l1 = -h + (k + 1) / N * 2 * h, c0 = Math.sqrt(Ro * Ro - l0 * l0) - 0.05, c1 = Math.sqrt(Ro * Ro - l1 * l1) - 0.05;
        const q = (al, l) => { const p = F.pt(al, l); return [p[0], y, p[1]]; }, A = q(c0, l0), B = q(c1, l1), C = q(A0 + 0.05, l1), D = q(A0 + 0.05, l0);
        G.tri(m.asphalt, A, C, B, [0, 1, 0], [0, 1, 0], [0, 1, 0], UVw(A, 6), UVw(C, 6), UVw(B, 6)); G.tri(m.asphalt, A, D, C, [0, 1, 0], [0, 1, 0], [0, 1, 0], UVw(A, 6), UVw(D, 6), UVw(C, 6)); }
      // splitter island (raised, grass top) with a level pedestrian cut where the crosswalk passes
      const isl = (a0, a1, nose) => { const P = []; const n = Math.max(2, Math.ceil((a1 - a0) / 1.5)); for (let i = 0; i <= n; i++) { const al = a0 + (a1 - a0) * i / n, p = F.pt(al, 0); P.push({ x: p[0], z: p[1], tx: F.dx, tz: F.dz, rx: F.rx, rz: F.rz, h: y, y, s: al - a0 }); }
        const hw = (p) => 1.25 * (nose ? W.smooth(0, 3.5, p.s) * 0.75 + 0.25 : 1);
        for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; for (const [L0f, L1f, yo, mat, tile] of [[(p) => -hw(p), (p) => -hw(p) + 0.25, RAISE, m.curb, 1], [(p) => -hw(p) + 0.25, (p) => hw(p) - 0.25, RAISE - 0.02, m.grass, 3], [(p) => hw(p) - 0.25, (p) => hw(p), RAISE, m.curb, 1]]) {
          const A = [a.x + a.rx * L0f(a), y + yo, a.z + a.rz * L0f(a)], B = [a.x + a.rx * L1f(a), y + yo, a.z + a.rz * L1f(a)], C = [b.x + b.rx * L1f(b), y + yo, b.z + b.rz * L1f(b)], D = [b.x + b.rx * L0f(b), y + yo, b.z + b.rz * L0f(b)];
          G.quad(mat, A, D, C, B, [0, 1, 0], [0, 0, 1, 1]); }
          for (const sd of [-1, 1]) { const A = [a.x + a.rx * sd * hw(a), y, a.z + a.rz * sd * hw(a)], B = [b.x + b.rx * sd * hw(b), y, b.z + b.rz * sd * hw(b)]; G.quad(m.curb, A, B, [B[0], y + RAISE, B[2]], [A[0], y + RAISE, A[2]], [F.rx * sd, 0, F.rz * sd], [0, 0, 1, 1]); } }
        for (const al of [a0, a1]) { const e = F.pt(al, 0), w = al === a0 && nose ? 0.31 : 1.25, n = al === a0 ? -1 : 1; const A = [e[0] - F.rx * w, y, e[1] - F.rz * w], B = [e[0] + F.rx * w, y, e[1] + F.rz * w]; G.quad(m.curb, A, B, [B[0], y + RAISE, B[2]], [A[0], y + RAISE, A[2]], [F.dx * n, 0, F.dz * n], [0, 0, 1, 1]);}
      };
      isl(Ro + 2.5, cross - crossW / 2 - 0.3, true); isl(cross + crossW / 2 + 0.3, A0, false);
      // zebra crosswalk across both carriageways (the island cut stays at road level)
      const c = F.pt(cross, 0); RD.zebra(G, c[0], c[1], F.rx, F.rz, 2 * h, crossW, y);
      // yield "shark teeth" following the circle edge across the entry lanes (left of the island, right-hand traffic)
      for (let k = 0; k < 9; k++) { const l = -(1.6 + k * 0.72), al = Math.sqrt(Ro * Ro - l * l) + 0.7, p = F.pt(al, l), yy = y + 0.022;
        G.tri(m.white, [p[0] - F.rx * 0.25, yy, p[1] - F.rz * 0.25], [p[0] + F.rx * 0.25, yy, p[1] + F.rz * 0.25], [p[0] - F.dx * 0.7, yy, p[1] - F.dz * 0.7], [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 0], [1, 0], [0, 1]); }
      // the arm itself starts where the throat ends, so its curbs and walks meet the corner returns end to end
      const Lr = o.armLen || 110, p0 = F.pt(A0, 0), p1 = F.pt(A0 + Lr, 0);
      RD.build(G, [p1, p0], [{ t: 'walk', w: walkW }, { t: 'curb' }, { t: 'lane', d: -1 }, { t: 'lane', d: -1 }, { t: 'median', w: 2.5 }, { t: 'lane', d: 1 }, { t: 'lane', d: 1 }, { t: 'curb' }, { t: 'walk', w: walkW }], { trees: false, lights: true, endY: y });
    }
    // ---- corner returns: arm edge -> fillet -> circle -> fillet -> next arm edge, one continuous curb + sidewalk ----
    for (let k = 0; k < arms.length; k++) {
      const a = arms[k], b = arms[(k + 1) % arms.length] + (k === arms.length - 1 ? Math.PI * 2 : 0), Fa = frame(a), Fb = frame(b);
      const f1 = Fa.pt(at, h + rf), f2 = Fb.pt(at, -(h + rf));
      const ang1 = Math.atan2(f1[1] - cz, f1[0] - cx), ang2 = Math.atan2(f2[1] - cz, f2[0] - cx);
      let g1 = ang1, g2 = ang2; while (g2 < g1) g2 += Math.PI * 2;
      const t1 = Fa.pt(at, h), t2 = Fb.pt(at, -h), e1 = Fa.pt(A0, h), e2 = Fb.pt(A0, -h);
      // fillet 1 runs from the tangent on arm a's edge (pointing back toward the circle) round to the circle
      const short = (a0, a1) => { let d = a1 - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a0 + d; };
      const fa0 = Math.atan2(t1[1] - f1[1], t1[0] - f1[0]), fa1u = short(fa0, Math.atan2(cz - f1[1], cx - f1[0]));
      const fb0 = Math.atan2(cz - f2[1], cx - f2[0]), fb1u = short(fb0, Math.atan2(t2[1] - f2[1], t2[0] - f2[0]));
      let path = RD.joinPaths(
        RD.pathLine(e1[0], e1[1], t1[0], t1[1], Fa.rx, Fa.rz, y, 0.5),
        RD.pathArc(f1[0], f1[1], rf, fa0, fa1u, true, y, 0.5),
        RD.pathArc(cx, cz, Ro, g1, g2, false, y, 0.8),
        RD.pathArc(f2[0], f2[1], rf, fb0, fb1u, true, y, 0.5),
        RD.pathLine(t2[0], t2[1], e2[0], e2[1], -Fb.rx, -Fb.rz, y, 0.5));
      const ca = Fa.pt(cross, h), cb = Fb.pt(cross, -h); RD.markDrop(path, ca[0], ca[1], crossW / 2); RD.markDrop(path, cb[0], cb[1], crossW / 2);
      RD.edge(G, path, { walk: walkW });
      // solid white edge line just inside the curb, broken at the crosswalks
      ribbon(G, m.white, path, -0.38, -0.24, 0.02, 0.02, 1, { skip: (p, q) => (p.drop || 0) > 0.3 || (q.drop || 0) > 0.3 });
      // a street lamp on every corner, at the back of the walk
      const mid = path[Math.floor(path.length / 2)]; RD.lamp(G, mid.x + mid.nx * (walkW + 0.1), y + RAISE, mid.z + mid.nz * (walkW + 0.1), -mid.nx, -mid.nz, 8);
    }
    return { x: cx, z: cz, y, Ro };
  };

  // ---------------- the Road Lab ----------------
  const L = (t, extra) => Object.assign({ t }, extra || {}), lane = (d) => ({ t: 'lane', d }), walk = (w, style, trees) => ({ t: 'walk', w, style, trees }), C = { t: 'curb' };
  RD.SAMPLES = [
    { name: '1 lane · one-way laneway', spec: [L('gravel'), lane(1), L('gravel')] },
    { name: '2 lanes · residential, parking, grass boulevard', spec: [walk(1.6), L('grass', { w: 2.2 }), C, L('park'), lane(-1), lane(1), L('park'), C, L('grass', { w: 2.2 }), walk(1.6)] },
    { name: '3 lanes · centre turn lane + bike lanes', spec: [walk(2.2), C, L('bike'), lane(-1), L('turn'), lane(1), L('bike'), C, walk(2.2)] },
    { name: '4 lanes · downtown avenue, parking, tree pits', spec: [walk(4.5, 'concrete', true), C, L('park'), lane(-1), lane(-1), lane(1), lane(1), L('park'), C, walk(4.5, 'concrete', true)] },
    { name: '5 lanes · arterial + turn lane, brick sidewalks', spec: [walk(3, 'pavers'), C, lane(-1), lane(-1), L('turn'), lane(1), lane(1), C, walk(3, 'pavers')] },
    { name: '6 lanes · boulevard with tree median', spec: [walk(3), L('grass', { w: 2 }), C, lane(-1), lane(-1), lane(-1), L('median', { w: 7 }), lane(1), lane(1), lane(1), C, L('grass', { w: 2 }), walk(3)] },
    { name: '7 lanes · arterial + turn lane, protected bike lanes', spec: [walk(2.5), C, L('bike'), L('buffer'), lane(-1), lane(-1), lane(-1), L('turn'), lane(1), lane(1), lane(1), L('buffer'), L('bike'), C, walk(2.5)] },
    { name: '8 lanes · highway, barrier, shoulders', highway: true, spec: [L('rail', { w: 0.6 }), L('shoulder'), lane(-1), lane(-1), lane(-1), lane(-1), L('ishoulder'), L('barrier'), L('ishoulder'), lane(1), lane(1), lane(1), lane(1), L('shoulder'), L('rail', { w: 0.6, gap: [85, 225] })] }
  ];
  RD.buildLab = function (scene) {
    textures();
    // find a dry, gentle, open patch (not a city) for a ~760 x 640 m lab
    let best = null; const LW = 760, LH = 640;
    for (let x = -5600; x <= 5600; x += 200) for (let z = -5600; z <= 5600; z += 200) {
      let lo = 1e9, hi = -1e9, bad = false;
      for (let i = -1; i <= 1 && !bad; i += 0.25) for (let j = -1; j <= 1 && !bad; j += 0.25) { const px = x + i * LW / 2, pz = z + j * LH / 2, h = W.Terrain.height(px, pz); if (h < 2 || W.cityWeight(px, pz, 200) > 0.05 || W.swampAt(px, pz) > 0.3) bad = true; lo = Math.min(lo, h); hi = Math.max(hi, h); }
      if (bad) continue; const score = -(hi - lo) - Math.hypot(x - 1000, z - 300) * 0.002; if (!best || score > best.score) best = { score, x, z };
    }
    const G = new W.Buildings._.Geo(0, 0, 0, 0), x0 = best.x - LW / 2 + 30, z0 = best.z - LH / 2 + 40;
    RD.lab = { x: best.x, z: best.z, samples: [] };
    // parallel straight samples running north-south, 300 m long
    let x = x0;
    RD.SAMPLES.forEach((S, i) => {
      const w = layout(S.spec).width; x += w / 2;
      const r = RD.build(G, [[x, z0], [x, z0 + 300]], S.spec, { highway: S.highway, embank: true });
      W.Buildings._.label(scene, i + 1, S.name.split(' · ')[0], S.name.split(' · ')[1] || '', x, r.P[0].y + 4, z0 - 4);
      RD.lab.samples.push({ x, z: z0, name: S.name }); x += w / 2 + 14;
    });
    // highway exit: right-hand traffic on the east carriageway runs north (-z), so the exit peels off east while heading north
    const hw = RD.list[RD.list.length - 1], hx = hw.P[0].x, shEdge = hx + hw.width / 2 - 0.6, rampSpec = [L('shoulder', { w: 1.0 }), lane(1), L('shoulder', { w: 2.5 }), L('rail', { w: 0.6 })], rw = layout(rampSpec).width, rcx0 = shEdge + rw / 2;
    const hwY = (x, z) => { const p = hw.P.find(q => q.z >= z); return p ? p.y : null; };
    const ramp = [[rcx0, z0 + 215], [rcx0, z0 + 150], [rcx0 + 2.5, z0 + 118], [rcx0 + 14, z0 + 82], [rcx0 + 42, z0 + 45], [rcx0 + 90, z0 + 18], [rcx0 + 150, z0 + 6]];
    const rr = RD.build(G, ramp, rampSpec, { highway: true, lights: false, matchY: hwY, matchLen: 75, embank: true });
    // gore: painted wedge between the highway shoulder edge and the ramp's left edge until they are 9 m apart
    { const m = MAT(), lEdge = rr.els[0].l0; let prev = null;
      for (const p of rr.P) { const ex = p.x + p.rx * lEdge, ez = p.z + p.rz * lEdge, sep = ex - shEdge, gy = hwY(shEdge, ez); if (gy === null) continue;
        if (sep > 0.05 && sep < 9) { if (prev) { const A = [shEdge, prev.gy + 0.006, prev.ez], B = [prev.ex, prev.y + 0.006, prev.ez], C = [ex, p.y + 0.006, ez], D = [shEdge, gy + 0.006, ez]; G.quad(m.hwy, A, B, C, D, [0, 1, 0], [0, 0, 1, 1]); G.quad(m.white, [shEdge + 0.02, gy + 0.02, ez], [shEdge + 0.02, prev.gy + 0.02, prev.ez], [shEdge + 0.18, prev.gy + 0.02, prev.ez], [shEdge + 0.18, gy + 0.02, ez], [0, 1, 0], [0, 0, 1, 1]); } prev = { ex, ez, y: p.y, gy }; }
        else if (sep <= 0.05) prev = { ex, ez, y: p.y, gy };
      }
      // chevrons inside the gore
      for (let k = 0; k < 6; k++) { const zc = z0 + 132 - k * 7, p = rr.P.find(q => q.z <= zc); if (!p) continue; const ex = p.x + p.rx * lEdge, sep = ex - shEdge; if (sep < 1.2) continue; const gy = hwY(shEdge, zc) + 0.022;
        G.quad(m.white, [shEdge + 0.3, gy, zc], [shEdge + 0.3, gy, zc - 0.5], [ex - 0.3, gy, zc - 0.5 - sep * 0.6], [ex - 0.3, gy, zc - sep * 0.6], [0, 1, 0], [0, 0, 1, 1]); }
    }
    W.Buildings._.label(scene, 9, 'Highway exit', 'deceleration lane, gore area, curved ramp', rcx0 + 30, rr.P[0].y + 4, z0 + 120);
    // roundabout with four 2+2 approaches
    const rcx = x + 185, rcz = z0 + 160;
    RD.lab.rb = RD.roundabout(G, rcx, rcz, { lanes: 2, island: 11, armLen: 95 });
    W.Buildings._.label(scene, 10, 'Roundabout', '2-lane, 4 approaches, splitter islands', rcx, Math.max(W.Terrain.height(rcx, rcz), 0.6) + 6, rcz);
    G.build(scene, false);
    RD.lab.view = { x: x0 - 30, z: z0 - 60 };
  };
})();
