// =====================================================================
// NEON BAY - Garages, the car lineup, hidden cars, beta spawner
//  * K (or the controller touchpad): BETA spawner. Spawns the next car of the
//    10-car lineup in front of you (one at a time: the previous one vanishes).
//  * NEON PARK garages in Tanop: drive into a bay and get out -> the car is
//    stored there and is waiting in the same bay next time you load the game.
//  * The rest of the lineup is hidden at the abandoned spots around the city.
// =====================================================================
(function () {
  const W = window.W, GR = (W.Garages = { list: [], hidden: [] });
  const KEY = 'neonbay.garages.v1', BAYS = 8;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const save = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} };

  GR.build = function (scene) {
    const BX = W.Buildings._, CT = W.City, C = W.Car; if (!CT || !CT.streetList || !C) return;
    // ---- 1. find two building plots facing a street, well apart ----
    const W0 = 36, D0 = 24, picks = [], rnd = W.rng(5150);
    const free = (x, z, rot) => { for (let a = -W0 / 2 - 2; a <= W0 / 2 + 2; a += 6) for (let b = -D0 / 2 - 2; b <= D0 / 2 + 2; b += 6) { const q = BX.rotp([a, b], rot, x, z); if (W.Terrain.height(q[0], q[1]) < 2.4 || W.blockedHard(q[0], q[1]) || (CT.ok && !CT.ok(q[0], q[1]))) return false;
        for (const s of W.solidIx.at(q[0], q[1])) { const dx = q[0] - s.x, dz = q[1] - s.z, lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c; if (!s.dead && lx > s.x0 && lx < s.x1 && lz > s.z0 && lz < s.z1) return false; } } return true; };
    const sl = CT.streetList.slice().sort(() => rnd() - 0.5);
    for (const st of sl) { if (picks.length >= 3) break; const L = Math.hypot(st.x1 - st.x0, st.z1 - st.z0); if (L < 60) continue;
      const tx = (st.x1 - st.x0) / L, tz = (st.z1 - st.z0) / L, nx = -tz, nz = tx;
      for (const sd of [1, -1]) { const off = st.half + 5 + D0 / 2, x = (st.x0 + st.x1) / 2 + nx * sd * off, z = (st.z0 + st.z1) / 2 + nz * sd * off;
        // local +z (the open front) must face the street
        const fx = -nx * sd, fz = -nz * sd, rot = Math.atan2(fx, fz);
        if (picks.some(p => Math.hypot(p.x - x, p.z - z) < 700)) continue;
        if (free(x, z, rot)) { picks.push({ x, z, rot, y: Math.max(st.y, W.Terrain.height(x, z)) + 0.05 }); break; } } }
    const store = load();
    picks.forEach((p, gi) => {
      const G = new BX.Geo(p.x, p.y, p.z, p.rot), conc = BX.M().concrete, dark = BX.M().dark, glow = BX.M().glow, white = BX.solid('bayline', 0xe8e6df, 0.6), asph = W.Roads.MAT().asphalt, H = 9;
      // slab, three walls, mid-level deck (2 storeys look), roof with parapet, columns, open front with neon fascia
      G.box(asph, 0, 0, 0, W0, 0.12, D0); G.box(conc, 0, 0, -D0 / 2 + 0.3, W0, H, 0.6); for (const sx of [-1, 1]) G.box(conc, sx * (W0 / 2 - 0.3), 0, 0, 0.6, H, D0);
      G.box(conc, 0, 4.4, 0, W0, 0.5, D0); G.box(conc, 0, H, 0, W0 + 0.6, 0.6, D0 + 0.6); G.box(conc, 0, H + 0.6, D0 / 2, W0 + 0.6, 1.1, 0.3);
      for (const cx of [-W0 / 4, 0, W0 / 4]) G.box(conc, cx, 0, D0 / 2 - 0.6, 0.8, 4.4, 0.8);
      G.box(dark, 0, 3.6, D0 / 2 + 0.05, W0, 0.8, 0.12); G.box(glow, 0, 3.75, D0 / 2 + 0.13, W0 - 1, 0.12, 0.05, 0, [0.2, 1.6, 2.8]);
      G.box(dark, 0, H - 3.4, D0 / 2 + 0.2, 14, 2.8, 0.3); G.box(glow, -3.2, H - 3.1, D0 / 2 + 0.4, 6, 2.2, 0.05, 0, [2.8, 0.3, 1.8]); G.box(glow, 3.6, H - 3.1, D0 / 2 + 0.4, 5.4, 2.2, 0.05, 0, [0.2, 1.6, 2.8]);
      for (let k = 0; k < BAYS; k++) { const bx = -W0 / 2 + 2.25 + k * 4.4; G.box(white, bx - 2.2, 0.13, -1, 0.12, 0.01, 18); G.box(glow, bx, 4.2, -2, 1.2, 0.08, 0.5, 0, [1.8, 1.7, 1.5]); }
      G.box(white, W0 / 2 - 0.25, 0.13, -1, 0.12, 0.01, 18);
      for (let y = 4.9; y < H; y += 1.3) G.box(dark, 0, y, D0 / 2 + 0.02, W0 - 1, 0.6, 0.05);   // upper storey vent slats
      G.build(scene, true);
      for (const [a, b, c2, d] of [[-W0 / 2, W0 / 2, -D0 / 2, -D0 / 2 + 0.6], [-W0 / 2, -W0 / 2 + 0.6, -D0 / 2, D0 / 2], [W0 / 2 - 0.6, W0 / 2, -D0 / 2, D0 / 2]]) W.addSolid({ x: p.x, z: p.z, c: Math.cos(p.rot), s: Math.sin(p.rot), x0: a, x1: b, z0: c2, z1: d });
      if (W.Net) W.Net.addPad([[-W0 / 2, -D0 / 2], [W0 / 2, -D0 / 2], [W0 / 2, D0 / 2 + 4], [-W0 / 2, D0 / 2 + 4]].map(q => BX.rotp(q, p.rot, p.x, p.z)), p.y + 0.12);
      W.exclude(p.x, p.z, p.rot, W0 / 2 + 2, D0 / 2 + 2, true); if (CT.claim) CT.claim(p.x, p.z, 24);
      const gar = { id: 'g' + gi, x: p.x, z: p.z, y: p.y + 0.12, rot: p.rot, bays: [], name: 'Neon Park ' + String.fromCharCode(65 + gi) };
      for (let k = 0; k < BAYS; k++) { const q = BX.rotp([-W0 / 2 + 2.25 + k * 4.4, -1], p.rot, p.x, p.z); gar.bays.push({ x: q[0], z: q[1], car: null }); }
      // stored cars come back
      (store[gar.id] || []).forEach((sc, k) => { if (!sc || !gar.bays[k]) return; const b = gar.bays[k], car = C.spawn(null, b.x, b.z, p.rot + Math.PI, { kind: sc.kind, col: sc.col, dmg: sc.dmg }); car.stored = gar.id; b.car = car; });
      GR.list.push(gar);
    });
    // ---- 2. hide the lineup at the abandoned spots (skip the starter compact) ----
    const spots = (W.Places && W.Places.spots) || [], lineup = C.LINEUP.slice(1);
    spots.slice(0, lineup.length).forEach(([x, z], i) => { const [kind, col, name] = lineup[i]; const a = i * 2.1, cx = x + Math.cos(a) * 9, cz = z + Math.sin(a) * 9;
      if (W.Terrain.height(cx, cz) < 1) return; const car = C.spawn(null, cx, cz, a + 1.2, { kind, col }); car.hiddenName = name; GR.hidden.push({ name, x: cx, z: cz, car }); });
    (W.City.extraPOI = W.City.extraPOI || []).push(...GR.list.map(g => ({ name: g.name, x: g.x, z: g.z, icon: 'P' })));
  };

  // store a car when you get out of it inside a garage
  GR.onExit = function (car) {
    for (const g of GR.list) { const dx = car.x - g.x, dz = car.z - g.z, lx = dx * Math.cos(g.rot) - dz * Math.sin(g.rot), lz = dx * Math.sin(g.rot) + dz * Math.cos(g.rot);
      if (Math.abs(lx) > 18 || Math.abs(lz) > 12) continue;
      let k = g.bays.findIndex(b => b.car === car); if (k < 0) k = g.bays.reduce((bi, b, i) => (!b.car || !W.Car.cars.includes(b.car)) && (bi < 0 || Math.hypot(b.x - car.x, b.z - car.z) < Math.hypot(g.bays[bi].x - car.x, g.bays[bi].z - car.z)) ? i : bi, -1);
      if (k < 0) { W.toast(g.name + ' is full'); return; }
      const b = g.bays[k]; b.car = car; car.x = b.x; car.z = b.z; car.heading = g.rot + Math.PI; car.vx = car.vy = car.r = 0; car.stored = g.id; if (car === GR.beta) GR.beta = null;
      const d = load(); d[g.id] = g.bays.map(bb => bb.car && W.Car.cars.includes(bb.car) ? { kind: bb.car.kind, col: bb.car.col, dmg: W.Car.damageOf ? W.Car.damageOf(bb.car) : undefined } : null); save(d);
      W.toast('Stored in ' + g.name + ' · bay ' + (k + 1) + ' of ' + BAYS); return; }
  };

  // ---- BETA spawner: one car at a time ----
  GR.idx = 0;
  GR.spawnNext = function () {
    const C = W.Car, P = W.Player, L = C.LINEUP, [kind, col, name] = L[GR.idx % L.length]; GR.idx++;
    if (GR.beta && GR.beta !== C.active && !GR.beta.stored) { W.scene.remove(GR.beta.mesh); C.cars.splice(C.cars.indexOf(GR.beta), 1); }
    const was = C.active; let x, z, hd;
    if (was) { x = was.x; z = was.z; hd = was.heading; C.exit(); if (was === GR.beta) { W.scene.remove(was.mesh); C.cars.splice(C.cars.indexOf(was), 1); } }
    else { hd = P.yaw + Math.PI; x = P.pos.x + Math.sin(hd) * 6; z = P.pos.z + Math.cos(hd) * 6; }
    const car = C.spawn(null, x, z, hd, { kind, col }); car.col = col; GR.beta = car; if (was) C.enter({ car });
    const S = car.S; W.toast('BETA · ' + name + ' (' + (GR.idx - 1) % L.length + 1 + '/' + L.length + ') · ' + Math.round(S.Tpk) + ' Nm · grip ' + S.mu.toFixed(2) + (was ? '' : ' · E to get in') + ' · K next car');
  };
  addEventListener('keydown', (e) => { if (e.code === 'KeyK' && W.state === 'play') GR.spawnNext(); });
})();
