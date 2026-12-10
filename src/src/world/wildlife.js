// =====================================================================
// Wildlife: birds and animals that live around you.
//  Birds: gulls (coast + city), crows, pigeons (walk + peck on sidewalks,
//  burst into the air when you get close), Canada geese flying in V
//  formation, bald eagles soaring over the hills, mallards on the water.
//  Animals: black-tailed deer herds (graze, then bound away), rabbits,
//  red foxes in the woods, squirrels in the parks, raccoons in the city
//  at night (they love the alleys).
//  Every species is one instanced mesh. Bodies are sculpted from
//  ellipsoids with painted vertex colours (belly, masks, wing bars, tail
//  rings); wings, legs, heads and tails are separate "bones" that the
//  vertex shader swings from their joints, so flapping, walking, trotting,
//  bounding, pecking and grazing cost no CPU and one draw call per species.
// =====================================================================
(function () {
  const W = window.W, WL = (W.Wildlife = { species: {}, list: [] });
  const U = { uTime: { value: 0 } };
  // parts: 0 body, 1 left wing, 2 right wing, 3 front-left leg, 4 front-right, 5 back-left, 6 back-right, 7 head/neck, 8 tail, 9 left wing tip, 10 right wing tip
  // ---------------- geometry builder ----------------
  function Builder() { this.list = []; }
  Builder.prototype.add = function (geo, col, part, pivot) { geo = geo.index ? geo.toNonIndexed() : geo; if (geo.attributes.uv) geo.deleteAttribute('uv'); if (geo.attributes.uv2) geo.deleteAttribute('uv2');
    const P = geo.attributes.position, n = P.count, c = new Float32Array(n * 3), pa = new Float32Array(n), pv = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), cc = typeof col === 'function' ? col(x, y, z) : col; c[i * 3] = cc[0]; c[i * 3 + 1] = cc[1]; c[i * 3 + 2] = cc[2]; pa[i] = part || 0; if (pivot) pv.set(pivot, i * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.setAttribute('aPart', new THREE.BufferAttribute(pa, 1)); geo.setAttribute('aPivot', new THREE.BufferAttribute(pv, 3)); this.list.push(geo); return this; };
  Builder.prototype.build = function () { const g = THREE.BufferGeometryUtils.mergeBufferGeometries(this.list); g.computeBoundingSphere(); return g; };
  const hex = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255].map(v => Math.pow(v, 2.2));
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // ellipsoid at (x,y,z) with radii, optional pitch (about x) and yaw
  function ell(rx, ry, rz, x, y, z, pitch, seg, yaw) { const g = new THREE.SphereGeometry(1, seg || 12, Math.max(6, Math.round((seg || 12) * 0.66))); g.scale(rx, ry, rz); if (pitch) g.rotateX(pitch); if (yaw) g.rotateY(yaw); g.translate(x, y, z); return g; }
  // tapered limb from a to b (radius r0 -> r1)
  function limb(a, b, r0, r1, seg) { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(), g = new THREE.CylinderGeometry(r1, r0, L, seg || 6, 1); g.translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(a[0], a[1], a[2]); return g; }
  function cone(r, h, x, y, z, pitch, seg) { const g = new THREE.ConeGeometry(r, h, seg || 6); g.rotateX(pitch || 0); g.translate(x, y, z); return g; }
  // a bird wing as a tapered, slightly cambered blade in the x/z plane: root at x=0, tip at x=span (sign = side)
  function wing(side, span, chord, tipChord, sweep, thick) {
    const g = new THREE.BufferGeometry(), v = [], N = 6;
    for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + 1) / N, x0 = side * span * t0, x1 = side * span * t1, c0 = chord + (tipChord - chord) * t0, c1 = chord + (tipChord - chord) * t1, s0 = -sweep * t0 * t0, s1 = -sweep * t1 * t1, y0 = Math.sin(t0 * Math.PI) * thick * 0.6, y1 = Math.sin(t1 * Math.PI) * thick * 0.6;
      const A = [x0, y0, s0 + c0 * 0.35], B = [x1, y1, s1 + c1 * 0.35], C = [x1, y1 - thick * 0.3, s1 - c1 * 0.65], D = [x0, y0 - thick * 0.3, s0 - c0 * 0.65], Am = [x0, y0 + thick, s0], Bm = [x1, y1 + thick * (1 - t1 * 0.7), s1];
      // upper surface (two quads with a crest = camber), lower flat
      const q = (a, b, c, d) => v.push(...a, ...b, ...c, ...a, ...c, ...d);
      if (side > 0) { q(A, B, Bm, Am); q(Am, Bm, C, D); q(A, D, C, B); } else { q(A, Am, Bm, B); q(Am, D, C, Bm); q(A, B, C, D); }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
  }
  // a slim tail fan behind the body
  function tailFan(w, len, y, z, droop) { const g = new THREE.BufferGeometry(), v = [-w * 0.35, y, z, w * 0.35, y, z, w, y - droop, z - len, -w * 0.35, y, z, w, y - droop, z - len, -w, y - droop, z - len]; g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; }

  // ---------------- species ----------------
  const BIRD_LEGS = (B, col, hipY, hipZ, len, w) => { for (const s of [1, -1]) B.add(limb([s * w, hipY, hipZ], [s * w, hipY - len, hipZ + 0.01], 0.012, 0.008, 5), col, s > 0 ? 3 : 4, [s * w, hipY, hipZ]); };
  function gull() {
    const B = new Builder(), white = hex(0xf4f4f2), grey = hex(0xa9b0b8), black = hex(0x1a1a1a), yel = hex(0xe8c23a);
    B.add(ell(0.11, 0.1, 0.24, 0, 0, 0, 0.05, 14), (x, y, z) => mix(white, hex(0xdfe2e4), sm(0.05, 0.1, y) * 0.5));
    B.add(ell(0.075, 0.075, 0.085, 0, 0.07, 0.22, 0, 12), white, 7, [0, 0.04, 0.16]);
    B.add(cone(0.022, 0.09, 0, 0.06, 0.33, Math.PI / 2, 6), yel, 7, [0, 0.04, 0.16]);
    for (const s of [1, -1]) B.add(ell(0.01, 0.01, 0.01, s * 0.05, 0.095, 0.27, 0, 6), black, 7, [0, 0.04, 0.16]);
    for (const s of [1, -1]) { B.add(wing(s, 0.4, 0.2, 0.14, 0.12, 0.025).translate(s * 0.07, 0.04, 0.03), (x, y, z) => y > 0.05 ? grey : white, s > 0 ? 1 : 2, [s * 0.07, 0.04, 0]);
      B.add(wing(s, 0.34, 0.14, 0.04, 0.12, 0.015).translate(s * 0.47, 0.04, 0.0), (x, y, z) => Math.abs(x) > 0.66 ? black : (y > 0.05 ? grey : white), s > 0 ? 9 : 10, [s * 0.47, 0.04, 0]); }
    B.add(tailFan(0.07, 0.14, 0.01, -0.2, 0.02), white, 8, [0, 0, -0.2]); BIRD_LEGS(B, hex(0xd9a77a), -0.06, -0.02, 0.08, 0.035);
    return B.build();
  }
  function crow() {
    const B = new Builder(), k = hex(0x151618), k2 = hex(0x22252c);
    B.add(ell(0.08, 0.08, 0.19, 0, 0, 0, 0, 12), (x, y) => mix(k, k2, sm(0, 0.08, y)));
    B.add(ell(0.06, 0.06, 0.07, 0, 0.06, 0.18, 0, 10), k, 7, [0, 0.03, 0.13]); B.add(cone(0.022, 0.08, 0, 0.05, 0.27, Math.PI / 2, 6), hex(0x0b0b0b), 7, [0, 0.03, 0.13]);
    for (const s of [1, -1]) { B.add(wing(s, 0.24, 0.17, 0.15, 0.06, 0.02).translate(s * 0.05, 0.03, 0.02), k2, s > 0 ? 1 : 2, [s * 0.05, 0.03, 0]); B.add(wing(s, 0.2, 0.15, 0.09, 0.08, 0.012).translate(s * 0.29, 0.03, 0.0), k, s > 0 ? 9 : 10, [s * 0.29, 0.03, 0]); }
    B.add(tailFan(0.06, 0.16, 0.0, -0.16, 0.02), k, 8, [0, 0, -0.16]); BIRD_LEGS(B, hex(0x111111), -0.05, 0, 0.07, 0.03);
    return B.build();
  }
  function pigeon() {
    const B = new Builder(), body = hex(0x8d95a3), dark = hex(0x4c5260), neck = hex(0x5a7d6c), purp = hex(0x6a5277), bar = hex(0x2c2f36), pink = hex(0xc96b74);
    B.add(ell(0.075, 0.075, 0.15, 0, 0, 0, 0.12, 12), (x, y, z) => mix(body, hex(0x9fa7b3), sm(-0.05, 0.05, y) * 0.4));
    // neck with the iridescent green/purple sheen, darker head
    B.add(ell(0.05, 0.065, 0.05, 0, 0.06, 0.12, -0.3, 10), (x, y) => mix(purp, neck, sm(0.05, 0.1, y)), 7, [0, 0.03, 0.08]);
    B.add(ell(0.04, 0.042, 0.05, 0, 0.12, 0.16, 0, 10), dark, 7, [0, 0.03, 0.08]); B.add(cone(0.01, 0.035, 0, 0.115, 0.215, Math.PI / 2, 5), hex(0x2d2d2d), 7, [0, 0.03, 0.08]);
    for (const s of [1, -1]) B.add(ell(0.008, 0.008, 0.008, s * 0.032, 0.13, 0.18, 0, 5), hex(0xd96a2a), 7, [0, 0.03, 0.08]);
    // folded/open wings with two dark wing bars
    for (const s of [1, -1]) { B.add(wing(s, 0.18, 0.14, 0.11, 0.05, 0.018).translate(s * 0.045, 0.03, 0.0), (x, y, z) => (z > -0.03 && z < 0.0) || (z > -0.07 && z < -0.05) ? bar : body, s > 0 ? 1 : 2, [s * 0.045, 0.03, 0]);
      B.add(wing(s, 0.15, 0.11, 0.05, 0.07, 0.01).translate(s * 0.225, 0.03, 0.0), (x) => Math.abs(x) > 0.3 ? dark : body, s > 0 ? 9 : 10, [s * 0.225, 0.03, 0]); }
    B.add(tailFan(0.05, 0.11, -0.01, -0.14, 0.02), (x, y, z) => z < -0.23 ? bar : dark, 8, [0, 0, -0.14]); BIRD_LEGS(B, pink, -0.05, 0.0, 0.05, 0.025);
    return B.build();
  }
  function goose() {
    const B = new Builder(), brown = hex(0x6e6152), lightb = hex(0xcbbfae), black = hex(0x141414), white = hex(0xf1f1ee);
    B.add(ell(0.17, 0.15, 0.42, 0, 0, 0, 0, 14), (x, y, z) => z < -0.32 ? white : mix(lightb, brown, sm(-0.1, 0.08, y)));
    B.add(limb([0, 0.06, 0.32], [0, 0.12, 0.62], 0.05, 0.035, 8), black, 7, [0, 0.05, 0.3]);
    B.add(ell(0.05, 0.055, 0.09, 0, 0.13, 0.66, 0, 10), (x, y, z) => y < 0.12 && z < 0.7 ? white : black, 7, [0, 0.05, 0.3]); B.add(cone(0.025, 0.08, 0, 0.12, 0.77, Math.PI / 2, 6), black, 7, [0, 0.05, 0.3]);
    for (const s of [1, -1]) { B.add(wing(s, 0.55, 0.32, 0.24, 0.12, 0.04).translate(s * 0.12, 0.05, 0.05), brown, s > 0 ? 1 : 2, [s * 0.12, 0.05, 0]); B.add(wing(s, 0.5, 0.24, 0.08, 0.14, 0.02).translate(s * 0.67, 0.05, 0.02), (x) => Math.abs(x) > 0.85 ? hex(0x3a332b) : brown, s > 0 ? 9 : 10, [s * 0.67, 0.05, 0]); }
    B.add(tailFan(0.1, 0.12, 0.0, -0.4, 0.02), black, 8, [0, 0, -0.4]); BIRD_LEGS(B, black, -0.12, -0.05, 0.12, 0.06);
    return B.build();
  }
  function eagle() {
    const B = new Builder(), brown = hex(0x3b2a1c), dark = hex(0x24180f), white = hex(0xf3f2ee), yel = hex(0xe5b326);
    B.add(ell(0.17, 0.16, 0.42, 0, 0, 0, 0, 14), (x, y) => mix(dark, brown, sm(-0.1, 0.1, y)));
    B.add(ell(0.11, 0.11, 0.14, 0, 0.08, 0.42, 0, 12), white, 7, [0, 0.05, 0.3]); B.add(cone(0.04, 0.12, 0, 0.06, 0.58, Math.PI / 2 + 0.25, 6), yel, 7, [0, 0.05, 0.3]);
    for (const s of [1, -1]) { B.add(wing(s, 0.75, 0.5, 0.45, 0.1, 0.05).translate(s * 0.13, 0.05, 0.08), brown, s > 0 ? 1 : 2, [s * 0.13, 0.05, 0]);
      // primaries spread like fingers at the tip
      B.add(wing(s, 0.6, 0.45, 0.22, 0.05, 0.03).translate(s * 0.88, 0.05, 0.06), (x, y, z) => Math.abs(x) > 1.25 && Math.sin(z * 60) > 0 ? dark : brown, s > 0 ? 9 : 10, [s * 0.88, 0.05, 0]); }
    B.add(tailFan(0.14, 0.3, 0.0, -0.38, 0.03), white, 8, [0, 0, -0.38]); BIRD_LEGS(B, yel, -0.12, 0, 0.14, 0.06);
    return B.build();
  }
  function mallard() {
    const B = new Builder(), grey = hex(0xb9b6ae), green = hex(0x1f5a35), chest = hex(0x6b3d2a), white = hex(0xf3f3f0), blue = hex(0x2e4fa0), yel = hex(0xd8b43a), black = hex(0x161616);
    B.add(ell(0.13, 0.1, 0.25, 0, 0, 0, 0, 14), (x, y, z) => z > 0.12 ? chest : z < -0.18 ? black : (y > 0.04 && Math.abs(x) > 0.08 && z > -0.1 && z < -0.02 ? blue : grey));
    B.add(ell(0.065, 0.075, 0.08, 0, 0.13, 0.2, 0, 12), (x, y) => y < 0.075 ? white : green, 7, [0, 0.06, 0.16]); B.add(ell(0.03, 0.015, 0.06, 0, 0.12, 0.3, 0, 8), yel, 7, [0, 0.06, 0.16]);
    for (const s of [1, -1]) B.add(wing(s, 0.32, 0.17, 0.1, 0.06, 0.02).translate(s * 0.08, 0.06, 0.0), (x, y, z) => z > -0.07 && z < -0.02 ? blue : grey, s > 0 ? 1 : 2, [s * 0.08, 0.06, 0]);
    B.add(tailFan(0.05, 0.06, 0.04, -0.24, -0.04), white, 8, [0, 0, -0.24]);
    return B.build();
  }
  // four-legged animals: torso, neck+head (part 7), legs 3..6 with knees, tail (part 8). +z forward, feet at y=0.
  function quad(o) {
    const B = new Builder(), H = o.hip, L = o.len, W2 = o.wid;
    B.add(ell(W2, o.depth, L / 2, 0, H + o.depth * 0.45, 0, 0, 16), o.coat);
    B.add(ell(W2 * 0.95, o.depth * 0.95, L * 0.22, 0, H + o.depth * 0.5, L * 0.32, 0, 12), o.coat);   // shoulders
    B.add(ell(W2 * 0.9, o.depth * 0.92, L * 0.22, 0, H + o.depth * 0.45, -L * 0.3, 0, 12), o.coat);   // haunches
    // legs: upper + lower + hoof/paw; pivots at the hips/shoulders
    for (const [part, sx, sz] of [[3, 1, 1], [4, -1, 1], [5, 1, -1], [6, -1, -1]]) {
      const x = sx * W2 * 0.62, z = sz * L * 0.36, hy = H + o.depth * 0.3, ky = H * 0.48, front = sz > 0, piv = [x, hy, z];
      B.add(limb([x, hy, z], [x, ky, z + (front ? 0.02 : -0.06) * H], o.leg0, o.leg1, 7), o.legCol || o.coat, part, piv);
      B.add(limb([x, ky, z + (front ? 0.02 : -0.06) * H], [x, 0.03, z + (front ? 0.0 : 0.02) * H], o.leg1, o.leg1 * 0.8, 6), o.lowCol || o.legCol || o.coat, part, piv);
      B.add(ell(o.leg1 * 1.2, 0.03 * H + 0.012, o.leg1 * 1.5, x, 0.02, z + 0.01, 0, 6), o.foot, part, piv);
    }
    // neck + head
    const nb = [0, H + o.depth * 0.75, L * 0.42], nt = [0, H + o.depth * 0.75 + o.neck * Math.cos(o.neckTilt), L * 0.42 + o.neck * Math.sin(o.neckTilt)];
    B.add(limb(nb, nt, o.neckR, o.neckR * 0.7, 9), o.neckCol || o.coat, 7, nb);
    const hx = nt[0], hy = nt[1], hz = nt[2];
    B.add(ell(o.head[0], o.head[1], o.head[2], hx, hy, hz + o.head[2] * 0.45, -0.25, 12), o.headCol || o.coat, 7, nb);
    B.add(ell(o.head[0] * 0.55, o.head[1] * 0.6, o.head[2] * 0.6, hx, hy - o.head[1] * 0.25, hz + o.head[2] * 1.25, -0.25, 10), o.muzzle || o.headCol || o.coat, 7, nb);
    B.add(ell(o.head[0] * 0.25, o.head[0] * 0.2, o.head[0] * 0.15, hx, hy - o.head[1] * 0.2, hz + o.head[2] * 1.82, 0, 6), o.nose || hex(0x111111), 7, nb);
    for (const s of [1, -1]) { B.add(ell(o.head[0] * 0.16, o.head[0] * 0.16, o.head[0] * 0.12, hx + s * o.head[0] * 0.72, hy + o.head[1] * 0.25, hz + o.head[2] * 0.75, 0, 6), hex(0x0a0a0a), 7, nb);
      B.add(ell(o.ear[0], o.ear[1], o.ear[2], hx + s * o.head[0] * 0.75, hy + o.head[1] * 0.6 + o.ear[1] * 0.6, hz + o.head[2] * 0.1, 0, 8, s * o.earSplay), o.earCol || o.headCol || o.coat, 7, nb); }
    if (o.antlers) { const ac = hex(0x8a7558); for (const s of [1, -1]) { const b0 = [hx + s * o.head[0] * 0.4, hy + o.head[1] * 0.8, hz + o.head[2] * 0.3], b1 = [b0[0] + s * 0.16, b0[1] + 0.25, b0[2] + 0.05], b2 = [b1[0] + s * 0.05, b1[1] + 0.2, b1[2] + 0.12];
      B.add(limb(b0, b1, 0.025, 0.018, 5), ac, 7, nb); B.add(limb(b1, b2, 0.018, 0.01, 5), ac, 7, nb); B.add(limb(b1, [b1[0] - s * 0.02, b1[1] + 0.17, b1[2] - 0.08], 0.015, 0.008, 5), ac, 7, nb); B.add(limb([W.lerp(b0[0], b1[0], 0.5), W.lerp(b0[1], b1[1], 0.5), b0[2] + 0.03], [b0[0] + s * 0.06, b0[1] + 0.2, b0[2] + 0.18], 0.014, 0.008, 5), ac, 7, nb); } }
    // tail
    const tb = [0, H + o.depth * 0.75, -L * 0.48]; if (o.tail) B.add(o.tail(tb), o.tailCol || o.coat, 8, tb);
    return B.build();
  }
  const tailLimb = (len, r0, r1, up) => (tb) => limb(tb, [tb[0], tb[1] + len * up, tb[2] - len * Math.sqrt(1 - up * up)], r0, r1, 8);
  function deer(antlers) {
    const tan = hex(0x8a6a48), dark = hex(0x5a432d), belly = hex(0xe3d6c0), H = 0.62;
    return quad({ hip: H, len: 1.3, wid: 0.2, depth: 0.27, leg0: 0.05, leg1: 0.026, foot: hex(0x1b1714), neck: 0.4, neckR: 0.085, neckTilt: 0.55, head: [0.085, 0.09, 0.13], ear: [0.03, 0.09, 0.05], earSplay: 0.6, antlers,
      coat: (x, y, z) => mix(mix(belly, tan, sm(H + 0.06, H + 0.2, y)), dark, sm(H + 0.4, H + 0.55, y) * 0.5), legCol: tan, lowCol: mix(tan, dark, 0.4), headCol: mix(tan, hex(0x9c8064), 0.4), muzzle: hex(0x5b4636), nose: hex(0x0c0c0c), earCol: dark,
      tail: tailLimb(0.16, 0.045, 0.025, -0.4), tailCol: (x, y, z) => y > 0.9 ? hex(0x2a1d14) : belly });
  }
  function fox() {
    const red = hex(0xc0541c), white = hex(0xf2ece1), black = hex(0x1a1410), H = 0.24;
    return quad({ hip: H, len: 0.62, wid: 0.09, depth: 0.12, leg0: 0.026, leg1: 0.016, foot: black, neck: 0.13, neckR: 0.05, neckTilt: 0.95, head: [0.065, 0.06, 0.08], ear: [0.025, 0.055, 0.012], earSplay: 0.3,
      coat: (x, y) => y < H + 0.07 ? white : red, legCol: black, lowCol: black, headCol: red, muzzle: white, nose: black, earCol: black,
      tail: (tb) => ell(0.06, 0.06, 0.22, tb[0], tb[1] - 0.06, tb[2] - 0.2, 0.35, 10), tailCol: (x, y, z) => z < -0.66 ? white : red });
  }
  function raccoon() {
    const grey = hex(0x7a756d), dg = hex(0x3a3631), white = hex(0xe9e6df), black = hex(0x141210), H = 0.2;
    return quad({ hip: H, len: 0.55, wid: 0.13, depth: 0.15, leg0: 0.032, leg1: 0.02, foot: black, neck: 0.08, neckR: 0.065, neckTilt: 1.1, head: [0.08, 0.07, 0.075], ear: [0.03, 0.035, 0.012], earSplay: 0.4,
      coat: (x, y) => mix(grey, dg, sm(H + 0.1, H + 0.28, y) * 0.6), legCol: dg, lowCol: black, headCol: (x, y, z) => (y > 0.36 && y < 0.41 && z > 0.36) ? black : (y < 0.35 ? white : grey), muzzle: white, nose: black, earCol: white,
      tail: (tb) => ell(0.05, 0.05, 0.17, tb[0], tb[1] - 0.04, tb[2] - 0.15, 0.3, 10), tailCol: (x, y, z) => Math.sin(z * 55) > 0 ? black : hex(0x9b958b) });
  }
  function rabbit() {
    const B = new Builder(), brown = hex(0x8a7660), light = hex(0xc9b9a2), white = hex(0xf4f2ee);
    B.add(ell(0.09, 0.09, 0.14, 0, 0.11, -0.02, -0.2, 12), (x, y) => y < 0.07 ? light : brown);
    B.add(ell(0.06, 0.06, 0.07, 0, 0.18, 0.12, 0, 10), brown, 7, [0, 0.15, 0.08]);
    for (const s of [1, -1]) { B.add(ell(0.018, 0.075, 0.03, s * 0.025, 0.28, 0.1, -0.35, 8), (x, y) => y > 0.32 ? hex(0x4a3a2c) : brown, 7, [0, 0.15, 0.08]); B.add(ell(0.012, 0.012, 0.01, s * 0.045, 0.2, 0.17, 0, 6), hex(0x080808), 7, [0, 0.15, 0.08]); }
    for (const [p, sx, sz] of [[3, 1, 1], [4, -1, 1]]) B.add(limb([sx * 0.04, 0.08, sz * 0.08], [sx * 0.04, 0.0, sz * 0.1], 0.016, 0.012, 5), light, p, [sx * 0.04, 0.08, 0.08]);
    for (const [p, sx] of [[5, 1], [6, -1]]) B.add(ell(0.035, 0.05, 0.09, sx * 0.065, 0.05, -0.08, 0.3, 8), brown, p, [sx * 0.065, 0.09, -0.06]);
    B.add(ell(0.035, 0.035, 0.035, 0, 0.13, -0.17, 0, 8), white, 8, [0, 0.13, -0.15]);
    return B.build();
  }
  function squirrel() {
    const B = new Builder(), grey = hex(0x6d6a66), light = hex(0xd6d1c8), H = 0.07;
    B.add(ell(0.05, 0.05, 0.1, 0, 0.09, 0, -0.35, 10), (x, y) => y < 0.07 ? light : grey);
    B.add(ell(0.04, 0.04, 0.05, 0, 0.15, 0.08, 0, 10), grey, 7, [0, 0.12, 0.05]);
    for (const s of [1, -1]) { B.add(ell(0.01, 0.02, 0.006, s * 0.022, 0.19, 0.07, 0, 6), grey, 7, [0, 0.12, 0.05]); B.add(ell(0.008, 0.008, 0.008, s * 0.03, 0.16, 0.11, 0, 5), hex(0x050505), 7, [0, 0.12, 0.05]); }
    for (const [p, sx, sz] of [[3, 1, 1], [4, -1, 1], [5, 1, -1], [6, -1, -1]]) B.add(limb([sx * 0.03, 0.07, sz * 0.05], [sx * 0.03, 0, sz * 0.06], 0.012, 0.008, 5), grey, p, [sx * 0.03, 0.07, sz * 0.05]);
    // big bushy tail curling up over the back
    B.add(ell(0.04, 0.12, 0.05, 0, 0.17, -0.12, 0.35, 10), (x, y) => mix(grey, light, sm(0.2, 0.3, y) * 0.5), 8, [0, 0.08, -0.08]);
    B.add(ell(0.035, 0.06, 0.05, 0, 0.27, -0.06, -0.6, 8), grey, 8, [0, 0.08, -0.08]);
    return B.build();
  }

  // ---------------- material: bones swung in the vertex shader ----------------
  // aAnim = (phase, rate, amplitude, head-down angle); aAnim2 = (wing dihedral, mode) where mode 1 = bounding gait, 2 = wings folded (bird on the ground)
  function material(rough, bird, shoulder) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough || 0.85, metalness: 0, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = U.uTime;
      sh.vertexShader = `uniform float uTime; attribute float aPart; attribute vec3 aPivot; attribute vec4 aAnim; attribute vec2 aAnim2;
        #define SHOULDER ${(shoulder || 0).toFixed(4)}
        mat3 rX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
        mat3 rY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
        mat3 rZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
        mat3 wingR(float sx, float t) { if (aAnim2.y > 1.5) return rY(sx * 1.5) * rZ(-sx * 0.12); return rZ(sx * (sin(t) * aAnim.z + aAnim2.x)); }
        mat3 boneR(out vec3 piv) {
          float t = uTime * aAnim.y + aAnim.x, amp = aAnim.z; piv = aPivot; mat3 R = mat3(1.0);
          if (aPart > 0.5 && aPart < 2.5) R = wingR(aPart < 1.5 ? 1.0 : -1.0, t);
          else if (aPart > 8.5 && aPart < 10.5) { float sx = aPart < 9.5 ? 1.0 : -1.0; R = wingR(sx, t) * (aAnim2.y > 1.5 ? rY(sx * 2.95) : rZ(sx * (sin(t - 0.6) * amp * 0.55))); }
          else if (aPart > 2.5 && aPart < 6.5) {
            ${bird ? 'if (aAnim2.y < 1.5) R = rX(1.3); else R = rX(sin(t + (aPart < 3.5 ? 0.0 : 3.14159)) * amp);'
                   : 'float off = (aPart < 3.5 || aPart > 5.5) ? 0.0 : 3.14159; if (aAnim2.y > 0.5) off = aPart < 4.5 ? 0.0 : 3.14159; R = rX(sin(t + off) * amp);'}
          }
          else if (aPart > 6.5 && aPart < 7.5) R = rX(aAnim.w);
          else if (aPart > 7.5 && aPart < 8.5) R = rY(sin(uTime * 2.3 + aAnim.x) * ${bird ? '0.05' : '0.22'});
          return R;
        }
        ` + sh.vertexShader
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vec3 bPiv; mat3 bR = boneR(bPiv); objectNormal = bR * objectNormal;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          if (aPart > 8.5 && aPart < 10.5) {
            // wing tip: hinge at its own root (lagging fold in flight, tucked under when folded), then ride the inner wing about the shoulder
            float sx = aPart < 9.5 ? 1.0 : -1.0, t = uTime * aAnim.y + aAnim.x;
            mat3 tipR = aAnim2.y > 1.5 ? rY(sx * 2.95) : rZ(sx * (sin(t - 0.6) * aAnim.z * 0.55));
            vec3 p = tipR * (transformed - aPivot) + aPivot, sh = vec3(sx * SHOULDER, aPivot.y, aPivot.z);
            transformed = wingR(sx, t) * (p - sh) + sh;
          } else transformed = bR * (transformed - bPiv) + bPiv;`);
    };
    m.customProgramCacheKey = () => 'wildlife' + (bird ? 'b' : 'q') + (shoulder || 0);
    return m;
  }

  // ---------------- species table ----------------
  const SPEC = {
    gull: { geo: gull, max: 26, fly: true, size: [0.9, 1.15], rough: 0.7, shoulder: 0.07 },
    crow: { geo: crow, max: 14, fly: true, size: [0.9, 1.1], rough: 0.45, shoulder: 0.05 },
    pigeon: { geo: pigeon, max: 48, fly: true, ground: true, size: [0.9, 1.1], rough: 0.6, shoulder: 0.045 },
    goose: { geo: goose, max: 14, fly: true, size: [0.95, 1.05], shoulder: 0.12 },
    eagle: { geo: eagle, max: 3, fly: true, size: [1, 1.15], shoulder: 0.13 },
    mallard: { geo: mallard, max: 14, swim: true, size: [0.9, 1.1], rough: 0.55, shoulder: 0.08 },
    deer: { geo: () => deer(false), max: 12, size: [0.9, 1.05] },
    buck: { geo: () => deer(true), max: 4, size: [1.05, 1.15] },
    fox: { geo: fox, max: 3, size: [0.95, 1.05] },
    raccoon: { geo: raccoon, max: 8, size: [0.9, 1.1] },
    rabbit: { geo: rabbit, max: 10, size: [0.85, 1.1] },
    squirrel: { geo: squirrel, max: 10, size: [0.9, 1.1] }
  };
  const animals = []; WL.animals = animals;
  WL.build = function (scene) {
    for (const k in SPEC) {
      const sp = SPEC[k], geo = sp.geo(), im = new THREE.InstancedMesh(geo, material(sp.rough, sp.shoulder !== undefined, sp.shoulder), sp.max);
      const anim = new THREE.InstancedBufferAttribute(new Float32Array(sp.max * 4), 4), anim2 = new THREE.InstancedBufferAttribute(new Float32Array(sp.max * 2), 2);
      anim.setUsage(THREE.DynamicDrawUsage); anim2.setUsage(THREE.DynamicDrawUsage); im.geometry.setAttribute('aAnim', anim); im.geometry.setAttribute('aAnim2', anim2);
      im.count = 0; im.frustumCulled = false; im.castShadow = !sp.fly && !sp.swim; im.receiveShadow = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im);
      WL.species[k] = { k, sp, im, anim, anim2, n: 0 };
    }
  };

  // ---------------- behaviour ----------------
  const rnd = Math.random, TAU = Math.PI * 2, wrap = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
  const ground = (x, z) => W.groundAt ? W.groundAt(x, z) : W.Terrain.height(x, z);
  const insideSolid = (x, z) => { if (!W.solidIx) return false; for (const s of W.solidIx.at(x, z)) { if (s.dead) continue; const b = s._p, dx = x - s.x, dz = z - s.z, lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c; if (lx > b[0] - 0.5 && lx < b[1] + 0.5 && lz > b[2] - 0.5 && lz < b[3] + 0.5) return true; } return false; };
  // where animals may NOT appear: roads / highway / ramps, inside or on top of buildings, the stadium, decks above the
  // ground, steep cliffs; big wild animals stay out of the city entirely
  const WILD = { deer: 1, buck: 1, fox: 1, rabbit: 1, bear: 1, moose: 1, elk: 1, wolf: 1, coyote: 1 };
  function okSpot(kind, x, z, o) {
    const st = o && o.st; if (st === 'fly' || st === 'soar') return true;
    const t = W.Terrain.height(x, z);
    if (st === 'swim') return t < -0.6;
    if (t < -0.3) return false;
    const urban = kind === 'pigeon' || kind === 'crow' || kind === 'squirrel' || kind === 'raccoon';
    if (!urban && W.roadAt && W.roadAt(x, z)) return false;
    if (W.Net) { for (const h of W.Net.hitsAt(x, z)) if (h.pad || (h.road && Math.abs(h.lat) < h.road.road + 0.3)) return false; }   // never in a traffic lane / junction
    if (insideSolid(x, z)) return false;
    if (Math.abs(ground(x, z) - t) > 1.5) return false;                       // on a deck, roof or bridge
    const S2 = W.Places && W.Places.stadium; if (S2 && Math.hypot(x - S2.x, z - S2.z) < S2.R + 25) return false;
    let slope = 0; for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) slope = Math.max(slope, Math.abs(W.Terrain.height(x + dx, z + dz) - t)); if (slope > 1.6) return false;
    if (WILD[kind] && W.cityWeight(x, z, 200) > 0.25) return false;
    return true;
  }
  function spawn(kind, x, z, o) {
    const S = WL.species[kind]; if (!S || S.n >= S.sp.max) return null;
    if (!okSpot(kind, x, z, o)) return null;
    const a = Object.assign({ kind, x, z, y: ground(x, z), hd: rnd() * TAU, v: 0, st: 'idle', t: 0, ph: rnd() * 100, size: W.lerp(S.sp.size[0], S.sp.size[1], rnd()), alt: 0, bank: 0, pitch: 0, hop: 0, life: 0 }, o || {});
    animals.push(a); S.n++; return a;
  }
  function kill(i) { const a = animals[i]; WL.species[a.kind].n--; animals.splice(i, 1); }
  // where are we? decides who lives here
  function habitat(x, z) {
    const h = W.Terrain.height(x, z), city = W.cityWeight(x, z, 200), coast = W.coastDist(x, z), b = W.biomeAt(x, z);
    return { h, city, coast, b, water: h < -0.6, night: (W.Sky && W.Sky.cur && W.Sky.cur.stars || 0) > 0.5, park: W.lawnAt && W.lawnAt(x, z) };
  }
  function trySpawn(cx, cz) {
    // pick a random spot in a ring around the player, spawn what fits there
    const ang = rnd() * TAU, r = 45 + rnd() * 150, x = cx + Math.cos(ang) * r, z = cz + Math.sin(ang) * r, H = habitat(x, z), night = H.night, rain = (W.Weather && W.Weather.rain) || 0;
    if (Math.abs(x) > W.HALF - 50 || Math.abs(z) > W.HALF - 50) return;
    const flyHere = (kind, n, alt, o) => { const g = Math.max(ground(x, z), 0); const lead = spawn(kind, x, z, Object.assign({ st: 'fly', alt: g + alt, y: g + alt, v: 9 + rnd() * 4, flock: null }, o || {})); if (!lead) return; lead.flock = lead; for (let i = 1; i < n; i++) spawn(kind, x + (rnd() - 0.5) * 12, z + (rnd() - 0.5) * 12, { st: 'fly', alt: lead.alt + (rnd() - 0.5) * 6, y: lead.alt, v: lead.v, flock: lead, slot: i, hd: lead.hd }); };
    if (H.water) {
      if (H.coast > -160 && !night && rnd() < 0.5) flyHere('gull', 1 + Math.floor(rnd() * 3), 14 + rnd() * 20);
      else if (H.coast > -60 && H.coast < -6 && rnd() < 0.5) { const n = 2 + Math.floor(rnd() * 4); for (let i = 0; i < n; i++) spawn('mallard', x + (rnd() - 0.5) * 8, z + (rnd() - 0.5) * 8, { st: 'swim', y: 0.02 }); }
      return;
    }
    if (H.h < 0.5) return;
    if (H.city > 0.5) {
      if (insideSolid(x, z)) return;
      const k = rnd();
      if (night) { if (k < 0.55) spawn('raccoon', x, z, { st: 'walk' }); else if (k < 0.7 && H.coast < 300) flyHere('gull', 1, 25 + rnd() * 30); return; }
      if (k < 0.42) { const n = 4 + Math.floor(rnd() * 8); for (let i = 0; i < n; i++) { const px = x + (rnd() - 0.5) * 6, pz = z + (rnd() - 0.5) * 6; if (!insideSolid(px, pz)) spawn('pigeon', px, pz, { st: 'peck', y: ground(px, pz) }); } }
      else if (k < 0.62) flyHere('gull', 1 + Math.floor(rnd() * 3), 22 + rnd() * 40);
      else if (k < 0.76) flyHere('crow', 1 + Math.floor(rnd() * 2), 14 + rnd() * 18);
      else if (k < 0.82) { const n = 1 + Math.floor(rnd() * 3); for (let i = 0; i < n; i++) spawn('crow', x + (rnd() - 0.5) * 5, z + (rnd() - 0.5) * 5, { st: 'peck' }); }
      else if (H.park || k < 0.9) spawn('squirrel', x, z, { st: 'walk' });
      return;
    }
    // the wild
    const k = rnd(), open = W.Veg && W.Veg.density ? W.Veg.density(x, z) : 0.5;
    if (night) { if (k < 0.3) spawn('fox', x, z, { st: 'walk' }); else if (k < 0.55) { const n = 2 + Math.floor(rnd() * 4); for (let i = 0; i < n; i++) spawn(i === 0 && rnd() < 0.5 ? 'buck' : 'deer', x + (rnd() - 0.5) * 14, z + (rnd() - 0.5) * 14, { st: 'graze' }); } else if (k < 0.75) spawn('raccoon', x, z, { st: 'walk' }); return; }
    if (k < 0.3) { const n = 2 + Math.floor(rnd() * 5); for (let i = 0; i < n; i++) spawn(i === 0 && rnd() < 0.6 ? 'buck' : 'deer', x + (rnd() - 0.5) * 16, z + (rnd() - 0.5) * 16, { st: rnd() < 0.7 ? 'graze' : 'walk' }); }
    else if (k < 0.45) for (let i = 0; i < 1 + Math.floor(rnd() * 3); i++) spawn('rabbit', x + (rnd() - 0.5) * 10, z + (rnd() - 0.5) * 10, { st: 'idle' });
    else if (k < 0.52) spawn('fox', x, z, { st: 'walk' });
    else if (k < 0.66 && rain < 0.5) { const n = 7 + Math.floor(rnd() * 6), lead = spawn('goose', x, z, { st: 'fly', y: H.h + 90, alt: H.h + 70 + rnd() * 50, v: 15, flock: null, vee: true }); if (lead) { lead.flock = lead; for (let i = 1; i < n; i++) spawn('goose', x, z, { st: 'fly', alt: lead.alt, y: lead.alt, v: 15, flock: lead, slot: i, hd: lead.hd, vee: true }); } }
    else if (k < 0.74 && H.h > 60) spawn('eagle', x, z, { st: 'soar', alt: H.h + 60 + rnd() * 80, y: H.h + 80, v: 11, cx: x, cz: z, rad: 40 + rnd() * 60 });
    else if (k < 0.88) flyHere('crow', 1 + Math.floor(rnd() * 3), 12 + rnd() * 16);
    else if (H.coast < 260) flyHere('gull', 1 + Math.floor(rnd() * 2), 18 + rnd() * 20);
  }

  // per-frame
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), Sc = new THREE.Vector3();
  let spawnT = 0;
  function threat(a, P) {
    // how close is the player (or a fast car)? -> flee from it
    const car = W.Car && W.Car.active, px = car ? car.x : P.x, pz = car ? car.z : P.z, d = Math.hypot(a.x - px, a.z - pz), fast = car ? Math.abs(car.vx) : Math.hypot(W.Player.vel.x, W.Player.vel.z);
    return { d, px, pz, fast };
  }
  function turnToward(a, ang, rate, dt) { a.hd += W.clamp(wrap(ang - a.hd), -rate * dt, rate * dt); }
  function moveGround(a, dt, avoidWater) {
    const nx = a.x + Math.sin(a.hd) * a.v * dt, nz = a.z + Math.cos(a.hd) * a.v * dt, h = W.Terrain.height(nx, nz);
    if (avoidWater && h < 0.4) { a.hd += Math.PI * (0.6 + rnd() * 0.4); return; }
    const p = { x: nx, z: nz }; if (W.pushOut) { W.pushOut(p, 0.3); if (Math.hypot(p.x - nx, p.z - nz) > 0.01) a.hd += (rnd() - 0.5) * 2; }
    // steep slopes: go around
    const g0 = ground(a.x, a.z), g1 = ground(p.x, p.z); if (g1 - g0 > 0.6) { a.hd += Math.PI * 0.5; return; }
    a.x = p.x; a.z = p.z; a.y = W.damp(a.y, g1, 18, dt);
  }
  function update(a, dt, P, T) {
    a.t += dt; if (a.dead) { a.deadT = (a.deadT || 0) + dt; return; } const th = threat(a, P), sp = WL.species[a.kind].sp;
    switch (a.kind) {
      case 'gull': case 'crow': case 'pigeon': case 'goose': case 'eagle': {
        if (a.st === 'peck' || a.st === 'walk') {
          // ground birds: waddle, peck, take off when you get close
          if (th.d < (th.fast > 8 ? 22 : 7)) { a.st = 'takeoff'; a.t = 0; a.hd = Math.atan2(a.x - th.px, a.z - th.pz) + (rnd() - 0.5) * 1.2; a.v = 4; a.alt = a.y + 14 + rnd() * 18; break; }
          if (a.t > (a.st === 'peck' ? 2 + rnd() * 6 : 1 + rnd() * 2)) { a.st = a.st === 'peck' ? 'walk' : 'peck'; a.t = 0; a.hd += (rnd() - 0.5) * 2; }
          a.v = a.st === 'walk' ? 0.45 : 0; moveGround(a, dt, true); a.pitch = 0; a.bank = 0;
        } else if (a.st === 'takeoff') { a.v = Math.min(12, a.v + 10 * dt); a.y += (4 + a.t * 3) * dt; a.x += Math.sin(a.hd) * a.v * dt; a.z += Math.cos(a.hd) * a.v * dt; a.pitch = -0.35; if (a.y > a.alt || a.t > 6) { a.st = 'fly'; a.t = 0; a.landAt = rnd() < 0.6 ? 6 + rnd() * 10 : 0; } }
        else if (a.st === 'land') { a.v = Math.max(1.5, a.v - 4 * dt); const g = ground(a.x, a.z); a.y -= Math.max(1.5, (a.y - g) * 0.8) * dt; a.x += Math.sin(a.hd) * a.v * dt; a.z += Math.cos(a.hd) * a.v * dt; a.pitch = 0.25; if (a.y <= g + 0.02) { a.y = g; a.st = 'peck'; a.t = 0; a.v = 0; } }
        else if (a.st === 'soar') {
          // eagle: big lazy thermal circles, slowly drifting
          a.cx += Math.sin(a.ph) * 0.8 * dt; const ang = Math.atan2(a.z - a.cz, a.x - a.cx) + 0.18 * dt * 11 / a.rad * 6;
          const tx = a.cx + Math.cos(ang) * a.rad, tz = a.cz + Math.sin(ang) * a.rad; turnToward(a, Math.atan2(tx - a.x, tz - a.z), 0.6, dt); a.bank = W.damp(a.bank, -0.35, 1, dt);
          a.x += Math.sin(a.hd) * a.v * dt; a.z += Math.cos(a.hd) * a.v * dt; a.y = W.damp(a.y, a.alt + Math.sin(a.t * 0.2) * 8, 0.3, dt);
        } else {
          // flying: flock members keep their slot round the leader (geese hold a V)
          const L = a.flock && a.flock !== a && animals.includes(a.flock) ? a.flock : null;
          if (L) {
            let ox, oz; if (a.vee) { const side = a.slot % 2 ? 1 : -1, rank = Math.ceil(a.slot / 2); ox = side * rank * 2.2; oz = -rank * 2.6; } else { ox = Math.sin(a.slot * 2.3 + a.t * 0.3) * 6; oz = Math.cos(a.slot * 1.7 + a.t * 0.27) * 6 - 3; }
            const c = Math.cos(L.hd), s = Math.sin(L.hd), tx = L.x + ox * c + oz * s, tz = L.z - ox * s + oz * c, d = Math.hypot(tx - a.x, tz - a.z);
            turnToward(a, Math.atan2(tx - a.x, tz - a.z), 2.5, dt); a.v = W.clamp(L.v + (d - 2) * 0.6, L.v * 0.7, L.v * 1.5); a.y = W.damp(a.y, L.y + (a.vee ? 0 : Math.sin(a.slot + a.t) * 2), 1.5, dt);
          } else {
            // leader wanders: smooth heading drift, keep a safe height over ground and towers, avoid map edges
            a.wander = (a.wander || 0) + (rnd() - 0.5) * dt * 1.2; a.wander = W.clamp(a.wander, -0.6, 0.6); a.hd += a.wander * dt;
            if (Math.abs(a.x) > W.HALF - 300 || Math.abs(a.z) > W.HALF - 300 || Math.hypot(a.x - P.x, a.z - P.z) > 320) turnToward(a, Math.atan2(P.x - a.x, P.z - a.z), 0.6, dt);
            const g = Math.max(ground(a.x + Math.sin(a.hd) * 30, a.z + Math.cos(a.hd) * 30), 0), want = Math.max(a.alt, g + 12); a.y = W.damp(a.y, want + Math.sin(a.t * 0.4 + a.ph) * 3, 0.6, dt);
            if (a.landAt && a.t > a.landAt && a.kind !== 'goose' && a.kind !== 'eagle') { const g2 = ground(a.x, a.z); if (g2 > 0.5 && !insideSolid(a.x, a.z) && W.cityWeight(a.x, a.z, 100) > 0.3 === (a.kind === 'pigeon' || a.kind === 'gull')) { a.st = 'land'; a.t = 0; } else a.landAt += 3; }
          }
          a.x += Math.sin(a.hd) * a.v * dt; a.z += Math.cos(a.hd) * a.v * dt; a.bank = W.damp(a.bank, W.clamp(-(a.wander || 0) * 1.2, -0.5, 0.5), 2, dt); a.pitch = W.damp(a.pitch, 0, 2, dt);
        }
        // wing animation: flap rate/amplitude by species and state, gulls/eagles glide between bursts
        const flap = { gull: [9, 0.75], crow: [11, 0.8], pigeon: [15, 0.9], goose: [7, 0.55], eagle: [4, 0.4] }[a.kind];
        const air = a.st === 'fly' || a.st === 'takeoff' || a.st === 'land' || a.st === 'soar';
        let rate = flap[0], amp = flap[1], dihedral = 0.12, mode = 0;
        if (!air) { const walk = a.st === 'walk'; rate = walk ? 10 : 0; amp = walk ? 0.45 : 0; mode = 2; }          // wings folded along the body, legs walk
        else if (a.st === 'soar' || (a.kind === 'gull' && Math.sin(a.t * 0.35 + a.ph) > -0.2 && a.st === 'fly')) { amp = 0.04; rate = 1.5; dihedral = a.kind === 'eagle' ? 0.12 : 0.05; }
        else if (a.st === 'takeoff') { rate *= 1.3; amp *= 1.15; }
        else if (a.st === 'land') { amp *= 0.7; dihedral = 0.35; }
        a.anim = [a.ph, rate, amp, !air && a.st === 'peck' ? Math.max(0, Math.sin(T * 3 + a.ph)) ** 6 * 1.0 : 0]; a.anim2 = [dihedral, mode];
        break;
      }
      case 'mallard': {
        if (a.st === 'swim') { a.v = 0.35 + Math.sin(a.t * 0.3 + a.ph) * 0.2; a.hd += Math.sin(a.t * 0.2 + a.ph) * 0.15 * dt; const nx = a.x + Math.sin(a.hd) * a.v * dt, nz = a.z + Math.cos(a.hd) * a.v * dt; if (W.Terrain.height(nx, nz) > -0.4) a.hd += Math.PI * 0.7; else { a.x = nx; a.z = nz; }
          a.y = 0.04 + Math.sin(T * 1.3 + a.ph) * 0.02; if (th.d < 9) { a.st = 'fly'; a.alt = 12 + rnd() * 8; a.hd = Math.atan2(a.x - th.px, a.z - th.pz); a.v = 9; a.t = 0; } a.anim = [a.ph, 0, 0, Math.max(0, Math.sin(T * 0.6 + a.ph)) ** 12 * 1.4]; a.anim2 = [0, 2]; }
        else { a.y = W.damp(a.y, a.alt, 1, dt); a.x += Math.sin(a.hd) * a.v * dt; a.z += Math.cos(a.hd) * a.v * dt; a.anim = [a.ph, 16, 0.85, 0]; a.anim2 = [0.1, 0]; }
        break;
      }
      default: {
        // four-legged: graze / walk / idle / flee with a gait that matches the speed
        const shy = { deer: 28, buck: 32, fox: 22, raccoon: 7, rabbit: 12, squirrel: 6 }[a.kind] * (th.fast > 6 ? 1.6 : 1);
        if (th.d < shy && a.st !== 'flee') { a.st = 'flee'; a.t = 0; a.fleeT = 5 + rnd() * 5; }
        if (a.st === 'flee') { turnToward(a, Math.atan2(a.x - th.px, a.z - th.pz) + Math.sin(a.t * 1.3 + a.ph) * 0.4, 3, dt); a.v = W.damp(a.v, { deer: 11, buck: 12, fox: 9, raccoon: 3.2, rabbit: 8, squirrel: 5 }[a.kind], 3, dt); if (a.t > a.fleeT && th.d > shy * 1.5) { a.st = 'walk'; a.t = 0; } }
        else {
          if (a.t > (a.st === 'graze' ? 6 + rnd() * 10 : 2 + rnd() * 5)) { const r = rnd(); a.st = r < 0.45 ? 'graze' : r < 0.85 ? 'walk' : 'idle'; a.t = 0; a.hd += (rnd() - 0.5) * 1.6; if (a.kind === 'raccoon' || a.kind === 'squirrel' || a.kind === 'rabbit') { if (a.st === 'graze') a.st = 'idle'; } }
          a.v = W.damp(a.v, a.st === 'walk' ? { deer: 1.1, buck: 1.1, fox: 1.4, raccoon: 0.9, rabbit: 0.6, squirrel: 1.2 }[a.kind] : 0, 3, dt);
          // the herd drifts together
          if ((a.kind === 'deer' || a.kind === 'buck') && a.st === 'walk') { let cx = 0, cz = 0, n = 0; for (const b of animals) if ((b.kind === 'deer' || b.kind === 'buck') && b !== a && Math.abs(b.x - a.x) < 30 && Math.abs(b.z - a.z) < 30) { cx += b.x; cz += b.z; n++; } if (n) turnToward(a, Math.atan2(cx / n - a.x, cz / n - a.z), 0.3, dt); }
        }
        moveGround(a, dt, true);
        const v = a.v, hop = a.kind === 'rabbit' || a.kind === 'squirrel';
        // gaits: walk -> trot -> bound/gallop (deer pronk with all four legs together)
        let rate = v < 0.05 ? 0 : (hop ? 9 + v * 2 : 2.2 + v * 1.25), amp = v < 0.05 ? 0 : W.clamp(0.25 + v * 0.06, 0.25, 0.75), bound = (a.kind === 'deer' || a.kind === 'buck') && v > 6 || hop && v > 0.3;
        a.hop = bound ? Math.abs(Math.sin(T * rate * 0.5 + a.ph)) * (hop ? 0.12 : 0.45) * W.clamp(v / 6, 0, 1) : 0;
        a.pitch = bound ? Math.cos(T * rate * 0.5 + a.ph) * (hop ? 0.25 : 0.12) : 0;
        const headDown = a.st === 'graze' ? 1.15 + Math.sin(T * 0.7 + a.ph) * 0.08 : a.st === 'idle' ? -0.1 + Math.sin(T * 0.3 + a.ph) * 0.15 : a.st === 'flee' ? -0.15 : 0.05;
        a.anim = [a.ph, bound ? rate * 0.5 : rate, amp, headDown]; a.anim2 = [0, bound ? 1 : 0];
        a.bank = 0;
      }
    }
  }
  WL.update = function (dt, focus) {
    if (!WL.species.gull) return; U.uTime.value = performance.now() / 1000;
    const T = U.uTime.value, P = W.state === 'play' || W.state === 'map' || W.state === 'menu' ? W.Player.pos : focus;
    if (!P) return;
    // populations: keep the area around you alive (more when it's quiet), drop what's far away
    if ((spawnT -= dt) < 0 && !WL.noSpawn) { spawnT = 0.35; if (animals.length < 45) for (let i = 0; i < 2; i++) trySpawn(P.x, P.z); }
    for (let i = animals.length - 1; i >= 0; i--) { const a = animals[i]; if (WL.noSpawn) break; if (a.deadT > 40) { kill(i); continue; } if (Math.hypot(a.x - P.x, a.z - P.z) > (WL.species[a.kind].sp.fly ? 420 : 260) || (a.kind === 'raccoon' && !(W.Sky.cur.stars > 0.3) && Math.hypot(a.x - P.x, a.z - P.z) > 60)) kill(i); }
    for (const k in WL.species) WL.species[k].im.count = 0;
    for (const a of animals) {
      update(a, Math.min(dt, 0.05), P, T); const S = WL.species[a.kind], i = S.im.count++;
      E.set(a.pitch || 0, a.hd, a.bank || 0, 'YXZ'); Q.setFromEuler(E); V.set(a.x, a.y + (a.hop || 0), a.z); Sc.setScalar(a.size); M4.compose(V, Q, Sc); S.im.setMatrixAt(i, M4);
      const an = a.anim || [a.ph, 0, 0, 0], a2 = a.anim2 || [0, 0]; S.anim.setXYZW(i, an[0], an[1], an[2], an[3]); S.anim2.setXY(i, a2[0], a2[1]);
    }
    for (const k in WL.species) { const S = WL.species[k]; S.im.instanceMatrix.needsUpdate = true; S.anim.needsUpdate = true; S.anim2.needsUpdate = true; S.im.visible = S.im.count > 0; }
  };
  // tests / screenshots: put a few of something right here
  WL.place = function (kind, x, z, o) { return spawn(kind, x, z, o); };
  WL.clear = function () { for (let i = animals.length - 1; i >= 0; i--) kill(i); };
})();
