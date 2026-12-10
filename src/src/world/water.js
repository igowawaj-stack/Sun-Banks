// =====================================================================
// Ocean + channels: one big plane, depth-aware colour (turquoise shallows,
// deep blue sea), animated multi-octave wave normals, Fresnel sky
// reflection, sun/moon glint, shoreline foam, fog.
// =====================================================================
(function () {
  const W = window.W;
  const Wa = (W.Water = {});
  Wa.build = function (scene) {
    // depth texture from the heightfield (0 = shore, 1 = 40 m+)
    const R = 1024, data = new Uint8Array(R * R * 4);
    for (let j = 0; j < R; j++) for (let i = 0; i < R; i++) {
      const x = -W.HALF + (i + 0.5) / R * W.SIZE, z = -W.HALF + (j + 0.5) / R * W.SIZE, h = W.Terrain.height(x, z);
      data[(j * R + i) * 4] = W.clamp(-h / 40, 0, 1) * 255; data[(j * R + i) * 4 + 1] = W.clamp(W.swampAt(x, z) * 1.6 - 0.4, 0, 1) * 255; data[(j * R + i) * 4 + 3] = 255;
    }
    const depth = new THREE.DataTexture(data, R, R, THREE.RGBAFormat); depth.magFilter = depth.minFilter = THREE.LinearFilter; depth.needsUpdate = true;
    const U = Wa.U = {
      time: { value: 0 }, depth: { value: depth }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color(1, 1, 1) },
      skyHor: { value: new THREE.Color() }, skyZen: { value: new THREE.Color() }, fogCol: { value: new THREE.Color() }, fogD: { value: 0.0004 }, light: { value: 1 }, quality: { value: 1 }
    };
    const m = new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: true,
      vertexShader: `#include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vWP; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
      #include <logdepthbuf_vertex>
      }`,
      fragmentShader: `#include <logdepthbuf_pars_fragment>
      uniform float time, fogD, light, quality; uniform sampler2D depth; uniform vec3 sunDir, sunCol, skyHor, skyZen, fogCol; varying vec3 vWP;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        float wfar; float waves(vec2 p){ float s = 0.0; s += n(p*0.045 + vec2(time*0.05, time*0.03))*1.0; s += n(p*0.11 - vec2(time*0.09, -time*0.06))*0.5; s += n(p*0.31 + vec2(time*0.21, time*0.13))*0.25*quality*wfar; s += n(p*0.83 - vec2(time*0.4, time*0.3))*0.12*quality*wfar; return s; }
        void main(){
          #include <logdepthbuf_fragment>
          vec2 uv = (vWP.xz + 6400.0) / 12800.0; vec4 dt4 = texture2D(depth, clamp(uv, 0.0, 1.0)); float outside = step(0.001, max(max(-uv.x, uv.x - 1.0), max(-uv.y, uv.y - 1.0))); float d = mix(dt4.r, 1.0, outside), swamp = dt4.g * (1.0 - outside);
          float camd = length(cameraPosition.xz - vWP.xz); wfar = 1.0 - smoothstep(40.0, 260.0, camd); float e = 0.6; float c = waves(vWP.xz); vec3 N = normalize(vec3((waves(vWP.xz - vec2(e,0.0)) - c)*1.6, 1.0, (waves(vWP.xz - vec2(0.0,e)) - c)*1.6));
          vec3 V = normalize(cameraPosition - vWP); float dist = length(cameraPosition - vWP);
          N = normalize(mix(N, vec3(0,1,0), clamp(dist/900.0, 0.0, 0.93)));
          float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
          vec3 R = reflect(-V, N); vec3 sky = mix(skyHor, skyZen, clamp(R.y*2.2, 0.0, 1.0));
          vec3 shallow = vec3(0.05, 0.32, 0.30), deep = vec3(0.006, 0.04, 0.075);
          vec3 body = mix(mix(shallow, deep, smoothstep(0.0, 0.35, d)), vec3(0.02, 0.025, 0.012), swamp) * (0.25 + 0.75*light);
          vec3 col = mix(body, sky, fres);
          float spec = pow(max(dot(R, normalize(sunDir)), 0.0), 220.0) * 3.0 + pow(max(dot(R, normalize(sunDir)), 0.0), 18.0) * 0.12;
          col += sunCol * spec * step(-0.05, sunDir.y + 0.3);
          // shoreline foam
          float foam = smoothstep(0.012, 0.0, d) * (0.55 + 0.45*sin(time*1.3 + d*400.0 + n(vWP.xz*0.2)*6.0)) * smoothstep(0.5, 0.75, n(vWP.xz*0.35 + time*0.2) + 0.4);
          col = mix(col, vec3(0.85,0.9,0.92)*(0.2+0.8*light), clamp(foam * (1.0 - swamp), 0.0, 0.8));
          float alpha = mix(mix(0.55, 0.97, smoothstep(0.0, 0.08, d)), 0.93, swamp);
          float f = 1.0 - exp(-fogD*fogD*dist*dist); col = mix(col, fogCol, f);
          gl_FragColor = vec4(col, alpha);
        }`
    });
    const g = new THREE.PlaneGeometry(90000, 90000, 1, 1); g.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(g, m); mesh.position.y = W.WATER_Y; mesh.renderOrder = 1; scene.add(mesh); Wa.mesh = mesh;
  };
  Wa.update = function (dt, cam) { if (Wa.U) Wa.U.time.value += dt; if (cam && Wa.mesh) { Wa.mesh.position.x = Math.round(cam.x / 100) * 100; Wa.mesh.position.z = Math.round(cam.z / 100) * 100; } };
})();
