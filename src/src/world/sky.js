// =====================================================================
// Sky dome (gradient, sun disc, moon, stars, drifting clouds), sun/moon
// shadow light following the player, hemisphere + ambient fill, fog,
// and a 24 h day/night cycle that starts at night.
// =====================================================================
(function () {
  const W = window.W;
  const S = (W.Sky = { hour: 22.5, speed: 1 / 120 }); // 1 game hour = 2 real minutes
  const C = (r, g, b) => new THREE.Color(r, g, b);
  const NIGHT = { zen: C(0.006, 0.01, 0.03), hor: C(0.05, 0.06, 0.11), sun: C(0.55, 0.65, 1.0), si: 0.5, hs: C(0.16, 0.2, 0.34), hg: C(0.04, 0.04, 0.05), hi: 0.55, fog: C(0.035, 0.045, 0.08), exp: 1.35, stars: 1, cloud: C(0.05, 0.06, 0.09) };
  const DAWN = { zen: C(0.08, 0.12, 0.28), hor: C(0.85, 0.5, 0.38), sun: C(1.0, 0.55, 0.32), si: 1.2, hs: C(0.45, 0.45, 0.62), hg: C(0.14, 0.11, 0.1), hi: 0.7, fog: C(0.55, 0.45, 0.45), exp: 1.1, stars: 0.15, cloud: C(0.9, 0.6, 0.5) };
  const DAY = { zen: C(0.12, 0.3, 0.68), hor: C(0.62, 0.74, 0.88), sun: C(1.0, 0.95, 0.86), si: 2.4, hs: C(0.55, 0.66, 0.9), hg: C(0.18, 0.16, 0.12), hi: 0.75, fog: C(0.62, 0.72, 0.84), exp: 0.95, stars: 0, cloud: C(1.0, 1.0, 1.0) };
  const DUSK = { zen: C(0.1, 0.1, 0.26), hor: C(1.0, 0.45, 0.3), sun: C(1.0, 0.45, 0.25), si: 1.4, hs: C(0.5, 0.42, 0.62), hg: C(0.14, 0.1, 0.1), hi: 0.7, fog: C(0.6, 0.42, 0.42), exp: 1.1, stars: 0.1, cloud: C(1.0, 0.55, 0.45) };
  const KEYS = [[0, NIGHT], [5.0, NIGHT], [6.2, DAWN], [8.0, DAY], [17.5, DAY], [19.3, DUSK], [20.6, NIGHT], [24, NIGHT]];
  const cur = {}; for (const k in NIGHT) cur[k] = NIGHT[k].isColor ? new THREE.Color() : 0;
  S.cur = cur;

  S.build = function (scene) {
    const U = S.U = { sunDir: { value: new THREE.Vector3() }, moonDir: { value: new THREE.Vector3(-0.3, 0.6, 0.7).normalize() }, zen: { value: cur.zen }, hor: { value: cur.hor }, sunCol: { value: new THREE.Color() }, stars: { value: 1 }, time: { value: 0 }, cloud: { value: cur.cloud }, rain: { value: 0 }, fogCol: { value: new THREE.Color() } };
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform vec3 sunDir, moonDir, zen, hor, sunCol, cloud, fogCol; uniform float stars, time, rain;
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
        float fbm(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+11.0; a*=0.5; } return s; }
        void main(){
          vec3 d = normalize(vD); float y = d.y;
          vec3 c = mix(hor, zen, pow(clamp(y,0.0,1.0), 0.55));
          float sd = max(dot(d, normalize(sunDir)), 0.0);
          c += sunCol * (pow(sd, 6.0)*0.35 + pow(sd, 64.0)*0.6) * (1.0 - smoothstep(0.0, 0.6, y)*0.6);
          c += sunCol * smoothstep(0.99955, 0.9998, sd) * 8.0 * step(-0.03, sunDir.y);
          vec3 sp = floor(d*500.0); c += vec3(0.9,0.93,1.0) * step(0.9972, h(sp)) * smoothstep(0.02, 0.3, y) * stars * (0.6+0.4*sin(time*2.0+h(sp+3.0)*50.0));
          float md = dot(d, normalize(moonDir)); c += vec3(1.0,0.97,0.9)*smoothstep(0.99935,0.9996,md)*2.0*max(stars,0.2) + vec3(0.3,0.36,0.5)*pow(max(md,0.0),200.0)*0.5*stars;
          if (y > 0.0) {
            vec2 cp = d.xz/(y+0.12)*1.2 + vec2(time*0.004, time*0.0015);
            float cov = smoothstep(0.48 - rain*0.25, 0.82, fbm(cp)) * smoothstep(0.0, 0.12, y);
            vec3 cc = cloud * (0.55 + 0.45*fbm(cp*2.0+3.0)) + sunCol*pow(sd,8.0)*0.4;
            c = mix(c, cc*(1.0-rain*0.5), cov*0.85);
          }
          c = mix(c, fogCol, smoothstep(0.06, -0.015, y));
          gl_FragColor = vec4(c, 1.0);
        }`
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(20000, 32, 16), m); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky); S.mesh = sky;
    S.hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 0.5); scene.add(S.hemi);
    S.sun = new THREE.DirectionalLight(0xffffff, 1); S.sun.castShadow = true; S.sun.shadow.bias = -0.0003; S.sun.shadow.normalBias = 0.4;
    scene.add(S.sun); scene.add(S.sun.target);
    scene.fog = new THREE.FogExp2(0x000000, 0.0004); S.scene = scene;
    S.applyShadows();
  };
  S.applyShadows = function () {
    const q = W.Settings.q, L = S.sun; if (!L) return;
    L.castShadow = q.shadows > 0;
    const size = [512, 1024, 2048, 4096][q.shadows] || 512;
    if (L.shadow.mapSize.x !== size) { L.shadow.mapSize.set(size, size); if (L.shadow.map) { L.shadow.map.dispose(); L.shadow.map = null; } }
    const ext = [40, 60, 90, 130][q.shadows] || 60, c = L.shadow.camera; c.left = c.bottom = -ext; c.right = c.top = ext; c.near = 1; c.far = 1500; c.updateProjectionMatrix();
  };
  const sd = new THREE.Vector3(), up = new THREE.Vector3();
  S.update = function (dt, cam, focus, renderer) {
    const sd0 = W.Settings.data, tm = sd0.timeMode, fixed = { night: 23, sunset: 19.0, day: 13 }[tm];
    if (fixed !== undefined && !W.key('timelapse')) { let d = fixed - S.hour; if (d > 12) d -= 24; if (d < -12) d += 24; S.hour = (S.hour + d * (1 - Math.exp(-0.8 * dt)) + 24) % 24; } else S.hour = (S.hour + dt * (24 / (sd0.dayMinutes * 60)) * (W.key('timelapse') ? 60 : 1)) % 24;
    const h = S.hour; let i = 0; while (i < KEYS.length - 2 && h >= KEYS[i + 1][0]) i++;
    const [h0, A] = KEYS[i], [h1, B] = KEYS[i + 1], f = W.smooth(0, 1, (h - h0) / (h1 - h0));
    for (const k in cur) { if (A[k].isColor) cur[k].copy(A[k]).lerp(B[k], f); else cur[k] = W.lerp(A[k], B[k], f); }
    // regional weather: rainy north, sunny south
    const b = W.biomeAt(focus.x, focus.z), rain = W.Weather ? W.Weather.rain : 0, wx = W.Weather || {};
    const gray = Math.min(1, Math.max(rain * 0.65, (wx.cloud || 0) * 0.7, (wx.fog || 0) * 0.6) + (W.Settings.data.weather === 'auto' ? b.n * 0.2 : 0));
    if (W.climateAt) { const cl = W.climateAt(focus.x, focus.z), dl = 1 - cur.stars;
      if (cl.warm > 0) { cur.zen.lerp(C(0.16, 0.42, 0.95).multiplyScalar(0.2 + 0.8 * dl), cl.warm * 0.35 * dl); cur.hor.lerp(C(1.0, 0.84, 0.66).multiplyScalar(0.2 + 0.8 * dl), cl.warm * 0.18); cur.sun.lerp(C(1.0, 0.86, 0.64).multiplyScalar(cur.sun.r || 1), cl.warm * 0.25); cur.exp *= 1 + cl.warm * 0.08 * dl; }
      if (cl.cold > 0) { cur.sun.lerp(C(0.82, 0.88, 1.0).multiplyScalar(cur.sun.r || 1), cl.cold * 0.4); cur.hor.lerp(C(0.74, 0.79, 0.86).multiplyScalar(0.15 + 0.85 * dl), cl.cold * 0.3); cur.fog.lerp(C(0.7, 0.75, 0.82).multiplyScalar(0.15 + 0.85 * dl), cl.cold * 0.3); } }
    cur.hor.lerp(C(0.4, 0.42, 0.45).multiplyScalar(0.2 + 0.8 * (1 - cur.stars)), gray * 0.7); cur.zen.lerp(C(0.3, 0.32, 0.36).multiplyScalar(0.1 + 0.9 * (1 - cur.stars)), gray * 0.6);
    // sun path (east -> west), moon opposite
    const a = (h - 6) / 12 * Math.PI;
    sd.set(Math.cos(a) * 0.85, Math.sin(a), 0.35).normalize();
    const moon = sd.clone().multiplyScalar(-1); moon.y = Math.abs(moon.y) * 0.8 + 0.25; moon.normalize();
    const U = S.U; U.sunDir.value.copy(sd); U.moonDir.value.copy(moon); U.sunCol.value.copy(cur.sun); U.stars.value = cur.stars * (1 - rain); U.time.value += dt; U.rain.value = Math.max(rain, (wx.cloud || 0) * 0.8);
    const key = sd.y > -0.02 ? sd : moon, light = sd.y > -0.02 ? 1 : 0;
    S.keyDir = key; S.isDay = light;
    const nb = W.Settings.data.nightBright, nk = W.lerp(1, nb, cur.stars); S.sun.color.copy(cur.sun); S.sun.intensity = cur.si * (1 - gray * 0.55) * nk;
    if (wx.flash > 0) { S.hemi.color.setRGB(1, 1, 1.1); }
    S.sun.position.set(focus.x + key.x * 600, focus.y + key.y * 600, focus.z + key.z * 600); S.sun.target.position.copy(focus); S.sun.target.updateMatrixWorld();
    S.hemi.color.copy(cur.hs); S.hemi.groundColor.copy(cur.hg); S.hemi.intensity = cur.hi * nk + (wx.flash || 0) * 3;
    S.scene.fog.color.copy(cur.fog).lerp(C(0.3, 0.32, 0.35).multiplyScalar(0.15 + 0.85 * (1 - cur.stars)), gray);
    const altK = 1 / (1 + Math.max(0, cam.y - 150) / 900);
    S.scene.fog.density = altK * (1.5 / W.Settings.q.viewDist + gray * 0.00035 + (wx.fog || 0) * 0.0035);
    U.fogCol.value.copy(S.scene.fog.color);
    S.mesh.position.copy(cam);
    if (renderer) renderer.toneMappingExposure = cur.exp;
    if (W.Water.U) { const wu = W.Water.U; wu.sunDir.value.copy(key); wu.sunCol.value.copy(cur.sun).multiplyScalar(light ? 1 : 0.35); wu.skyHor.value.copy(cur.hor); wu.skyZen.value.copy(cur.zen); wu.fogCol.value.copy(S.scene.fog.color); wu.fogD.value = S.scene.fog.density; wu.light.value = 0.15 + 0.85 * (1 - cur.stars); wu.quality.value = W.Settings.q.water; }
  };
  S.clock = () => { const h = Math.floor(S.hour), m = Math.floor((S.hour - h) * 60); return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m; };

  // ---------------- regional weather (rain more often in Tuski) ----------------
  const Wx = (W.Weather = { rain: 0, target: 0, t: 30 });
  Wx.build = function (scene) {
    const n = 6000, g = new THREE.BufferGeometry(), p = new Float32Array(n * 6), r = W.rng(5);
    const bot = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = r() * 80 - 40, y = r() * 40, z = r() * 80 - 40; p.set([x, y, z, x, y - 0.7, z], i * 6); bot[i * 2 + 1] = 1; }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('bot', new THREE.BufferAttribute(bot, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, cam: { value: new THREE.Vector3() }, amt: { value: 0 }, snow: { value: 0 } },
      vertexShader: `#include <common>
        #include <logdepthbuf_pars_vertex>
        attribute float bot; uniform float time, amt, snow; uniform vec3 cam; varying float a; varying float vS; void main(){ vec3 p = position; p.y += bot * 0.62 * snow; vS = snow; float yy = mod(p.y - time*mix(20.0, 2.0, snow), 40.0); p.x += snow * sin(time * 0.9 + position.z * 3.1) * 0.7; p.z += snow * cos(time * 0.7 + position.x * 2.3) * 0.5; float dy = p.y - floor(p.y);
        vec3 w = vec3(mod(p.x - cam.x + 40.0, 80.0) - 40.0 + cam.x, yy + cam.y - 12.0, mod(p.z - cam.z + 40.0, 80.0) - 40.0 + cam.z);
        a = step(fract(p.x*7.13 + p.z*3.7), amt); gl_Position = projectionMatrix*viewMatrix*vec4(w,1.0);
        #include <logdepthbuf_vertex>
        }`,
      fragmentShader: '#include <logdepthbuf_pars_fragment>\n varying float a; varying float vS; void main(){\n #include <logdepthbuf_fragment>\n if (a < 0.5) discard; gl_FragColor = mix(vec4(0.7,0.75,0.85,0.28), vec4(0.97,0.98,1.0,0.9), vS); }' });
    Wx.mesh = new THREE.LineSegments(g, m); Wx.mesh.frustumCulled = false; scene.add(Wx.mesh);
  };
  Wx.update = function (dt, cam) {
    const b = W.biomeAt(cam.x, cam.z), mode = W.Settings.data.weather;
    Wx.t -= dt; if (Wx.t < 0) { const inTuski = W.regionAt && /Tuski/.test(W.regionAt(cam.x, cam.z)), cl0 = W.climateAt ? W.climateAt(cam.x, cam.z) : { warm: 0, cold: 0 }, chance = inTuski ? 0.85 : cl0.warm > 0.5 ? 0.06 : 0.25 + b.n * 0.55 - b.s * 0.2 + cl0.cold * 0.15; Wx.target = Math.random() < chance ? 0.5 + Math.random() * 0.5 : 0; Wx.t = 90 + Math.random() * 120; }
    { const inT = W.regionAt && /Tuski/.test(W.regionAt(cam.x, cam.z)); if (inT !== Wx.wasTuski) { Wx.wasTuski = inT; Wx.t = 0.5; } }
    const set = { clear: [0, 0, 0], cloudy: [0, 0.55, 0], rain: [0.75, 0.6, 0.1], storm: [1, 0.9, 0.25], fog: [0, 0.35, 1] }[mode];
    const tgt = set ? set[0] : Wx.target * (b.s > 0.7 ? 0.2 : 1), cl = set ? set[1] : Wx.target * 0.7, fg = set ? set[2] : 0;
    Wx.rain = W.damp(Wx.rain, tgt, 0.5, dt); Wx.cloud = W.damp(Wx.cloud || 0, Math.max(cl, Wx.rain), 0.5, dt); Wx.fog = W.damp(Wx.fog || 0, fg, 0.5, dt);
    // storm lightning
    if (mode === 'storm' && Math.random() < dt * 0.12) Wx.flash = 1; Wx.flash = Math.max(0, (Wx.flash || 0) - dt * 4);
    { const cl = W.climateAt ? W.climateAt(cam.x, cam.z) : { cold: 0 }; Wx.snow = W.damp(Wx.snow || 0, cl.cold > 0.4 ? 1 : 0, 0.3, dt);
      // snow settles while it falls in the cold, and melts slowly once it stops
      Wx.cover = W.clamp((Wx.cover || 0) + (Wx.snow > 0.5 && Wx.rain > 0.2 ? dt / 90 : -dt / 600), 0, 1); if (W.Terrain.snowU) W.Terrain.snowU.value = Wx.cover; }
    const u = Wx.mesh.material.uniforms; u.snow.value = Wx.snow || 0; u.time.value += dt; u.cam.value.copy(cam); u.amt.value = Wx.rain; Wx.mesh.visible = Wx.rain > 0.02;
  };
})();
