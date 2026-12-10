// =====================================================================
// NEON BAY - Performance: view-cone culling
//  The city, Tanop City and the trees used to fill their instance lists with
//  everything in a full circle around the camera, so what was behind you was
//  drawn (and shadowed) too. W.Cull keeps a slightly widened copy of the
//  camera frustum; the fill loops ask W.Cull.sees() before adding an
//  instance. Anything inside the shadow radius is always kept so shadows
//  cast from behind the camera don't pop. When the camera turns far enough
//  W.Cull.turned is set and the fills refresh (at most ~8 times a second).
// =====================================================================
(function () {
  const W = window.W;
  const fr = new THREE.Frustum(), M = new THREE.Matrix4(), S = new THREE.Sphere(), dir = new THREE.Vector3(), last = new THREE.Vector3(0, 0, 1);
  const C = (W.Cull = { on: true, turned: false, keep: 40, t: 0, gen: 0 });
  C.update = function (cam, dt) {
    cam.updateMatrixWorld(); M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(M);
    C.x = cam.position.x; C.y = cam.position.y; C.z = cam.position.z;
    // shadows can be cast from just behind you: keep everything inside the shadow box
    const sh = W.Settings.q.shadows | 0; C.keep = sh > 0 ? [40, 60, 90, 130][sh] : 35;
    C.t += dt; C.turned = false;
    cam.getWorldDirection(dir);
    if (dir.dot(last) < 0.985 && C.t > 0.12) { last.copy(dir); C.t = 0; C.turned = true; C.gen++; }
  };
  // r: object radius. The radius grows with distance (~10 deg of margin) so quick turns don't show holes.
  C.sees = function (x, y, z, r) {
    if (!C.on || C.x === undefined) return true;
    const dx = x - C.x, dz = z - C.z, d2 = dx * dx + dz * dz;
    if (d2 < C.keep * C.keep) return true;
    S.center.set(x, y, z); S.radius = r + Math.sqrt(d2) * 0.18; return fr.intersectsSphere(S);
  };
})();
