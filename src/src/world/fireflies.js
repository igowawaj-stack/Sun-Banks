// =====================================================================
// Fireflies: soft yellow-green glows drifting over grass and woods on
// clear nights, each blinking on its own rhythm. One Points draw call,
// recycled around the camera; none downtown, over water or in rain.
// =====================================================================
(function () {
  const W = window.W, FF = (W.Fireflies = {}), N = 160, R = 45;
  let pts, pos, ph, base, alpha, mat;
  FF.build = function (scene) {
    const g = new THREE.BufferGeometry(); pos = new Float32Array(N * 3); alpha = new Float32Array(N); ph = new Float32Array(N); base = new Float32Array(N * 3);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
    mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uScale: { value: 1 } },
      vertexShader: 'attribute float alpha; varying float vA; uniform float uScale; void main(){ vA = alpha; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = uScale * 90.0 / max(1.0, -mv.z); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float k = smoothstep(0.5, 0.0, d); k = k * k; if (vA * k < 0.01) discard; gl_FragColor = vec4(vec3(0.75, 1.0, 0.35) * k * vA * 1.6, k * vA); }' });
    pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.visible = false; scene.add(pts);
    for (let i = 0; i < N; i++) { base[i * 3] = 1e9; ph[i] = Math.random() * 100; }
  };
  FF.update = function (dt, cam) {
    if (!pts) return; const night = W.Sky && W.Sky.cur ? W.smooth(0.45, 0.8, W.Sky.cur.stars || 0) : 0, rain = (W.Weather && W.Weather.rain) || 0;
    const on = night * (1 - W.clamp(rain * 3, 0, 1)); pts.visible = on > 0.02 && cam.y - W.Terrain.height(cam.x, cam.z) < 60; if (!pts.visible) return;
    const t = performance.now() / 1000;
    for (let i = 0; i < N; i++) {
      let bx = base[i * 3], bz = base[i * 3 + 2];
      if (Math.hypot(bx - cam.x, bz - cam.z) > R || (base[i * 3 + 1] < -1e3 && Math.random() < 0.05)) {   // respawn somewhere around the camera, only over land outside town
        const a = Math.random() * 6.283, r = 6 + Math.random() * (R - 6); bx = cam.x + Math.cos(a) * r; bz = cam.z + Math.sin(a) * r;
        const h = W.Terrain.height(bx, bz), ok = h > 0.6 && !(W.cityWeight && W.cityWeight(bx, bz, 80) > 0.35 && W._city && (W._city.id === 'tanop' || W._city.id === 'york')) && !(W.roadAt && W.roadAt(bx, bz));
        base[i * 3] = bx; base[i * 3 + 1] = ok ? h + 0.4 + Math.random() * 2.2 : -1e4; base[i * 3 + 2] = bz;
      }
      const p = ph[i], by = base[i * 3 + 1];
      pos[i * 3] = bx + Math.sin(t * 0.31 + p) * 1.6 + Math.sin(t * 0.73 + p * 2) * 0.5; pos[i * 3 + 1] = by + Math.sin(t * 0.45 + p * 3) * 0.6; pos[i * 3 + 2] = bz + Math.cos(t * 0.27 + p) * 1.6;
      const blink = Math.max(0, Math.sin(t * (0.9 + (p % 1) * 0.8) + p)); alpha[i] = by < -1e3 ? 0 : Math.pow(blink, 6) * on;
    }
    pts.geometry.attributes.position.needsUpdate = true; pts.geometry.attributes.alpha.needsUpdate = true;
    mat.uniforms.uScale.value = (W.renderer ? W.renderer.getPixelRatio() : 1) * (innerHeight / 800);
  };
})();
