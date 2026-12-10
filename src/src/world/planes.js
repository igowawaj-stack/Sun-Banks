// =====================================================================
// Air traffic: detailed airliners and a business jet cruising over the
// islands on long looping routes (they never leave the map). Lathe-turned
// fuselage, swept wings with winglets, engines with intakes, tail,
// windows, livery stripe, blinking nav / strobe / beacon lights at night.
// =====================================================================
(function () {
  const W = window.W, PL = (W.Planes = { list: [] });

  function livery(col, stripe, name) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#f4f5f7'; g.fillRect(0, 0, 1024, 128);                      // white top
    g.fillStyle = col; g.fillRect(0, 78, 1024, 50);                            // belly colour
    g.fillStyle = stripe; g.fillRect(0, 70, 1024, 8);                          // cheat line
    g.fillStyle = '#1b2430'; for (let x = 120; x < 900; x += 13) { g.beginPath(); g.roundRect ? g.roundRect(x, 44, 7, 11, 3) : g.rect(x, 44, 7, 11); g.fill(); }   // cabin windows
    g.fillRect(70, 34, 30, 34); g.fillRect(905, 34, 26, 34);                    // doors
    g.fillStyle = '#10151c'; g.beginPath(); g.moveTo(985, 40); g.lineTo(1015, 48); g.lineTo(1015, 58); g.lineTo(985, 54); g.fill(); // cockpit glass
    g.fillStyle = col; g.font = 'bold 34px Arial, sans-serif'; g.fillText(name, 300, 32);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
  }
  function airliner(o) {
    const g = new THREE.Group(), L = o.len, R = o.r;
    const paint = new THREE.MeshStandardMaterial({ map: livery(o.col, o.stripe, o.name), metalness: 0.35, roughness: 0.4 });
    const white = new THREE.MeshStandardMaterial({ color: 0xeef0f3, metalness: 0.3, roughness: 0.45, side: THREE.DoubleSide }), grey = new THREE.MeshStandardMaterial({ color: 0x9aa1aa, metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide });
    const tailM = new THREE.MeshStandardMaterial({ color: o.col, metalness: 0.3, roughness: 0.45, side: THREE.DoubleSide }), dark = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.6 });
    // fuselage: lathe profile along the length (nose +x)
    const prof = []; const N = 40;
    for (let i = 0; i <= N; i++) { const t = i / N, x = -L / 2 + t * L; let r = R;
      if (t > 0.86) r = R * Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.86) / 0.14, 2))) ; // nose
      if (t < 0.22) r = R * (0.25 + 0.75 * Math.pow(t / 0.22, 0.7));                    // tail cone
      prof.push(new THREE.Vector2(Math.max(0.01, r), x)); }
    const fg = new THREE.LatheGeometry(prof, 28); fg.rotateZ(-Math.PI / 2); // axis -> x
    // remap uv so the livery runs nose to tail and wraps top/bottom
    const uv = fg.attributes.uv, pos = fg.attributes.position; for (let i = 0; i < uv.count; i++) { const x = pos.getX(i), yy = pos.getY(i); uv.setXY(i, (x + L / 2) / L, 0.5 + yy / (2 * R)); }
    const fus = new THREE.Mesh(fg, paint); g.add(fus);
    // wings: swept, tapered, with dihedral + winglets
    const wingShape = (span, root, tip, sweep) => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(root, 0); s.lineTo(sweep + tip, span); s.lineTo(sweep, span); s.lineTo(0, 0); return s; };
    const mkWing = (span, root, tip, sweep, thick, side, y, x, dihedral, mat) => {
      const geo = new THREE.ExtrudeGeometry(wingShape(span, root, tip, sweep), { depth: thick, bevelEnabled: false }); geo.translate(-root, 0, -thick / 2);
      const m = new THREE.Mesh(geo, mat); m.rotation.x = side * Math.PI / 2; m.rotation.z = 0; m.position.set(x, y, 0);
      const pivot = new THREE.Group(); pivot.add(m); pivot.rotation.x = side * dihedral; m.rotation.x = side > 0 ? Math.PI / 2 : -Math.PI / 2; m.scale.x = -1; g.add(pivot); return { pivot, span, sweep, tip };
    };
    const ws = o.span / 2;
    for (const side of [-1, 1]) {
      const wg = new THREE.Group(), geo = new THREE.ExtrudeGeometry(wingShape(ws, o.chord, o.chord * 0.3, o.chord * 0.85), { depth: 0.45, bevelEnabled: false });
      geo.rotateX(Math.PI / 2); geo.translate(0, 0.22, 0); // shape in x-z plane: x = chord, z = span
      const wm = new THREE.Mesh(geo, white); wm.scale.set(-1, 1, side); wg.add(wm);
      const wl = new THREE.Mesh(new THREE.BoxGeometry(o.chord * 0.25, 2.2, 0.15), tailM); wl.position.set(-o.chord * 0.85 - o.chord * 0.15, 1.2, side * ws); wl.rotation.z = 0.35; wg.add(wl);
      wg.position.set(L * 0.08, -R * 0.45, 0); wg.rotation.x = -side * 0.08; g.add(wg);
      // engines under the wing
      for (const k of o.engines === 4 ? [0.3, 0.62] : [0.36]) {
        const ez = side * ws * k, ex = L * 0.08 - o.chord * 0.85 * k + o.chord * 0.25, eg = new THREE.Group();
        const nac = new THREE.Mesh(new THREE.CylinderGeometry(o.eng, o.eng * 0.85, o.eng * 4.2, 20, 1, true), grey); nac.rotation.z = Math.PI / 2; eg.add(nac);
        const fan = new THREE.Mesh(new THREE.CircleGeometry(o.eng * 0.93, 20), dark); fan.rotation.y = Math.PI / 2; fan.position.x = o.eng * 2.1; eg.add(fan);
        const lip = new THREE.Mesh(new THREE.TorusGeometry(o.eng * 0.97, o.eng * 0.08, 8, 24), new THREE.MeshStandardMaterial({ color: 0xd8dce0, metalness: 0.9, roughness: 0.2 })); lip.rotation.y = Math.PI / 2; lip.position.x = o.eng * 2.1; eg.add(lip);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(o.eng * 0.45, o.eng * 1.2, 14), dark); cone.rotation.z = -Math.PI / 2; cone.position.x = -o.eng * 2.6; eg.add(cone);
        const py = new THREE.Mesh(new THREE.BoxGeometry(o.eng * 2.4, o.eng * 0.9, 0.3), white); py.position.set(0, o.eng * 0.9, 0); eg.add(py);
        eg.position.set(ex, -R * 0.45 - o.eng * 1.1, ez); g.add(eg);
      }
      // horizontal stabiliser
      const hs = new THREE.ExtrudeGeometry(wingShape(o.span * 0.18, o.chord * 0.45, o.chord * 0.18, o.chord * 0.4), { depth: 0.25, bevelEnabled: false }); hs.rotateX(Math.PI / 2);
      const hm = new THREE.Mesh(hs, white); hm.scale.set(-1, 1, side); hm.position.set(-L / 2 + o.chord * 0.75, R * 0.15, 0); g.add(hm);
    }
    // fin with logo colour
    const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(o.chord * 0.8, 0); fin.lineTo(o.chord * 0.35 + o.chord * 0.55, o.fin); fin.lineTo(o.chord * 0.6, o.fin); fin.lineTo(0, 0);
    const fgeo = new THREE.ExtrudeGeometry(fin, { depth: 0.35, bevelEnabled: false }); fgeo.translate(-o.chord * 0.8, 0, -0.175);
    const finM = new THREE.Mesh(fgeo, tailM); finM.scale.x = -1; finM.position.set(-L / 2 + o.chord * 0.05, R * 0.6, 0); g.add(finM);
    // landing gear doors closed (belly fairing)
    const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), white); belly.scale.set(o.chord * 0.6, R * 0.35, R * 0.8); belly.position.set(L * 0.05, -R * 0.75, 0); g.add(belly);
    // lights
    const lamp = (col, x, y, z, s) => { const m = new THREE.Mesh(new THREE.SphereGeometry(s || 0.35, 8, 6), new THREE.MeshBasicMaterial({ color: col, toneMapped: false })); m.position.set(x, y, z); g.add(m); return m; };
    const tipX = L * 0.08 - o.chord * 0.85 - o.chord * 0.15;
    const navL = lamp(0xff2020, tipX, -R * 0.45 + 0.3, -ws), navR = lamp(0x20ff40, tipX, -R * 0.45 + 0.3, ws);
    const strobeL = lamp(0xffffff, tipX - 0.6, -R * 0.45 + 0.3, -ws, 0.45), strobeR = lamp(0xffffff, tipX - 0.6, -R * 0.45 + 0.3, ws, 0.45), tailS = lamp(0xffffff, -L / 2, R * 0.2, 0, 0.4);
    const beaconT = lamp(0xff1010, 0, R + 0.1, 0, 0.45), beaconB = lamp(0xff1010, L * 0.1, -R - 0.1, 0, 0.45);
    g.traverse(m => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } });
    g.userData.blink = { strobes: [strobeL, strobeR, tailS], beacons: [beaconT, beaconB], nav: [navL, navR] };
    return g;
  }
  const TYPES = [
    { name: 'TANOP AIR', col: '#0a3d8f', stripe: '#ff3040', len: 64, r: 3.0, span: 60, chord: 11, fin: 11, eng: 1.5, engines: 2 },
    { name: 'NEON BAY AIRWAYS', col: '#7a1fbf', stripe: '#39d7ff', len: 70, r: 3.2, span: 64, chord: 12, fin: 12, eng: 1.55, engines: 4 },
    { name: 'PACIFIC NORTH', col: '#0b6b4b', stripe: '#f2c230', len: 46, r: 2.4, span: 42, chord: 8.5, fin: 8.5, eng: 1.2, engines: 2 },
    { name: 'SKYLINE', col: '#222831', stripe: '#c9a227', len: 30, r: 1.5, span: 26, chord: 5, fin: 5.5, eng: 0.7, engines: 2 }
  ];
  PL.build = function (scene) {
    const H = W.HALF || 6400;
    TYPES.forEach((t, i) => {
      const mesh = airliner(t); scene.add(mesh);
      // each plane flies a big tilted ellipse inside the map, different altitude/speed/direction
      const route = { cx: [0, 1200, -1500, 2000][i], cz: [0, -800, 1500, 900][i], ax: H * [0.72, 0.6, 0.55, 0.45][i], az: H * [0.5, 0.7, 0.45, 0.4][i], rot: [0.3, -0.6, 1.1, 2.0][i], alt: [820, 1100, 650, 480][i], speed: [240, 250, 220, 190][i] / (H * 0.6), dir: i % 2 ? -1 : 1, t: i * 1.7 };
      PL.list.push({ mesh, route, type: t, bank: 0 });
    });
  };
  const P0 = new THREE.Vector3(), P1 = new THREE.Vector3();
  function at(r, t, out) { const x = Math.cos(t) * r.ax, z = Math.sin(t) * r.az * r.dir, c = Math.cos(r.rot), s = Math.sin(r.rot); out.set(r.cx + x * c - z * s, r.alt + Math.sin(t * 2) * 60, r.cz + x * s + z * c); return out; }
  PL.update = function (dt, now) {
    const night = W.Sky && W.Sky.cur ? W.Sky.cur.stars || 0 : 0;
    for (const p of PL.list) {
      const r = p.route; r.t += dt * r.speed; at(r, r.t, P0); at(r, r.t + 0.01, P1);
      const dx = P1.x - P0.x, dy = P1.y - P0.y, dz = P1.z - P0.z, yaw = Math.atan2(-dz, dx), pitch = Math.atan2(dy, Math.hypot(dx, dz));
      const yaw2 = (() => { at(r, r.t + 0.03, P1); return Math.atan2(-(P1.z - P0.z), P1.x - P0.x); })(); let dyaw = yaw2 - yaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      p.bank = W.lerp(p.bank, W.clamp(-dyaw * 18, -0.45, 0.45), Math.min(1, dt * 1.5));
      p.mesh.position.copy(P0); p.mesh.rotation.set(0, 0, 0); p.mesh.rotateY(yaw); p.mesh.rotateZ(pitch); p.mesh.rotateX(p.bank);
      const b = p.mesh.userData.blink, ts = now % 1.2, tb = now % 1.0;
      for (const m of b.strobes) m.visible = ts < 0.06 || (ts > 0.16 && ts < 0.2);
      for (const m of b.beacons) m.visible = tb < 0.12;
      for (const m of b.nav) m.scale.setScalar(0.6 + night * 1.6);
      for (const m of b.strobes.concat(b.beacons)) m.scale.setScalar(0.8 + night * 2.5);
    }
  };
})();
