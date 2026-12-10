// =====================================================================
// TANOP ISLANDS - Waterfront dyke / seawall walk
//  Traces every city shoreline (where the city pad meets the water), then
//  builds a raised seawall promenade along it, Vancouver-seawall style:
//   water | rip-rap rocks | concrete seawall + railing | walkway | divider |
//   two-way bike path | grass verge with trees, lamps, benches, bins
//  Built in ~300 m chunks so far pieces are culled and hidden by distance.
// =====================================================================
(function () {
  const W = window.W, D = (W.Dyke = { chunks: [], paths: [], length: 0 });
  // cross-section offsets, metres from the seawall edge toward land
  const X = { cap: 0.5, walk: 4.6, divider: 4.9, bike: 8.1, verge: 11.5 };
  const LEVEL = 3;          // contour level that sits halfway down the city-pad bank
  const STEP = 8;           // contour grid (m)

  // ---------- 1. shoreline contours next to city pads ----------
  function contours(c) {
    const T = W.Terrain, ext = Math.max(c.rx, c.rz) + 650, x0 = Math.floor((c.x - ext) / STEP) * STEP, z0 = Math.floor((c.z - ext) / STEP) * STEP, n = Math.ceil(2 * ext / STEP), N1 = n + 1;
    const g = new Float32Array(N1 * N1); for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) g[j * N1 + i] = T.height(x0 + i * STEP, z0 + j * STEP);
    const segs = [], key = (p) => Math.round(p[0] * 10) + ',' + Math.round(p[1] * 10);
    const ok = (x, z) => W.cityWeight(x, z, 420) > 0.3 && W._city === c;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const v = [g[j * N1 + i], g[j * N1 + i + 1], g[(j + 1) * N1 + i + 1], g[(j + 1) * N1 + i]], cs = [[0, 0], [1, 0], [1, 1], [0, 1]], pts = [];
      for (let e = 0; e < 4; e++) { const a = v[e], b = v[(e + 1) % 4]; if ((a < LEVEL) !== (b < LEVEL)) { const t = (LEVEL - a) / (b - a), A = cs[e], B = cs[(e + 1) % 4]; pts.push([x0 + (i + A[0] + (B[0] - A[0]) * t) * STEP, z0 + (j + A[1] + (B[1] - A[1]) * t) * STEP]); } }
      const add = (a, b) => { if (ok((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) segs.push([a, b]); };
      if (pts.length === 2) add(pts[0], pts[1]); else if (pts.length === 4) { add(pts[0], pts[1]); add(pts[2], pts[3]); }
    }
    // chain segments into polylines
    const ends = new Map(); segs.forEach((s, i) => { for (const p of s) { const k = key(p); (ends.get(k) || ends.set(k, []).get(k)).push(i); } });
    const used = new Uint8Array(segs.length), lines = [];
    for (let i = 0; i < segs.length; i++) {
      if (used[i]) continue; used[i] = 1; const line = [segs[i][0], segs[i][1]];
      for (const dir of [1, 0]) { // grow forward from the tail, then backward from the head
        for (;;) { const tip = dir ? line[line.length - 1] : line[0], cand = (ends.get(key(tip)) || []).find(k => !used[k]); if (cand === undefined) break; used[cand] = 1; const s = segs[cand], nx = key(s[0]) === key(tip) ? s[1] : s[0]; if (dir) line.push(nx); else line.unshift(nx); }
      }
      lines.push(line);
    }
    return lines;
  }
  // Chaikin smoothing + even resampling
  function smooth(line, it) { let L = line; const closed = Math.hypot(L[0][0] - L[L.length - 1][0], L[0][1] - L[L.length - 1][1]) < 1; for (let k = 0; k < it; k++) { const o = [L[0]]; for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } o.push(L[L.length - 1]); L = o; } L.closed = closed; return L; }
  function resample(line, step) { const out = [line[0]]; let carry = 0; for (let i = 0; i < line.length - 1; i++) { const a = line[i], b = line[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = step - carry; while (t <= l) { out.push([a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l]); t += step; } carry = l - (t - step); } out.push(line[line.length - 1]); out.closed = line.closed; return out; }

  // ---------- 2. seawall line: walk inland from the contour to the top of the bank ----------
  function wallPath(line) {
    const T = W.Terrain, n = line.length, P = [];
    for (let i = 0; i < n; i++) {
      const a = line[Math.max(0, i - 2)], b = line[Math.min(n - 1, i + 2)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      let nx = -tz, nz = tx; const p = line[i];
      if (T.height(p[0] + nx * 8, p[1] + nz * 8) < T.height(p[0] - nx * 8, p[1] - nz * 8)) { nx = -nx; nz = -nz; }   // normal points to land
      // distance inland where the bank tops out
      let off = 4; const top = T.height(p[0] + nx * 26, p[1] + nz * 26); for (let d = -6; d <= 24; d += 0.5) if (T.height(p[0] + nx * d, p[1] + nz * d) > top - 1.6) { off = d; break; }
      P.push({ cx: p[0], cz: p[1], nx, nz, off });
    }
    // smooth the offset and the normals so the wall reads as one designed curve
    for (let it = 0; it < 6; it++) { const o = P.map(p => [p.off, p.nx, p.nz]); for (let i = 1; i < n - 1; i++) { P[i].off = (o[i - 1][0] + 2 * o[i][0] + o[i + 1][0]) / 4; const vx = o[i - 1][1] + 2 * o[i][1] + o[i + 1][1], vz = o[i - 1][2] + 2 * o[i][2] + o[i + 1][2], l = Math.hypot(vx, vz) || 1; P[i].nx = vx / l; P[i].nz = vz / l; } }
    const out = P.map(p => ({ x: p.cx + p.nx * p.off, z: p.cz + p.nz * p.off, nx: p.nx, nz: p.nz, y: 0, s: 0 }));
    // promenade height: highest ground under the whole section, then eased along the path (no jitter, gentle grades)
    for (const p of out) { let g = 0.8; for (const l of [0.5, 3, 6, 9, X.verge]) g = Math.max(g, T.height(p.x + p.nx * l, p.z + p.nz * l)); p.y = g + 0.15; }
    for (let it = 0; it < 3; it++) { const Y = out.map(p => p.y); for (let i = 1; i < out.length - 1; i++) out[i].y = Math.max(Y[i - 1], Y[i], Y[i + 1]); }
    for (let it = 0; it < 8; it++) { const Y = out.map(p => p.y); for (let i = 1; i < out.length - 1; i++) out[i].y = Math.max(Y[i], (Y[i - 1] + 2 * Y[i] + Y[i + 1]) / 4); }
    let s = 0; out.forEach((p, i) => { if (i) s += Math.hypot(p.x - out[i - 1].x, p.z - out[i - 1].z); p.s = s; });
    return out;
  }

  // ---------- 3. geometry ----------
  let rockGeo = null, rockMat = null;
  function rocks() {
    if (rockGeo) return; const g = new THREE.IcosahedronGeometry(1, 0), pos = g.attributes.position, r = W.rng(77);
    // squash + jitter each corner so the boulders look broken, not round (shared corners stay welded)
    const seen = new Map(); for (let i = 0; i < pos.count; i++) { const k = pos.getX(i).toFixed(3) + pos.getY(i).toFixed(3) + pos.getZ(i).toFixed(3); let j = seen.get(k); if (!j) seen.set(k, j = [0.75 + r() * 0.5, 0.75 + r() * 0.5]); pos.setXYZ(i, pos.getX(i) * j[0], pos.getY(i) * 0.62 * j[1], pos.getZ(i) * j[0]); }
    g.computeVertexNormals(); rockGeo = g.toNonIndexed(); rockGeo.computeVertexNormals();
    rockMat = W.noFlip(new THREE.MeshStandardMaterial({ color: 0x67635c, roughness: 0.95 }));
  }

  let rrMat = null;
  function riprapMat() {
    if (rrMat) return rrMat; const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), r = W.rng(913);
    g.fillStyle = '#3c3a36'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 520; i++) { const x = r() * 512, y = r() * 512, rad = 12 + r() * 26, k = 0.75 + r() * 0.5, n = 7 + Math.floor(r() * 4);
      for (const [ox, oy] of [[0, 0], [512, 0], [-512, 0], [0, 512], [0, -512]]) { g.beginPath(); for (let j = 0; j < n; j++) { const a = j / n * 6.283, rr = rad * (0.7 + r() * 0.45); g[j ? 'lineTo' : 'moveTo'](x + ox + Math.cos(a) * rr, y + oy + Math.sin(a) * rr * 0.8); } g.closePath();
        const v = Math.round(110 * k); const grd = g.createLinearGradient(x + ox, y + oy - rad, x + ox, y + oy + rad); grd.addColorStop(0, `rgb(${v + 30},${v + 27},${v + 22})`); grd.addColorStop(1, `rgb(${v - 30},${v - 32},${v - 36})`); g.fillStyle = grd; g.fill(); } }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.encoding = THREE.sRGBEncoding;
    rrMat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); W.noFlip(rrMat); return rrMat;
  }
  function armour(G, seg) {
    const T = W.Terrain, m = riprapMat(), rows = [];
    for (const p of seg) { // sample the bank seaward of the wall until well under the waterline
      const row = []; for (let d = 0; d <= 46; d += 2.5) { const x = p.x - p.nx * d, z = p.z - p.nz * d, h = T.height(x, z); row.push([x, Math.min(h + 0.18, p.y - 0.2), z]); if (h < -1.6) break; }
      rows.push(row); }
    for (let i = 0; i < rows.length - 1; i++) { const A = rows[i], B = rows[i + 1], n = Math.min(A.length, B.length);
      for (let k = 0; k < n - 1; k++) { const a0 = A[k], a1 = A[k + 1], b0 = B[k], b1 = B[k + 1], uv = (q) => [(q[0] + q[2] * 0.3) / 5, (q[2] - q[0] * 0.3) / 5 + q[1] / 5];
        G.tri(m, a0, b0, b1, [0, 1, 0], [0, 1, 0], [0, 1, 0], uv(a0), uv(b0), uv(b1)); G.tri(m, a0, b1, a1, [0, 1, 0], [0, 1, 0], [0, 1, 0], uv(a0), uv(b1), uv(a1)); } }
  }
  function buildChunk(scene, path, i0, i1) {
    const BL = W.Buildings._, RD = W.Roads, m = RD.mats(), G = new BL.Geo(0, 0, 0, 0), seg = path.slice(i0, i1 + 1), ribbon = RD.ribbon;
    // seawall face (down below the waterline) + coping
    for (let i = 0; i < seg.length - 1; i++) { const a = seg[i], b = seg[i + 1], n = [-a.nx, 0, -a.nz];
      G.quad(m.barrier, [a.x, -3, a.z], [b.x, -3, b.z], [b.x, b.y + 0.12, b.z], [a.x, a.y + 0.12, a.z], n, [a.s / 3, -1, b.s / 3, (a.y + 3.1) / 3]); }
    armour(G, seg);
    ribbon(G, m.curb, seg, 0, X.cap, 0.12, 0.12, 1, {});
    ribbon(G, m.pavers, seg, X.cap, X.walk, 0.02, 0.02, 2.56, {});
    ribbon(G, m.curb, seg, X.walk, X.divider, 0.07, 0.07, 1, { faceIn: true, downIn: 0.02 });
    ribbon(G, m.asphalt, seg, X.divider, X.bike, 0.0, 0.0, 6, {});
    ribbon(G, m.grass, seg, X.bike, X.verge, 0.05, 0.05, 3, { faceIn: true, downIn: 0, faceOut: true, downOut: -1.2 });
    // bike path markings: dashed yellow centre line, white edge lines
    const ctr = (X.divider + X.bike) / 2;
    ribbon(G, m.yellow, seg, ctr - 0.06, ctr + 0.06, 0.012, 0.012, 1, { skip: (a) => Math.floor(a.s / 3) % 2 === 1 });
    ribbon(G, m.white, seg, X.bike - 0.3, X.bike - 0.2, 0.012, 0.012, 1, {});
    // end caps
    for (const p of [seg[0], seg[seg.length - 1]]) { const tx = -p.nz, tz = p.nx; G.quad(m.barrier, [p.x, -3, p.z], [p.x + p.nx * X.verge, p.y - 1.2, p.z + p.nz * X.verge], [p.x + p.nx * X.verge, p.y + 0.05, p.z + p.nz * X.verge], [p.x, p.y + 0.12, p.z], [tx, 0, tz], [0, 0, 1, 1]); }
    // railing along the edge: posts + two rails, broken into 2.5 m bays
    const rail = m.dark;
    for (let i = 0; i < seg.length - 1; i++) {
      const a = seg[i], b = seg[i + 1], ax = a.x + a.nx * 0.25, az = a.z + a.nz * 0.25, bx = b.x + b.nx * 0.25, bz = b.z + b.nz * 0.25;
      for (const [hh, th] of [[1.07, 0.06], [0.55, 0.03]]) { const ya = a.y + 0.12 + hh, yb = b.y + 0.12 + hh; G.quad(rail, [ax, ya - th, az], [bx, yb - th, bz], [bx, yb, bz], [ax, ya, az], [-a.nx, 0, -a.nz], [0, 0, 1, 1]); G.quad(rail, [ax, ya, az], [bx, yb, bz], [bx + b.nx * 0.06, yb, bz + b.nz * 0.06], [ax + a.nx * 0.06, ya, az + a.nz * 0.06], [0, 1, 0], [0, 0, 1, 1]); }
      if (Math.floor(b.s / 2.5) !== Math.floor(a.s / 2.5)) G.box(rail, ax, a.y + 0.12, az, 0.06, 1.07, 0.06);
    }
    // furniture: lamps every 30 m, benches facing the water every 55 m (with a bin), trees on the verge
    const T = W.Terrain;
    for (let i = 0; i < seg.length; i++) {
      const p = seg[i], s = p.s, prev = seg[Math.max(0, i - 1)].s; const cross = (k) => Math.floor(s / k) !== Math.floor(prev / k) || i === 0 && s === 0;
      if (i > 0 && cross(30)) RD.lamp(G, p.x + p.nx * (X.bike + 0.5), p.y + 0.05, p.z + p.nz * (X.bike + 0.5), -p.nx, -p.nz, 5.5);
      if (i > 0 && Math.floor((s + 27) / 55) !== Math.floor((prev + 27) / 55)) {
        const bx = p.x + p.nx * (X.walk - 0.7), bz = p.z + p.nz * (X.walk - 0.7), rot = Math.atan2(p.nx, p.nz), y = p.y + 0.02;
        bench(G, m, bx, y, bz, rot); const tx = -p.nz, tz = p.nx; G.cyl(m.dark, bx + tx * 1.6, y, bz + tz * 1.6, 0.28, 0.95, 10); G.cyl(m.metal, bx + tx * 1.6, y + 0.95, bz + tz * 1.6, 0.3, 0.05, 10);
      }
      if (i > 0 && Math.floor((s + 12) / 22) !== Math.floor((prev + 12) / 22)) { const x = p.x + p.nx * (X.bike + 1.8), z = p.z + p.nz * (X.bike + 1.8); W.Veg.addStatic(W.hash(Math.round(x), Math.round(z), 5) < 0.6 ? 'maple' : 'pine', x, p.y, z, 0.65 + W.hash(Math.round(z), Math.round(x), 6) * 0.3); }
      // keep wild trees and terrain grass off the promenade and the seawall bank
      if (i % 3 === 0 && i < seg.length - 1) { const q = seg[Math.min(seg.length - 1, i + 3)], cx = (p.x + q.x) / 2 + p.nx * 3, cz = (p.z + q.z) / 2 + p.nz * 3, L = Math.hypot(q.x - p.x, q.z - p.z) / 2 + 1, rt = Math.atan2(-(q.z - p.z), q.x - p.x);
        W.exclude(cx, cz, rt, L, X.verge / 2 + 9);
        W.addSurface({ x: (p.x + q.x) / 2 + p.nx * (X.verge / 2 + 0.2), z: (p.z + q.z) / 2 + p.nz * (X.verge / 2 + 0.2), c: Math.cos(rt), s: Math.sin(rt), hx: L, hz: X.verge / 2 + 0.2, y: Math.min(p.y, q.y), flat: 0.03 }); }
    }
    // rip-rap: two staggered rows of boulders on the bank below the wall
    rocks(); const pts = [], r = W.rng(Math.round(seg[0].x * 7 + seg[0].z));
    for (let i = 0; i < seg.length; i++) { const p = seg[i]; for (const row of [1.4, 4, 8, 12]) { if (r() < (row > 10 ? 0.75 : 0.45)) continue; const d = row + (r() - 0.5) * 2, x = p.x - p.nx * d, z = p.z - p.nz * d, h = Math.max(T.height(x, z), -0.8), sc = 1.0 + r() * 0.9; if (h > p.y - 0.6) continue; pts.push(x, Math.min(h + sc * 0.2, p.y - 0.5), z, sc, r() * 6.28); } }
    const im = new THREE.InstancedMesh(rockGeo.clone(), rockMat, Math.max(1, pts.length / 5)), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler();
    let cx = 0, cz = 0; for (const p of seg) { cx += p.x; cz += p.z; } cx /= seg.length; cz /= seg.length; let rad = 0; for (const p of seg) rad = Math.max(rad, Math.hypot(p.x - cx, p.z - cz));
    for (let k = 0; k < pts.length / 5; k++) { E.set((r() - 0.5) * 0.5, pts[k * 5 + 4], (r() - 0.5) * 0.5); Q.setFromEuler(E); V.set(pts[k * 5], pts[k * 5 + 1], pts[k * 5 + 2]); const s = pts[k * 5 + 3]; S.set(s * (0.9 + r() * 0.4), s, s * (0.9 + r() * 0.4)); M4.compose(V, Q, S); im.setMatrixAt(k, M4); }
    im.count = pts.length / 5; im.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, 3, cz), rad + 20); im.castShadow = true; im.receiveShadow = true;
    const grp = G.build(scene, true); grp.add(im);
    // geometry is in world space: give each mesh a real bounding sphere so far chunks are frustum-culled
    grp.children.forEach(mh => { if (mh !== im) mh.geometry.computeBoundingSphere(); });
    D.chunks.push({ g: grp, x: cx, z: cz, r: rad });
  }
  function bench(G, m, x, y, z, rot) {
    const c = Math.cos(rot), s = Math.sin(rot), P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c], wood = W.Buildings._.solid('benchwood', 0x8a5a36, 0.8);
    for (const lx of [-0.75, 0.75]) { const p = P(lx, 0); G.box(m.dark, p[0], y, p[1], 0.06, 0.45, 0.5, rot); }
    for (let k = 0; k < 3; k++) { const p = P(0, -0.18 + k * 0.17); G.box(wood, p[0], y + 0.45, p[1], 1.8, 0.04, 0.12, rot); }
    for (let k = 0; k < 2; k++) { const p = P(0, -0.3); G.box(wood, p[0], y + 0.62 + k * 0.17, p[1] - 0, 1.8, 0.1, 0.04, rot); }
  }

  D.build = function (scene) {
    const t0 = performance.now();
    for (const c of W.CITIES) {
      if (W.City) continue;
      for (let line of contours(c)) {
        if (line.length < 12) continue;
        line = resample(smooth(line, 2), 3);
        let len = 0; for (let i = 1; i < line.length; i++) len += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
        if (len < 150) continue;
        const path = wallPath(line); D.paths.push({ city: c.id, path }); D.length += len;
        for (let i = 0; i < path.length - 1; i += 100) buildChunk(scene, path, i, Math.min(path.length - 1, i + 100));
      }
    }
    D.ms = Math.round(performance.now() - t0);
  };
  // hide whole chunks past the draw radius (they are also frustum-culled)
  D.update = function (cam, far) { for (const c of D.chunks) c.g.visible = Math.hypot(c.x - cam.x, c.z - cam.z) - c.r < far; };
})();
