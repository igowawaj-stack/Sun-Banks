// =====================================================================
// TANOP ISLANDS - Road surface network
//  The single source of truth for "how high is the road here". Every road
//  built (streets, ramps, the elevated freeway) registers its sampled centre
//  line with heights; junctions register flat pads. Walking and driving read
//  heights from here, interpolated along the real curve, so ramps are smooth
//  slopes (no stair steps), decks are solid, and you never snap onto a deck
//  from underneath. Walled roads (freeway, ramps) also report their barriers.
// =====================================================================
(function () {
  const W = window.W, N = (W.Net = { roads: [], pads: [] });
  const CELL = 24, cells = new Map(), key = (i, j) => i * 100003 + j;
  N.STEP = 1.1;                     // how far a wheel / foot may step up in one query
  function addToCells(item, x0, z0, x1, z1) { for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) { const k = key(i, j); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(item); } }
  // P: [{x,z,y,rx,rz,s}], o: { road (asphalt half width), half (total half incl. walks), raise (walk height), elev, walls:{ l:[[s0,s1] gaps], r:[...] } | null, wallAt }
  N.addRoad = function (P, o) {
    const r = Object.assign({ P, id: N.roads.length, raise: 0.17 }, o); N.roads.push(r);
    for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], h = r.half + 0.5; addToCells({ r, i }, Math.min(a.x, b.x) - h, Math.min(a.z, b.z) - h, Math.max(a.x, b.x) + h, Math.max(a.z, b.z) + h); }
    return r;
  };
  // flat polygon pad (junction plates, roundabout rings): ring = [[x,z],...]
  N.addPad = function (ring, y, o) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of ring) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    const pad = Object.assign({ ring, y, pad: true }, o || {}); N.pads.push(pad); addToCells({ pad }, x0, z0, x1, z1); return pad;
  };
  const inPoly = (ring, x, z) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  // project onto road r near segment i: returns { s, lat, y } or null
  function project(r, i, x, z) {
    const P = r.P, a = P[i], b = P[i + 1], dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1;
    // road ends reach ~0.6 m past their last sample so they always overlap the junction pad they meet
    const ext0 = i === 0 ? 0.6 / Math.sqrt(L2) : 0.02, ext1 = i === P.length - 2 ? 0.6 / Math.sqrt(L2) : 0.02;
    let t = ((x - a.x) * dx + (z - a.z) * dz) / L2; if (t < -ext0 || t > 1 + ext1) return null; t = Math.min(1, Math.max(0, t));
    const px = a.x + dx * t, pz = a.z + dz * t, rx = a.rx + (b.rx - a.rx) * t, rz = a.rz + (b.rz - a.rz) * t, rl = Math.hypot(rx, rz) || 1;
    const lat = ((x - px) * rx + (z - pz) * rz) / rl; if (Math.abs(lat) > r.half) return null;
    // the lateral also shifts the along-position slightly on curves; good enough at 4 m sampling
    return { s: a.s + (b.s - a.s) * t, lat, y: a.y + (b.y - a.y) * t };
  }
  // every surface under (x, z): [{ h, road|pad, lat, s }]
  const hits = [];
  N.hitsAt = function (x, z) {
    hits.length = 0; const l = cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!l) return hits;
    for (const it of l) {
      if (it.pad) { if (inPoly(it.pad.ring, x, z)) hits.push({ h: it.pad.y, pad: it.pad }); continue; }
      if (it.r.off) continue; const q = project(it.r, it.i, x, z); if (!q) continue; const r = it.r;
      hits.push({ h: q.y + (Math.abs(q.lat) > r.road ? r.raise : 0), road: r, lat: q.lat, s: q.s, elev: r.elev && q.y - W.Terrain.height(x, z) > 1.2 });
    }
    return hits;
  };
  // surface height for something whose feet / wheels are at yRef (undefined = standing on the ground level)
  N.height = function (x, z, yRef) {
    let best = -1e9, info = null;
    for (const h of N.hitsAt(x, z)) {
      if (h.elev && (yRef === undefined || h.h > yRef + N.STEP)) continue;   // decks above you don't grab you
      if (yRef !== undefined && h.h > yRef + N.STEP && !h.elev) { /* a high curb or wall: still the surface, caller decides */ }
      if (h.h > best) { best = h.h; info = h; }
    }
    N.last = info; return best;
  };
  // walls: is (x,z) outside a walled road we are driving on? returns the road + clamp info
  N.wallCheck = function (road, x, z, yRef) {
    if (!road || !road.walls) return null; const P = road.P; let best = null, bd = 1e9;
    // nearest segment of this road whose span contains the point
    for (const it of (cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || [])) {
      if (it.r !== road) continue; const a = P[it.i], b = P[it.i + 1], dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1, t0 = ((x - a.x) * dx + (z - a.z) * dz) / L2; if (t0 < -0.05 || t0 > 1.05) continue; const t = Math.min(1, Math.max(0, t0));
      const px = a.x + dx * t, pz = a.z + dz * t, d = Math.hypot(x - px, z - pz); if (d < bd) { bd = d; best = { a, b, t, px, pz }; }
    }
    if (!best) return null; const { a, b, t, px, pz } = best, rx = a.rx + (b.rx - a.rx) * t, rz = a.rz + (b.rz - a.rz) * t, rl = Math.hypot(rx, rz) || 1, lat = ((x - px) * rx + (z - pz) * rz) / rl, s = a.s + (b.s - a.s) * t;
    if (Math.abs(lat) < road.wallAt) return null; const side = lat > 0 ? 'r' : 'l';
    if ((road.walls[side] || []).some(g => s > g[0] && s < g[1])) return null;   // opening (ramp merge / diverge)
    if (road.wallsOnlyElev && a.y + (b.y - a.y) * t - W.Terrain.height(x, z) < 1.0) return null;
    if (Math.abs(lat) > road.half + 1) return null;                                // already clear of this road
    if (N.hitsAt(x, z).some(h => (h.road ? h.road !== road : true) && Math.abs(h.h - yRef) < 1.2)) return null;   // another road / junction carries on here: no wall
    return { nx: rx / rl * Math.sign(lat), nz: rz / rl * Math.sign(lat), over: Math.abs(lat) - road.wallAt };
  };
  // lateral position on one road (null if off it)
  function latOn(road, x, z) { for (const it of (cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || [])) { if (it.r !== road) continue; const q = project(road, it.i, x, z); if (q) { const a = road.P[it.i], b = road.P[it.i + 1]; return { lat: q.lat, rx: (a.rx + b.rx) / 2, rz: (a.rz + b.rz) / 2 }; } } return null; }
  // centre barrier / median: moving from (x0,z0) to (x1,z1) may not cross or overlap it. Returns a push-back correction or null.
  N.barrierCheck = function (road, x0, z0, x1, z1, rad) {
    if (!road || !road.bars || !road.bars.length) return null;
    for (const it of (cells.get(key(Math.floor(x1 / CELL), Math.floor(z1 / CELL))) || [])) if (it.pad && inPoly(it.pad.ring, x1, z1)) return null;   // junction: medians stop here
    const A = latOn(road, x0, z0), B = latOn(road, x1, z1); if (!A || !B) return null;
    for (const [c, hw] of road.bars) { const lim = hw + (rad || 1.0), side = Math.sign(A.lat - c) || 1;
      if ((B.lat - c) * side < lim) { const want = c + side * lim, over = want - B.lat, rl = Math.hypot(B.rx, B.rz) || 1; if (Math.abs(A.lat - c) < lim - 0.6) continue; return { dx: B.rx / rl * over, dz: B.rz / rl * over, nx: -B.rx / rl * side, nz: -B.rz / rl * side }; } }
    return null;
  };
})();
