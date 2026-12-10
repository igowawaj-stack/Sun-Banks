// =====================================================================
// Traffic signals that actually cycle.
//  * Every signalised junction runs its own controller: two street groups
//    (one per crossing road) take turns.  Bigger roads get longer greens
//    (local 18 s, arterial 30 s, boulevard 38 s, 10-lane boulevard 46 s).
//  * Busy approaches (boulevards, the highway feeder, arterial x arterial)
//    get an advance (protected) left turn: green arrow, then amber arrow,
//    then the through lanes go green while the left head shows a red arrow.
//  * Sequence per group: [advance left -> amber arrow] -> green -> amber
//    (4 s) -> all-red (2 s) -> the other road's turn.  Boulevards are
//    offset along their length so a car at the limit catches a green wave.
//  * Lamps are one instanced draw call; their on/off state is computed in
//    the shader from the game clock, so thousands of lamps cost no CPU.
// =====================================================================
(function () {
  const W = window.W, S = (W.Signals = { lamps: [], nodes: [] });
  const Y = 4, YL = 3, AR = 2;
  // green time + advance left time by road class
  S.GREEN = { blvd10: 46, blvd: 38, art: 30, local: 18, res: 16 };
  S.LEFT = { blvd10: 14, blvd: 12, art: 9 };
  // a junction: classes of the two crossing roads, an offset (s); returns a controller
  S.controller = function (kA, kB, offset, opts) {
    const busy = (k, o) => k === 'blvd10' || k === 'blvd' || (k === 'art' && (o === 'art' || o === 'blvd' || o === 'blvd10')) || (opts && opts.hwy);
    const c = { off: offset || 0, LA: kA && busy(kA, kB) ? S.LEFT[kA] || 9 : 0, GA: S.GREEN[kA] || 20, LB: kB && busy(kB, kA) ? S.LEFT[kB] || 9 : 0, GB: S.GREEN[kB] || 20 };
    if (!kA) c.GA = 0; if (!kB) c.GB = 0;
    S.nodes.push(c); return c;
  };
  // pure JS copy of the shader logic (used by the minimap, tests and any future AI traffic)
  const half = (L, G) => (L > 0 ? L + YL : 0) + G + Y + AR;
  S.state = function (c, group, t) {
    const hA = half(c.LA, c.GA), hB = half(c.LB, c.GB), C = hA + hB; let tt = ((t + c.off) % C + C) % C;
    if (group === 1) { tt -= hA; if (tt < 0) tt += C; }
    const L = group ? c.LB : c.LA, G = group ? c.GB : c.GA, o = L > 0 ? L + YL : 0;
    if (tt >= hA * (1 - group) + hB * group) return { ball: 'red', arrow: 'red' };
    if (L > 0 && tt < L) return { ball: 'red', arrow: 'green' };
    if (L > 0 && tt < o) return { ball: 'red', arrow: 'amber' };
    if (tt < o + G) return { ball: 'green', arrow: 'red' };
    if (tt < o + G + Y) return { ball: 'amber', arrow: 'red' };
    return { ball: 'red', arrow: 'red' };
  };
  S.time = () => performance.now() / 1000;
  // one lamp: world position, facing (unit, horizontal), controller, group 0/1, kind 0..5 (red, amber, green, red arrow, amber arrow, green arrow)
  S.lamp = function (x, y, z, fx, fz, c, group, kind) { S.lamps.push({ x, y, z, fx, fz, c, group, kind }); };

  // a complete signal head on a mast arm: backplate with a yellow reflective border, housing, visors, three lenses
  // G: geometry builder, (x,y,z) centre of the head, (fx,fz) facing, arrow = left-turn head
  S.head = function (G, x, y, z, fx, fz, c, group, arrow) {
    const BX = W.Buildings._, M = BX.M(), rot = Math.atan2(fx, fz), body = BX.solid('sighousing', 0x15171a, 0.55, 0.2), yel = BX.solid('sigborder', 0xe9c21c, 0.5, 0, 0x1a1400);
    G.box(yel, x - fx * 0.08, y - 0.72, z - fz * 0.08, 0.78, 1.44, 0.03, rot);
    G.box(body, x - fx * 0.06, y - 0.66, z - fz * 0.06, 0.66, 1.32, 0.04, rot);
    G.box(body, x, y - 0.6, z, 0.4, 1.2, 0.34, rot);
    for (let i = 0; i < 3; i++) {
      const ly = y + 0.37 - i * 0.37;
      // visor (hood) over each lens
      G.box(body, x + fx * 0.27, ly + 0.15, z + fz * 0.27, 0.32, 0.03, 0.2, rot);
      S.lamp(x + fx * 0.175, ly, z + fz * 0.175, fx, fz, c, group, (arrow ? 3 : 0) + i);
    }
  };

  // ---------------- render ----------------
  function arrowGeo() {   // left-pointing arrow in a 0.24 m disc (lens faces +z)
    const sh = new THREE.Shape(); const pts = [[-0.1, 0], [-0.02, 0.075], [-0.02, 0.03], [0.09, 0.03], [0.09, -0.03], [-0.02, -0.03], [-0.02, -0.075]];
    sh.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]); sh.closePath(); return new THREE.ShapeGeometry(sh);
  }
  function haloTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
  const GLSL_STATE = `
    attribute vec4 aSig; attribute vec4 aDur; uniform float uTime; varying float vLit; varying vec3 vCol;
    float sigHalf(float L, float G) { return (L > 0.0 ? L + ${YL.toFixed(1)} : 0.0) + G + ${Y.toFixed(1)} + ${AR.toFixed(1)}; }
    float sigLit() {
      float hA = sigHalf(aDur.x, aDur.y), hB = sigHalf(aDur.z, aDur.w), C = hA + hB, g = aSig.y, k = aSig.z;
      float t = mod(uTime + aSig.x, C); if (g > 0.5) { t -= hA; if (t < 0.0) t += C; }
      float L = g > 0.5 ? aDur.z : aDur.x, G = g > 0.5 ? aDur.w : aDur.y, o = L > 0.0 ? L + ${YL.toFixed(1)} : 0.0, H = g > 0.5 ? hB : hA;
      float ball = 0.0, arrow = 3.0;                       // 0 red 1 amber 2 green ; 3/4/5 arrows
      if (t < H) {
        if (L > 0.0 && t < L) arrow = 5.0; else if (L > 0.0 && t < o) arrow = 4.0;
        else if (t < o + G) ball = 2.0; else if (t < o + G + ${Y.toFixed(1)}) ball = 1.0;
      }
      return (abs(k - ball) < 0.5 || abs(k - arrow) < 0.5) ? 1.0 : 0.0;
    }
    vec3 sigCol(float k) { float b = mod(k, 3.0); return b < 0.5 ? vec3(1.0, 0.09, 0.05) : b < 1.5 ? vec3(1.0, 0.55, 0.05) : vec3(0.15, 1.0, 0.55); }`;
  function mat(halo) {
    const m = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: halo, depthWrite: !halo, blending: halo ? THREE.AdditiveBlending : THREE.NormalBlending, map: halo ? haloTex() : null, side: THREE.DoubleSide, polygonOffset: !halo, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = S.uTime; sh.uniforms.uNight = S.uNight;
      sh.vertexShader = GLSL_STATE + '\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLit = sigLit(); vCol = sigCol(aSig.z);' + (halo ? '\n transformed *= vLit;' : ''));
      sh.fragmentShader = 'uniform float uNight; varying float vLit; varying vec3 vCol;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + (halo
        ? ' diffuseColor.rgb *= vCol * (0.35 + 1.4 * uNight); diffuseColor.a *= vLit;'
        : ' diffuseColor.rgb = vLit > 0.5 ? vCol * (1.6 + 1.6 * uNight) : vCol * 0.07 + vec3(0.02);'));
    };
    return m;
  }
  S.uTime = { value: 0 }; S.uNight = { value: 0 };
  S.build = function (scene) {
    const n = S.lamps.length; if (!n) return;
    const ball = new THREE.CircleGeometry(0.12, 14), arrow = arrowGeo(), disc = new THREE.CircleGeometry(0.12, 14);
    // arrows sit on a dark disc so the shape reads; balls are full discs
    const groups = [{ geo: ball, sel: l => l.kind < 3 }, { geo: disc, sel: l => l.kind >= 3, dark: true }, { geo: arrow, sel: l => l.kind >= 3, lift: 0.004 }];
    const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
    const mk = (geo, list, material, scale, lift) => {
      const im = new THREE.InstancedMesh(geo, material, Math.max(1, list.length)), sig = new Float32Array(list.length * 4), dur = new Float32Array(list.length * 4);
      list.forEach((l, i) => { Q.setFromAxisAngle(UP, Math.atan2(l.fx, l.fz)); V.set(l.x + l.fx * (lift || 0), l.y, l.z + l.fz * (lift || 0)); M4.compose(V, Q, scale || ONE); im.setMatrixAt(i, M4);
        sig.set([l.c.off, l.group, l.kind, 0], i * 4); dur.set([l.c.LA, l.c.GA, l.c.LB, l.c.GB], i * 4); });
      geo = im.geometry; geo.setAttribute('aSig', new THREE.InstancedBufferAttribute(sig, 4)); geo.setAttribute('aDur', new THREE.InstancedBufferAttribute(dur, 4));
      im.frustumCulled = false; scene.add(im); return im;
    };
    const lensMat = mat(false), haloMat = mat(true);
    S.meshes = [];
    S.meshes.push(mk(ball, S.lamps.filter(l => l.kind < 3), lensMat));
    // arrow heads: a dim disc behind (always dark), the arrow shape on top (lit by state)
    const darkM = new THREE.MeshStandardMaterial({ color: 0x0b0c0d, roughness: 0.3 });
    const al = S.lamps.filter(l => l.kind >= 3), dm = new THREE.InstancedMesh(disc, darkM, Math.max(1, al.length));
    al.forEach((l, i) => { Q.setFromAxisAngle(UP, Math.atan2(l.fx, l.fz)); V.set(l.x, l.y, l.z); M4.compose(V, Q, ONE); dm.setMatrixAt(i, M4); }); dm.frustumCulled = false; scene.add(dm); S.meshes.push(dm);
    // lens local +x is the driver's right, so the arrow (tip at -x) points to the driver's left
    S.meshes.push(mk(arrow, al, lensMat, ONE, 0.006));
    const hg = new THREE.PlaneGeometry(1.1, 1.1); S.halo = mk(hg, S.lamps, haloMat, ONE, 0.05); S.halo.renderOrder = 4; S.meshes.push(S.halo);
    S.count = n;
  };
  S.update = function () { S.uTime.value = S.time(); S.uNight.value = W.Sky && W.Sky.cur ? W.smooth(0.05, 0.7, W.Sky.cur.stars || 0) : 0; };
})();
