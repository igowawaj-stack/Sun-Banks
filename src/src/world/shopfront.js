// =====================================================================
// W.shopfront: a detailed street-level storefront run, applied to the
// face of any building. Splits width w into 6-9 m units, each with a lit
// interior (shelves, pendant lights), stone bulkhead, framed glass with
// mullions + transom, recessed door with handle, sign band, gooseneck
// lamps, optional awning with valance, and sidewalk props.
//   G, (x, y, z) footprint centre at street level, rot, w = frontage,
//   fz = distance from centre to the front face, o = { h, seed, awn, neon }
// =====================================================================
(function () {
  const W = window.W;
  const SIGN = [[1.0, 0.25, 0.35], [0.2, 0.75, 1.0], [1.0, 0.75, 0.2], [0.3, 1.0, 0.45], [0.9, 0.35, 1.0], [1.0, 1.0, 1.0]];
  W.shopfront = function (G, x, y, z, rot, w, fz, o) {
    o = o || {}; const BX = W.Buildings._, m = BX.M(), s = BX.solid, r = W.rng(Math.round(x * 7 + z * 13) + (o.seed || 0));
    const H = o.h || 4.4, n = Math.max(1, Math.round(w / 8)), uw = w / n;
    const P = (lx, lz) => BX.rotp([lx, lz], rot, x, z), box = (mat, lx, ly, lz, bw, bh, bd, col) => { const q = P(lx, lz); G.box(mat, q[0], y + ly, q[1], bw, bh, bd, rot, col); };
    const kick = s('kickplate', 0x3d3a37, 0.7), metal = s('shopmetal', 0x9aa0a6, 0.35, 0.8), glass = W._shopGlass || (W._shopGlass = new THREE.MeshStandardMaterial({ color: 0x8fa4b0, roughness: 0.04, metalness: 0.5, transparent: true, opacity: 0.22, envMapIntensity: 1.5 })); fz += 0.4;   // shop sits 40 cm proud of the wall, interior painted on the wall face
    for (let i = 0; i < n; i++) {
      const cx = -w / 2 + uw * (i + 0.5), gw = uw - 0.7, k = Math.floor(r() * 3), dk = r() < 0.5 ? -1 : 1, c = SIGN[Math.floor(r() * SIGN.length)];
      const trim = s('shoptrim' + k, [0x2b2f33, 0x5a3b26, 0xd8d2c4][k], 0.5, 0.3), aw = s('awning' + ((i + (o.seed || 0)) % 4), [0x8a1d1d, 0x1d4f8a, 0x2f6b3a, 0x333333][(i + (o.seed || 0)) % 4], 0.8);
      // interior: back-lit wall, racks, pendant lights
      box(m.glow, cx, 0.5, fz - 0.38, gw, 2.6, 0.02, [1.5 + r() * 0.5, 1.3 + r() * 0.3, 1.0]);
      for (let q = -2; q <= 2; q++) if (Math.abs(cx + q * gw / 5 - (cx + dk * gw * 0.36)) > 0.9) box(m.dark, cx + q * gw / 5, 0.5, fz - 0.3, gw / 7, 0.6 + r() * 1.2, 0.14);
      for (let q = -1; q <= 1; q++) box(m.glow, cx + q * gw / 3.4, 2.75, fz - 0.2, 0.45, 0.08, 0.2, [2, 1.8, 1.4]);
      // bulkhead, glass, frame, mullions, transom
      box(kick, cx, 0, fz + 0.04, gw + 0.2, 0.5, 0.14); box(glass, cx, 0.5, fz - 0.03, gw, 2.75, 0.03);
      for (const e of [-1, 1]) box(trim, cx + e * (gw / 2 + 0.05), 0, fz + 0.04, 0.16, 3.3, 0.16);
      for (const e of [-1, 1]) box(trim, cx + e * gw / 6, 0.5, fz + 0.03, 0.07, 2.05, 0.09);
      box(trim, cx, 2.55, fz + 0.04, gw + 0.1, 0.1, 0.12); box(trim, cx, 3.2, fz + 0.04, gw + 0.2, 0.12, 0.16);
      // recessed door
      const dx = cx + dk * gw * 0.36; box(m.dark, dx, 0, fz - 0.3, 1.2, 2.4, 0.06); box(trim, dx, 2.4, fz - 0.2, 1.4, 0.1, 0.4); box(metal, dx + 0.45, 1.0, fz - 0.25, 0.04, 0.5, 0.06); box(kick, dx, 0, fz - 0.2, 1.4, 0.04, 0.4); for (const e of [-1, 1]) box(trim, dx + e * 0.66, 0, fz - 0.2, 0.08, 2.4, 0.4);
      // pier between units
      box(m.concrete, cx - uw / 2, 0, fz - 0.2, 0.45, H, 0.55);
      // sign band + lamps
      box(m.dark, cx, 3.3, fz - 0.2, uw, 1.1, 0.5); box(m.dark, cx, 3.6, fz + 0.1, gw * 0.85, 0.6, 0.12); box(m.glow, cx, 3.67, fz + 0.17, gw * 0.76, 0.42, 0.02, [c[0] * 2.4, c[1] * 2.4, c[2] * 2.4]);
      for (const e of [-1, 0, 1]) { box(metal, cx + e * gw / 3, 4.15, fz + 0.3, 0.04, 0.04, 0.5); box(metal, cx + e * gw / 3, 4.07, fz + 0.55, 0.22, 0.08, 0.14); }
      if (r() < 0.4) { box(metal, cx + uw / 2 - 0.6, 3.25, fz + 0.5, 0.04, 0.04, 0.8); box(m.glow, cx + uw / 2 - 0.6, 2.5, fz + 0.9, 0.06, 0.75, 0.6, [c[0] * 1.8, c[1] * 1.8, c[2] * 1.8]); }
      // awning (not every unit)
      if (o.awn !== false && r() < 0.7) { box(aw, cx, 3.3, fz + 0.9, gw + 0.2, 0.12, 1.8); box(aw, cx, 2.9, fz + 1.78, gw + 0.2, 0.45, 0.06); for (const e of [-1, 1]) box(aw, cx + e * (gw / 2 + 0.1), 2.9, fz + 0.9, 0.05, 0.5, 1.8); }
      // sidewalk props
      const pk = r(); if (pk < 0.3) box(m.dark, cx - dk * 1.2, 0, fz + 1.3, 0.6, 0.9, 0.06);
      else if (pk < 0.55) { box(kick, cx - dk * 1.5, 0, fz + 0.6, 1.2, 0.5, 0.5); box(s('shrub', 0x2f5a2a, 0.9), cx - dk * 1.5, 0.5, fz + 0.6, 1.0, 0.45, 0.4); }
      else if (pk < 0.75) { box(s('bench', 0x6a4a30, 0.8), cx - dk * 1.5, 0.42, fz + 0.7, 1.6, 0.06, 0.45); for (const e of [-0.7, 0.7]) box(metal, cx - dk * 1.5 + e, 0, fz + 0.7, 0.06, 0.42, 0.4); }
    }
  };
})();
