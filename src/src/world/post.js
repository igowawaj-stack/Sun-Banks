// =====================================================================
// Post-processing ("Cinematic graphics" in Settings > Graphics).
// Scene renders into a half-float HDR target, then:
//   bright pass -> 5-level blurred bloom chain (soft neon glow, real HDR)
//   composite: bloom + ACES filmic tone map + exposure + colour grade
//   (contrast, saturation, warm/teal split-tone) + vignette + chromatic
//   fringe at the edges + film grain + FXAA, to sRGB.
// Off = the old direct render, so weak PCs lose nothing.
// =====================================================================
(function () {
  const W = window.W, PO = (W.Post = { on: false });
  let R, rt, levels = [], quad, qscene, qcam, mBright, mBlur, mComp, w = 0, h = 0;
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  function mk(fs, u) { return new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false }); }
  function target(W2, H2) { return new THREE.WebGLRenderTarget(W2, H2, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); }
  PO.init = function (renderer) {
    R = renderer; qscene = new THREE.Scene(); qcam = new THREE.Camera(); quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; qscene.add(quad);
    mBright = mk(`uniform sampler2D t; uniform float thr; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb; float l = dot(c, vec3(.2126,.7152,.0722)); float k = smoothstep(thr, thr*2.0+0.5, l); gl_FragColor = vec4(min(c*k, vec3(40.0)), 1.0); }`, { t: { value: null }, thr: { value: 1.0 } });
    mBlur = mk(`uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec3 s = texture2D(t, vUv).rgb*.227027; s += (texture2D(t, vUv+d*1.384615).rgb + texture2D(t, vUv-d*1.384615).rgb)*.316216; s += (texture2D(t, vUv+d*3.230769).rgb + texture2D(t, vUv-d*3.230769).rgb)*.070270; gl_FragColor = vec4(s,1.0); }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
    mComp = mk(`uniform sampler2D t, b0, b1, b2, b3, b4; uniform vec2 px; uniform vec3 tint; uniform float bloom, expo, grade, vig, grain, fxaa, time, ca, sat, con;
      varying vec2 vUv;
      vec3 aces(vec3 x){ x *= 0.6; return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
      vec3 tex(vec2 u){ return texture2D(t, u).rgb; }
      vec3 fx(vec2 u){ // FXAA-lite on the HDR image
        vec3 rgbM = tex(u); if (fxaa < .5) return rgbM; vec3 L = vec3(.299,.587,.114);
        float lN = dot(tex(u+vec2(0.,-px.y)),L), lS = dot(tex(u+vec2(0.,px.y)),L), lE = dot(tex(u+vec2(px.x,0.)),L), lW = dot(tex(u+vec2(-px.x,0.)),L), lM = dot(rgbM,L);
        float mn = min(lM, min(min(lN,lS),min(lE,lW))), mx = max(lM, max(max(lN,lS),max(lE,lW))); if (mx - mn < max(0.04, mx*0.125)) return rgbM;
        vec2 dir = normalize(vec2(-(lN-lS), lE-lW) + 1e-5) * px * 1.5; return (tex(u+dir*.5) + tex(u-dir*.5) + rgbM) / 3.0; }
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time) * 43758.5453); }
      void main(){
        vec2 c = vUv - .5; float r2 = dot(c,c);
        vec3 col = fx(vUv);
        if (ca > 0.0) { vec2 o = c * r2 * ca * 0.006; col.r = mix(col.r, tex(vUv + o).r, .8); col.b = mix(col.b, tex(vUv - o).b, .8); }
        vec3 bl = texture2D(b0,vUv).rgb*.30 + texture2D(b1,vUv).rgb*.25 + texture2D(b2,vUv).rgb*.20 + texture2D(b3,vUv).rgb*.15 + texture2D(b4,vUv).rgb*.10;
        col += bl * bloom;
        col *= tint;
        col = aces(col * expo);
        if (grade > .5) { float l = dot(col, vec3(.2126,.7152,.0722)); col = mix(vec3(l), col, sat); col = (col - .5) * con + .5;
          col += mix(vec3(-.012,.004,.03), vec3(.03,.012,-.02), smoothstep(.1,.8,l)); col = clamp(col, 0., 1.); }
        col *= 1.0 - vig * smoothstep(.12, .75, r2 * 1.6);
        col = pow(col, vec3(1.0/2.2));
        col += (hash(vUv*900.) - .5) * grain;
        gl_FragColor = vec4(col, 1.0); }`,
      { t: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, b3: { value: null }, b4: { value: null }, px: { value: new THREE.Vector2() }, bloom: { value: 0.8 }, expo: { value: 1 }, grade: { value: 1 }, vig: { value: 0.35 }, grain: { value: 0.025 }, fxaa: { value: 1 }, time: { value: 0 }, ca: { value: 1 }, tint: { value: new THREE.Vector3(1, 1, 1) }, sat: { value: 1.12 }, con: { value: 1.06 } });
  };
  function size() {
    const v = R.getDrawingBufferSize(new THREE.Vector2()); if (v.x === w && v.y === h) return; w = v.x; h = v.y;
    if (rt) { rt.dispose(); levels.forEach(l => { l.a.dispose(); l.b.dispose(); }); }
    rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, samples: W.Settings.q.aa ? 4 : 0 });
    levels = []; let lw = w >> 1, lh = h >> 1; for (let i = 0; i < 5; i++) { levels.push({ a: target(Math.max(2, lw), Math.max(2, lh)), b: target(Math.max(2, lw), Math.max(2, lh)), w: Math.max(2, lw), h: Math.max(2, lh) }); lw >>= 1; lh >>= 1; }
  }
  function pass(m, out) { quad.material = m; R.setRenderTarget(out); R.render(qscene, qcam); }
  PO.render = function (scene, cam, dt) {
    const q = W.Settings.q; PO.on = !!q.post || !!PO.tint;
    if (!PO.on || !mComp) { R.setRenderTarget(null); R.render(scene, cam); return; }
    size(); const tm = R.toneMapping; R.setRenderTarget(rt); R.render(scene, cam);
    mBright.uniforms.t.value = rt.texture; mBright.uniforms.thr.value = 0.9; pass(mBright, levels[0].a);
    for (let i = 0; i < levels.length; i++) { const L = levels[i];
      if (i > 0) { mBlur.uniforms.t.value = levels[i - 1].a.texture; mBlur.uniforms.d.value.set(0, 0); pass(mBlur, L.a); }
      mBlur.uniforms.t.value = L.a.texture; mBlur.uniforms.d.value.set(1 / L.w, 0); pass(mBlur, L.b);
      mBlur.uniforms.t.value = L.b.texture; mBlur.uniforms.d.value.set(0, 1 / L.h); pass(mBlur, L.a); }
    const u = mComp.uniforms; u.t.value = rt.texture; for (let i = 0; i < 5; i++) u['b' + i].value = levels[i].a.texture;
    u.px.value.set(1 / w, 1 / h); u.bloom.value = q.post ? q.bloom : 0.8; u.expo.value = R.toneMappingExposure; u.grade.value = q.grade ? 1 : 0; u.vig.value = q.vignette ? 0.38 : 0; u.grain.value = q.grain ? 0.022 : 0; u.fxaa.value = q.aa ? 0 : 1; u.ca.value = q.vignette ? 1 : 0; if (PO.tint) u.tint.value.set(PO.tint[0], PO.tint[1], PO.tint[2]); else u.tint.value.set(1, 1, 1); u.time.value = (u.time.value + (dt || 0.016)) % 100;
    R.toneMapping = THREE.NoToneMapping; pass(mComp, null); R.toneMapping = tm;
  };
})();
