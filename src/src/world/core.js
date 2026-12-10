// =====================================================================
// World core: math, simplex noise, RNG, events, map geometry + cities
// Coordinates in metres. +X east, +Z south. Map spans -6400..6400.
// =====================================================================
(function () {
  const W = (window.W = window.W || {});
  W.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  W.lerp = (a, b, t) => a + (b - a) * t;
  W.smooth = (a, b, x) => { const t = W.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  W.damp = (c, t, l, dt) => W.lerp(c, t, 1 - Math.exp(-l * dt));
  W.rng = function (seed) { let s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  W.hash = function (i, j, s) { let h = (i * 374761393 + j * 668265263 + (s | 0) * 982451653) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  // ---- 2D simplex noise ----
  const perm = new Uint8Array(512), r = W.rng(777); const p = []; for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const GX = [1, -1, 1, -1, 1, -1, 0, 0], GZ = [1, 1, -1, -1, 0, 0, 1, -1];
  const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
  W.noise = function (x, y) {
    const s = (x + y) * F2, i = Math.floor(x + s), j = Math.floor(y + s), t = (i + j) * G2;
    const x0 = x - (i - t), y0 = y - (j - t), i1 = x0 > y0 ? 1 : 0, j1 = 1 - i1;
    const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2, x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2, ii = i & 255, jj = j & 255;
    let n = 0, tt;
    tt = 0.5 - x0 * x0 - y0 * y0; if (tt > 0) { const g = perm[ii + perm[jj]] & 7; tt *= tt; n += tt * tt * (GX[g] * x0 + GZ[g] * y0); }
    tt = 0.5 - x1 * x1 - y1 * y1; if (tt > 0) { const g = perm[ii + i1 + perm[jj + j1]] & 7; tt *= tt; n += tt * tt * (GX[g] * x1 + GZ[g] * y1); }
    tt = 0.5 - x2 * x2 - y2 * y2; if (tt > 0) { const g = perm[ii + 1 + perm[jj + 1]] & 7; tt *= tt; n += tt * tt * (GX[g] * x2 + GZ[g] * y2); }
    return 70 * n; // ~[-1,1]
  };
  W.fbm = function (x, y, oct) { let s = 0, a = 1, f = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * W.noise(x * f + i * 17.3, y * f - i * 9.1); n += a; a *= 0.5; f *= 2.02; } return s / n; };
  W.ridged = function (x, y, oct) { let s = 0, a = 1, f = 1, n = 0, w = 1; for (let i = 0; i < oct; i++) { let v = 1 - Math.abs(W.noise(x * f + i * 31.7, y * f + i * 5.3)); v *= v; s += v * a * w; w = W.clamp(v * 1.6, 0, 1); n += a; a *= 0.5; f *= 2.1; } return s / n; };

  // keep our explicit normals on double-sided surfaces (no darkening when seen from the 'back')
  W.noFlip = function (m) { const prev = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 geometryNormal = normal;'); }; return m; };
  // ---- events ----
  const ev = {}; W.on = (k, f) => (ev[k] = ev[k] || []).push(f); W.emit = (k, d) => (ev[k] || []).forEach(f => f(d));

  // ---- map ----
  W.SIZE = 12800; W.HALF = 6400; W.WATER_Y = 0;
  const N = 512, PX = W.SIZE / N, raw = atob(W.SDF_B64), SDF = new Int8Array(N * N);
  for (let i = 0; i < SDF.length; i++) SDF[i] = raw.charCodeAt(i) << 24 >> 24;
  W.SDF_N = N; W.SDF = SDF;
  // signed distance to coast in metres (+ land)
  W.coastDist = function (x, z) {
    let u = (x + W.HALF) / PX - 0.5, v = (z + W.HALF) / PX - 0.5;
    u = W.clamp(u, 0, N - 1.001); v = W.clamp(v, 0, N - 1.001);
    const i = u | 0, j = v | 0, fu = u - i, fv = v - j, k = j * N + i;
    const a = SDF[k], b = SDF[k + 1], c = SDF[k + N], d = SDF[k + N + 1];
    return ((a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv) * PX * 0.5;
  };

  // sketch pixel (856x862 image) -> world metres
  const IMG = (px, py) => [(px / 856 * 512 - 256) * PX, (py / 862 * 512 - 256) * PX];
  const city = (o) => { const [x, z] = IMG(o.px, o.py); Object.assign(o, { x, z, c: Math.cos(o.rot || 0), s: Math.sin(o.rot || 0) });
    if (o.outline) { o.poly = o.outline.map(p => IMG(p[0], p[1])); o.bb = [Math.min(...o.poly.map(p => p[0])), Math.max(...o.poly.map(p => p[0])), Math.min(...o.poly.map(p => p[1])), Math.max(...o.poly.map(p => p[1]))]; }
    return o; };
  // inside test + distance to a polygon edge
  W.polyDist = function (poly, x, z) {
    let inside = false, best = 1e9;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
      const dx = b[0] - a[0], dz = b[1] - a[1], t = W.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < best) best = d;
    }
    return inside ? -best : best;
  };
  W.CITIES = [
    city({ id: 'tanop', name: 'Tanop City', px: 550, py: 482, rx: 2600, rz: 1300, rot: -0.41, y: 6,
      // outline traced from the sketch (pixels); the city fills all of this peninsula
      outline: [[245,150],[262,128],[300,112],[360,103],[420,98],[480,92],[540,87],[600,85],[660,95],[720,105],[768,110],[762,140],[752,170],[735,180],[718,168],[690,174],[650,186],[610,196],[572,202],[548,212],[528,206],[515,188],[500,176],[472,180],[444,200],[422,230],[400,246],[360,256],[330,264],[300,277],[270,296],[240,312],[222,300],[230,270],[248,240],[254,205],[238,185],[240,165]].map(p => [300 + p[0] / 2, 380 + p[1] / 2]), tag: 'Neon skyscrapers, fast cars, empires built in the dark' }),
    city({ id: 'york', name: 'York City', px: 612, py: 595, rx: 760, rz: 430, rot: 0.0, y: 9, tag: 'Quiet blocks in the shadow of rising towers' }),
    city({ id: 'ashino', name: 'Ashino City', px: 68, py: 556, rx: 820, rz: 1080, rot: 0.0, y: 11, tag: 'Concrete sprawl. Every corner belongs to a crew.' }),
    city({ id: 'alka', name: 'Alka City', px: 160, py: 415, rx: 880, rz: 470, rot: 0.06, y: 13, tag: 'A large town known for its culture' }),
    city({ id: 'souletson', name: 'Souletson', px: 342, py: 372, rx: 600, rz: 300, rot: -0.3, y: 18, castle: true, tag: 'Small town around the castle' }),
    city({ id: 'tuski', name: 'Tuski', px: 505, py: 270, rx: 1320, rz: 520, rot: 0.3, y: 16, tag: 'Rain, stone and pine. The far north.' }),
    city({ id: 'dagger', name: 'Daggerberth', px: 205, py: 752, rx: 980, rz: 370, rot: -0.04, y: 3.5, tag: 'Sun, palms and warm nights' })
  ];
  // 0..1 inside a city footprint (soft edge `blend` metres)
  W.cityWeight = function (x, z, blend) {
    blend = blend || 380; let best = 0, who = null;
    for (const c of W.CITIES) {
      if (c.poly) {
        if (x < c.bb[0] - blend || x > c.bb[1] + blend || z < c.bb[2] - blend || z > c.bb[3] + blend) continue;
        const d = W.polyDist(c.poly, x, z), w = d <= 0 ? 1 : 1 - W.smooth(0, blend, d); if (w > best) { best = w; who = c; } continue;
      }
      const dx = x - c.x, dz = z - c.z, lx = dx * c.c + dz * c.s, lz = -dx * c.s + dz * c.c;
      const e = Math.hypot(lx / c.rx, lz / c.rz); if (e > 1 + blend / Math.min(c.rx, c.rz)) continue;
      const dist = (e - 1) * Math.min(c.rx, c.rz), w = dist <= 0 ? 1 : 1 - W.smooth(0, blend, dist);
      if (w > best) { best = w; who = c; }
    }
    W._city = who; return best;
  };
  W.regionAt = function (x, z) {
    if (W.cityWeight(x, z, 300) > 0.4) return W._city.name;
    const b = W.biomeAt(x, z);
    return { north: 'Tuski Highlands', south: 'Daggerberth Coast', dry: 'Ashino Outskirts', swamp: 'Blackwater Swamp', temperate: 'Central Woodlands' }[b.name] || 'Wilderness';
  };
  // biome weights: north (rainy highland), south (tropical), dry (west), swamp, temperate
  W.biomeAt = function (x, z) {
    const n = W.smooth(-1200, -2600, z + W.noise(x / 2000, 3) * 500);
    const s = W.smooth(2600, 4000, z + W.noise(x / 2000, 9) * 400);
    const d = W.smooth(-3600, -5000, x + W.noise(z / 1800, 4) * 400) * (1 - s) * (1 - n);
    const sw = W.swampAt(x, z);
    const out = { n, s, d, sw, name: 'temperate' };
    const m = Math.max(n, s, d, sw); if (m > 0.5) out.name = m === n ? 'north' : m === s ? 'south' : m === d ? 'dry' : 'swamp';
    return out;
  };
  // swamp lowlands: south-central coast between Daggerberth and York + a western bayou
  W.swampAt = function (x, z) {
    const a = Math.exp(-(((x + 400) / 1500) ** 2 + ((z - 3500) / 900) ** 2));
    const b = Math.exp(-(((x + 4300) / 900) ** 2 + ((z - 3600) / 700) ** 2));
    return W.clamp((a + b) * (0.75 + W.fbm(x / 600, z / 600, 2) * 0.6), 0, 1);
  };
})();
