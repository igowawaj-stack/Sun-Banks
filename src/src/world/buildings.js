// =====================================================================
// Buildings: procedural facade textures (curtain wall, balconies,
// punched windows, concrete), PBR glass with sky reflections, windows
// that light up at night, and a catalogue of detailed designs.
// The Showroom: one straight street in Tanop City with every design in a
// numbered line, so the owner can pick which ones go into the cities.
// =====================================================================
(function () {
  const W = window.W, BL = (W.Buildings = { occ: { value: 0.5 }, list: [], blinkers: [], emissive: [], envMats: [] });
  const FLOOR = 3.6, BAY = 1.6, TF = 16, TB = 16; // texture covers 16 floors x 16 bays

  // ---------------- facade textures ----------------
  function facade(o) {
    const S = 1024, mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
    const cA = mk(), cE = mk(), cR = mk(), a = cA.getContext('2d'), e = cE.getContext('2d'), r = cR.getContext('2d'), rnd = W.rng(o.seed || 1);
    const fh = S / TF, bw = S / TB, rgb = (c, k) => `rgb(${Math.round(c[0] * (k || 1))},${Math.round(c[1] * (k || 1))},${Math.round(c[2] * (k || 1))})`;
    a.fillStyle = rgb(o.frame); a.fillRect(0, 0, S, S); e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
    r.fillStyle = 'rgb(255,200,25)'; r.fillRect(0, 0, S, S); // G = roughness (frame ~0.78), B = metalness (~0.1)
    const win = o.win || [0.08, 0.08, 0.92, 0.72]; // window rect inside a bay (x0,y0,x1,y1 as fractions)
    for (let f = 0; f < TF; f++) {
      const litFloor = rnd() < 0.85, office = o.office;
      for (let b = 0; b < TB; b++) {
        const x0 = b * bw + win[0] * bw, x1 = b * bw + win[2] * bw, y0 = f * fh + win[1] * fh, y1 = f * fh + win[3] * fh;
        // glass with sky gradient + per-pane variation
        const g = a.createLinearGradient(0, y0, 0, y1), v = 0.85 + rnd() * 0.3;
        g.addColorStop(0, rgb(o.glass, v * 1.25)); g.addColorStop(1, rgb(o.glass, v * 0.75)); a.fillStyle = g; a.fillRect(x0, y0, x1 - x0, y1 - y0);
        if (rnd() < 0.18) { a.fillStyle = `rgba(230,225,210,${0.15 + rnd() * 0.25})`; a.fillRect(x0, y0, x1 - x0, (y1 - y0) * (0.2 + rnd() * 0.7)); } // blinds
        // night lights: every window has its own switch-on threshold (stored in the R channel), so lights come and go with the hour
        const thr = office ? (litFloor ? rnd() * 0.25 + f / TF * 0.05 + (rnd() < 0.3 ? rnd() * 0.6 : 0) : 0.6 + rnd() * 0.4) : rnd();
        { const t = rnd(), col = t < 0.55 ? [255, 190, 120] : t < 0.8 ? [255, 228, 190] : t < 0.93 ? [200, 220, 255] : [120, 150, 255], k = 0.5 + rnd() * 0.5;
          const eg = e.createLinearGradient(0, y0, 0, y1); eg.addColorStop(0, rgb(col, k)); eg.addColorStop(0.35, rgb(col, k * 0.85)); eg.addColorStop(1, rgb(col, k * 0.6)); e.fillStyle = eg; e.fillRect(x0, y0, x1 - x0, y1 - y0);
          if (rnd() < 0.45) { e.fillStyle = 'rgba(0,0,0,0.6)'; e.fillRect(x0 + (x1 - x0) * rnd() * 0.6, y0 + (y1 - y0) * (0.3 + rnd() * 0.2), (x1 - x0) * (0.15 + rnd() * 0.2), (y1 - y0) * 0.7); }   // furniture / people
          if (rnd() < 0.25) { e.fillStyle = 'rgba(0,0,0,0.75)'; e.fillRect(x0, y0, x1 - x0, (y1 - y0) * (0.25 + rnd() * 0.5)); }                                                 // half-closed blinds
          e.fillStyle = 'rgba(255,255,255,0.18)'; e.fillRect(x0, y0, x1 - x0, 2); }                                                                                                       // ceiling light line
        r.fillStyle = `rgb(${Math.round(thr * 255)},18,230)`; r.fillRect(x0, y0, x1 - x0, y1 - y0);
        // mullion
        if (o.mullion) { a.fillStyle = rgb(o.frame, 0.8); a.fillRect((x0 + x1) / 2 - 1, y0, 2, y1 - y0); }
      }
      // slab edge / spandrel line
      if (o.slab) { a.fillStyle = rgb(o.slab); a.fillRect(0, f * fh + fh * 0.9, S, fh * 0.1); r.fillStyle = 'rgb(255,170,20)'; r.fillRect(0, f * fh + fh * 0.9, S, fh * 0.1); }
    }
    // grime streaks for concrete styles
    if (o.grime) for (let i = 0; i < 300; i++) { a.fillStyle = `rgba(0,0,0,${rnd() * 0.06})`; a.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 6, 20 + rnd() * 120); }
    const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.encoding = THREE.sRGBEncoding; return t; };
    return { map: tex(cA, true), emissiveMap: tex(cE, true), rm: tex(cR, false) };
  }
  const STYLES = {
    blue: { glass: [70, 110, 150], frame: [60, 66, 74], mullion: true, office: true, seed: 3 },
    teal: { glass: [60, 130, 130], frame: [52, 58, 62], mullion: true, office: true, seed: 5 },
    bronze: { glass: [120, 95, 70], frame: [40, 34, 30], mullion: true, office: true, seed: 7 },
    silver: { glass: [140, 150, 160], frame: [170, 174, 180], mullion: true, office: true, seed: 9 },
    green: { glass: [80, 140, 120], frame: [220, 222, 218], slab: [235, 235, 230], win: [0.03, 0.05, 0.97, 0.86], seed: 11 },   // Vancouver condo
    dark: { glass: [62, 74, 92], frame: [44, 48, 56], mullion: true, office: true, seed: 13 },
    concrete: { glass: [60, 70, 80], frame: [150, 146, 138], win: [0.18, 0.22, 0.82, 0.7], grime: true, seed: 15 },
    brick: { glass: [55, 62, 70], frame: [128, 64, 48], win: [0.22, 0.2, 0.78, 0.72], grime: true, seed: 17 },
    white: { glass: [90, 120, 140], frame: [236, 234, 228], win: [0.12, 0.12, 0.88, 0.74], slab: [245, 244, 240], seed: 19 },
    stone: { glass: [48, 56, 62], frame: [128, 124, 114], win: [0.26, 0.22, 0.74, 0.66], grime: true, seed: 23 },
    granite: { glass: [44, 50, 58], frame: [96, 98, 100], win: [0.24, 0.2, 0.76, 0.7], grime: true, seed: 29 }
  };

  // ---- Ultra: interior mapping. Each window looks into a real 3D room (walls, floor, ceiling, furniture, curtains, a ceiling light)
  //      ray-cast in the fragment shader, so you see depth and parallax as you move instead of a flat lit sticker.
  BL.intr = { value: 0 };
  const INTERIOR = `
if (uInt > 0.5) {
  vec3 wp = vWP; vec3 dp1 = dFdx(wp), dp2 = dFdy(wp); vec2 du1 = dFdx(vUv), du2 = dFdy(vUv);
  vec3 Ng = normalize(cross(dp1, dp2)); vec3 toC = cameraPosition - wp; if (dot(Ng, toC) < 0.0) Ng = -Ng;
  float glassM = 1.0 - smoothstep(0.25, 0.45, texture2D(roughnessMap, vUv).g);
  if (abs(Ng.y) < 0.35 && glassM > 0.01) {
    vec3 q2 = cross(dp2, Ng), q1 = cross(Ng, dp1); vec3 Tt = q2 * du1.x + q1 * du2.x, Bt = q2 * du1.y + q1 * du2.y; float sT = length(Tt), sB = length(Bt);
    if (sT > 1e-9 && sB > 1e-9) { Tt /= sT; Bt /= sB; if (Bt.y < 0.0) Bt = -Bt;
      vec3 V = normalize(-toC); vec3 d = vec3(dot(V, Tt), dot(V, Bt), dot(V, Ng)); d.z = min(d.z, -0.02);
      float px = vUv.x * 25.6, py = vUv.y * 57.6; const float RW = 4.8, RH = 3.6, RD = 5.5;
      vec2 cell = floor(vec2(px / RW, py / RH)); float h1 = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453), h2 = fract(h1 * 17.31 + 0.13), h3 = fract(h1 * 91.7 + 0.71), h4 = fract(h1 * 7.13 + 0.37);
      vec3 o = vec3(mod(px, RW), mod(py, RH), 0.0);
      float tx = d.x > 0.0 ? (RW - o.x) / max(d.x, 1e-4) : o.x / max(-d.x, 1e-4);
      float ty = d.y > 0.0 ? (RH - 0.3 - o.y) / max(d.y, 1e-4) : o.y / max(-d.y, 1e-4);
      float tz = RD / -d.z; float t = min(min(tx, ty), tz); vec3 hp = o + d * t;
      vec3 wallC = mix(vec3(0.80, 0.76, 0.68), vec3(0.58, 0.64, 0.70), h2); wallC = mix(wallC, vec3(0.70, 0.58, 0.50), step(0.8, h4));
      vec3 col;
      if (t == tz) { col = wallC; float fx = hp.x / RW;
        if (hp.y < 0.9 && fx > 0.12 + h3 * 0.2 && fx < 0.55 + h3 * 0.35) col = mix(vec3(0.22, 0.18, 0.15), vec3(0.30, 0.34, 0.42), h2);                 // sofa / desk
        if (hp.y > 1.5 && hp.y < 2.2 && abs(fx - 0.5 - (h1 - 0.5) * 0.4) < 0.09) col = vec3(0.25, 0.22, 0.30) + vec3(h3, h4, h2) * 0.35;            // picture / TV
        if (h4 < 0.3 && fx > 0.78 && hp.y < 2.2) col = vec3(0.35, 0.25, 0.18); }                                                                    // door
      else if (t == ty) { if (d.y < 0.0) { col = mix(vec3(0.45, 0.32, 0.21), vec3(0.52, 0.50, 0.47), step(0.5, h3)); float pl = fract(hp.x * 1.25); col *= 0.92 + 0.08 * step(0.5, h3 + 0.5) * step(0.04, pl); } else col = vec3(0.93, 0.91, 0.87); }
      else { col = wallC * 0.88; if (h2 > 0.6 && hp.y < 2.0 && hp.y > 0.2 && -hp.z > 1.2 && -hp.z < 3.0) col = mix(vec3(0.25, 0.30, 0.22), vec3(0.30, 0.22, 0.18), h1); }   // shelf / plant
      float depth = clamp(-hp.z / RD, 0.0, 1.0); float ao = 1.0 - 0.4 * depth; vec3 e3 = min(hp, vec3(RW, RH, 0.0) - hp); ao *= 0.7 + 0.3 * smoothstep(0.0, 0.7, min(min(hp.x, RW - hp.x), min(hp.y, RH - 0.3 - hp.y)));
      vec2 lp = vec2(RW * (0.35 + h1 * 0.3), -RD * 0.45); float pool = exp(-dot(hp.xz - lp, hp.xz - lp) * 0.18);
      float lit = smoothstep(thr - 0.02, thr + 0.02, uOcc) * step(thr, 0.99);
      vec3 lc = emissiveColor.rgb / max(max(emissiveColor.r, max(emissiveColor.g, emissiveColor.b)), 0.05);
      float nk = clamp(emBase.r / 1.6, 0.0, 1.0);
      float cx = o.x / RW; float curt = ((1.0 - smoothstep(0.05, 0.13, cx)) + smoothstep(0.87, 0.95, cx)) * step(0.35, h2);
      float blind = step(0.78, h3) * step(RH - 0.3 - (0.4 + h4 * 1.4), o.y);
      vec3 room = col * ao * (lc * lit * (0.22 + 1.25 * pool) * emBase.r * 0.6 + vec3(0.11) * (1.0 - nk));
      vec3 cloth = mix(vec3(0.75, 0.68, 0.55), vec3(0.55, 0.60, 0.68), h4);
      room = mix(room, cloth * (lc * lit * 0.55 * emBase.r + vec3(0.09) * (1.0 - nk)), clamp(curt + blind, 0.0, 1.0) * 0.9);
      float fres = pow(1.0 - clamp(-d.z, 0.0, 1.0), 5.0);
      totalEmissiveRadiance = mix(totalEmissiveRadiance, room * (1.0 - fres * 0.85) + vec3(0.012, 0.016, 0.024) * (0.4 + fres * 2.0) * nk, glassM);
    } } }
`;
  const mats = {};
  function facadeMat(style) {
    const key = 'fac_' + style; if (mats[key]) return mats[key];
    const t = facade(STYLES[style]), glassy = !!STYLES[style].mullion || style === 'green';
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, map: t.map, emissiveMap: t.emissiveMap, emissive: 0xffffff, emissiveIntensity: 1, roughnessMap: t.rm, metalnessMap: t.rm, roughness: 1, metalness: glassy ? 1 : 0.4, envMapIntensity: glassy ? 1.4 : 0.6 });
    m.onBeforeCompile = (sh) => { sh.uniforms.uOcc = BL.occ; sh.uniforms.uInt = BL.intr;
      sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 wq = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n wq = instanceMatrix * wq;\n#endif\n vWP = (modelMatrix * wq).xyz; }');
      sh.fragmentShader = 'uniform float uOcc; uniform float uInt; varying vec3 vWP;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', 'vec4 emissiveColor = texture2D( emissiveMap, vUv ); float thr = texture2D( roughnessMap, vUv ).r; vec3 emBase = totalEmissiveRadiance; totalEmissiveRadiance *= emissiveColor.rgb * smoothstep(thr - 0.02, thr + 0.02, uOcc) * step(thr, 0.99);\n' + INTERIOR); };
    W.noFlip(m); BL.emissive.push(m); BL.envMats.push(m); return (mats[key] = m);
  }
  function solid(key, color, rough, metal, emissive) {
    if (mats[key]) return mats[key];
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, color, roughness: rough, metalness: metal || 0, vertexColors: true, emissive: emissive || 0x000000 });
    W.noFlip(m); BL.envMats.push(m); return (mats[key] = m);
  }

  // ---------------- geometry builder (per material, transformed into the world) ----------------
  class Geo {
    constructor(ox, oy, oz, rot) { this.o = [ox, oy, oz]; this.c = Math.cos(rot); this.s = Math.sin(rot); this.parts = {}; const h = W.hash(Math.round(ox), Math.round(oz), 77); this.uo = Math.floor(h * 16) / 16; this.vo = Math.floor(W.hash(Math.round(oz), Math.round(ox), 78) * 16) / 16; }
    part(m) { return this.parts[m.uuid] || (this.parts[m.uuid] = { m, p: [], n: [], u: [], col: [] }); }
    tw(x, y, z) { return [this.o[0] + x * this.c + z * this.s, this.o[1] + y, this.o[2] - x * this.s + z * this.c]; }
    tn(x, y, z) { return [x * this.c + z * this.s, y, -x * this.s + z * this.c]; }
    tri(m, A, B, C, NA, NB, NC, UA, UB, UC, col) {   // hot path: no temporary arrays
      const P = this.part(m), c = this.c, s = this.s, ox = this.o[0], oy = this.o[1], oz = this.o[2], pp = P.p, nn = P.n, uu = P.u, cc = P.col, r = col ? col[0] : 1, g = col ? col[1] : 1, b = col ? col[2] : 1;
      pp.push(ox + A[0] * c + A[2] * s, oy + A[1], oz - A[0] * s + A[2] * c, ox + B[0] * c + B[2] * s, oy + B[1], oz - B[0] * s + B[2] * c, ox + C[0] * c + C[2] * s, oy + C[1], oz - C[0] * s + C[2] * c);
      nn.push(NA[0] * c + NA[2] * s, NA[1], -NA[0] * s + NA[2] * c, NB[0] * c + NB[2] * s, NB[1], -NB[0] * s + NB[2] * c, NC[0] * c + NC[2] * s, NC[1], -NC[0] * s + NC[2] * c);
      uu.push(UA[0], UA[1], UB[0], UB[1], UC[0], UC[1]); cc.push(r, g, b, r, g, b, r, g, b);
    }
    quad(m, A, B, C, D, N, uv, col) { this.tri(m, A, B, C, N, N, N, [uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], col); this.tri(m, A, C, D, N, N, N, [uv[0], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]], col); }
    // walls between two rings of points (same count, closed loops), meter UVs; smooth normals for curves
    loft(m, ringA, ringB, yA, yB, o) {
      o = o || {}; const n = ringA.length; let u = o.u0 || 0;
      const nrm = (ring, i) => { const p = ring[(i - 1 + n) % n], q = ring[(i + 1) % n], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1; return [-dz / l, 0, dx / l]; };
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, a0 = ringA[i], a1 = ringA[j], b0 = ringB[i], b1 = ringB[j], len = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]);
        let N0, N1; if (o.smooth) { N0 = nrm(ringA, i); N1 = nrm(ringA, j); } else { const dx = a1[0] - a0[0], dz = a1[1] - a0[1], l = Math.hypot(dx, dz) || 1; N0 = N1 = [-dz / l, 0, dx / l]; }
        const U0 = u / (BAY * TB) + this.uo, U1 = (u + len) / (BAY * TB) + this.uo, V0 = (o.v0 !== undefined ? o.v0 : yA) / (FLOOR * TF) + this.vo, V1 = (o.v0 !== undefined ? o.v0 + (yB - yA) : yB) / (FLOOR * TF) + this.vo;
        this.tri(m, [a0[0], yA, a0[1]], [a1[0], yA, a1[1]], [b1[0], yB, b1[1]], N0, N1, N1, [U0, V0], [U1, V0], [U1, V1], o.col);
        this.tri(m, [a0[0], yA, a0[1]], [b1[0], yB, b1[1]], [b0[0], yB, b0[1]], N0, N1, N0, [U0, V0], [U1, V1], [U0, V1], o.col);
        u += len;
      }
    }
    prism(m, ring, y0, y1, o) { this.loft(m, ring, ring, y0, y1, o); }
    cap(m, ring, y, down, col) {
      const tris = THREE.ShapeUtils.triangulateShape(ring.map(p => new THREE.Vector2(p[0], p[1])), []), N = [0, down ? -1 : 1, 0];
      for (const [a, b, c] of tris) { const A = [ring[a][0], y, ring[a][1]], B = [ring[b][0], y, ring[b][1]], C = [ring[c][0], y, ring[c][1]]; const uv = (p) => [p[0] * 0.1, p[2] * 0.1];
        if (down) this.tri(m, A, B, C, N, N, N, uv(A), uv(B), uv(C), col); else this.tri(m, A, C, B, N, N, N, uv(A), uv(C), uv(B), col); }
    }
    box(m, x, y, z, w, h, d, rot, col) { const r = poly.rect(w, d).map(p => rotp(p, rot || 0, x, z)); this.prism(m, r, y, y + h, { col }); this.cap(m, r, y + h, false, col); }
    cyl(m, x, y, z, rad, h, seg, col) { const r = poly.circle(rad, seg || 12).map(p => [p[0] + x, p[1] + z]); this.prism(m, r, y, y + h, { smooth: true, col }); this.cap(m, r, y + h, false, col); }
    build(scene, shadow) {
      const g = new THREE.Group();
      for (const k in this.parts) {
        const P = this.parts[k], geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(P.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(P.n, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(P.u, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(P.col, 3));
        geo.computeBoundingSphere(); const mesh = new THREE.Mesh(geo, P.m); mesh.castShadow = shadow !== false; mesh.receiveShadow = true; g.add(mesh);
      }
      scene.add(g); return g;
    }
  }
  const rotp = (p, r, x, z) => { const c = Math.cos(r), s = Math.sin(r); return [x + p[0] * c + p[1] * s, z - p[0] * s + p[1] * c]; };
  // footprints are counter-clockwise when seen from above (outward normals)
  const poly = {
    rect: (w, d) => [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]],
    circle: (r, n) => { const o = []; for (let i = 0; i < n; i++) { const a = -i / n * Math.PI * 2; o.push([Math.cos(a) * r, Math.sin(a) * r]); } return o; },
    rounded: (w, d, rr, seg) => { const o = []; rr = Math.min(rr, w / 2 - 0.01, d / 2 - 0.01); for (const [cx, cz, a0] of [[w / 2 - rr, d / 2 - rr, 0], [-w / 2 + rr, d / 2 - rr, Math.PI / 2], [-w / 2 + rr, -d / 2 + rr, Math.PI], [w / 2 - rr, -d / 2 + rr, Math.PI * 1.5]]) for (let i = 0; i <= seg; i++) { const a = a0 + i / seg * Math.PI / 2; o.push([cx + Math.cos(a) * rr, cz + Math.sin(a) * rr]); } return o; },
    tri: (r, round, seg) => { const o = []; for (let k = 0; k < 3; k++) { const a0 = -k * 2 * Math.PI / 3 - Math.PI / 2; for (let i = 0; i <= seg; i++) { const a = a0 + (i / seg - 0.5) * (2 * Math.PI / 3) * 0.999, rr = r * (1 - round * (1 - Math.pow(Math.cos((i / seg - 0.5) * Math.PI), 0.5))); o.push([Math.cos(a) * rr, Math.sin(a) * rr]); } } return o.reverse().reverse(); },
    sail: (w, d, n) => { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, x = -w / 2 + t * w; o.push([x, -d / 2 + Math.sin(t * Math.PI) * d]); } o.push([w / 2, -d / 2 - 0.01]); return o.reverse(); },
    scale: (ring, k) => ring.map(p => [p[0] * k, p[1] * k]),
    rot: (ring, a) => ring.map(p => rotp(p, a, 0, 0))
  };
  // ensure counter-clockwise (outward normals) regardless of how a footprint was built
  const ccw = (r) => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += (b[0] - a[0]) * (b[1] + a[1]); } return s > 0 ? r : r.slice().reverse(); };

  // ---------------- 3D detail helpers ----------------
  // offset a closed ring outward by d (constant distance, mitred corners)
  function offsetRing(ring, d) {
    const n = ring.length, out = [];
    for (let i = 0; i < n; i++) {
      const p = ring[(i - 1 + n) % n], c = ring[i], q = ring[(i + 1) % n];
      const e1 = [c[0] - p[0], c[1] - p[1]], e2 = [q[0] - c[0], q[1] - c[1]], l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
      const n1 = [-e1[1] / l1, e1[0] / l1], n2 = [-e2[1] / l2, e2[0] / l2]; let m = [n1[0] + n2[0], n1[1] + n2[1]]; const ml = Math.hypot(...m) || 1; m = [m[0] / ml, m[1] / ml];
      const k = d / Math.max(0.35, m[0] * n1[0] + m[1] * n1[1]); out.push([c[0] + m[0] * k, c[1] + m[1] * k]);
    }
    return out;
  }
  Geo.prototype.annulus = function (m, inner, outer, y, up, col) {
    const n = inner.length, N = [0, up ? 1 : -1, 0];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = [inner[i][0], y, inner[i][1]], b = [inner[j][0], y, inner[j][1]], c = [outer[j][0], y, outer[j][1]], d = [outer[i][0], y, outer[i][1]];
      if (up) this.quad(m, a, d, c, b, N, [0, 0, 1, 1], col); else this.quad(m, a, b, c, d, N, [0, 0, 1, 1], col); }
  };
  // wrap-around balconies: slab + glass railing + metal handrail on the given floors
  function balconies(G, ringAt, y0, y1, o) {
    const m = M(), every = o.every || 1, depth = o.depth || 1.5, slabM = o.slab || m.white;
    for (let y = y0 + FLOOR * (o.start || 1); y < y1 - 1.5; y += FLOOR * every) {
      const inner = ringAt(y), outer = offsetRing(inner, depth), rail = offsetRing(inner, depth - 0.06);
      G.annulus(slabM, inner, outer, y + 0.22, true); G.annulus(slabM, inner, outer, y, false); G.prism(slabM, outer, y, y + 0.22);
      G.prism(m.glassRail, rail, y + 0.22, y + 1.2); G.prism(m.frame, offsetRing(inner, depth - 0.02), y + 1.2, y + 1.27); G.annulus(m.frame, rail, offsetRing(inner, depth), y + 1.27, true);
    }
  }
  // vertical fins every `sp` metres around the ring (3D window frames)
  function fins(G, ring, y0, y1, sp, depth, mat) {
    const n = ring.length; let acc = 0;
    for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 0.01) continue;
      const nx = -dz / L, nz = dx / L, rot = Math.atan2(-dz, dx);
      for (let t = (sp - acc % sp) % sp; t < L; t += sp) { const x = a[0] + dx / L * t + nx * depth / 2, z = a[1] + dz / L * t + nz * depth / 2; G.box(mat, x, y0, z, 0.14, y1 - y0, depth, rot); }
      acc += L; }
  }
  // floor ledges (horizontal 3D lines that catch the light)
  function ledges(G, ringAt, y0, y1, every, out, mat) { for (let y = y0 + FLOOR; y < y1 - 0.5; y += FLOOR * every) { const inner = ringAt(y), outer = offsetRing(inner, out); G.annulus(mat, inner, outer, y, true); G.annulus(mat, inner, outer, y - 0.18, false); G.prism(mat, outer, y - 0.18, y); } }
  BL.helpers = { offsetRing, balconies, fins, ledges };

  // ---------------- shared details ----------------
  const M = () => ({ frame: solid('frame', 0x3a3e44, 0.45, 0.8), concrete: solid('concrete', 0xa8a49c, 0.9, 0), dark: solid('dark', 0x1c1e22, 0.6, 0.4), roof: solid('roof', 0x5c5d60, 0.95, 0),
    glow: (mats.glow || (mats.glow = new THREE.MeshBasicMaterial({ vertexColors: true }))), store: facadeMat('dark'), white: solid('white', 0xe8e6e0, 0.6, 0), wood: solid('wood', 0x6b4a32, 0.8, 0), shingle: solid('shingle', 0x2e2b2a, 0.95, 0), glassRail: (mats.rail || (mats.rail = new THREE.MeshStandardMaterial({ color: 0x9fc4d4, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.35, vertexColors: true }))) });
  function podium(G, ring, h, m) { G.prism(m.store, ring, 0, h); G.cap(m.roof, ring, h); const big = poly.scale(ring, 1.04); G.prism(m.dark, big, h - 0.6, h); G.cap(m.dark, big, h); G.cap(m.dark, big, h - 0.6, true); }
  function lobbyGlow(G, w, d, m) { G.box(m.glow, 0, 0.15, d / 2 + 0.05, w * 0.5, 4, 0.1, 0, [2.2, 1.9, 1.5]); }
  function roofKit(G, ring, y, m, rnd) {
    const xs = ring.map(p => p[0]), zs = ring.map(p => p[1]), w = (Math.max(...xs) - Math.min(...xs)) * 0.5, d = (Math.max(...zs) - Math.min(...zs)) * 0.5;
    G.box(m.concrete, 0, y, 0, w * 0.6, 4, d * 0.6, 0); // mechanical penthouse
    for (let i = 0; i < 4; i++) G.box(m.frame, (rnd() - 0.5) * w, y, (rnd() - 0.5) * d, 2.2, 1.6, 1.6, 0);
  }
  function aviation(G, x, y, z) { BL.blinkers.push(G.tw(x, y, z)); }
  function slabBands(G, ring, y0, y1, every, m, out) { for (let y = y0 + FLOOR; y < y1 - 1; y += FLOOR * every) { const r = ring.map(p => { const l = Math.hypot(p[0], p[1]) || 1; return [p[0] + p[0] / l * out, p[1] + p[1] / l * out]; }); G.prism(m, r, y - 0.25, y); G.cap(m, r, y); G.cap(m, r, y - 0.25, true); } }
  function ledEdges(G, ring, y0, y1, col, m) { for (const p of ring) { const l = Math.hypot(p[0], p[1]) || 1; G.box(m.glow, p[0] + p[0] / l * 0.15, y0, p[1] + p[1] / l * 0.15, 0.25, y1 - y0, 0.25, 0, col); } }

  // ---------------- the catalogue ----------------
  // each design: { name, kind, lot (frontage metres), build(G, rnd) }  (origin = centre of footprint at street level, +z faces the street)
  const R = (w, d, r, s) => ccw(poly.rounded(w, d, r, s || 5));
  const DESIGNS = [
    { name: 'Glass Spire', kind: 'Skyscraper · 92 floors', lot: 90, build(G, r) { const m = M(), fac = facadeMat('blue'), H = 92 * FLOOR, b0 = 12;
      podium(G, R(58, 48, 8), b0, m); lobbyGlow(G, 56, 48, m);
      const k = (y) => 1 - W.clamp((y - b0) / (H - b0), 0, 1) * 0.55, ringAt = (y) => R(38 * k(y), 38 * k(y), 9 * k(y), 6);
      const N = 30; for (let i = 0; i < N; i++) { const y0 = b0 + i / N * (H - b0), y1 = b0 + (i + 1) / N * (H - b0); G.loft(fac, ringAt(y0), ringAt(y1), y0, y1, { smooth: true }); }
      balconies(G, ringAt, b0, H * 0.55, { every: 2, depth: 1.3 }); ledges(G, ringAt, H * 0.55, H, 1, 0.35, m.white);
      G.cap(m.roof, ringAt(H), H); for (let i = 0; i < 4; i++) G.cyl(m.frame, 0, H + i * 22, 0, 2.4 - i * 0.55, 22, 12);
      aviation(G, 0, H + 88, 0); } },
    { name: 'Twisting Tower', kind: 'Skyscraper · 68 floors', lot: 80, build(G, r) { const m = M(), fac = facadeMat('teal'), H = 68 * FLOOR, base = R(32, 32, 9, 5), b0 = 10;
      podium(G, R(48, 44, 8), b0, m); lobbyGlow(G, 48, 44, m);
      for (let f = 0; f < 66; f++) { const y = b0 + f * FLOOR, a = f / 66 * Math.PI / 2, ring = poly.rot(base, a); G.prism(fac, ring, y, y + FLOOR, { v0: f * FLOOR, smooth: true });
        const out = offsetRing(ring, 1.4), rail = offsetRing(ring, 1.34); G.annulus(m.white, ring, out, y + 0.22, true); G.annulus(m.white, ring, out, y, false); G.prism(m.white, out, y, y + 0.22); G.prism(m.glassRail, rail, y + 0.22, y + 1.2); }
      const top = poly.rot(base, Math.PI / 2); G.cap(m.roof, top, b0 + 66 * FLOOR); roofKit(G, top, b0 + 66 * FLOOR, m, r); aviation(G, 0, H + 8, 0); } },
    { name: 'Art Deco Crown', kind: 'Skyscraper · 74 floors', lot: 90, build(G, r) { const m = M(), fac = facadeMat('bronze'), stone = solid('stone', 0xc9b89a, 0.75, 0);
      const tiers = [[52, 40, 0, 30], [44, 34, 30, 52], [36, 28, 52, 66], [26, 20, 66, 74]];
      for (const [w, d, f0, f1] of tiers) { const ring = R(w, d, 3.5, 4); G.prism(fac, ring, f0 * FLOOR, f1 * FLOOR, { smooth: true }); G.cap(stone, ring, f1 * FLOOR); fins(G, ring, f0 * FLOOR, f1 * FLOOR, 3.2, 0.6, stone); ledges(G, () => ring, f0 * FLOOR, f1 * FLOOR, 3, 0.5, stone); }
      const y = 74 * FLOOR; for (let i = 0; i < 5; i++) { const s = 18 - i * 3.4, ring = R(s, s * 0.8, 2, 3); G.prism(stone, ring, y + i * 5, y + i * 5 + 5); G.cap(stone, ring, y + i * 5 + 5); G.prism(m.glow, offsetRing(ring, 0.15), y + i * 5 + 4.4, y + i * 5 + 4.7, { col: [2.4, 1.8, 0.9] }); }
      G.cyl(stone, 0, y + 25, 0, 1.2, 30, 10); aviation(G, 0, y + 56, 0); lobbyGlow(G, 52, 40, m); } },
    { name: 'Coastal Point Tower', kind: 'Condo tower · 46 floors (Vancouver style)', lot: 70, build(G, r) { const m = M(), fac = facadeMat('green'), H = 46 * FLOOR, ring = R(26, 24, 6, 5);
      podium(G, R(50, 34, 4), 9, m); for (let i = -2; i <= 2; i++) { G.box(m.white, i * 9, 0, 17.4, 8, 9, 0.6); G.box(m.glow, i * 9, 2.2, 17.8, 3, 2, 0.05, 0, [1.8, 1.4, 1]); }
      G.prism(fac, ring, 9, H, { smooth: true }); G.cap(m.roof, ring, H); balconies(G, () => ring, 9, H, { every: 1, depth: 1.8 });
      roofKit(G, ring, H, m, r); G.box(m.frame, 0, H, 0, 14, 6, 0.3); } },
    { name: 'Round Glass Tower', kind: 'Skyscraper · 58 floors', lot: 70, build(G, r) { const m = M(), fac = facadeMat('silver'), H = 58 * FLOOR, ring = poly.circle(17, 48);
      G.prism(m.store, poly.circle(22, 48), 0, 8, { smooth: true }); G.cap(m.roof, poly.circle(22, 48), 8);
      G.prism(fac, ring, 8, H, { smooth: true }); G.cap(m.roof, ring, H); balconies(G, () => ring, 8, H, { every: 3, depth: 1.1 }); fins(G, ring, 8, H, 2.2, 0.4, m.frame);
      G.prism(m.glow, poly.circle(15.6, 48), H, H + 0.4, { smooth: true, col: [0.6, 1.4, 2.4] }); roofKit(G, poly.circle(14, 20), H, m, r); aviation(G, 0, H + 8, 0); } },
    { name: 'Twin Towers + Skybridge', kind: 'Two skyscrapers · 60 floors', lot: 110, build(G, r) { const m = M(), fac = facadeMat('dark'), H = 60 * FLOOR;
      podium(G, R(96, 40, 8), 14, m); lobbyGlow(G, 96, 40, m);
      for (const x of [-28, 28]) { const rr = R(28, 28, 7, 5).map(p => [p[0] + x, p[1]]); G.prism(fac, rr, 14, H, { smooth: true }); G.cap(m.roof, rr, H); fins(G, rr, 14, H, 3.2, 0.5, m.frame); ledges(G, () => rr, 14, H, 2, 0.3, m.frame); G.box(m.concrete, x, H, 0, 14, 5, 14); aviation(G, x, H + 6, 0); }
      for (const y of [H * 0.45, H * 0.7]) { G.box(m.glassRail, 0, y, 0, 28, 6, 8); G.box(m.frame, 0, y - 0.6, 0, 28.4, 0.6, 8.4); G.box(m.glow, 0, y - 0.65, 4.25, 28, 0.15, 0.1, 0, [2.4, 0.5, 2.0]); G.box(m.glow, 0, y - 0.65, -4.25, 28, 0.15, 0.1, 0, [2.4, 0.5, 2.0]); } } },
    { name: 'Neon Crown Hotel', kind: 'Hotel tower · 44 floors', lot: 70, build(G, r) { const m = M(), fac = facadeMat('dark'), H = 44 * FLOOR, ring = R(34, 26, 8, 5);
      podium(G, R(46, 34, 6), 9, m); lobbyGlow(G, 46, 34, m); G.prism(fac, ring, 9, H, { smooth: true }); G.cap(m.roof, ring, H);
      balconies(G, () => ring, 9, H, { every: 1, depth: 1.2, slab: m.dark });
      for (let y = 9 + FLOOR * 6; y < H; y += FLOOR * 6) G.prism(m.glow, offsetRing(ring, 1.26), y + 1.27, y + 1.37, { col: [2.6, 0.35, 2.2] });
      G.box(m.frame, 0, H, 0, 30, 8, 2); G.box(m.glow, 0, H + 1, 1.05, 26, 6, 0.1, 0, [2.8, 0.4, 2.4]); aviation(G, 0, H + 10, 0); } },
    { name: 'Diagrid Tower', kind: 'Skyscraper · 66 floors', lot: 80, build(G, r) { const m = M(), fac = facadeMat('blue'), H = 66 * FLOOR, w = 34;
      podium(G, R(50, 46, 6), 10, m); lobbyGlow(G, 50, 46, m); const ring = poly.rect(w, w); G.prism(fac, ring, 10, H); G.cap(m.roof, ring, H); ledges(G, () => ring, 10, H, 1, 0.25, m.frame);
      const step = 14;
      for (let side = 0; side < 4; side++) { const rot = side * Math.PI / 2; for (let y = 10; y < H - step; y += step) for (let x = -w / 2; x < w / 2 - 0.1; x += w / 4) for (const dir of [1, -1]) {
        const x0 = dir > 0 ? x : x + w / 4, x1 = dir > 0 ? x + w / 4 : x, len = Math.hypot(w / 4, step), ang = Math.atan2(step, x1 - x0), cx = (x0 + x1) / 2, cy = y + step / 2, p0 = rotp([cx, w / 2 + 0.6], rot, 0, 0);
        const ca = Math.cos(ang), sa = Math.sin(ang), hl = len / 2, t = 0.45, dx = [Math.cos(rot), -Math.sin(rot)], nx = Math.sin(rot), nz = Math.cos(rot);
        const A = [p0[0] - dx[0] * hl * ca, cy - hl * sa, p0[1] - dx[1] * hl * ca], B = [p0[0] + dx[0] * hl * ca, cy + hl * sa, p0[1] + dx[1] * hl * ca];
        G.quad(m.white, [A[0], A[1] - t, A[2]], [B[0], B[1] - t, B[2]], [B[0], B[1] + t, B[2]], [A[0], A[1] + t, A[2]], [nx, 0, nz], [0, 0, 1, 1]); } }
      roofKit(G, ring, H, m, r); aviation(G, 0, H + 6, 0); } },
    { name: 'Sail Tower', kind: 'Skyscraper · 54 floors', lot: 80, build(G, r) { const m = M(), fac = facadeMat('teal'), H = 54 * FLOOR, ring = ccw(poly.sail(46, 26, 24));
      podium(G, R(52, 36, 6), 8, m); lobbyGlow(G, 52, 36, m); G.prism(fac, ring, 8, H, { smooth: true }); G.cap(m.roof, ring, H);
      balconies(G, () => ring, 8, H, { every: 2, depth: 1.4 }); G.box(m.white, 0, 8, -13.6, 46.5, H - 8 + 14, 1.2); aviation(G, 23, H + 14, -13); } },
    { name: 'Stacked Boxes', kind: 'Mixed-use · 36 floors', lot: 70, build(G, r) { const m = M(), fac = facadeMat('white'), fac2 = facadeMat('dark');
      podium(G, R(44, 34, 5), 8, m); lobbyGlow(G, 44, 34, m); let y = 8;
      for (let i = 0; i < 6; i++) { const h = 6 * FLOOR, ox = (i % 2 ? 6 : -5) * (r() * 0.6 + 0.6), oz = (r() - 0.5) * 8, ring = R(30, 22, 4, 4).map(p => [p[0] + ox, p[1] + oz]); G.prism(i % 2 ? fac2 : fac, ring, y, y + h, { smooth: true }); G.cap(m.roof, ring, y + h); G.cap(m.dark, ring, y, true); if (i % 2) fins(G, ring, y, y + h, 2.4, 0.5, m.white); else balconies(G, () => ring, y - FLOOR, y + h, { every: 1, depth: 1.0 }); y += h; }
      aviation(G, 0, y + 3, 0); } },
    { name: 'Brutalist Office', kind: 'Office · 26 floors', lot: 70, build(G, r) { const m = M(), fac = facadeMat('concrete'), H = 26 * FLOOR, ring = poly.rect(40, 30);
      G.prism(m.concrete, poly.rect(30, 22), 0, 7); G.cap(m.concrete, poly.rect(30, 22), 7); G.prism(fac, ring, 7, H); G.cap(m.concrete, ring, H); G.cap(m.concrete, ring, 7, true);
      fins(G, ring, 7, H, 4, 1.3, m.concrete); ledges(G, () => ring, 7, H, 1, 0.8, m.concrete); G.box(m.concrete, 0, H, 0, 20, 7, 14); lobbyGlow(G, 30, 22, m); } },
    { name: 'Brick Mid-rise', kind: 'Apartments · 12 floors', lot: 50, build(G, r) { const m = M(), fac = facadeMat('brick'), H = 12 * FLOOR, ring = poly.rect(36, 24);
      G.prism(m.store, ring, 0, 4.5); G.prism(fac, ring, 4.5, H, { v0: 0 }); G.cap(m.roof, ring, H); G.prism(m.concrete, offsetRing(ring, 0.4), H, H + 1.2); G.cap(m.concrete, offsetRing(ring, 0.4), H + 1.2);
      ledges(G, () => ring, 4.5, H, 1, 0.15, m.concrete);
      for (let f = 2; f < 12; f += 1) for (const x of [-12, 0, 12]) { G.box(m.frame, x, f * FLOOR + 0.9, 12.7, 4, 0.1, 1.3); G.box(m.frame, x, f * FLOOR + 0.9, 13.3, 4, 1.0, 0.05); } // balconies / fire escapes
      G.box(m.glow, 0, 1, 12.06, 30, 2.6, 0.05, 0, [1.6, 1.2, 0.8]); G.cyl(m.wood, 10, H + 1.2, 0, 2.2, 4, 12); } },
    { name: 'Suburban House', kind: 'House · 2 storeys', lot: 32, build(G, r) { const m = M(), siding = solid('siding', 0xc9c3b4, 0.85, 0);
      G.box(siding, 0, 0, 0, 14, 6, 10); G.box(siding, -9, 0, 1, 6, 3.2, 8); roof(G, 0, 6, 0, 14.6, 10.6, 3.2, m.shingle); roof(G, -9, 3.2, 1, 6.4, 8.6, 1.8, m.shingle);
      windows(G, 14, 10, [1.2, 4.0], m); G.box(m.wood, 3, 0, 5.05, 1.1, 2.2, 0.1); G.box(m.white, 3, 0, 5.6, 4, 0.25, 1.4); G.box(m.white, -9, 0, 5.05, 5, 2.6, 0.1); G.box(m.concrete, -9, 0, 9, 5, 0.05, 8); } },
    { name: 'Modern Villa', kind: 'House · flat roof', lot: 36, build(G, r) { const m = M(), stuc = solid('stucco', 0xeeebe4, 0.7, 0), gl = facadeMat('green');
      G.box(stuc, 0, 0, 0, 18, 3.4, 11); G.box(stuc, 3, 3.4, -1, 12, 3.2, 9); G.prism(gl, poly.rect(16, 0.2).map(p => [p[0] - 0.5, p[1] + 5.6]), 0.2, 3.2); G.box(m.wood, -5, 3.4, 3.5, 6, 0.1, 4); G.box(m.glassRail, 3, 6.6, 3.6, 12, 1.0, 0.05);
      G.box(stuc, 0, 3.4, 0, 18.6, 0.25, 11.6); G.box(stuc, 3, 6.6, -1, 12.6, 0.25, 9.6); const pool = solid('pool', 0x2a8fb0, 0.05, 0.1); G.box(pool, -2, 0, -9, 12, 0.12, 4); G.box(m.glow, -6, 0.5, 5.8, 1.2, 2.2, 0.05, 0, [1.8, 1.5, 1.1]); } },
    { name: 'Row Townhouses', kind: 'Townhouses · 3 storeys ×5', lot: 44, build(G, r) { const m = M(), cols = [0xb98b6e, 0x8f9aa3, 0xd2c6a4, 0x7f6a5d, 0xa9b6a0];
      for (let i = 0; i < 5; i++) { const x = (i - 2) * 7.6, c = solid('town' + i, cols[i], 0.85, 0); G.box(c, x, 0, 0, 7.4, 9.5, 12); roof(G, x, 9.5, 0, 7.6, 12.4, 2.6, m.shingle); windows(G, 7.4, 12, [1.4, 4.6, 7.8], m, x); G.box(m.wood, x - 2, 0, 6.05, 1.1, 2.3, 0.1); G.box(m.concrete, x - 2, 0, 7, 1.6, 0.6, 2); } } },
    { name: 'Brownstone Walk-up', kind: 'Apartment · 4 storeys', lot: 26, build(G, r) { const m = M(), brown = solid('brownstone', 0x6e4a3a, 0.9, 0);
      G.box(brown, 0, 0, 0, 12, 14, 16); G.box(m.concrete, 0, 14, 0, 12.6, 0.8, 16.6); windows(G, 12, 16, [1.8, 5.2, 8.6, 12], m);
      for (let k = 0; k < 6; k++) G.box(brown, 0, 0, 8.1 + k * 0.4, 4, 1.6 - k * 0.26, 0.4); G.box(m.wood, 0, 1.6, 8.05, 1.6, 2.6, 0.1); } },
    { name: 'Vancouver Special', kind: 'House · 2 storeys', lot: 30, build(G, r) { const m = M(), stuc = solid('vstucco', 0xd9d2c0, 0.85, 0), brick = solid('vbrick', 0x8a5a44, 0.9, 0);
      G.box(brick, 0, 0, 0, 13, 2.8, 16); G.box(stuc, 0, 2.8, 0.4, 13.6, 3, 16.8); roof(G, 0, 5.8, 0.4, 14.2, 17.4, 1.6, m.shingle); G.box(m.glassRail, 0, 2.9, 8.9, 10, 1.0, 0.05); G.box(m.white, 0, 2.8, 8.4, 10, 0.2, 1.4); windows(G, 13.6, 16.8, [3.8], m); G.box(m.white, -3.5, 0, 8.05, 5, 2.4, 0.1); } },
    { name: 'Beach Bungalow', kind: 'House · 1 storey', lot: 28, build(G, r) { const m = M(), wall = solid('bung', 0x9fd3d0, 0.8, 0);
      G.box(wall, 0, 0.6, 0, 12, 3.4, 9); roof(G, 0, 4.0, 0, 13.4, 10.4, 2.4, solid('tin', 0xb9bcbf, 0.4, 0.7)); G.box(m.wood, 0, 0, 0, 12.6, 0.6, 12.6); for (const x of [-6, 6]) for (const z of [-4.5, 6]) G.box(m.wood, x, 0.6, z, 0.25, 3.4, 0.25);
      windows(G, 12, 9, [2.0], m, 0, 0.6); G.box(m.wood, -2, 0.6, 4.55, 1.1, 2.2, 0.1); } },
    { name: 'Oval Residences', kind: 'Condo tower · 52 floors (new)', lot: 80, build(G, r) { const m = M(), fac = facadeMat('white'), H = 52 * FLOOR, ring = ccw(poly.rounded(44, 26, 12.9, 10));
      podium(G, R(56, 38, 12), 8, m); lobbyGlow(G, 56, 38, m); G.prism(fac, ring, 8, H, { smooth: true }); G.cap(m.roof, ring, H);
      balconies(G, () => ring, 8, H, { every: 1, depth: 2.2 }); G.prism(m.glow, offsetRing(ring, 0.3), H, H + 0.5, { smooth: true, col: [1.8, 1.5, 1.1] }); roofKit(G, ring, H, m, r); aviation(G, 0, H + 6, 0); } },
    { name: 'Wave Tower', kind: 'Condo tower · 60 floors (new)', lot: 80, build(G, r) { const m = M(), fac = facadeMat('green'), H = 60 * FLOOR, ring = R(30, 26, 10, 6);
      podium(G, R(48, 38, 10), 9, m); lobbyGlow(G, 48, 38, m); G.prism(fac, ring, 9, H, { smooth: true }); G.cap(m.roof, ring, H);
      // balconies whose depth ripples floor to floor, giving the facade a wave
      for (let f = 1; f < 58; f++) { const y = 9 + f * FLOOR, d = 1.2 + 1.3 * (0.5 + 0.5 * Math.sin(f * 0.35)), wave = ring.map(p => { const a = Math.atan2(p[1], p[0]); return p; });
        const out = offsetRing(wave, d).map((p, i) => { const k = 0.5 + 0.5 * Math.sin(Math.atan2(ring[i][1], ring[i][0]) * 2 + f * 0.35); const q = ring[i]; return [q[0] + (p[0] - q[0]) * (0.4 + 0.6 * k), q[1] + (p[1] - q[1]) * (0.4 + 0.6 * k)]; });
        G.annulus(m.white, ring, out, y + 0.22, true); G.annulus(m.white, ring, out, y, false); G.prism(m.white, out, y, y + 0.22, { smooth: true }); G.prism(m.glassRail, out, y + 0.22, y + 1.2, { smooth: true }); }
      roofKit(G, ring, H, m, r); aviation(G, 0, H + 6, 0); } },
    // ---------------- 10 new landmark supertalls (these replace the plain set-back giants downtown) ----------------
    { name: 'Neon Needle', kind: 'Supertall · 110 floors', lot: 70, build(G, r) { const m = M(), fac = facadeMat('dark'), H = 110 * FLOOR, b0 = 12;
      podium(G, R(50, 44, 8), b0, m); lobbyGlow(G, 50, 44, m);
      const k = (y) => 1 - W.clamp((y - b0) / (H - b0), 0, 1) * 0.6, ringAt = (y) => R(34 * k(y), 34 * k(y), 4 * k(y), 3);
      const N = 24; for (let i = 0; i < N; i++) { const y0 = b0 + i / N * (H - b0), y1 = b0 + (i + 1) / N * (H - b0); G.loft(fac, ringAt(y0), ringAt(y1), y0, y1); }
      for (let i = 0; i < N; i++) { const y0 = b0 + i / N * (H - b0), y1 = b0 + (i + 1) / N * (H - b0); for (const [qx, qz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const a = 17 * k(y0) - 0.3; G.box(m.glow, qx * a, y0, qz * a, 0.5, y1 - y0, 0.5, 0, [0.2, 1.6, 2.6]); } }
      for (let y = b0 + 30; y < H; y += 36) G.prism(m.glow, offsetRing(ringAt(y), 0.2), y, y + 0.5, { col: [2.6, 0.3, 1.8] });
      G.cap(m.roof, ringAt(H), H); G.cyl(m.frame, 0, H, 0, 1.6, 40, 10); G.cyl(m.glow, 0, H + 40, 0, 0.6, 30, 8, [0.3, 1.8, 2.8]); aviation(G, 0, H + 71, 0); } },
    { name: 'Jade Pagoda Tower', kind: 'Supertall · 88 floors', lot: 80, build(G, r) { const m = M(), fac = facadeMat('green'), H = 88 * FLOOR, b0 = 10;
      podium(G, R(54, 48, 6), b0, m); lobbyGlow(G, 54, 48, m); const tiers = 8, per = (H - b0) / tiers;
      for (let t = 0; t < tiers; t++) { const s = 40 - t * 2.6, ring = poly.rot(R(s, s, 3, 3), (t % 2) * Math.PI / 4), y0 = b0 + t * per, y1 = y0 + per;
        G.prism(fac, ring, y0, y1, { smooth: true }); const lip = offsetRing(ring, 1.6); G.prism(m.dark, lip, y1 - 0.8, y1); G.cap(m.dark, lip, y1); G.cap(m.dark, lip, y1 - 0.8, true); G.prism(m.glow, offsetRing(ring, 1.65), y1 - 0.75, y1 - 0.45, { col: [0.3, 2.6, 1.2] }); }
      const top = b0 + tiers * per; G.cap(m.roof, R(18, 18, 3, 3), top); for (let i = 0; i < 5; i++) G.cyl(m.frame, 0, top + i * 8, 0, 4 - i * 0.7, 8, 8); G.cyl(m.glow, 0, top + 40, 0, 0.5, 18, 8, [0.4, 2.8, 1.4]); aviation(G, 0, top + 59, 0); } },
    { name: 'Prism Tower', kind: 'Supertall · 80 floors', lot: 70, build(G, r) { const m = M(), fac = facadeMat('silver'), H = 80 * FLOOR, b0 = 9, ring = ccw(poly.tri(26, 0.35, 8));
      podium(G, R(50, 44, 8), b0, m); lobbyGlow(G, 50, 44, m); G.prism(fac, ring, b0, H, { smooth: true }); ledges(G, () => ring, b0, H, 2, 0.3, m.frame);
      G.cap(m.roof, ring, H); const cr = ring.map(p => [p[0] * 0.85, p[1] * 0.85]); for (let i = 0; i < 4; i++) G.prism(m.glow, offsetRing(ring, 0.25), H - 6 - i * 10, H - 5.6 - i * 10, { smooth: true, col: [2.8, 0.6, 2.2] });
      G.prism(m.glassRail, cr, H, H + 14, { smooth: true }); G.prism(m.glow, cr.map(p => [p[0] * 0.98, p[1] * 0.98]), H + 13.6, H + 14, { col: [2.8, 0.6, 2.2] }); G.cyl(m.frame, 0, H + 14, 0, 0.9, 34, 8); aviation(G, 0, H + 48, 0); } },
    { name: 'Helix Tower', kind: 'Supertall · 96 floors', lot: 80, build(G, r) { const m = M(), fac = facadeMat('blue'), H = 96 * FLOOR, b0 = 10, base = R(34, 26, 8, 4);
      podium(G, R(52, 46, 8), b0, m); lobbyGlow(G, 52, 46, m); const chunk = 3, n = Math.floor((H - b0) / (FLOOR * chunk));
      for (let f = 0; f < n; f++) { const y = b0 + f * FLOOR * chunk, ring = poly.rot(base, f / n * Math.PI * 1.25); G.prism(fac, ring, y, y + FLOOR * chunk, { v0: f * FLOOR * chunk, smooth: true }); G.prism(m.glow, offsetRing(ring, 0.15), y + FLOOR * chunk - 0.3, y + FLOOR * chunk, { col: f % 4 === 0 ? [2.6, 0.4, 2.0] : [0.3, 1.2, 2.4] }); }
      const top = b0 + n * FLOOR * chunk, tr = poly.rot(base, Math.PI * 1.25); G.cap(m.roof, tr, top); roofKit(G, tr, top, m, r); G.cyl(m.frame, 0, top + 4, 0, 1.1, 36, 8); aviation(G, 0, top + 40, 0); } },
    { name: 'Cyber Monolith', kind: 'Supertall · 100 floors', lot: 70, build(G, r) { const m = M(), fac = facadeMat('dark'), H = 100 * FLOOR, b0 = 12, ring = poly.rect(40, 26);
      podium(G, R(52, 40, 4), b0, m); lobbyGlow(G, 52, 40, m); G.prism(fac, ring, b0, H); G.cap(m.roof, ring, H); fins(G, ring, b0, H, 4, 0.6, m.frame); ledges(G, () => ring, b0, H, 4, 0.3, m.frame);
      for (const x of [-14, -7, 0, 7, 14]) for (const sd of [1, -1]) G.box(m.glow, x, b0 + 4, sd * 13.15, 0.35, H - b0 - 8, 0.12, 0, x === 0 ? [2.8, 0.3, 1.6] : [0.2, 1.4, 2.8]);
      for (const sd of [1, -1]) G.box(m.glow, sd * 20.15, b0 + 4, 0, 0.12, H - b0 - 8, 0.35, 0, [2.8, 0.3, 1.6]);
      G.box(m.frame, 0, H, 0, 36, 10, 22); G.box(m.glow, 0, H + 2, 11.06, 32, 6, 0.1, 0, [2.8, 0.25, 1.6]); G.box(m.glow, 0, H + 2, -11.06, 32, 6, 0.1, 0, [0.2, 1.6, 2.8]); aviation(G, 0, H + 12, 0); } },
    { name: 'Hourglass Tower', kind: 'Supertall · 84 floors', lot: 80, build(G, r) { const m = M(), fac = facadeMat('teal'), H = 84 * FLOOR, b0 = 10;
      podium(G, R(54, 46, 10), b0, m); lobbyGlow(G, 54, 46, m); const k = (y) => { const t = (y - b0) / (H - b0); return 1 - 0.32 * Math.sin(t * Math.PI); }, ringAt = (y) => R(36 * k(y), 30 * k(y), 10 * k(y), 5);
      const N = 28; for (let i = 0; i < N; i++) { const y0 = b0 + i / N * (H - b0), y1 = b0 + (i + 1) / N * (H - b0); G.loft(fac, ringAt(y0), ringAt(y1), y0, y1, { smooth: true }); }
      balconies(G, ringAt, b0, H, { every: 3, depth: 1.0 }); for (let y = b0 + 20; y < H; y += 30) G.prism(m.glow, offsetRing(ringAt(y), 1.1), y + 1.27, y + 1.4, { smooth: true, col: [0.3, 2.6, 2.2] });
      G.cap(m.roof, ringAt(H), H); G.prism(m.glow, offsetRing(ringAt(H), 0.1), H, H + 0.6, { smooth: true, col: [0.3, 2.6, 2.2] }); roofKit(G, ringAt(H), H, m, r); aviation(G, 0, H + 8, 0); } },
    { name: 'Split Tower', kind: 'Supertall · 90 floors', lot: 80, build(G, r) { const m = M(), fac = facadeMat('silver'), fac2 = facadeMat('blue'), H = 90 * FLOOR, b0 = 12;
      podium(G, R(56, 44, 6), b0, m); lobbyGlow(G, 56, 44, m);
      for (const sd of [-1, 1]) { const h = sd < 0 ? H : H - 9 * FLOOR, ring = poly.rect(19, 30).map(p => [p[0] + sd * 11, p[1]]); G.prism(sd < 0 ? fac : fac2, ring, b0, h); G.cap(m.roof, ring, h); ledges(G, () => ring, b0, h, 3, 0.3, m.frame); G.box(m.glow, sd * 11, h, 0, 19.4, 0.5, 30.4, 0, [2.6, 0.4, 2.2]); aviation(G, sd * 11, h + 2, 0); }
      G.box(m.glow, 0, b0, 15.1, 2.8, H - 9 * FLOOR - b0, 0.1, 0, [2.6, 0.4, 2.2]); G.box(m.glow, 0, b0, -15.1, 2.8, H - 9 * FLOOR - b0, 0.1, 0, [0.3, 1.6, 2.8]);
      for (let y = b0 + 40; y < H - 40; y += 60) { G.box(m.glassRail, 0, y, 0, 4, 5, 14); G.box(m.frame, 0, y - 0.5, 0, 4.4, 0.5, 14.4); } } },
    { name: 'Lantern Tower', kind: 'Supertall · 76 floors', lot: 70, build(G, r) { const m = M(), fac = facadeMat('bronze'), H = 76 * FLOOR, b0 = 9, ring = ccw(poly.circle(19, 8));
      podium(G, R(50, 44, 8), b0, m); lobbyGlow(G, 50, 44, m); G.prism(fac, ring, b0, H); fins(G, ring, b0, H, 3, 0.5, m.frame); for (let y = b0 + 3 * FLOOR; y < H; y += 3 * FLOOR) G.prism(m.frame, offsetRing(ring, 0.25), y - 0.2, y);
      G.cap(m.roof, ring, H); const cage = ring.map(p => [p[0] * 0.8, p[1] * 0.8]); G.prism(m.glow, cage, H, H + 22, { col: [2.6, 1.6, 0.5] }); for (const p of ring) G.box(m.frame, p[0] * 0.84, H, p[1] * 0.84, 0.7, 24, 0.7);
      G.cap(m.frame, offsetRing(ring, 0.4), H + 24); G.cyl(m.frame, 0, H + 24, 0, 0.8, 26, 8); aviation(G, 0, H + 51, 0); } },
    { name: 'Sky Garden Stack', kind: 'Supertall · 72 floors', lot: 80, build(G, r) { const m = M(), fac = facadeMat('white'), fac2 = facadeMat('teal'), grass = solid('skygrass', 0x3d7a3a, 0.9, 0);
      podium(G, R(54, 44, 6), 10, m); lobbyGlow(G, 54, 44, m); let y = 10;
      for (let i = 0; i < 6; i++) { const h = 12 * FLOOR - 4, ox = (i % 2 ? 4 : -4), oz = (i % 3 - 1) * 3, ring = R(32, 26, 3, 3).map(p => [p[0] + ox, p[1] + oz]); G.prism(i % 2 ? fac2 : fac, ring, y, y + h, { smooth: true }); fins(G, ring, y, y + h, 2.4, 0.4, m.frame);
        G.cap(grass, ring, y + h); for (let t = 0; t < 4; t++) G.cyl(grass, ox + (t - 1.5) * 6, y + h, oz + (t % 2 ? 4 : -4), 1.6, 3.2, 8); G.prism(m.glassRail, offsetRing(ring, -0.1), y + h, y + h + 1.2); G.prism(m.glow, offsetRing(ring, 0.05), y + h - 0.4, y + h - 0.1, { col: [0.5, 2.6, 1.0] }); y += h + 4;
        if (i < 5) { const core = R(12, 12, 2, 2); G.prism(m.concrete, core, y - 4, y); } }
      aviation(G, 0, y + 2, 0); } },
    { name: 'Obsidian Shard', kind: 'Supertall · 95 floors', lot: 80, build(G, r) { const m = M(), fac = facadeMat('dark'), H = 95 * FLOOR, b0 = 10;
      podium(G, R(54, 46, 6), b0, m); lobbyGlow(G, 54, 46, m); const ringAt = (y) => { const t = W.clamp((y - b0) / (H - b0), 0, 1); return poly.rot(poly.rect(40 * (1 - t * 0.82), 30 * (1 - t * 0.7)), t * 0.35); };
      const N = 26; for (let i = 0; i < N; i++) { const y0 = b0 + i / N * (H - b0), y1 = b0 + (i + 1) / N * (H - b0); G.loft(fac, ringAt(y0), ringAt(y1), y0, y1); }
      for (let i = 0; i < N; i++) { const y0 = b0 + i / N * (H - b0), ra = ringAt(y0), rb = ringAt(b0 + (i + 1) / N * (H - b0)); for (let c = 0; c < 4; c++) { const a = ra[c], b = rb[c], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; G.box(m.glow, mx, y0, mz, 0.45, (H - b0) / N, 0.45, 0, [2.8, 0.2, 0.9]); } }
      G.cap(m.roof, ringAt(H), H); G.cyl(m.glow, 0, H, 0, 0.5, 26, 8, [2.8, 0.2, 0.9]); aviation(G, 0, H + 27, 0); } }
  ];
  BL.DESIGNS = DESIGNS;
  BL._ = { Geo, M, solid, poly, rotp, ccw, facadeMat, offsetRing: (r, d) => BL.helpers.offsetRing(r, d), mats, FLOOR, label };
  // pitched roof (gable along x)
  function roof(G, x, y, z, w, d, h, mat) {
    const A = [x - w / 2, y, z - d / 2], B = [x + w / 2, y, z - d / 2], C = [x + w / 2, y + h, z], D = [x - w / 2, y + h, z], E = [x - w / 2, y, z + d / 2], F = [x + w / 2, y, z + d / 2];
    const n1 = new THREE.Vector3(0, d / 2, -h).normalize().toArray(), n2 = new THREE.Vector3(0, d / 2, h).normalize().toArray();
    G.quad(mat, B, A, D, C, n1, [0, 0, 1, 1]); G.quad(mat, E, F, C, D, n2, [0, 0, 1, 1]);
    G.tri(mat, A, E, D, [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], [0, 0], [1, 0], [0.5, 1]); G.tri(mat, F, B, C, [1, 0, 0], [1, 0, 0], [1, 0, 0], [0, 0], [1, 0], [0.5, 1]);
  }
  // simple houses: window panes on the street side (+z) and back, lit at night
  function windows(G, w, d, ys, m, ox, oy) {
    ox = ox || 0; oy = oy || 0;
    for (const y of ys) for (let x = -w / 2 + 1.6; x <= w / 2 - 1.6; x += 2.6) for (const s of [1, -1]) {
      const lit = W.hash(Math.round(x * 10 + ox * 7), Math.round(y * 10), s + 5) < 0.45;
      G.box(m.white, ox + x, oy + y - 0.12, s * (d / 2 + 0.03), 1.5, 1.7, 0.08);
      G.box(lit ? m.glow : m.dark, ox + x, oy + y, s * (d / 2 + 0.08), 1.2, 1.4, 0.04, 0, lit ? [1.7, 1.25, 0.8] : [1, 1, 1]);
    }
  }

  // ---------------- labels ----------------
  function label(scene, n, name, kind, x, y, z) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d');
    g.fillStyle = 'rgba(8,10,18,0.82)'; g.fillRect(0, 0, 512, 160); g.fillStyle = '#ff2bd6'; g.fillRect(0, 0, 12, 160);
    g.fillStyle = '#ff2bd6'; g.font = '900 72px Inter, system-ui, sans-serif'; g.fillText('#' + n, 32, 86);
    g.fillStyle = '#fff'; g.font = '700 34px Inter, system-ui, sans-serif'; g.fillText(name, 32 + (n >= 10 ? 130 : 96), 70);
    g.fillStyle = '#9fe9ff'; g.font = '500 24px Inter, system-ui, sans-serif'; g.fillText(kind, 32 + (n >= 10 ? 130 : 96), 112);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, fog: false, depthWrite: false })); s.scale.set(9.6, 3, 1); s.position.set(x, y, z); scene.add(s);
  }

  // ---------------- showroom street ----------------
  BL.buildShowroom = function (scene) {
    // the showroom lives in York City ('quiet blocks in the shadow of rising towers'); Tuski stays a stone town
    let T0 = W.CITIES.find(c => c.id === (W.City ? 'alka' : 'tanop')); let y0 = T0.y + 0.25;
    // buildings on BOTH sides of the street (balanced), so the boulevard is half as long
    const sideOf = [], cur = { 1: 0, '-1': 0 }; DESIGNS.forEach((d, i) => { const sd = cur[1] <= cur[-1] ? 1 : -1; sideOf[i] = sd; cur[sd] += d.lot; });
    const total = Math.max(cur[1], cur[-1]);
    // search the city pad for a straight corridor that is dry land end to end (street + building lots + margin)
    const search = (T0) => {
      let best = null;
    for (let gx = -1600; gx <= 1600; gx += 100) for (let gz = -500; gz <= 500; gz += 50) for (const da of [0, 0.15, -0.15, 0.3, -0.3]) {
      const a = T0.rot + da, cx = T0.x + gx * Math.cos(-T0.rot) - gz * Math.sin(-T0.rot), cz = T0.z + gx * Math.sin(-T0.rot) + gz * Math.cos(-T0.rot);
      const dir = [Math.cos(-a), Math.sin(-a)], side = [-dir[1], dir[0]]; let worst = 1e9;
      for (let k = -total / 2 - 80; k <= total / 2 + 80 && worst > -5; k += 40) for (const o of [-115, -80, -40, 0, 40, 80, 115]) { const x = cx + dir[0] * k + side[0] * o, z = cz + dir[1] * k + side[1] * o; worst = Math.min(worst, W.Terrain.height(x, z) - (T0.y - 0.8), W.cityWeight(x, z, 300) - 0.97 < 0 ? -1 : 9); }
      const score = worst - Math.hypot(gx, gz) * 0.0005; if (!best || score > best.score) best = { score, cx, cz, dir, side };
    }
      return best; };
    let best = search(T0);
    if (W.City) for (const id of ['alka', 'ashino', 'dagger', 'york', 'souletson']) { if (best && best.score >= 0) break; T0 = W.CITIES.find(c => c.id === id); y0 = T0.y + 0.25; best = search(T0); }
    BL.showroomCity = T0.id; BL.showroomCityName = T0.name;
    const T = { x: best.cx, z: best.cz }, dir = best.dir, side = best.side;
    const start = -total / 2, rot = -Math.atan2(dir[1], dir[0]); // three.js rot.y so local +x maps to dir
    BL.showroom = { x: T.x, z: T.z, dir, side, len: total, y: y0 };
    // ---- the line of designs first (so the street knows where every driveway meets the sidewalk) ----
    const toStreet = (wx, wz) => { const dx = wx - T.x, dz = wz - T.z, c = Math.cos(rot), s = Math.sin(rot); return [dx * c - dz * s, dx * s + dz * c]; };
    const drives = [], L = total + 120, x0 = start - 60, R = W.Roads.mats();
    const xs = { 1: start + (total - cur[1]) / 2, '-1': start + (total - cur[-1]) / 2 }, rnd = W.rng(42);
    DESIGNS.forEach((d, i) => {
      const sd = sideOf[i], x = xs[sd], cx = x + d.lot / 2, setback = d.setback || (16 + (d.lot > 40 ? 26 : 10)), p = rotp([cx, sd * setback], rot, T.x, T.z), G = new Geo(p[0], y0 + 0.02, p[1], sd > 0 ? rot + Math.PI : rot);
      G.front = setback - 12; G.lineY = 0.15;
      d.build(G, rnd); G.build(scene); if (G.solid) W.addSolid(Object.assign({ x: G.o[0], z: G.o[2], c: G.c, s: G.s }, G.solid)); else registerSolid(G); if (G.lawn) W.lawns.push(Object.assign({ x: G.o[0], z: G.o[2], c: G.c, s: G.s }, G.lawn)); if (G.trees) for (const t of G.trees) { const p = G.tw(t[1], 0, t[2]); W.Veg.addStatic(t[0], p[0], W.Terrain.height(p[0], p[2]) - 0.1, p[2], t[3]); }
      const grot = Math.atan2(G.s, G.c); for (const r of G.paved || []) W.pave(G.o[0], G.o[2], grot, r[0], r[1], r[2], r[3]);
      for (const dr of G.drives || []) { const w = G.tw(dr.x, 0, G.front); drives.push({ x: toStreet(w[0], w[2])[0], w: dr.w, sd }); }
      let lx = cx; const myDr = (G.drives || []).map(dr => { const w = G.tw(dr.x, 0, G.front); return toStreet(w[0], w[2])[0]; }); for (const dx of myDr) if (Math.abs(lx - dx) < 4.5) lx = dx + (dx > cx ? -6 : 6);
      const lp = rotp([lx, sd * 11.5], rot, T.x, T.z); label(scene, i + 1, d.name, d.kind, lp[0], y0 + 3.6, lp[1]);
      d.at = { x: lp[0], z: lp[1] }; xs[sd] += d.lot;
    });
    // ---- street: asphalt + markings, continuous curbs and sidewalks with proper driveway crossings and crosswalks ----
    const road = new Geo(T.x, y0, T.z, rot), mark = new THREE.MeshBasicMaterial({ color: 0xd8d3b0, vertexColors: true });
    road.quad(R.asphalt, [x0, 0, 7], [x0 + L, 0, 7], [x0 + L, 0, -7], [x0, 0, -7], [0, 1, 0], [0, 0, L / 6, 14 / 6]);
    const crossX = [start + total * 0.25, start + total * 0.75].map(cx => { // nudge crosswalks off any driveway
      let best = cx; for (let k = 0; k < 40; k++) { const t = cx + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 1.5; if (!drives.some(d => Math.abs(d.x - t) < d.w / 2 + 3.5)) { best = t; break; } } return best; });
    for (let x = x0 + 2; x < x0 + L - 3; x += 9) { if (crossX.some(c => Math.abs(x + 2.25 - c) < 4)) continue; road.quad(mark, [x, 0.02, 0.12], [x + 4.5, 0.02, 0.12], [x + 4.5, 0.02, -0.12], [x, 0.02, -0.12], [0, 1, 0], [0, 0, 1, 1]); }
    for (const sd of [-1, 1]) road.quad(mark, [x0, 0.02, sd * 6.2 + 0.07], [x0 + L, 0.02, sd * 6.2 + 0.07], [x0 + L, 0.02, sd * 6.2 - 0.07], [x0, 0.02, sd * 6.2 - 0.07], [0, 1, 0], [0, 0, 1, 1]);
    const wp = (lx, lz) => rotp([lx, lz], rot, T.x, T.z), nrm = (sd) => { const a = wp(0, sd), b = wp(0, 0); return [a[0] - b[0], a[1] - b[1]]; };
    for (const sd of [-1, 1]) {
      const n = nrm(sd), A = wp(x0, sd * 7), B = wp(x0 + L, sd * 7);
      let path = RD_().joinPaths(RD_().pathLine(A[0], A[1], B[0], B[1], n[0], n[1], y0, 0.5));
      for (const c of crossX) { const q = wp(c, sd * 7); RD_().markDrop(path, q[0], q[1], 1.6); }
      for (const d of drives) if (d.sd === sd) { const q = wp(d.x, sd * 7); RD_().markDrop(path, q[0], q[1], d.w / 2, false); }
      RD_().edge(road.__world || (road.__world = new Geo(0, 0, 0, 0)), path, { walk: 4.75 });
    }
    for (const c of crossX) { const q = wp(c, 0), u = nrm(1); RD_().zebra(road.__world, q[0], q[1], u[0], u[1], 14, 3.2, y0); }
    // street lamps (kept off driveways and crosswalks) and street trees in grates on the far side
    const clear = (lx, sd) => !crossX.some(c => Math.abs(lx - c) < 3) && !drives.some(d => d.sd === sd && Math.abs(d.x - lx) < d.w / 2 + 1.2);
    for (let x = x0 + 10; x < x0 + L; x += 32) for (const sd of [-1, 1]) { let lx = x; for (let k = 0; k < 12 && !clear(lx, sd); k++) lx += 1.5; const z = sd * 7.6; road.cyl(m0().frame, lx, 0.17, z, 0.12, 9, 8); road.box(m0().frame, lx, 9, z - sd * 1.2, 0.15, 0.15, 2.6); road.box(m0().glow, lx, 8.85, z - sd * 2.3, 0.9, 0.12, 0.4, 0, [2.2, 1.9, 1.4]); BL.lamps.push(road.tw(lx, 8.6, z - sd * 2.3)); }
    if (false) for (let x = x0 + 22; x < x0 + L - 10; x += 16) { if (!clear(x, -1) || (x - x0 - 10) % 32 < 3) continue; const p = wp(x, -10.2); road.box(m0().dark, x, 0.17, -10.2, 1.5, 0.02, 1.5); W.Veg.addStatic('maple', p[0], y0 + 0.16, p[1], 0.7); }
    road.build(scene, false); road.__world.build(scene, false);
    W.addSurface({ x: T.x, z: T.z, c: Math.cos(rot), s: Math.sin(rot), hx: L / 2, hz: 12, road: 7.2, y: y0, top: 0, walk: 0.17 });
    W.exclude(T.x, T.z, rot, total / 2 + 64, 125); W.pave(T.x, T.z, rot, x0, x0 + L, -12.1, 12.1);
  };
  const m0 = () => M(), RD_ = () => W.Roads;
  BL.lamps = [];

  // ---------------- per-frame: night windows, blinking aviation lights, reflections ----------------
  let blinkMesh = null, envT = -99;
  BL.finish = function (scene) {
    if (BL.blinkers.length) { const g = new THREE.SphereGeometry(0.6, 8, 6), m = new THREE.MeshBasicMaterial({ color: 0xff2020 }); blinkMesh = new THREE.InstancedMesh(g, m, BL.blinkers.length); blinkMesh.frustumCulled = false; const M4 = new THREE.Matrix4(); BL.blinkers.forEach((b, i) => { M4.makeTranslation(b[0], b[1], b[2]); blinkMesh.setMatrixAt(i, M4); }); scene.add(blinkMesh); }
    // reflection source: just the sky dome
    BL.envScene = new THREE.Scene(); const sky = new THREE.Mesh(W.Sky.mesh.geometry, W.Sky.mesh.material); BL.envScene.add(sky);
    BL.pmrem = new THREE.PMREMGenerator(W.renderer);
  };
  const syncIntr = () => { const d = W.Settings && W.Settings.data; BL.intr.value = d && (d.windows !== undefined ? d.windows : /ultra|extreme/.test(d.preset)) ? 1 : 0; };
  if (W.on) W.on('settings', syncIntr);
  BL.update = function (dt, t) { if (BL._si === undefined) { BL._si = 1; syncIntr(); }
    const night = W.Sky.cur.stars, k = 0.08 + 0.92 * night;
    for (const m of BL.emissive) m.emissiveIntensity = k * 1.6;
    // share of windows lit, by hour: lights come on at dusk, peak in the evening, thin out after midnight
    const h = W.Sky.hour, OC = [[0, 0.3], [2, 0.18], [4, 0.1], [6, 0.18], [8, 0.25], [17, 0.25], [19, 0.45], [21, 0.52], [23, 0.4], [24, 0.3]];
    let i = 0; while (i < OC.length - 2 && h >= OC[i + 1][0]) i++; BL.occ.value = W.lerp(OC[i][1], OC[i + 1][1], (h - OC[i][0]) / (OC[i + 1][0] - OC[i][0]));
    if (mats.glow) mats.glow.color.setScalar(0.35 + 0.65 * night);
    if (blinkMesh) blinkMesh.material.color.setRGB(Math.sin(t * 3) > 0.4 ? 3 : 0.15, 0.05, 0.05);
    // re-capture sky reflections when the light changes
    if (BL.pmrem && Math.abs(W.Sky.hour - envT) > 0.4 && Math.abs(W.Sky.hour - envT) < 23.6) {
      envT = W.Sky.hour; const rt = BL.pmrem.fromScene(BL.envScene, 0, 0.1, 30000); if (BL.envRT) BL.envRT.dispose(); BL.envRT = rt; for (const m of BL.envMats) { m.envMap = rt.texture; m.needsUpdate = true; } if (mats.rail) mats.rail.envMap = rt.texture;
    }
  };
  // ---------------- solids (walls you bump into) and walkable surfaces ----------------
  W.solids = []; W.surfaces = [];
  function registerSolid(G) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const k in G.parts) { const p = G.parts[k].p; for (let i = 0; i < p.length; i += 3) { const y = p[i + 1] - G.o[1]; if (y < 0.6 || y > 5) continue; const dx = p[i] - G.o[0], dz = p[i + 2] - G.o[2], lx = dx * G.c - dz * G.s, lz = dx * G.s + dz * G.c; x0 = Math.min(x0, lx); x1 = Math.max(x1, lx); z0 = Math.min(z0, lz); z1 = Math.max(z1, lz); } }
    if (x1 > x0) W.addSolid({ x: G.o[0], z: G.o[2], c: G.c, s: G.s, x0, x1, z0, z1 });
  }
  BL.registerSolid = registerSolid;
  // ---- spatial hash for oriented rectangles (exclusions, lawns, paving, walkable surfaces) ----
  // every rect: { x, z, c, s } + either centred half-sizes (hx, hz) or local bounds (x0, x1, z0, z1)
  const CELL = 64;
  function RectIndex() { this.cells = new Map(); this.all = []; }
  RectIndex.prototype.add = function (e) {
    const lx0 = e.x0 !== undefined ? e.x0 : -e.hx, lx1 = e.x1 !== undefined ? e.x1 : e.hx, lz0 = e.z0 !== undefined ? e.z0 : -e.hz, lz1 = e.z1 !== undefined ? e.z1 : e.hz;
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const [lx, lz] of [[lx0, lz0], [lx1, lz0], [lx1, lz1], [lx0, lz1]]) { const wx = e.x + lx * e.c + lz * e.s, wz = e.z - lx * e.s + lz * e.c; a0 = Math.min(a0, wx); a1 = Math.max(a1, wx); b0 = Math.min(b0, wz); b1 = Math.max(b1, wz); }
    for (let j = Math.floor(b0 / CELL); j <= Math.floor(b1 / CELL); j++) for (let i = Math.floor(a0 / CELL); i <= Math.floor(a1 / CELL); i++) { const k = i * 100003 + j; let l = this.cells.get(k); if (!l) this.cells.set(k, l = []); l.push(e); }
    this.all.push(e); return e;
  };
  RectIndex.prototype.at = function (x, z) { return this.cells.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)) || EMPTY; };
  const EMPTY = [];
  W.RectIndex = RectIndex;
  const local = (e, x, z) => { const dx = x - e.x, dz = z - e.z; return [dx * e.c - dz * e.s, dx * e.s + dz * e.c]; };
  const inside = (e, x, z) => { const [lx, lz] = local(e, x, z); return e.x0 !== undefined ? lx > e.x0 && lx < e.x1 && lz > e.z0 && lz < e.z1 : Math.abs(lx) < e.hx && Math.abs(lz) < e.hz; };
  W.surfIx = new RectIndex();
  // walkable surfaces: either the showroom-style road band (road / top / walk) or a flat pad { flat: height above y }
  W.addSurface = function (s) { W.surfaces.push(s); W.surfIx.add(s); return s; };
  // elevated surfaces (bridges, highway decks, ramps) only count when the feet are near or above them (y = feet height)
  W.groundAt = function (x, z, y) {
    let h = W.Terrain.height(x, z);
    for (const s of W.surfIx.at(x, z)) { if (!inside(s, x, z)) continue; if (s.elev && (y === undefined || y < s.y + (s.flat || 0) - 1.2)) continue; if (s.flat !== undefined) { h = Math.max(h, s.y + s.flat); continue; } const lz = Math.abs(local(s, x, z)[1]); h = Math.max(h, s.y + (lz > s.road ? s.walk : s.top)); }
    if (W.Net) { const nh = W.Net.height(x, z, y), L = W.Net.last;
      // on a road the road surface wins: terrain bumps under/through the asphalt never stop the car or the player
      if (L && L.road && nh > -1e8 && h > nh && h - nh < 3 && (y === undefined || y > nh - 1.5)) { let hs = nh; for (const s of W.surfIx.at(x, z)) { if (!inside(s, x, z) || s.elev) continue; hs = Math.max(hs, s.flat !== undefined ? s.y + s.flat : s.y + s.top); } return hs; }
      h = Math.max(h, nh); }
    return h;
  };
  W.solidIx = new RectIndex();
  W.addSolid = function (s) { W.solids.push(s); W.solidIx.add(Object.assign(s, { x0: s.x0 - 1, x1: s.x1 + 1, z0: s.z0 - 1, z1: s.z1 + 1, _p: [s.x0, s.x1, s.z0, s.z1] })); return s; };
  // y = feet height of whatever is moving; solids with a height range (piers under a deck) only block at that level
  const loose = { n: 0, list: [] };
  W.pushOut = function (pos, r, y) {
    for (const s of W.solidIx.at(pos.x, pos.z)) {
      if (s.dead || (y !== undefined && s.y1 !== undefined && (y > s.y1 || y < s.y0 - 2))) continue; const b = s._p;
      if (y !== undefined && s.y1 === undefined && Math.min(b[1] - b[0], b[3] - b[2]) < 3) { if (s._g === undefined) s._g = W.Terrain.height(s.x, s.z); if (y > s._g + 5) continue; }   // small things on the ground never block a deck above them
      const dx = pos.x - s.x, dz = pos.z - s.z, lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c; if (lx < b[0] - r || lx > b[1] + r || lz < b[2] - r || lz > b[3] + r) continue;
      const d = [lx - (b[0] - r), (b[1] + r) - lx, lz - (b[2] - r), (b[3] + r) - lz], m = Math.min(...d); let nx = lx, nz = lz;
      if (m === d[0]) nx = b[0] - r; else if (m === d[1]) nx = b[1] + r; else if (m === d[2]) nz = b[2] - r; else nz = b[3] + r;
      pos.x = s.x + nx * s.c + nz * s.s; pos.z = s.z - nx * s.s + nz * s.c;
    }
    // solids pushed straight into W.solids (not via addSolid) aren't in the spatial index: keep just those in a small cached list
    // instead of walking every solid in the world on every call (this was the biggest per-frame CPU cost)
    if (loose.n !== W.solids.length) { for (let i = loose.n; i < W.solids.length; i++) if (!W.solids[i]._p) loose.list.push(W.solids[i]); if (W.solids.length < loose.n) loose.list = W.solids.filter(q => !q._p); loose.n = W.solids.length; }
    for (const s of loose.list) { if (s._p) continue;
      const dx = pos.x - s.x, dz = pos.z - s.z; if (Math.abs(dx) > 200 || Math.abs(dz) > 200) continue;
      const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c; if (lx < s.x0 - r || lx > s.x1 + r || lz < s.z0 - r || lz > s.z1 + r) continue;
      // push out through the nearest side
      const d = [lx - (s.x0 - r), (s.x1 + r) - lx, lz - (s.z0 - r), (s.z1 + r) - lz], m = Math.min(...d); let nx = lx, nz = lz;
      if (m === d[0]) nx = s.x0 - r; else if (m === d[1]) nx = s.x1 + r; else if (m === d[2]) nz = s.z0 - r; else nz = s.z1 + r;
      pos.x = s.x + nx * s.c + nz * s.s; pos.z = s.z - nx * s.s + nz * s.c;
    }
  };
  // grass / tree exclusion zones (oriented rectangles)
  W.excl = []; const exIx = new RectIndex(), lawnIx = new RectIndex(), pavedIx = new RectIndex();
  W.exclude = function (x, z, rot, hx, hz, hard) { if (hard) return W.pave(x, z, rot, -hx, hx, -hz, hz); const e = { x, z, c: Math.cos(rot), s: Math.sin(rot), hx, hz }; W.excl.push(e); exIx.add(e); };
  // lawns re-allow grass inside an exclusion; paved rects (driveways, walks, patios) always win over lawns
  W.lawns = { push(l) { lawnIx.add(l); } };
  W.pave = function (x, z, rot, x0, x1, z0, z1) { pavedIx.add({ x, z, c: Math.cos(rot), s: Math.sin(rot), x0, x1, z0, z1 }); };
  const any = (ix, x, z) => { for (const e of ix.at(x, z)) if (inside(e, x, z)) return true; return false; };
  W.roadAt = function (x, z) { return any(pavedIx, x, z); }; W._pavedAt = (x, z) => pavedIx.at(x, z).filter(e => inside(e, x, z)).map(e => [e.x | 0, e.z | 0, e.x0 | 0, e.x1 | 0, e.z0 | 0, e.z1 | 0]);
  W.lawnAt = function (x, z) { return any(lawnIx, x, z) && !any(pavedIx, x, z); };
  // anything already built here? (used by the city filler to keep clear of the showroom, lab, dyke...)
  W.blockedHard = function (x, z) { return any(exIx, x, z) || any(pavedIx, x, z); };
  W.blocked = function (x, z) { return any(exIx, x, z) || any(lawnIx, x, z) || any(pavedIx, x, z); };
  W.excluded = function (x, z) { if (any(pavedIx, x, z)) return true; if (any(lawnIx, x, z)) return false; if (any(exIx, x, z)) return true; return !!(W.builtCity && W.cityWeight(x, z, 200) > 0.6 && W.builtCity(x, z)); };
})();
