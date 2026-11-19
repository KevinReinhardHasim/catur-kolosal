// Kontrol bermain: klik bidak lalu petak tujuan, atau seret bidak ke tujuan.
// Klik kanan (atau dua jari di ponsel) memutar kamera. Petak di bawah kursor dihitung
// dari bidang papan, jadi petak yang tertutup bidak tetap bisa dipilih. Bidak yang
// menghalangi pandangan ke petak yang ditunjuk dibuat tembus pandang (x-ray).
(function (CK) {
  'use strict';
  const I = CK.input = { hover: null, down: null, drag: null };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  const G = () => CK.game;
  let frame = 0, hasPointer = false;

  function setRay(ev) {
    const el = CK.world.renderer.domElement, r = el.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, CK.world.camera);
    hasPointer = true;
    lastNdc = ndc.clone();
  }
  function boardPoint(y) {
    plane.constant = -(y || 0);
    return ray.ray.intersectPlane(plane, hit) ? hit : null;
  }
  function boardSquare() {
    const p = boardPoint(0);
    if (!p) return null;
    const f = Math.floor(p.x + 4), r = Math.floor(4 - p.z);
    return f < 0 || f > 7 || r < 0 || r > 7 ? null : 'abcdefgh'[f] + (r + 1);
  }
  // Bidak yang ditunjuk: di antara bidak yang dilewati garis kursor, pilih yang paling
  // dekat dengan petak lantai di bawah kursor (jadi bidak di belakang bidak lain yang
  // tembus pandang tetap bisa dipilih).
  const sqDist = (a, b) => Math.max(Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), Math.abs(+a[1] - +b[1]));
  function pieceSquare() {
    const bs = boardSquare();
    const seen = [];
    ray.intersectObjects(CK.world.pieceGroup.children, true).forEach(h => {
      let o = h.object;
      while (o && !o.userData.square) o = o.parent;
      if (o && o.userData.square && seen.indexOf(o) < 0) seen.push(o);
    });
    if (!seen.length) return null;
    if (!bs) return seen[0].userData.square;
    let best = seen[0], bd = Infinity;
    seen.forEach(o => { const d = sqDist(o.userData.square, bs); if (d < bd) { bd = d; best = o; } });
    return best.userData.square;
  }
  I.pieceSquare = pieceSquare;
  let lastNdc = null;
  function canDrag(sq) {
    const g = G();
    if (!g.mode || g.busy || g.over || g.viewPly !== null || g.botThinking || CK.fx.busy) return false;
    const p = g.chess.get(sq);
    return !!p && p.color === g.chess.turnColor() && g.canControl(p.color);
  }
  function isLegal(sq) { return !!sq && G().selMoves.some(m => m.to === sq); }

  function onDown(e) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    setRay(e);
    I.down = { x: e.clientX, y: e.clientY, ps: pieceSquare(), bs: boardSquare(), id: e.pointerId };
  }
  function onMove(e) {
    setRay(e);
    I.hover = boardSquare();
    if (I.down && !I.drag && e.pointerId === I.down.id) {
      const moved = Math.hypot(e.clientX - I.down.x, e.clientY - I.down.y);
      if (moved > 7 && I.down.ps && canDrag(I.down.ps)) {
        const piece = CK.world.pieces[I.down.ps];
        if (piece) {
          if (G().selected !== I.down.ps) G().select(I.down.ps);
          piece.userData.busy = true;
          I.drag = { sq: I.down.ps, piece, from: piece.position.clone() };
          CK.world.renderer.domElement.setPointerCapture && CK.world.renderer.domElement.setPointerCapture(e.pointerId);
        }
      }
    }
    if (I.drag) {
      const p = boardPoint(0.4);
      if (p) I.drag.piece.position.set(Math.max(-4.2, Math.min(4.2, p.x)), 0.4, Math.max(-4.2, Math.min(4.2, p.z)));
    }
  }
  function onUp(e) {
    const d = I.drag, down = I.down;
    I.down = null;
    if (d) {
      I.drag = null;
      setRay(e);
      const to = boardSquare();
      if (to && to !== d.sq && isLegal(to)) {
        G().dropMove(d.sq, to);
      } else {
        const from = d.piece.position.clone(), back = d.from;
        CK.fx.tween(0.2, k => d.piece.position.lerpVectors(from, back, k)).then(() => { d.piece.position.copy(back); d.piece.userData.busy = false; });
      }
      return;
    }
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) return;
    const g = G();
    let sq = null;
    if (g.selected && isLegal(down.bs)) sq = down.bs;
    else sq = down.ps || down.bs;
    if (sq) g.onSquare(sq);
  }

  I.bind = function () {
    const el = CK.world.renderer.domElement;
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', () => { I.down = null; });
    el.addEventListener('pointerleave', () => { I.hover = null; hasPointer = false; });
  };

  // Tiap frame: penanda hover + x-ray bidak penghalang.
  const tmp = new THREE.Vector3();
  I.update = function (dt) {
    const W = CK.world, g = G();
    if (!W || !W.pieceGroup) return;
    const myTurn = g.mode && !g.over && !g.busy && g.viewPly === null && g.canControl(g.chess.turnColor());
    frame++;
    // Petak yang akan terkena klik: tujuan legal, atau bidak yang ditunjuk, atau lantai.
    let focus = null, keep = null;
    if (hasPointer && lastNdc && (myTurn || I.drag) && !CK.camDirect) {
      ray.setFromCamera(lastNdc, W.camera);
      if (I.drag) focus = I.hover;
      else if (g.selected && isLegal(I.hover)) focus = I.hover;
      else { const ps = pieceSquare(); focus = ps || I.hover; keep = ps ? W.pieces[ps] : null; }
    }
    CK.markers.setHover(focus, focus && g.selected ? isLegal(focus) : false);
    if (frame % 3 === 0) {
      const fade = new Set();
      if (focus && !CK.camDirect) {
        const target = CK.sqToPos(focus).setY(0.25);
        const cam = W.camera.position;
        const dist = cam.distanceTo(target);
        ray.set(cam, tmp.copy(target).sub(cam).normalize());
        ray.far = dist - 0.2;
        ray.intersectObjects(W.pieceGroup.children, true).forEach(h => {
          let o = h.object;
          while (o && !o.userData.square) o = o.parent;
          if (o && o !== keep && o.userData.square !== focus && (!I.drag || o !== I.drag.piece)) fade.add(o);
        });
        ray.far = Infinity;
      }
      W.pieceGroup.children.forEach(p => { p.userData.fadeTarget = fade.has(p) ? 0.28 : 1; });
    }
    const k = Math.min(1, dt * 10);
    W.pieceGroup.children.forEach(p => {
      const t = p.userData.fadeTarget === undefined ? 1 : p.userData.fadeTarget;
      if (Math.abs(p.userData.fade - t) < 0.005 && p.userData.fade === t) return;
      p.userData.fade += (t - p.userData.fade) * k;
      if (Math.abs(p.userData.fade - t) < 0.01) p.userData.fade = t;
      const f = p.userData.fade, see = f < 0.999;
      (p.userData.mats || []).forEach(m => {
        if (m.transparent !== see) { m.transparent = see; m.needsUpdate = true; }
        m.opacity = f;
        m.depthWrite = f > 0.6;
      });
    });
  };
})(window.CK);
