// =====================================================================
// Power lines: wooden hydro poles down one side of every residential /
// local street (crossarm, three insulators, the odd transformer can,
// a guy-wire at the ends of a run) with sagging conductors between them.
// Wires are real thin geometry (not 1-pixel lines) so they read in daylight.
// Built in 400 m tiles so whole tiles drop out of view.
// =====================================================================
(function () {
  const W = window.W, PL = (W.Power = { poles: 0 });
  const TILE = 400, SPAN = 38, H = 10.5, ARM = 9.6;
  PL.build = function (scene) {
    const BX = W.Buildings._, L = (W.City && W.City.streetList) || []; if (!L.length) return;
    const wood = BX.solid('polewood', 0x5a4632, 0.95), insul = BX.solid('insul', 0x8a9a8a, 0.3), can = BX.solid('transformer', 0x6c7074, 0.5, 0.5), wire = BX.solid('pwire', 0x141414, 0.55, 0.2);
    const tiles = new Map(), tile = (x, z) => { const k = Math.floor(x / TILE) * 100003 + Math.floor(z / TILE); let G = tiles.get(k); if (!G) tiles.set(k, G = new BX.Geo(0, 0, 0, 0)); return G; };
    const ground = (x, z) => (W.groundAt ? W.groundAt(x, z) : W.Terrain.height(x, z));
    const clearAt = (x, z) => { if (W.roadAt && W.roadAt(x, z)) return false; const p = { x, z }; W.pushOut(p, 0.4); return Math.hypot(p.x - x, p.z - z) < 0.05; };
    const sag = (a, b, o, ax, az, G) => { const n = 8; let prev = null; for (let i = 0; i <= n; i++) { const t = i / n, x = W.lerp(a[0], b[0], t) + ax * o, z = W.lerp(a[2], b[2], t) + az * o, y = W.lerp(a[1], b[1], t) + ARM + 0.2 - 4 * 0.75 * t * (1 - t); const q = [x, y, z];
        if (prev) { const dx = q[0] - prev[0], dy = q[1] - prev[1], dz = q[2] - prev[2], l = Math.hypot(dx, dz) || 0.01; G.box(wire, (q[0] + prev[0]) / 2, (q[1] + prev[1]) / 2 - 0.02, (q[2] + prev[2]) / 2, 0.035, 0.035, Math.hypot(l, dy), Math.atan2(dx, dz)); } prev = q; } };
    for (const s of L) {
      if (s.k !== 'res' && s.k !== 'local') continue;
      const dx = s.x1 - s.x0, dz = s.z1 - s.z0, len = Math.hypot(dx, dz); if (len < 50) continue;
      const tx = dx / len, tz = dz / len, side = (Math.round(s.x0 + s.z0) & 1) ? 1 : -1, rx = -tz * side, rz = tx * side, off = (s.half || 6) + 0.9;
      const ax = tx, az = tz; let prev = null; const n = Math.max(1, Math.floor((len - 24) / SPAN));
      for (let i = 0; i <= n; i++) {
        let sp = 12 + (len - 24) * (i / n), x, z, ok = false;
        for (let t = 0; t < 6 && !ok; t++) { for (let o2 = off; o2 <= off + 8 && !ok; o2 += 0.8) { x = s.x0 + tx * sp + rx * o2; z = s.z0 + tz * sp + rz * o2; ok = clearAt(x, z); } if (!ok) sp += (t % 2 ? -1 : 1) * (t + 1) * 1.5; }   // just behind the sidewalk (roadAt covers walks too)
        if (!ok) { prev = null; continue; }
        const y = ground(x, z), G = tile(x, z), rot = Math.atan2(ax, az);
        G.cyl(wood, x, y - 0.5, z, 0.15, H + 0.5, 8);
        G.box(wood, x, y + ARM, z, 0.14, 0.14, 2.6, Math.atan2(rx, rz));   // crossarm across the street
        for (const o of [-1.05, 0, 1.05]) G.cyl(insul, x + rx * o, y + ARM + 0.07, z + rz * o, 0.05, 0.18, 6);
        if (W.hash(Math.round(x), Math.round(z), 21) < 0.25) G.cyl(can, x + rx * 0.45, y + 7.2, z + rz * 0.45, 0.32, 1.0, 10);
        (W.addSolid || (q => W.solids.push(q)))({ x, z, c: 1, s: 0, x0: -0.2, x1: 0.2, z0: -0.2, z1: 0.2 });
        const here = [x, y, z];
        if (prev && Math.hypot(x - prev[0], z - prev[2]) < SPAN * 1.8) for (const o of [-1.05, 0, 1.05]) sag(prev, here, o, rx, rz, G);
        prev = here; PL.poles++;
      }
    }
    for (const G of tiles.values()) G.build(scene, true);
  };
})();
