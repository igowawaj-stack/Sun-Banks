// =====================================================================
// Climate: Tanop City (and Daggerberth) are hot, sunny and full of palms;
// everything north of Tanop (Alka, Souletson, Tuski...) is cold and
// sometimes snows. W.climateAt(x, z) -> { warm, cold } in 0..1.
// Loaded after core.js + vegetation.js, before the world is built.
// =====================================================================
(function () {
  const W = window.W;
  W.climateAt = function (x, z) {
    const b = W.biomeAt(x, z);
    const cold = W.clamp(Math.max(W.smooth(-80, -650, z + W.noise(x / 2500, 5) * 150), b.n), 0, 1);
    const cw = W.cityWeight(x, z, 500), c = W._city, hot = c && (c.id === 'tanop' || c.id === 'dagger') ? cw : 0;
    const warm = W.clamp(Math.max(b.s, hot, W.smooth(-80, 300, z) * 0.55) * (1 - cold), 0, 1);
    return { cold, warm };
  };
  // street / park trees: palms in the warm cities, conifers and birch up north
  const V = W.Veg, add = V && V.addStatic; if (!add) return;
  const BROAD = { maple: 1, oak: 1, birch: 1, pine: 1, cypress: 1 };
  V.addStatic = function (kind, x, y, z, s) {
    if (BROAD[kind] || kind === 'spruce') {
      const cl = W.climateAt(x, z), r = W.hash(Math.round(x * 2), Math.round(z * 2), 77);
      if (cl.warm > 0.6 && r < 0.8) { kind = 'palm'; s = (s || 0.7) * 1.35 + 0.1; }
      else if (cl.cold > 0.5 && (kind === 'maple' || kind === 'oak') && r < 0.6) kind = r < 0.35 ? 'spruce' : 'birch';
    }
    return add.call(this, kind, x, y, z, s);
  };
})();
