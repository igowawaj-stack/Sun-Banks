// =====================================================================
// NEON BAY - GPS
//  A routing graph built from every drivable road in the world (W.Net):
//  each road becomes a chain of nodes ~40 m apart, road ends that meet at a
//  junction (or join another road part-way along) are linked. Click the map
//  to drop a waypoint: A* finds the shortest drive, the route is drawn on the
//  minimap and full map, and it re-routes when you leave it.
// =====================================================================
(function () {
  const W = window.W, GP = (W.GPS = { target: null, path: null, dist: 0 });
  let N = [], hash = new Map(); const CELL = 40, key = (i, j) => i * 100003 + j;
  const add = (x, z, y) => { const id = N.length; N.push({ x, z, y, adj: [] }); const k = key(Math.floor(x / CELL), Math.floor(z / CELL)); let l = hash.get(k); if (!l) hash.set(k, l = []); l.push(id); return id; };
  const link = (a, b, pts) => { if (a === b) return; let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); N[a].adj.push([b, L, pts]); N[b].adj.push([a, L, pts.slice().reverse()]); };
  function near(x, z, r, filter) { let best = -1, bd = r; const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL), j0 = Math.floor((z - r) / CELL), j1 = Math.floor((z + r) / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const id of hash.get(key(i, j)) || []) { if (filter && !filter(id)) continue; const d = Math.hypot(N[id].x - x, N[id].z - z); if (d < bd) { bd = d; best = id; } } return best; }

  GP.build = function () {
    N = []; hash = new Map(); const ends = [];
    for (const r of (W.Net && W.Net.roads) || []) {
      const P = r.P; if (!P || P.length < 2 || r.road < 2.5) continue;   // skip footpaths / dyke trails
      let prev = add(P[0].x, P[0].z, P[0].y), pts = [[P[0].x, P[0].z]]; ends.push({ id: prev, r });
      for (let i = 1; i < P.length; i++) { pts.push([P[i].x, P[i].z]); if (i % 10 === 0 || i === P.length - 1) { const id = add(P[i].x, P[i].z, P[i].y); link(prev, id, pts); prev = id; pts = [[P[i].x, P[i].z]]; } }
      ends.push({ id: prev, r });
    }
    // junctions: road ends meeting each other (through the junction pad), else joining any road nearby
    const endOf = new Map(); for (const e of ends) endOf.set(e.id, e.r);
    for (const e of ends) { const n = N[e.id]; let linked = 0;
      for (let i = Math.floor((n.x - 30) / CELL); i <= Math.floor((n.x + 30) / CELL); i++) for (let j = Math.floor((n.z - 30) / CELL); j <= Math.floor((n.z + 30) / CELL); j++) for (const id of hash.get(key(i, j)) || []) {
        if (id <= e.id || !endOf.has(id) || endOf.get(id) === e.r) continue; const m = N[id], d = Math.hypot(m.x - n.x, m.z - n.z); if (d < 30 && Math.abs((m.y || 0) - (n.y || 0)) < 3) { link(e.id, id, [[n.x, n.z], [m.x, m.z]]); linked++; } }
      if (!linked && !N[e.id].adj.some(a => endOf.has(a[0]) && endOf.get(a[0]) !== e.r)) { const j = near(n.x, n.z, 28, id => endOf.get(id) !== e.r && Math.abs((N[id].y || 0) - (n.y || 0)) < 3); if (j >= 0) link(e.id, j, [[n.x, n.z], [N[j].x, N[j].z]]); } }
    GP.stats = { nodes: N.length };
  };
  function astar(s, t) {
    const g = new Float64Array(N.length).fill(Infinity), came = new Int32Array(N.length).fill(-1), via = new Array(N.length), open = [[0, s]], T = N[t]; g[s] = 0;
    const h = (i) => Math.hypot(N[i].x - T.x, N[i].z - T.z);
    const push = (it) => { open.push(it); let i = open.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (open[p][0] <= open[i][0]) break; [open[p], open[i]] = [open[i], open[p]]; i = p; } };
    const pop = () => { const top = open[0], last = open.pop(); if (open.length) { open[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < open.length && open[l][0] < open[m][0]) m = l; if (r < open.length && open[r][0] < open[m][0]) m = r; if (m === i) break; [open[m], open[i]] = [open[i], open[m]]; i = m; } } return top; };
    let it = 0; while (open.length && it++ < 200000) { const [, u] = pop(); if (u === t) break; for (const [v, L, pts] of N[u].adj) { const ng = g[u] + L; if (ng < g[v]) { g[v] = ng; came[v] = u; via[v] = pts; push([ng + h(v), v]); } } }
    if (came[t] < 0 && s !== t) return null;
    const path = []; for (let v = t; v !== s; v = came[v]) path.unshift(...via[v].slice(1)); path.unshift([N[s].x, N[s].z]); return { path, len: g[t] };
  }
  GP.set = function (x, z) {
    GP.target = [x, z]; GP.reroute(true);
    if (!GP.path) W.toast('Waypoint set (no road route there — follow the marker)'); else W.toast('GPS: ' + fmt(GP.dist) + ' to ' + W.regionAt(x, z));
  };
  GP.clear = function () { GP.target = null; GP.path = null; };
  const who = () => { const c = W.Car && W.Car.active; return c ? [c.x, c.z] : [W.Player.pos.x, W.Player.pos.z]; };
  const fmt = (m) => m > 950 ? (m / 1000).toFixed(1) + ' km' : Math.round(m / 10) * 10 + ' m';
  GP.reroute = function () {
    if (!GP.target) return; if (!N.length) GP.build(); const [px, pz] = who();
    const s = near(px, pz, 250), t = near(GP.target[0], GP.target[1], 400); if (s < 0 || t < 0) { GP.path = null; GP.dist = Math.hypot(GP.target[0] - px, GP.target[1] - pz); return; }
    const r = astar(s, t); if (!r) { GP.path = null; return; }
    GP.path = [[px, pz]].concat(r.path, [GP.target]); GP.dist = r.len + Math.hypot(N[s].x - px, N[s].z - pz) + Math.hypot(N[t].x - GP.target[0], N[t].z - GP.target[1]);
  };
  let tAcc = 0;
  GP.update = function (dt) {
    if (!GP.target || W.state !== 'play') return; const [px, pz] = who();
    if (Math.hypot(GP.target[0] - px, GP.target[1] - pz) < 25) { W.toast('You have arrived'); GP.clear(); return; }
    if ((tAcc += dt) > 1.2) { tAcc = 0; GP.reroute(); }
    else if (GP.path) { GP.path[0] = [px, pz]; }
  };
  GP.label = () => GP.target ? fmt(GP.dist) : '';
})();
