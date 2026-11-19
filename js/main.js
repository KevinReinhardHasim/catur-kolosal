// Titik masuk: bangun dunia 3D, pasang UI, jalankan loop render.
(function (CK) {
  'use strict';

  // Dipakai saat start dan saat ganti tema.
  CK.setupWorld = function (prevCam) {
    const W = CK.initScene(document.getElementById('stage'), prevCam);
    CK.buildBoard(W);
    CK.markers.init(W);
    CK.input.bind();
    return W;
  };

  function boot() {
    CK.setupWorld();
    CK.resetPieces(CK.world);
    CK.ui.init();
    CK.ui.initExtras();
    CK.ui.render();
    CK.ui.openMenu();

    const clock = new THREE.Clock();
    let t = 0;
    function frame() {
      requestAnimationFrame(frame);
      step();
    }
    // Jam catur juga berjalan saat tab di latar belakang (requestAnimationFrame berhenti di sana).
    setInterval(() => CK.game.tick(), 250);
    function step() {
      const W = CK.world;
      const realDt = Math.min(clock.getDelta(), 0.05) * (CK.debugSpeed || 1);
      t += realDt;
      const dt = CK.fx.update(realDt);
      W.update(dt, t);
      CK.markers.update(t);
      CK.life.update(t, realDt);
      CK.modes.update(t);
      CK.game.tick();
      CK.ui.tickClocks();
      CK.debris.update(dt);
      CK.input.update(realDt);
      if (CK.camDirect) CK.cam.apply(); else W.controls.update();
      const off = CK.fx.applyShake(W.camera);
      W.renderer.render(W.scene, W.camera);
      if (off) W.camera.position.sub(off);
    }
    CK._step = step; // untuk pengujian saat panel browser tersembunyi
    frame();
    document.getElementById('loading').hidden = true;
  }

  function start() {
    try { boot(); } catch (e) {
      const l = document.getElementById('loading');
      l.textContent = 'Gagal memuat adegan 3D: ' + e.message;
      console.error(e);
    }
  }

  // Tunggu font (untuk label papan) maksimal 1,5 detik.
  const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise(r => setTimeout(r, 1500))]).then(() => setTimeout(start, 30));
})(window.CK);
