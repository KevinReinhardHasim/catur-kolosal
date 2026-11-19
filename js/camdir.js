// Sutradara kamera untuk adegan aksi: shot tetap, shot mengikuti (tracking),
// sudut miring (dutch angle), lalu kembali mulus ke sudut pandang pemain.
(function (CK) {
  'use strict';
  const V3 = THREE.Vector3;
  const C = CK.cam = { active: false, look: new V3(), roll: 0, saved: null };
  CK.camDirect = false;

  C.begin = function () {
    const W = CK.world;
    if (!C.active) C.saved = { pos: W.camera.position.clone(), target: W.controls.target.clone() };
    C.active = true;
    CK.camDirect = true;
    C.look.copy(W.controls.target);
    C.roll = 0;
  };

  // Dipanggil tiap frame oleh loop utama selama mode sutradara aktif.
  C.apply = function () {
    const cam = CK.world.camera;
    const fwd = C.look.clone().sub(cam.position).normalize();
    cam.up.set(0, 1, 0).applyAxisAngle(fwd, C.roll);
    cam.lookAt(C.look);
  };

  C.shot = function (pos, look, roll, dur, ease) {
    const cam = CK.world.camera;
    const p0 = cam.position.clone(), l0 = C.look.clone(), r0 = C.roll;
    return CK.fx.tween(Math.max(0.01, dur), k => {
      cam.position.lerpVectors(p0, pos, k);
      C.look.lerpVectors(l0, look, k);
      C.roll = r0 + ((roll || 0) - r0) * k;
    }, ease || CK.fx.ease.inOut, true);
  };

  // fnPos/fnLook(k) dipanggil tiap frame; transisi masuk selama `blend` bagian pertama.
  C.track = function (fnPos, fnLook, dur, blend, roll) {
    const cam = CK.world.camera;
    const p0 = cam.position.clone(), l0 = C.look.clone(), r0 = C.roll;
    blend = blend || 0.3;
    return CK.fx.tween(dur, k => {
      const b = Math.min(1, k / blend), e = b * b * (3 - 2 * b);
      cam.position.lerpVectors(p0, fnPos(k), e);
      C.look.lerpVectors(l0, fnLook(k), e);
      C.roll = r0 + ((roll || 0) - r0) * e;
    }, CK.fx.ease.lin, true);
  };

  C.end = async function (dur) {
    if (!C.active) return;
    const W = CK.world;
    await C.shot(C.saved.pos, C.saved.target, 0, dur || 1.0);
    W.camera.up.set(0, 1, 0);
    W.controls.target.copy(C.saved.target);
    W.camera.lookAt(W.controls.target);
    CK.camDirect = false;
    C.active = false;
  };

  // Hindari kamera masuk ke dalam bidak lain: geser naik bila terlalu dekat.
  C.safe = function (pos, ignore) {
    const W = CK.world;
    for (const sq in W.pieces) {
      const p = W.pieces[sq];
      if (ignore && ignore.indexOf(p) >= 0) continue;
      const dx = p.position.x - pos.x, dz = p.position.z - pos.z;
      if (dx * dx + dz * dz < 0.36 && pos.y < p.userData.height + 0.25) pos.y = p.userData.height + 0.3;
    }
    return pos;
  };
})(window.CK);
