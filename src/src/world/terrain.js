// =====================================================================
// Terrain: heightfield (10 m grid) generated from the sketch coastline,
// hills, ridged mountain ranges, swamps, flattened city pads and the
// Souletson castle hill. Rendered as 400 m chunks with 5 LOD levels,
// skirts against cracks, per-vertex biome albedo + 4-way detail splat.
// =====================================================================
(function () {
  const W = window.W, STEP = 10, N = W.SIZE / STEP + 1, CH = 400, NCH = W.SIZE / CH;
  const T = (W.Terrain = { STEP, N });
  let H = null;

  // ---------------- natural height ----------------
  T.raw = function (x, z) {
    let d = W.coastDist(x, z) + W.noise(x / 650, z / 650) * 28 + W.noise(x / 170, z / 170) * 9;
    // land that touched the edge of the sketch gets a natural coastline instead of a straight cut
    const edge = W.HALF - Math.max(Math.abs(x), Math.abs(z)) - 220 + W.noise(x / 500 + 3, z / 500 - 2) * 140 + W.noise(x / 140, z / 140) * 35; d = Math.min(d, edge);
    if (d < 0) return Math.max(-42, -0.8 + d * 0.07 + W.noise(x / 300, z / 300) * 1.5);
    const bio = W.biomeAt(x, z);
    const beachW = 55 + bio.s * 120;
    let h = 0.7 + Math.min(d, beachW) * (2.2 / beachW);
    const inland = W.smooth(beachW * 0.6, 700, d);
    // rolling hills; the north is wilder, the dry west flatter
    const amp = 18 + 60 * W.smooth(-0.3, 0.6, W.fbm(x / 5200, z / 5200, 2)) + bio.n * 45 - bio.d * 8;
    const hills = (W.fbm(x / 1500, z / 1500, 5) * 0.5 + 0.5) * amp;
    // mountain ranges (ridged), strongest in the north highlands and the open interior
    const mMask = W.smooth(0.12, 0.5, W.fbm(x / 3600 + 11, z / 3600 - 7, 3) + bio.n * 0.25) * W.smooth(500, 1500, d);
    const peaks = Math.pow(W.ridged(x / 1500, z / 1500, 5), 1.7) * (420 + bio.n * 220) * mMask;
    // more relief: rolling folds, eroded gullies, rocky knolls, coastal bluffs and fine bumps so open land never reads as flat
    const folds = W.fbm(x / 430 + 5, z / 430 - 3, 4) * (26 + bio.n * 18 - bio.d * 8);
    const gully = -Math.pow(1 - Math.abs(W.noise(x / 900 - 7, z / 900 + 2)), 6) * (16 + bio.n * 12);
    const knoll = Math.pow(W.ridged(x / 260 + 9, z / 260 + 4, 3), 2.2) * 44 * W.smooth(0.15, 0.55, W.fbm(x / 1800 - 4, z / 1800, 2) + 0.2);
    const bluff = W.smooth(0.25, 0.6, W.noise(x / 1400 + 1, z / 1400 - 5)) * W.smooth(beachW * 0.7, beachW + 45, d) * (14 + bio.n * 16);
    const fine = W.noise(x / 85, z / 85) * 4.2 + W.noise(x / 37, z / 37) * 1.2;
    h += (hills + peaks + folds + gully + knoll + fine) * inland + bluff;
    // swamps sit just above water
    if (bio.sw > 0.05) { const pond = W.fbm(x / 140, z / 140, 3) * 0.5 + 0.5; h = W.lerp(h, -0.9 + pond * 2.9 + W.noise(x / 30, z / 30) * 0.15, W.smooth(0.1, 0.65, bio.sw)); }
    // cities: flat pads that blend into the land
    const cw = W.cityWeight(x, z, 420);
    if (cw > 0 && d > -20) {
      const c = W._city; let base = c.y;
      if (c.castle) { const dd = Math.hypot(x - c.x, z - c.z); base += 34 * (1 - W.smooth(60, 230, dd)); if (dd < 75) base = c.y + 34; }
      // real ground in town: rolling streets and hills (only rising, and fading out near the shore so nothing floods)
      if (c.id === 'tanop' || c.id === 'tuski') { const amp = c.id === 'tuski' ? 22 : 15, rel = (W.fbm(x / 1250 + 3, z / 1250 - 1, 3) * 0.5 + 0.5) * amp + (W.noise(x / 430 - 2, z / 430 + 5) * 0.5 + 0.5) * amp * 0.3; base += rel * W.smooth(140, 700, d); }
      h = W.lerp(h, base + W.noise(x / 400, z / 400) * 0.12, W.smooth(0, 1, cw));
    }
    return h;
  };

  // ---------------- build heightfield (async, with progress) ----------------
  T.generate = async function (progress) {
    H = T.H = new Float32Array(N * N);
    for (let j = 0; j < N; j++) {
      const z = -W.HALF + j * STEP;
      for (let i = 0; i < N; i++) H[j * N + i] = T.raw(-W.HALF + i * STEP, z);
      if (j % 64 === 0) { progress(j / N); await new Promise(r => setTimeout(r, 0)); }
    }
    // light smoothing pass on land to remove grid noise
    const S = new Float32Array(H);
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i; S[k] = H[k] * 0.5 + (H[k - 1] + H[k + 1] + H[k - N] + H[k + N]) * 0.125; }
    H.set(S);
  };
  T.height = function (x, z) {
    let fi = (x + W.HALF) / STEP, fj = (z + W.HALF) / STEP;
    fi = W.clamp(fi, 0, N - 1.001); fj = W.clamp(fj, 0, N - 1.001);
    const i = fi | 0, j = fj | 0, fx = fi - i, fz = fj - j, k = j * N + i;
    const a = H[k], b = H[k + 1], c = H[k + N], d = H[k + N + 1];
    if (fx + fz <= 1) return a + (b - a) * fx + (c - a) * fz;
    return d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  };
  // reshape the ground after generation (highway cuttings + embankments). fn(x, z, h) returns the new height or undefined.
  T.modify = function (x0, z0, x1, z1, fn) {
    const i0 = Math.max(0, Math.floor((x0 + W.HALF) / STEP)), i1 = Math.min(N - 1, Math.ceil((x1 + W.HALF) / STEP)), j0 = Math.max(0, Math.floor((z0 + W.HALF) / STEP)), j1 = Math.min(N - 1, Math.ceil((z1 + W.HALF) / STEP)); let n = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * N + i, v = fn(-W.HALF + i * STEP, -W.HALF + j * STEP, H[k]); if (v !== undefined && v !== H[k]) { H[k] = v; n++; } }
    if (T.chunks) for (const c of T.chunks) { if (c.cx + CH / 2 < x0 - 20 || c.cx - CH / 2 > x1 + 20 || c.cz + CH / 2 < z0 - 20 || c.cz - CH / 2 > z1 + 20) continue; for (const k in c.geos) c.geos[k].dispose(); c.geos = {}; c.geos[4] = chunkGeometry(c.ci, c.cj, 4); c.mesh.geometry = c.geos[4]; c.lod = 4; }
    if (W.Veg && W.Veg.invalidate) W.Veg.invalidate(x0, z0, x1, z1);
    return n;
  };
  T.slope = function (x, z) { const e = 4; const dx = T.height(x + e, z) - T.height(x - e, z), dz = T.height(x, z + e) - T.height(x, z - e); return Math.hypot(dx, dz) / (2 * e); };

  // ---------------- surface: albedo + splat (grass, rock, sand, snow) ----------------
  const tmp = { c: [0, 0, 0], w: [0, 0, 0, 0] };
  T.surface = function (x, z, h, sl) {
    const b = W.biomeAt(x, z), cw = W.cityWeight(x, z, 120), d = W.coastDist(x, z);
    const v = W.fbm(x / 260, z / 260, 3) * 0.5 + 0.5, v2 = W.noise(x / 37, z / 37) * 0.5 + 0.5;
    // grass colour per biome (linear-ish values)
    let gr = 0.060, gg = 0.095, gb = 0.028;                       // temperate
    gr = W.lerp(gr, 0.075, b.n); gg = W.lerp(gg, 0.085, b.n); gb = W.lerp(gb, 0.040, b.n);   // moorland
    gr = W.lerp(gr, 0.045, b.s); gg = W.lerp(gg, 0.115, b.s); gb = W.lerp(gb, 0.025, b.s);   // lush tropical
    gr = W.lerp(gr, 0.120, b.d); gg = W.lerp(gg, 0.105, b.d); gb = W.lerp(gb, 0.045, b.d);   // dry scrub
    gr = W.lerp(gr, 0.045, b.sw); gg = W.lerp(gg, 0.055, b.sw); gb = W.lerp(gb, 0.025, b.sw); // swamp mud-grass
    const k = 0.75 + v * 0.45 + (v2 - 0.5) * 0.12;
    gr *= k; gg *= k; gb *= k;
    // dry, sun-bleached grass on high ground and ridges; darker, browner earth on slopes -> relief reads from far away
    { const hk = W.smooth(25, 140, h) * (0.35 + v * 0.4) * (1 - b.s * 0.6); gr = W.lerp(gr, 0.115, hk); gg = W.lerp(gg, 0.1, hk); gb = W.lerp(gb, 0.045, hk);
      const sk = W.smooth(0.12, 0.45, sl) * 0.55; gr = W.lerp(gr, 0.07, sk); gg = W.lerp(gg, 0.06, sk); gb = W.lerp(gb, 0.035, sk); }
    // heather patches up north
    if (b.n > 0.3 && v2 > 0.62) { const hk = (v2 - 0.62) * 2 * b.n; gr = W.lerp(gr, 0.09, hk); gg = W.lerp(gg, 0.05, hk); gb = W.lerp(gb, 0.07, hk); }
    let wg = 1, wr = 0, ws = 0, wn = 0;
    const mud = W.smooth(0.45, 0.75, b.sw) * (1 - W.smooth(1.4, 2.6, h));
    // rock on steep slopes / high ground
    const rk = W.clamp(W.smooth(0.55, 0.95, sl) + W.smooth(260, 420, h) * 0.5, 0, 1);
    // sand on beaches (white in the south)
    const bw = 50 + b.s * 110, sd = h < 3.4 && b.sw < 0.4 ? (1 - W.smooth(bw * 0.55, bw, d)) * (1 - W.smooth(2.2, 3.4, h)) : 0;
    // snow on the peaks
    const sn = W.smooth(390 - b.n * 90, 470 - b.n * 90, h + (v - 0.5) * 60) * (1 - W.smooth(0.9, 1.2, sl));
    wr = rk; ws = sd * (1 - rk); wn = Math.max(sn, mud * (1 - rk)); wg = Math.max(0, 1 - wr - ws - wn);
    const rkc = 0.13 + v * 0.06, sr = W.lerp(0.34, 0.55, b.s), sg = W.lerp(0.29, 0.50, b.s), sb = W.lerp(0.20, 0.38, b.s);
    const isMud = mud > sn, nr = isMud ? 0.045 : 0.75, ng = isMud ? 0.04 : 0.77, nb = isMud ? 0.028 : 0.82;
    let r = gr * wg + rkc * 1.02 * wr + sr * ws + nr * wn, g = gg * wg + rkc * 0.97 * wr + sg * ws + ng * wn, bl = gb * wg + rkc * 0.9 * wr + sb * ws + nb * wn;
    // city pads: compacted earth / gravel (buildings come later)
    if (cw > 0.05) { const t = W.smooth(0.05, 0.9, cw) * 0.6; r = W.lerp(r, 0.07 + v2 * 0.02, t); g = W.lerp(g, 0.085 + v2 * 0.02, t); bl = W.lerp(bl, 0.035, t); }
    // underwater: darken
    if (h < 0) { const t = W.smooth(0, -6, h); r *= 1 - t * 0.5; g *= 1 - t * 0.4; bl *= 1 - t * 0.3; }
    tmp.c[0] = r; tmp.c[1] = g; tmp.c[2] = bl; tmp.w[0] = wg; tmp.w[1] = wr; tmp.w[2] = ws; tmp.w[3] = wn;
    return tmp;
  };

  // ---------------- detail texture (4 grayscale detail maps packed in RGBA) ----------------
  function detailTexture() {
    const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'), img = g.createImageData(S, S), D = img.data;
    const tile = (fn) => (x, y) => { const u = x / S, v = y / S; return fn(u, v); };
    const per = (f, u, v, fq) => { // seamless by blending 4 offsets
      const a = f(u * fq, v * fq), b = f((u - 1) * fq, v * fq), c2 = f(u * fq, (v - 1) * fq), d = f((u - 1) * fq, (v - 1) * fq);
      return (a * (1 - u) + b * u) * (1 - v) + (c2 * (1 - u) + d * u) * v;
    };
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S, i = (y * S + x) * 4;
      const grass = 0.5 + per((a, b) => W.noise(a, b), u, v, 48) * 0.22 + per((a, b) => W.noise(a, b), u, v, 160) * 0.18 + per((a, b) => W.noise(a, b), u, v, 9) * 0.12;
      const rock = 0.5 + per((a, b) => W.ridged(a, b, 3) - 0.5, u, v, 14) * 0.6 + per((a, b) => W.noise(a, b), u, v, 90) * 0.12;
      const sand = 0.55 + per((a, b) => W.noise(a, b), u, v, 200) * 0.1 + Math.sin((u * 40 + per((a, b) => W.noise(a, b), u, v, 6) * 2) * Math.PI) * 0.06;
      const snow = 0.7 + per((a, b) => W.noise(a, b), u, v, 20) * 0.12;
      D[i] = W.clamp(grass, 0, 1) * 255; D[i + 1] = W.clamp(rock, 0, 1) * 255; D[i + 2] = W.clamp(sand, 0, 1) * 255; D[i + 3] = W.clamp(snow, 0, 1) * 255;
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.premultiplyAlpha = false;
    return t;
  }

  T.makeMaterial = function () {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
    const det = detailTexture();
    m.onBeforeCompile = (sh) => {
      sh.uniforms.detailTex = { value: det }; sh.uniforms.uSnow = T.snowU = T.snowU || { value: 0 };
      sh.vertexShader = 'attribute vec4 splat; varying vec4 vSplat; varying vec3 vWP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSplat = splat; vWP = (modelMatrix * vec4(position,1.0)).xyz;');
      sh.fragmentShader = 'uniform sampler2D detailTex; uniform float uSnow; varying vec4 vSplat; varying vec3 vWP;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec4 d1 = texture2D(detailTex, vWP.xz * 0.21);
        vec4 d2 = texture2D(detailTex, vWP.xz * 0.027 + 0.37);
        vec4 d3 = texture2D(detailTex, vWP.xz * 0.0041 + 0.71);
        vec4 dd = d1 * 0.55 + d2 * 0.3 + d3 * 0.15;
        float wsum = max(0.001, dot(vSplat, vec4(1.0)));
        float det = dot(dd, vSplat) / wsum;
        float fade = clamp(length(vWP - cameraPosition) / 900.0, 0.0, 1.0);
        diffuseColor.rgb *= mix(0.35 + det * 1.3, 0.35 + dot(d3, vSplat) / wsum * 1.3, fade);
        { float cold = smoothstep(-80.0, -650.0, vWP.z); float sc = uSnow * cold * smoothstep(0.25, 0.55, d2.r * 0.6 + d1.g * 0.4 + uSnow * 0.35); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.93, 0.97), sc); }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float e = 0.06; vec2 p = vWP.xz * 0.21; float wsm = max(0.001, dot(vSplat, vec4(1.0)));
          float h0 = dot(texture2D(detailTex, p), vSplat) / wsm, hx = dot(texture2D(detailTex, p + vec2(e * 0.21, 0.0)), vSplat) / wsm, hz = dot(texture2D(detailTex, p + vec2(0.0, e * 0.21)), vSplat) / wsm;
          float near = 1.0 - smoothstep(30.0, 140.0, length(vWP - cameraPosition));
          vec3 bw = vec3(-(hx - h0), 0.0, -(hz - h0)) * 2.2 * near; normal = normalize(normal + (viewMatrix * vec4(bw, 0.0)).xyz); }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(mix(0.95, 0.75, vSplat.y / max(0.001, dot(vSplat, vec4(1.0)))), 0.35, vSplat.w / max(0.001, dot(vSplat, vec4(1.0))));');
    };
    T.mat = m; return m;
  };

  // ---------------- chunk geometry ----------------
  const LODSTEP = [1, 2, 4, 8, 20]; // multiples of STEP
  function chunkGeometry(ci, cj, lod) {
    const st = LODSTEP[lod], n = CH / STEP / st + 1, x0 = -W.HALF + ci * CH, z0 = -W.HALF + cj * CH;
    const vc = n * n + 4 * n, pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), col = new Float32Array(vc * 3), spl = new Float32Array(vc * 4), idx = [];
    const gi0 = ci * (CH / STEP), gj0 = cj * (CH / STEP);
    const H1 = (i, j) => H[W.clamp(j, 0, N - 1) * N + W.clamp(i, 0, N - 1)];
    // coarse LODs (distant chunks) skip most heightfield samples; a plain sample lets the coarse surface bulge up through
    // roads in cuttings and along embankments, which flickers as chunks change LOD. Use the LOWEST height around each
    // coarse vertex instead so distant ground never rises above the real ground (or the roads on it). Far LOD 4 keeps plain samples so peaks stay.
    const rad = lod >= 1 && lod <= 3 ? st >> 1 : 0;
    const Hs = rad ? (i, j) => { let m = 1e9; for (let b = -rad; b <= rad; b++) for (let a = -rad; a <= rad; a++) { const h = H1(i + a, j + b); if (h < m) m = h; } return m; } : H1;
    let v = 0;
    const put = (gi, gj, y) => {
      const x = -W.HALF + gi * STEP, z = -W.HALF + gj * STEP, h = Hs(gi, gj);
      const dx = (Hs(gi + st, gj) - Hs(gi - st, gj)) / (2 * st * STEP), dz = (Hs(gi, gj + st) - Hs(gi, gj - st)) / (2 * st * STEP);
      const l = Math.hypot(dx, 1, dz); nor.set([-dx / l, 1 / l, -dz / l], v * 3);
      pos.set([x, y === undefined ? h : y, z], v * 3);
      const s = T.surface(x, z, h, Math.hypot(dx, dz));
      col.set(s.c, v * 3); spl.set(s.w, v * 4); return v++;
    };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) put(gi0 + i * st, gj0 + j * st);
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); }
    // skirts (hang 20 m below each edge)
    const edge = (list) => { const base = v; for (const k of list) { const gi = gi0 + (k % n) * st, gj = gj0 + Math.floor(k / n) * st; put(gi, gj, Hs(gi, gj) - 20); } return base; };
    const top = [], bot = [], lef = [], rig = []; for (let i = 0; i < n; i++) { top.push(i); bot.push((n - 1) * n + i); lef.push(i * n); rig.push(i * n + n - 1); }
    for (const [list, flip] of [[top, false], [bot, true], [lef, true], [rig, false]]) {
      const b0 = edge(list);
      for (let k = 0; k < n - 1; k++) { const a = list[k], b = list[k + 1], c = b0 + k, d = b0 + k + 1; if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('splat', new THREE.BufferAttribute(spl, 4));
    g.setIndex(idx); g.computeBoundingSphere(); g.boundingSphere.radius += 30;
    return g;
  }

  T.build = function (scene) {
    const mat = T.makeMaterial(); T.chunks = [];
    for (let cj = 0; cj < NCH; cj++) for (let ci = 0; ci < NCH; ci++) {
      // skip chunks that are deep open ocean everywhere (water plane covers them)
      let maxH = -1e9; for (let j = 0; j <= 8; j++) for (let i = 0; i <= 8; i++) maxH = Math.max(maxH, T.height(-W.HALF + ci * CH + i * 50, -W.HALF + cj * CH + j * 50));
      if (maxH < -30) continue;
      const m = new THREE.Mesh(chunkGeometry(ci, cj, 4), mat); m.receiveShadow = true; m.matrixAutoUpdate = false;
      const c = { ci, cj, cx: -W.HALF + (ci + 0.5) * CH, cz: -W.HALF + (cj + 0.5) * CH, mesh: m, lod: 4, geos: { 4: m.geometry } };
      scene.add(m); T.chunks.push(c);
    }
  };
  // LOD distances scale with the quality setting
  // nearest chunks first, within a per-frame time budget (no hitches, no stale coarse ground)
  T.update = function (cam, ms) {
    const q = W.Settings.q, base = 260 * q.terrainDetail, todo = [];
    for (const c of T.chunks) {
      const d = Math.max(0, Math.hypot(c.cx - cam.x, c.cz - cam.z) - CH * 0.6);
      let want = d < base ? 0 : d < base * 2.4 ? 1 : d < base * 5 ? 2 : d < Math.max(base * 11, 3500) ? 3 : 4;
      if (d < q.treeDist + 200) want = Math.min(want, 2);
      if (want === c.lod) continue;
      if (c.geos[want]) { c.mesh.geometry = c.geos[want]; c.lod = want; continue; }
      todo.push([d, c, want]);
    }
    todo.sort((a, b) => a[0] - b[0]);
    const t0 = performance.now(), lim = ms || 4;
    for (const [, c, want] of todo) {
      c.geos[want] = chunkGeometry(c.ci, c.cj, want); c.mesh.geometry = c.geos[want]; c.lod = want;
      for (const k in c.geos) if (+k !== want && Math.abs(+k - want) > 1 && +k < 3) { c.geos[k].dispose(); delete c.geos[k]; }
      if (performance.now() - t0 > lim) break;
    }
    return todo.length;
  };
})();
