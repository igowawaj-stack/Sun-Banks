// =====================================================================
// Vegetation
//  * Trees: broadleaf oak/maple, conifer (spruce/pine), palm, swamp
//    cypress with moss, birch, bushes and boulders. Each species has a
//    detailed near mesh and a cheap far mesh. Instances are streamed from
//    512 m cells into pooled InstancedMeshes around the camera (one draw
//    call per species/LOD), with wind sway in the vertex shader.
//  * Grass: instanced blade clumps in a stable jittered grid that follows
//    the camera, tinted to the ground, swaying in the wind, fading out.
// =====================================================================
(function () {
  const W = window.W, V = (W.Veg = { trunks: [] });
  const CELL = 512;

  // ---------------- geometry helpers ----------------
  function colorize(g, col) { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set(col, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
  function merge(list) { return THREE.BufferGeometryUtils.mergeBufferGeometries(list.map(g => { g = g.index ? g.toNonIndexed() : g; if (g.attributes.uv) g.deleteAttribute('uv'); return g; })); }
  // leafy clump: noise-displaced icosphere with fake AO (dark inside, lit tips)
  function clump(r, cx, cy, cz, rad, detail, tint, seed, flat) {
    const g = new THREE.IcosahedronGeometry(rad, detail).toNonIndexed(); g.scale(1, flat || 0.8, 1);
    const P = g.attributes.position, c = new Float32Array(P.count * 3), v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i); const len = v.length() || 1;
      const nz = W.noise(v.x * 1.7 + seed, v.y * 1.9 + v.z * 1.3) * 0.32 + W.noise(v.x * 4.1 - seed, v.z * 3.7 + v.y) * 0.16;
      v.multiplyScalar(1 + nz); P.setXYZ(i, v.x + cx, v.y + cy, v.z + cz);
      const ao = W.clamp(0.42 + 0.45 * (v.y / len) * 0.5 + 0.35 + nz * 0.6, 0.25, 1.15) * (0.9 + r() * 0.2);
      c[i * 3] = tint[0] * ao; c[i * 3 + 1] = tint[1] * ao; c[i * 3 + 2] = tint[2] * ao;
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
    // blend normals outward (soft, volumetric shading instead of faceted)
    const N = g.attributes.normal; for (let i = 0; i < N.count; i++) { v.set(P.getX(i) - cx, (P.getY(i) - cy) * 1.2, P.getZ(i) - cz).normalize(); const nx = N.getX(i) * 0.12 + v.x * 0.88, ny = N.getY(i) * 0.12 + v.y * 0.88 + 0.2, nzz = N.getZ(i) * 0.12 + v.z * 0.88, l = Math.hypot(nx, ny, nzz); N.setXYZ(i, nx / l, ny / l, nzz / l); }
    return g;
  }
  function trunk(h, r0, r1, seg, col, bend) {
    const g = new THREE.CylinderGeometry(r1, r0, h, seg, 6, true); g.translate(0, h / 2, 0);
    const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i) / h; P.setX(i, P.getX(i) + Math.sin(y * 2.2) * (bend || 0) * y); }
    g.computeVertexNormals(); return colorize(g, col);
  }
  function branch(len, r, yaw, pitch, y0, col) {
    const g = new THREE.CylinderGeometry(r * 0.4, r, len, 5, 1, true); g.translate(0, len / 2, 0); g.rotateZ(pitch); g.rotateY(yaw); g.translate(0, y0, 0); return colorize(g, col);
  }
  const BARK = [0.085, 0.062, 0.045], BIRCH = [0.78, 0.76, 0.7];

  // ---- leaf / needle atlases (drawn once on canvas, alpha cut-out) ----
  function leafTexture(kind) {
    const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), r = W.rng(kind === 'needle' ? 91 : kind === 'moss' ? 93 : 92);
    g.clearRect(0, 0, S, S);
    if (kind === 'leaf') {
      // twig with dense leaves
      for (let i = 0; i < 340; i++) {
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * S * 0.46, x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d * 0.9, L = 18 + r() * 20, Wd = L * (0.42 + r() * 0.15);
        const sh = 0.55 + r() * 0.45, hue = r();
        g.save(); g.translate(x, y); g.rotate(a + (r() - 0.5) * 1.6);
        g.fillStyle = `rgb(${Math.round((52 + hue * 48) * sh)},${Math.round((96 + hue * 46) * sh)},${Math.round((26 + hue * 16) * sh)})`;
        g.beginPath(); g.moveTo(0, -L / 2); g.quadraticCurveTo(Wd, 0, 0, L / 2); g.quadraticCurveTo(-Wd, 0, 0, -L / 2); g.fill();
        g.strokeStyle = `rgba(20,35,10,${0.4 * sh})`; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -L / 2); g.lineTo(0, L / 2); g.stroke(); g.restore();
      }
    } else if (kind === 'needle') {
      for (let k = 0; k < 7; k++) { const cx = S * (0.15 + r() * 0.7), cy = S * (0.15 + r() * 0.7), a0 = r() * 6.28, len = S * 0.35;
        for (let i = 0; i < 90; i++) { const t = i / 90, bx = cx + Math.cos(a0) * len * (t - 0.5), by = cy + Math.sin(a0) * len * (t - 0.5); for (const sd of [-1, 1]) { const a = a0 + sd * (1.0 + r() * 0.3), l = 16 + r() * 12, sh = 0.5 + r() * 0.5; g.strokeStyle = `rgb(${Math.round(25 * sh)},${Math.round(60 * sh)},${Math.round(30 * sh)})`; g.lineWidth = 2; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a) * l, by + Math.sin(a) * l); g.stroke(); } } }
    } else { // hanging moss
      for (let i = 0; i < 120; i++) { const x = r() * S, l = S * (0.4 + r() * 0.55), sh = 0.55 + r() * 0.45; g.strokeStyle = `rgba(${Math.round(110 * sh)},${Math.round(120 * sh)},${Math.round(90 * sh)},0.9)`; g.lineWidth = 2 + r() * 3; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (r() - 0.5) * 30, l * 0.3, x + (r() - 0.5) * 40, l * 0.7, x + (r() - 0.5) * 20, l); g.stroke(); }
    }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
  }
  // crown of crossed leaf cards inside an ellipsoid; normals point outward from the crown centre (soft volumetric light)
  function cardCrown(r, cx, cy, cz, rx, ry, rz, n, size, droop) {
    const pos = [], nor = [], uv = [], col = [];
    for (let i = 0; i < n; i++) {
      let px, py, pz; do { px = r() * 2 - 1; py = r() * 2 - 1; pz = r() * 2 - 1; } while (px * px + py * py + pz * pz > 1);
      const k = 0.55 + 0.45 * Math.cbrt(r()); px *= rx * k; py *= ry * k; pz *= rz * k;
      const s = size * (0.7 + r() * 0.6), yaw = r() * Math.PI * 2, tilt = (r() - 0.5) * 1.4 - (droop || 0);
      const ux = Math.cos(yaw), uz = Math.sin(yaw), vy = Math.cos(tilt), vh = Math.sin(tilt);
      const A = [-ux * s / 2, 0, -uz * s / 2], B = [ux * s / 2, 0, uz * s / 2], U = [-uz * vh * s, vy * s, ux * vh * s];
      const out = Math.hypot(px / rx, py / ry, pz / rz), ao = W.clamp(0.35 + out * 0.75 + (py / ry) * 0.15, 0.25, 1.15);
      const nn = [px / rx, py / ry + 0.35, pz / rz], nl = Math.hypot(...nn) || 1;
      const q = [[A, 0, 0], [B, 1, 0], [[B[0] + U[0], B[1] + U[1], B[2] + U[2]], 1, 1], [[A[0] + U[0], A[1] + U[1], A[2] + U[2]], 0, 1]];
      const ofs = [Math.floor(r() * 2) * 0.5, Math.floor(r() * 2) * 0.5];
      for (const t of [0, 1, 2, 0, 2, 3]) { const [p, u, vv] = q[t]; pos.push(cx + px + p[0], cy + py + p[1] - s / 2, cz + pz + p[2]); nor.push(nn[0] / nl, nn[1] / nl, nn[2] / nl); uv.push(ofs[0] + u * 0.5, ofs[1] + vv * 0.5); col.push(ao, ao, ao); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  }
  function mergeUV(list) { return THREE.BufferGeometryUtils.mergeBufferGeometries(list); }

  const SPECIES = {
    oak: () => { const r = W.rng(11), parts = [trunk(4.2, 0.36, 0.22, 9, BARK, 0.3)]; for (let i = 0; i < 4; i++) parts.push(branch(2.6, 0.13, i * 1.7 + 0.4, 0.75, 3.0 + i * 0.3, BARK));
      const cs = []; [[0, 6.7, 0, 2.6], [1.9, 5.8, 0.6, 1.9], [-1.7, 6.0, -0.5, 2.0], [0.4, 5.6, -1.9, 1.8], [-0.5, 5.7, 1.9, 1.9], [0.9, 7.8, 0.6, 1.7], [-1.0, 7.5, -0.7, 1.7]].forEach(([x, y, z, s]) => cs.push(cardCrown(r, x, y, z, s, s * 0.8, s, 26, 1.9)));
      parts.push(clump(r, 0, 6.4, 0, 2.6, 1, [0.035, 0.085, 0.014], 3, 0.75));
      return { solid: merge(parts), cards: mergeUV(cs), tex: 'leaf' }; },
    oakLow: () => { const r = W.rng(12); return merge([trunk(4, 0.33, 0.2, 6, BARK), clump(r, 0, 6.6, 0, 2.6, 1, [0.04, 0.095, 0.016], 1), clump(r, 1.6, 5.9, 0.5, 1.8, 1, [0.045, 0.1, 0.018], 2), clump(r, -1.5, 6.0, -0.6, 1.9, 1, [0.038, 0.09, 0.015], 3), clump(r, 0.2, 7.7, 0.4, 1.6, 1, [0.05, 0.11, 0.02], 4)]); },
    maple: () => { const r = W.rng(13), parts = [trunk(5, 0.3, 0.18, 8, BARK, 0.2)]; const L = [0.09, 0.11, 0.03];
      const cs = []; [[0, 7.5, 0, 2.3], [1.4, 6.5, 0.5, 1.8], [-1.3, 6.7, -0.6, 1.8], [0.3, 8.9, -0.3, 1.6], [-0.4, 6.1, 1.5, 1.6], [0.6, 6.0, -1.5, 1.5]].forEach(([x, y, z, s]) => cs.push(cardCrown(r, x, y, z, s, s * 0.85, s, 24, 1.7)));
      parts.push(clump(r, 0, 7.2, 0, 2.2, 1, [0.045, 0.08, 0.014], 5, 0.85)); return { solid: merge(parts), cards: mergeUV(cs), tex: 'leaf' }; },
    mapleLow: () => { const r = W.rng(14); return merge([trunk(5, 0.28, 0.16, 6, BARK), clump(r, 0, 7.4, 0, 2.2, 1, [0.05, 0.09, 0.016], 2, 1.0), clump(r, 1.3, 6.6, 0.4, 1.6, 1, [0.055, 0.1, 0.018], 3, 1.0), clump(r, -1.2, 6.7, -0.5, 1.6, 1, [0.045, 0.085, 0.015], 4, 1.0)]); },
    birch: () => { const r = W.rng(15), parts = [trunk(7.5, 0.16, 0.08, 7, BIRCH, 0.15)]; const cs = []; [[0, 7.6, 0, 1.5], [0.6, 6.4, 0.3, 1.3], [-0.5, 5.5, -0.3, 1.2], [0.2, 8.7, 0.1, 1.1]].forEach(([x, y, z, s]) => cs.push(cardCrown(r, x, y, z, s, s * 1.2, s, 20, 1.3, 0.4))); return { solid: merge(parts), cards: mergeUV(cs), tex: 'leaf' }; },
    birchLow: () => { const r = W.rng(16); return merge([trunk(7.5, 0.15, 0.08, 4, BIRCH), clump(r, 0, 7.0, 0, 1.8, 0, [0.05, 0.1, 0.02], 3, 1.5)]); },
    spruce: () => { const r = W.rng(17), parts = [trunk(13.5, 0.3, 0.06, 8, BARK, 0.08)], cs = [];
      // real spruce build: whorls of drooping branches up a tapering trunk, each branch carrying needle sprays; a dense dark core so it never looks see-through
      for (let k = 0; k < 11; k++) { const t = k / 11, y = 1.8 + k * 1.05, len = 3.3 * Math.pow(1 - t, 0.9) + 0.35, nb = 6 + (k % 2);
        for (let b = 0; b < nb; b++) { const a = b / nb * 6.283 + k * 0.55 + r() * 0.3; parts.push(branch(len * 0.9, 0.05 + 0.04 * (1 - t), a, 1.75 + r() * 0.15, y, BARK));
          const ex = Math.cos(a) * len * 0.62, ez = Math.sin(a) * len * 0.62; cs.push(cardCrown(r, ex, y - 0.25 - len * 0.12, ez, len * 0.42, 0.32, len * 0.42, 5 + Math.round(len * 2), 1.15, 0.9)); } }
      cs.push(cardCrown(r, 0, 13.2, 0, 0.35, 0.9, 0.35, 8, 0.9, 0.2));
      { const c = new THREE.ConeGeometry(1.7, 11.5, 9, 3, true); c.translate(0, 7.6, 0); parts.push(colorize(c.toNonIndexed(), [0.018, 0.04, 0.025])); }
      return { solid: merge(parts), cards: mergeUV(cs), tex: 'needle' }; },
    spruceLow: () => { const parts = [trunk(3, 0.26, 0.2, 5, BARK)]; for (let k = 0; k < 5; k++) { const rad = 3.2 * (1 - k / 5.5) + 0.3, c = new THREE.ConeGeometry(rad, 3.4, 12, 1, true).toNonIndexed(), P = c.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), a = Math.atan2(z, x), j2 = 1 + 0.22 * Math.sin(a * 6 + k * 1.7); P.setXYZ(i, x * j2, P.getY(i) - Math.hypot(x, z) * 0.25, z * j2); } c.translate(0, 3.2 + k * 2.1, 0); parts.push(colorize(c, [0.045 + k * 0.004, 0.1 + k * 0.006, 0.06])); } return merge(parts); },
    pine: () => { const r = W.rng(19), parts = [trunk(10, 0.32, 0.16, 8, [0.13, 0.08, 0.055], 0.4)]; for (let i = 0; i < 5; i++) parts.push(branch(2.2, 0.08, i * 1.3, 1.1, 8 + i * 0.5, BARK));
      const cs = []; [[0, 12.2, 0, 2.3], [1.7, 11.0, 0.4, 1.7], [-1.6, 11.3, -0.5, 1.8], [0.3, 10.5, 1.7, 1.5], [-0.3, 10.8, -1.7, 1.5], [0.5, 13.3, -0.3, 1.4]].forEach(([x, y, z, s]) => cs.push(cardCrown(r, x, y, z, s, s * 0.5, s, 18, 1.8))); parts.push(clump(r, 0, 11.6, 0, 2.2, 1, [0.025, 0.065, 0.025], 2, 0.45)); return { solid: merge(parts), cards: mergeUV(cs), tex: 'needle' }; },
    pineLow: () => { const r = W.rng(20); return merge([trunk(10, 0.3, 0.16, 6, [0.13, 0.08, 0.055]), clump(r, 0, 12.0, 0, 2.2, 1, [0.025, 0.06, 0.025], 1, 0.5), clump(r, 1.5, 11.2, 0.4, 1.5, 1, [0.03, 0.065, 0.028], 2, 0.5), clump(r, -1.4, 11.4, -0.4, 1.5, 1, [0.022, 0.055, 0.022], 3, 0.5)]); },
    palm: () => { const parts = [], H = 10, lean = 1.4, segs = 18, cx = (t) => Math.pow(t, 1.8) * lean;
      // trunk: one smooth tapering tube that leans and curves, with ring scars (darker bands) and a swollen base
      { const pos = [], col = [], idx = [], R = 10; for (let i = 0; i <= segs; i++) { const t = i / segs, y = t * H, r = (0.26 - 0.08 * t) * (1 + 0.5 * Math.pow(1 - t, 6)), band = (i % 2) ? 0.82 : 1;
          for (let k = 0; k <= R; k++) { const a = k / R * 6.2832; pos.push(cx(t) + Math.cos(a) * r, y, Math.sin(a) * r); col.push(0.38 * band, 0.31 * band, 0.23 * band); } }
        for (let i = 0; i < segs; i++) for (let k = 0; k < R; k++) { const a = i * (R + 1) + k, b = a + R + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); parts.push(g.toNonIndexed()); }
      const top = [cx(1), H];
      // pinnate frond: an arching rachis with leaflets on both sides that droop toward the tip
      const frond = (ang, rise, len, dead) => { const pos = [], col = [], n = 16, dirx = Math.cos(ang), dirz = Math.sin(ang), sx = -dirz, sz = dirx;
        const at = (t) => { const d = t * len; return [top[0] + dirx * d, top[1] + rise * t * len - t * t * len * 0.75, dirz * d]; };
        for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, p0 = at(t0), p1 = at(t1), lw = 0.05 * (1 - t0);   // rachis strip
          pos.push(p0[0] - sx * lw, p0[1], p0[2] - sz * lw, p1[0] - sx * lw, p1[1], p1[2] - sz * lw, p0[0] + sx * lw, p0[1], p0[2] + sz * lw); pos.push(p1[0] - sx * lw, p1[1], p1[2] - sz * lw, p1[0] + sx * lw, p1[1], p1[2] + sz * lw, p0[0] + sx * lw, p0[1], p0[2] + sz * lw);
          for (let q = 0; q < 6; q++) col.push(...(dead ? [0.33, 0.24, 0.12] : [0.2, 0.26, 0.08]));
          if (t0 < 0.08) continue; const ll = (dead ? 0.7 : 1.15) * Math.sin(Math.PI * Math.min(1, t0 * 1.15)) + 0.15, droop = 0.35 + t0 * 0.5;
          for (const e of [-1, 1]) { const b0 = p0, tipx = b0[0] + (sx * e * 0.85 + dirx * 0.5) * ll, tipz = b0[2] + (sz * e * 0.85 + dirz * 0.5) * ll, tipy = b0[1] - droop * ll, wv = 0.09;
            pos.push(b0[0] + dirx * wv, b0[1], b0[2] + dirz * wv, b0[0] - dirx * wv, b0[1], b0[2] - dirz * wv, tipx, tipy, tipz);
            const g0 = dead ? [0.36, 0.27, 0.13] : [0.13 + t0 * 0.05, 0.3 + t0 * 0.06, 0.07], g1 = dead ? [0.42, 0.32, 0.16] : [0.2 + t0 * 0.08, 0.4 + t0 * 0.05, 0.1]; col.push(...g0, ...g0, ...g1); } }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; };
      const r = W.rng(31); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832 + r() * 0.25, up = i % 3 === 0; parts.push(frond(a, up ? 0.55 : 0.18 + r() * 0.2, 4.2 + r() * 0.9, false)); }
      for (let i = 0; i < 4; i++) parts.push(frond(i * 1.7 + 0.4, -0.9, 2.4, true));   // old fronds hanging down the trunk
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832, s = new THREE.SphereGeometry(0.17, 6, 4); s.translate(top[0] + Math.cos(a) * 0.32, H - 0.35 - (i % 2) * 0.2, Math.sin(a) * 0.32); parts.push(colorize(s.toNonIndexed(), [0.32, 0.25, 0.08])); }
      return merge(parts); },
    palmLow: () => { const t = new THREE.CylinderGeometry(0.17, 0.26, 10, 5, 1, true); t.translate(0.7, 5, 0); const parts = [colorize(t, [0.33, 0.26, 0.19])];
      for (let i = 0; i < 9; i++) { const f = new THREE.PlaneGeometry(1.6, 4.6, 1, 3), P = f.attributes.position; for (let k = 0; k < P.count; k++) { const yy = P.getY(k) + 2.3; P.setXYZ(k, P.getX(k) * Math.sin(Math.PI * Math.min(1, yy / 4.6 * 1.1 + 0.05)), -yy * yy * 0.09 + 0.3, yy); } f.rotateY(i / 9 * Math.PI * 2); f.translate(1.4, 10, 0); parts.push(colorize(f.toNonIndexed(), [0.16, 0.33, 0.08])); } return merge(parts); },
    cypress: () => { const r = W.rng(23), parts = [trunk(6, 0.7, 0.25, 9, [0.1, 0.085, 0.07], 0.15)];
      const cs = []; [[0, 7.5, 0, 2.4], [1.7, 6.6, 0.4, 1.7], [-1.6, 6.9, -0.4, 1.8], [0.3, 8.8, 0.3, 1.6]].forEach(([x, y, z, s]) => cs.push(cardCrown(r, x, y, z, s, s * 0.45, s, 20, 1.8)));
      parts.push(clump(r, 0, 7.2, 0, 2.3, 1, [0.035, 0.06, 0.022], 2, 0.4));
      const moss = []; for (let i = 0; i < 12; i++) { const a = i * 0.53, rr = 1.0 + (i % 3) * 0.6, m = new THREE.PlaneGeometry(1.0, 2.6); m.translate(0, -1.3, 0); m.rotateY(a); m.translate(Math.cos(a) * rr, 6.8 - (i % 2) * 0.5, Math.sin(a) * rr); moss.push(colorize(m, [1, 1, 1])); }
      return { solid: merge(parts), cards: mergeUV(cs), tex: 'needle', moss: mergeUV(moss) }; },
    cypressLow: () => { const r = W.rng(24); return merge([trunk(6, 0.6, 0.25, 5, [0.1, 0.085, 0.07]), clump(r, 0, 7.5, 0, 2.8, 0, [0.03, 0.05, 0.02], 1, 0.5)]); },
    bush: () => { const r = W.rng(25), parts = []; parts.push(clump(r, 0, 0.5, 0, 0.8, 1, [0.035, 0.08, 0.014], 7, 0.7)); return { solid: merge(parts), cards: mergeUV([cardCrown(r, 0, 0.75, 0, 1.0, 0.65, 1.0, 22, 0.9)]), tex: 'leaf' }; },
    bushLow: () => { const r = W.rng(26); return merge([clump(r, 0, 0.6, 0, 1.1, 0, [0.04, 0.09, 0.016], 4, 0.7)]); },
    rock: () => { const r = W.rng(27), g = new THREE.DodecahedronGeometry(1.2, 1).toNonIndexed(), P = g.attributes.position, c = new Float32Array(P.count * 3), v = new THREE.Vector3();
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const n = W.noise(v.x * 1.3, v.z * 1.3 + v.y) * 0.25 + W.noise(v.x * 3, v.y * 3) * 0.1; v.multiplyScalar(1 + n); v.y = v.y * 0.65 + 0.35; P.setXYZ(i, v.x, v.y, v.z); const k = 0.32 + n * 0.4 + (v.y > 0.8 ? 0.04 : 0); c.set([k, k * 0.97, k * 0.92], i * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g; },
    rockLow: () => { const g = new THREE.DodecahedronGeometry(1.2, 0); g.scale(1, 0.65, 1); g.translate(0, 0.35, 0); return colorize(g.toNonIndexed(), [0.33, 0.32, 0.3]); }
  };
  const KINDS = ['oak', 'maple', 'birch', 'spruce', 'pine', 'palm', 'cypress', 'bush', 'rock'];
  const RADIUS = { oak: 0.4, maple: 0.35, birch: 0.2, spruce: 0.35, pine: 0.35, palm: 0.28, cypress: 0.7, bush: 0, rock: 1.1 };

  // ---------------- placement (deterministic per cell) ----------------
  function chooseSpecies(x, z, h, b, d, r) {
    if (b.sw > 0.5) return r < 0.55 ? 'cypress' : r < 0.8 ? 'bush' : 'oak';
    if (b.s > 0.5 || (W.climateAt && W.climateAt(x, z).warm > 0.6)) return d < 900 ? (r < 0.7 ? 'palm' : r < 0.85 ? 'bush' : 'oak') : (r < 0.35 ? 'palm' : r < 0.75 ? 'oak' : 'bush');
    const alt = W.smooth(120, 320, h);
    if (b.n > 0.5) return r < 0.62 + alt * 0.3 ? 'spruce' : r < 0.8 ? 'pine' : r < 0.93 ? 'birch' : 'bush';
    if (b.d > 0.5) return r < 0.35 ? 'pine' : r < 0.65 ? 'bush' : 'oak';
    if (r < alt * 0.8) return r < alt * 0.5 ? 'spruce' : 'pine';
    return r < 0.38 ? 'oak' : r < 0.62 ? 'maple' : r < 0.74 ? 'birch' : r < 0.85 ? 'pine' : 'bush';
  }
  const cells = new Map();
  function cellData(ci, cj) {
    const key = ci * 1000 + cj; let c = cells.get(key); if (c) return c;
    const out = [], sp = 11, x0 = ci * CELL, z0 = cj * CELL, n = CELL / sp;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const gi = ci * n + i, gj = cj * n + j, r1 = W.hash(gi, gj, 1), r2 = W.hash(gi, gj, 2);
      const x = x0 + (i + r1) * sp, z = z0 + (j + r2) * sp;
      if (Math.abs(x) > W.HALF - 20 || Math.abs(z) > W.HALF - 20) continue;
      const h = W.Terrain.height(x, z); if (h < 2.0) continue;
      const forest = W.fbm(x / 1100 + 3, z / 1100 - 5, 4) * 0.5 + 0.5, d = W.coastDist(x, z), b = W.biomeAt(x, z);
      if (d < 18 || (W.excluded && W.excluded(x, z) && !W.lawnAt(x, z))) continue;
      // nothing on water, mud, sand or snow: check the ground itself and a ring around the trunk
      { const sl0 = W.Terrain.slope(x, z), sf = W.Terrain.surface(x, z, h, sl0); if (sf.w[2] > 0.25 && !(b.s > 0.5 && sf.w[2] < 0.7 && d > 30)) continue; if (sf.w[3] > 0.3) continue;
        let wet = false; for (let k = 0; k < 6; k++) { const a = k * 1.047; if (W.Terrain.height(x + Math.cos(a) * 4, z + Math.sin(a) * 4) < 1.6) { wet = true; break; } } if (wet) continue; }
      let dens = W.smooth(0.40, 0.58, forest) * 0.85 + 0.05;
      dens *= 1 - W.smooth(330, 470, h) * 0.85;                       // treeline
      if (b.d > 0.5) dens *= 0.35; if (b.s > 0.5 && d < 400) dens = Math.max(dens, 0.09);
      if (b.sw > 0.5) dens = Math.max(dens, 0.22); // swamp edges only (mud is filtered above)
      const cw = W.cityWeight(x, z, 260); dens *= 1 - W.smooth(0.0, 0.5, cw);
      if (d < 60 && b.s < 0.5) dens *= 0.3;
      const r3 = W.hash(gi, gj, 3); if (r3 > dens) { if (h > 1.2 && W.hash(gi, gj, 9) < 0.006 + W.Terrain.slope(x, z) * 0.05 && cw < 0.1) out.push(x, h, z, W.hash(gi, gj, 4) * 6.28, 0.6 + W.hash(gi, gj, 5) * 1.8, KINDS.indexOf('rock')); continue; }
      const sl = W.Terrain.slope(x, z); if (sl > 0.85) continue;
      const kind = chooseSpecies(x, z, h, b, d, W.hash(gi, gj, 6));
      const s = (kind === 'bush' ? 0.7 : 0.75) + W.hash(gi, gj, 7) * 0.55;
      out.push(x, h - 0.15, z, W.hash(gi, gj, 8) * 6.28, s, KINDS.indexOf(kind));
    }
    c = new Float32Array(out); cells.set(key, c); return c;
  }

  // ---------------- materials (wind) ----------------
  V.time = { value: 0 };
  const NOFLIP = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 geometryNormal = normal;'); };
  function windMat(double, map) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, side: double ? THREE.DoubleSide : THREE.FrontSide, map: map || null, alphaTest: map ? 0.45 : 0 });
    m.onBeforeCompile = (sh) => { sh.uniforms.wtime = V.time; if (double) NOFLIP(sh);
      sh.vertexShader = 'uniform float wtime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
        vec3 ip = vec3(0.0);
        #endif
        float hgt = max(position.y - 2.0, 0.0);
        float sway = sin(wtime * 1.3 + ip.x * 0.05 + ip.z * 0.07) * 0.6 + sin(wtime * 3.1 + ip.x * 0.3 + position.y) * 0.25;
        transformed.x += sway * 0.012 * hgt * hgt * 0.35; transformed.z += sway * 0.008 * hgt * hgt * 0.35;`); };
    return m;
  }

  // ---------------- pools ----------------
  const pools = {};
  V.build = function (scene) {
    const bark = windMat(false), dbl = windMat(true), rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    const tex = { leaf: leafTexture('leaf'), needle: leafTexture('needle'), moss: leafTexture('moss') }, cardMat = {};
    for (const k in tex) cardMat[k] = windMat(true, tex[k]);
    for (const k of KINDS) {
      const nearDef = SPECIES[k](), far = SPECIES[k + 'Low']();
      const near = nearDef.solid ? nearDef : { solid: nearDef };
      const solidMat = k === 'rock' ? rockMat : (k === 'palm' || k === 'cypress') ? dbl : bark;
      const mk = (g, m, cap, shadow) => { const im = new THREE.InstancedMesh(g, m, cap); im.count = 0; im.frustumCulled = false; im.castShadow = shadow; im.receiveShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.setColorAt(0, new THREE.Color()); scene.add(im); return im; };
      const nearList = [mk(near.solid, solidMat, 16000, true)];
      if (near.cards) nearList.push(mk(near.cards, cardMat[near.tex], 16000, true));
      if (near.moss) nearList.push(mk(near.moss, cardMat.moss, 16000, false));
      pools[k] = { near: nearList, far: [mk(far, solidMat, 40000, false)], vfar: [mk(far, solidMat, 120000, false), mk(far, solidMat, 120000, false)], vi: 0 };
      pools[k].vfar[1].visible = false;
    }
    V.grassBuild(scene);
  };
  V.warm = function (pos) { const q = W.Settings.q, R = Math.min(q.treeDist, 1500) + CELL; for (let cj = Math.floor((pos.z - R) / CELL); cj <= Math.floor((pos.z + R) / CELL); cj++) for (let ci = Math.floor((pos.x - R) / CELL); ci <= Math.floor((pos.x + R) / CELL); ci++) cellInst(ci, cj); V.dirty = true; };
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), COL = new THREE.Color();
  let last = { x: 1e9, z: 1e9, q: null };
  V.update = function (dt, cam) {
    V.time.value += dt;
    const q = W.Settings.q, moved = Math.hypot(cam.x - last.x, cam.z - last.z);
    if (moved > 22 || (W.Cull && W.Cull.turned) || (V.dirty && moved > 4) || (V.dirty && (V.dirtyT = (V.dirtyT || 0) + dt) > 0.5) || last.q !== q || last.td !== q.treeDist || last.tn !== q.treeNear) { last = { x: cam.x, z: cam.z, q, td: q.treeDist, tn: q.treeNear }; V.dirty = false; V.dirtyT = 0; refill(cam, q); }
    V.grassUpdate(cam, q); V.prefetch(cam, q); V.farUpdate(cam, q);
  };
  const MID = 2400;
  // per-cell cache of ready-made instance matrices/colours per species, so refills are mostly memcpy
  const ccache = new Map();
  V.invalidate = function () { ccache.clear(); cells.clear(); V.dirty = true; V.farDirty = true; };
  function cellInst(ci, cj) {
    const key = ci * 1000 + cj; let c = ccache.get(key); if (c) return c;
    const d = cellData(ci, cj), by = {};
    for (let i = 0; i < d.length; i += 6) (by[d[i + 5]] = by[d[i + 5]] || []).push(i);
    c = {};
    for (const si in by) {
      const idx = by[si], kind = KINDS[si], n = idx.length, m = new Float32Array(n * 16), col = new Float32Array(n * 3), xz = new Float32Array(n * 3);
      idx.forEach((i, k) => {
        const x = d[i], z = d[i + 2], s = d[i + 4];
        Q.setFromAxisAngle(Y, d[i + 3]); P3.set(x, d[i + 1], z); S3.set(s, s * (0.9 + (s % 0.1) * 2), s); M4.compose(P3, Q, S3); M4.toArray(m, k * 16);
        const t = 0.82 + ((x * 0.37 + z * 0.11) % 1 + 1) % 1 * 0.36; col[k * 3] = t * (kind === 'maple' && ((x | 0) % 3 === 0) ? 1.35 : 1); col[k * 3 + 1] = t; col[k * 3 + 2] = t * 0.95;
        xz[k * 3] = x; xz[k * 3 + 1] = z; xz[k * 3 + 2] = RADIUS[kind] * s;
      });
      c[kind] = { n, m, col, xz };
    }
    ccache.set(key, c); return c;
  }
  function refill(cam, q) {
    const far = Math.min(q.treeDist, MID), near = q.treeNear, f2 = far * far, n2 = near * near, half2 = Math.min(q.treeDist * q.treeDist * 0.25, 380 * 380);   // knee-high bushes/rocks are invisible past ~380 m: was up to half the tree range (47k drawn)
    for (const k of KINDS) for (const im of pools[k].near.concat(pools[k].far)) im.count = 0;
    V.trunks.length = 0;
    const c0 = Math.floor((cam.x - far) / CELL), c1 = Math.floor((cam.x + far) / CELL), r0 = Math.floor((cam.z - far) / CELL), r1 = Math.floor((cam.z + far) / CELL);
    const put = (list, src, k) => { for (const p of list) { if (p.count >= p.instanceMatrix.count) continue; p.instanceMatrix.array.set(src.m.subarray(k * 16, k * 16 + 16), p.count * 16); p.instanceColor.array.set(src.col.subarray(k * 3, k * 3 + 3), p.count * 3); p.count++; } };
    const bulk = (list, src) => { for (const p of list) { const room = p.instanceMatrix.count - p.count, n = Math.min(room, src.n); if (n <= 0) continue; p.instanceMatrix.array.set(src.m.subarray(0, n * 16), p.count * 16); p.instanceColor.array.set(src.col.subarray(0, n * 3), p.count * 3); p.count += n; } };
    for (let cj = r0; cj <= r1; cj++) for (let ci = c0; ci <= c1; ci++) {
      const nx = W.clamp(cam.x, ci * CELL, (ci + 1) * CELL), nz = W.clamp(cam.z, cj * CELL, (cj + 1) * CELL), dmin = (nx - cam.x) ** 2 + (nz - cam.z) ** 2;
      if (dmin > f2) continue;
      if (W.Cull && dmin > 3600 && !W.Cull.sees((ci + 0.5) * CELL, W.Cull.y, (cj + 0.5) * CELL, CELL * 0.72 + 120)) continue;   // cell is behind / beside the camera
      const fx = Math.max(Math.abs(cam.x - ci * CELL), Math.abs(cam.x - (ci + 1) * CELL)), fz = Math.max(Math.abs(cam.z - cj * CELL), Math.abs(cam.z - (cj + 1) * CELL)), dmax = fx * fx + fz * fz;
      const c = ccache.get(ci * 1000 + cj); if (!c) continue; // not prepared yet: prefetch adds it shortly
      for (const kind in c) {
        const src = c[kind], small = kind === 'bush' || kind === 'rock', lim = small ? half2 : f2;
        if (dmin > lim) continue;
        if (dmin > n2 && dmax < lim) { bulk(pools[kind].far, src); continue; }   // whole cell is far: one copy
        for (let k = 0; k < src.n; k++) {
          const x = src.xz[k * 3], z = src.xz[k * 3 + 1], dd = (x - cam.x) ** 2 + (z - cam.z) ** 2; if (dd > lim) continue;
          put(dd < n2 ? pools[kind].near : pools[kind].far, src, k);
          if (dd < 3600 && src.xz[k * 3 + 2]) V.trunks.push(x, z, src.xz[k * 3 + 2]);
        }
      }
    }
    const seesS = W.Cull && W.Cull.sees; for (const st of V.statics) { const dd = (st.x - cam.x) ** 2 + (st.z - cam.z) ** 2; if (dd > f2) continue; if (seesS && dd > 3600 && !W.Cull.sees(st.x, W.Cull.y, st.z, 14)) continue; put(dd < n2 ? pools[st.kind].near : pools[st.kind].far, st.src, 0); if (dd < 3600 && st.r) V.trunks.push(st.x, st.z, st.r); }
    for (const k of KINDS) for (const p of pools[k].near.concat(pools[k].far)) { p.instanceMatrix.updateRange.offset = 0; p.instanceMatrix.updateRange.count = Math.max(1, p.count) * 16; p.instanceMatrix.needsUpdate = true; if (p.instanceColor) { p.instanceColor.updateRange.offset = 0; p.instanceColor.updateRange.count = Math.max(1, p.count) * 3; p.instanceColor.needsUpdate = true; } }
  }
  // distant trees (beyond MID): rebuilt a few cells per frame into a hidden buffer, then swapped in
  let job = null;
  function startJob(cam, q) {
    if (q.treeDist <= MID) { for (const k of KINDS) for (const p of pools[k].vfar) p.count = 0; job = null; return; }
    const far = q.treeDist, c0 = Math.floor((cam.x - far) / CELL), c1 = Math.floor((cam.x + far) / CELL), r0 = Math.floor((cam.z - far) / CELL), r1 = Math.floor((cam.z + far) / CELL), cells = [];
    for (let cj = r0; cj <= r1; cj++) for (let ci = c0; ci <= c1; ci++) cells.push([ci, cj]);
    job = { x: cam.x, z: cam.z, far, cells, i: 0, back: {} };
    for (const k of KINDS) { const b = pools[k].vfar[1 - pools[k].vi]; b.count = 0; job.back[k] = b; }
  }
  function runJob() {
    if (!job) return; const t0 = performance.now(), f2 = job.far * job.far, m2 = MID * MID;
    while (job.i < job.cells.length) {
      const [ci, cj] = job.cells[job.i++], c = ccache.get(ci * 1000 + cj); if (!c) continue;
      const nx = W.clamp(job.x, ci * CELL, (ci + 1) * CELL), nz = W.clamp(job.z, cj * CELL, (cj + 1) * CELL), dmin = (nx - job.x) ** 2 + (nz - job.z) ** 2; if (dmin > f2) continue;
      const fx = Math.max(Math.abs(job.x - ci * CELL), Math.abs(job.x - (ci + 1) * CELL)), fz = Math.max(Math.abs(job.z - cj * CELL), Math.abs(job.z - (cj + 1) * CELL)), dmax = fx * fx + fz * fz;
      if (dmax < m2) continue;
      for (const kind in c) {
        if (kind === 'bush' || kind === 'rock') continue;
        const src = c[kind], p = job.back[kind], room = p.instanceMatrix.count - p.count; if (room <= 0) continue;
        if (dmin > m2 && dmax < f2) { const n = Math.min(room, src.n); p.instanceMatrix.array.set(src.m.subarray(0, n * 16), p.count * 16); p.instanceColor.array.set(src.col.subarray(0, n * 3), p.count * 3); p.count += n; continue; }
        for (let k = 0; k < src.n && p.count < p.instanceMatrix.count; k++) { const dd = (src.xz[k * 3] - job.x) ** 2 + (src.xz[k * 3 + 1] - job.z) ** 2; if (dd < m2 || dd > f2) continue; p.instanceMatrix.array.set(src.m.subarray(k * 16, k * 16 + 16), p.count * 16); p.instanceColor.array.set(src.col.subarray(k * 3, k * 3 + 3), p.count * 3); p.count++; }
      }
      if (performance.now() - t0 > 2.5) return;
    }
    for (const k of KINDS) { const P2 = pools[k], b = job.back[k], f = P2.vfar[P2.vi];
      b.instanceMatrix.updateRange.offset = 0; b.instanceMatrix.updateRange.count = Math.max(1, b.count) * 16; b.instanceMatrix.needsUpdate = true; b.instanceColor.updateRange.offset = 0; b.instanceColor.updateRange.count = Math.max(1, b.count) * 3; b.instanceColor.needsUpdate = true;
      b.visible = true; f.visible = false; P2.vi = 1 - P2.vi; }
    job.doneAt = { x: job.x, z: job.z, far: job.far }; V.lastJob = job.doneAt; job = null;
  }
  V.farUpdate = function (cam, q) {
    const lj = V.lastJob;
    if (!job && (!lj || Math.hypot(cam.x - lj.x, cam.z - lj.z) > 250 || lj.far !== q.treeDist || V.farDirty)) { V.farDirty = false; startJob(cam, q); }
    runJob();
  };
  V.statics = [];
  V.addStatic = function (kind, x, y, z, s) {
    Q.setFromAxisAngle(Y, W.hash(Math.round(x), Math.round(z), 3) * 6.28); P3.set(x, y, z); S3.set(s, s, s); M4.compose(P3, Q, S3);
    V.statics.push({ kind, x, z, r: RADIUS[kind] * s, src: { n: 1, m: new Float32Array(M4.elements), col: new Float32Array([1, 1, 1]), xz: new Float32Array([x, z, RADIUS[kind] * s]) } }); V.dirty = true;
  };
  // build missing cells a few per frame ahead of time so new areas never hitch
  V.prefetch = function (cam, q) {
    const far = q.treeDist + CELL, t0 = performance.now();
    const c0 = Math.floor((cam.x - far) / CELL), c1 = Math.floor((cam.x + far) / CELL), r0 = Math.floor((cam.z - far) / CELL), r1 = Math.floor((cam.z + far) / CELL);
    const list = []; for (let cj = r0; cj <= r1; cj++) for (let ci = c0; ci <= c1; ci++) if (!ccache.has(ci * 1000 + cj)) list.push([Math.hypot((ci + 0.5) * CELL - cam.x, (cj + 0.5) * CELL - cam.z), ci, cj]);
    list.sort((a, b) => a[0] - b[0]);
    for (const [, ci, cj] of list) { cellInst(ci, cj); V.dirty = true; V.farDirty = true; if (performance.now() - t0 > 3) break; }
  };

  // ---------------- grass ----------------
  const gU = { value: 40 }; let grass = null, gState = { x: 1e9, z: 1e9, n: -1 };
  V.grassBuild = function (scene) {
    // clump of 7 curved blades (tapered, two segments each)
    const pos = [], col = [], nor = [], r = W.rng(31);
    for (let b = 0; b < 12; b++) {
      const a = r() * Math.PI * 2, ox = (r() - 0.5) * 0.6, oz = (r() - 0.5) * 0.6, h = 0.22 + r() * 0.3, w = 0.018 + r() * 0.014, lean = 0.1 + r() * 0.22;
      const dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx;
      const pt = (t, side) => [ox + px * w * (1 - t) * side + dx * lean * t * t, h * t, oz + pz * w * (1 - t) * side + dz * lean * t * t];
      const rows = [pt(0, -1), pt(0, 1), pt(0.5, -1), pt(0.5, 1), pt(1, 0)];
      const dry = r() < 0.25 ? 1 : 0; const tri = (i, j, k) => { for (const q of [i, j, k]) { pos.push(...rows[q]); const t = rows[q][1] / h; col.push(0.4 + (0.7 + dry * 0.5) * t, 0.42 + (0.75 + dry * 0.15) * t, 0.4 + 0.4 * t); nor.push(0, 1, 0); } };
      tri(0, 1, 2); tri(1, 3, 2); tri(2, 3, 4);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => { NOFLIP(sh); sh.uniforms.wtime = V.time; sh.uniforms.gR = gU; sh.uniforms.gSnow = W.Terrain.snowU = W.Terrain.snowU || { value: 0 };
      sh.vertexShader = 'uniform float wtime, gR, gSnow;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 ip = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);
        transformed *= 1.0 - smoothstep(gR * 0.6, gR, length(ip.xz - cameraPosition.xz));
        transformed *= 1.0 - gSnow * smoothstep(-80.0, -650.0, ip.z) * 0.9;   // buried under settled snow up north
        float k = position.y * position.y * 2.5;
        float gust = sin(wtime * 0.7 + ip.x * 0.02 + ip.z * 0.015) * 0.5 + 0.5;
        transformed.x += (sin(wtime * 2.3 + ip.x * 0.6 + ip.z * 0.4) * 0.12 + gust * 0.18) * k;
        transformed.z += cos(wtime * 1.9 + ip.z * 0.5) * 0.08 * k;`); };
    grass = new THREE.InstancedMesh(g, m, 150000); grass.count = 0; grass.frustumCulled = false; grass.receiveShadow = true; grass.instanceMatrix.setUsage(THREE.DynamicDrawUsage); grass.setColorAt(0, new THREE.Color());
    scene.add(grass); V.grass = grass;
  };
  // grass is cached per 16 m tile (matrices + colours), so walking only copies arrays
  const GT = 16, tiles = new Map();
  function tileData(ti, tj, dens) {
    const key = ti * 100000 + tj; let t = tiles.get(key); if (t && t.dens === dens) return t;
    const n = Math.round(dens * GT * GT), mats = new Float32Array(n * 16), cols = new Float32Array(n * 3); let c = 0;
    const per = Math.max(1, Math.round(Math.sqrt(n))), sp = GT / per;
    for (let j = 0; j < per; j++) for (let i = 0; i < per; i++) {
      const gi = ti * per + i, gj = tj * per + j, x = ti * GT + (i + W.hash(gi, gj, 41)) * sp, z = tj * GT + (j + W.hash(gi, gj, 42)) * sp;
      const h = W.Terrain.height(x, z); if (h < 1.6 || W.excluded(x, z)) continue;
      const sl = W.Terrain.slope(x, z), s = W.Terrain.surface(x, z, h, sl); if (s.w[0] < 0.55) continue;
      const sc = (0.75 + W.hash(gi, gj, 43) * 0.7) * (1 + s.w[0] * 0.2);
      Q.setFromAxisAngle(Y, W.hash(gi, gj, 44) * 6.28); P3.set(x, h - 0.03, z); S3.set(sc * 1.2, sc, sc * 1.2); M4.compose(P3, Q, S3); M4.toArray(mats, c * 16);
      cols[c * 3] = s.c[0] * 1.25; cols[c * 3 + 1] = s.c[1] * 1.3; cols[c * 3 + 2] = s.c[2] * 1.1; c++;
    }
    t = { dens, n: c, mats, cols }; tiles.set(key, t);
    if (tiles.size > 4000) { for (const k of tiles.keys()) { tiles.delete(k); if (tiles.size < 2500) break; } }
    return t;
  }
  V.grassUpdate = function (cam, q) {
    if (!grass) return; const N = Math.min(150000, q.grass), R = q.grassR; gU.value = R;
    if (N <= 0) { grass.count = 0; return; }
    const camO = W.camera || W.cam, fd = camO && camO.getWorldDirection ? camO.getWorldDirection(new THREE.Vector3()) : null, yaw = fd ? Math.atan2(fd.x, fd.z) : 0;
    let dy = Math.abs(yaw - (gState.yaw || 0)); if (dy > Math.PI) dy = 2 * Math.PI - dy;
    if (Math.hypot(cam.x - gState.x, cam.z - gState.z) < 6 && gState.n === N && dy < 0.35) return;
    gState = { x: cam.x, z: cam.z, n: N, yaw };   // refresh on move or on turning (tiles behind the camera are skipped)
    const fx = fd ? fd.x : 0, fz = fd ? fd.z : 0, fl = Math.hypot(fx, fz) || 1;
    const dens = Math.round(N / (Math.PI * R * R) * 100) / 100, Mx = grass.instanceMatrix.array, Cx = grass.instanceColor.array;
    const i0 = Math.floor((cam.x - R) / GT), i1 = Math.floor((cam.x + R) / GT), j0 = Math.floor((cam.z - R) / GT), j1 = Math.floor((cam.z + R) / GT);
    let c = 0; const cap = grass.instanceMatrix.count;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const cx = W.clamp(cam.x, i * GT, (i + 1) * GT), cz = W.clamp(cam.z, j * GT, (j + 1) * GT); const tdx = (i + 0.5) * GT - cam.x, tdz = (j + 0.5) * GT - cam.z, td = Math.hypot(tdx, tdz); if (Math.hypot(cx - cam.x, cz - cam.z) > R) continue; if (fd && td > 20 && (tdx * fx + tdz * fz) / (fl * td) < -0.05) continue;
      const t = tileData(i, j, dens); if (!t.n) continue; const k = Math.min(t.n, cap - c); if (k <= 0) break;
      Mx.set(t.mats.subarray(0, k * 16), c * 16); Cx.set(t.cols.subarray(0, k * 3), c * 3); c += k;
    }
    grass.count = c; grass.instanceMatrix.needsUpdate = true; grass.instanceColor.needsUpdate = true;
  };
})();
