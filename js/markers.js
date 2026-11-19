// Penanda di papan (petak terpilih, langkah legal, langkah terakhir, skak, saran)
// dan pemilihan petak lewat klik/tap pada adegan 3D.
(function (CK) {
  'use strict';
  const Y = 0.006;
  let M = null;

  function flatMat(color, opacity, additive) {
    return new THREE.MeshBasicMaterial({
      color, transparent: true, opacity, depthWrite: false, depthTest: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      polygonOffset: true, polygonOffsetFactor: -4, side: THREE.DoubleSide,
    });
  }

  function flat(geo, mat) {
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    m.renderOrder = 10;
    return m;
  }

  function place(mesh, sq, lift) {
    const p = CK.sqToPos(sq);
    mesh.position.set(p.x, Y + (lift || 0), p.z);
    mesh.visible = true;
  }

  CK.markers = {
    init(world) {
      const g = new THREE.Group();
      world.scene.add(g);
      const sqGeo = new THREE.PlaneGeometry(0.96, 0.96);
      M = {
        group: g,
        lastA: flat(sqGeo, flatMat(0xffc46b, 0.22)),
        lastB: flat(sqGeo, flatMat(0xffc46b, 0.3)),
        hintA: flat(sqGeo, flatMat(0x5cff9a, 0.28, true)),
        hintB: flat(sqGeo, flatMat(0x5cff9a, 0.42, true)),
        check: flat(new THREE.CircleGeometry(0.62, 40), flatMat(0xff2a1a, 0.6, true)),
        select: flat(new THREE.RingGeometry(0.36, 0.47, 48), flatMat(0xffd27a, 0.95, true)),
        dotGeo: new THREE.CircleGeometry(0.12, 24),
        capGeo: new THREE.RingGeometry(0.38, 0.47, 40),
        dotMat: flatMat(0xf4e6c8, 0.75),
        capMat: flatMat(0xff6a4a, 0.85, true),
        moves: [],
        hover: flat(new THREE.RingGeometry(0.6, 0.67, 4, 1, Math.PI / 4), flatMat(0xffffff, 0.55)),
      };
      ['lastA', 'lastB', 'hintA', 'hintB', 'check', 'select', 'hover'].forEach(k => g.add(M[k]));
    },
    setHover(sq, legal) {
      if (!M) return;
      if (!sq) { M.hover.visible = false; return; }
      place(M.hover, sq, 0.005);
      M.hover.material.color.setHex(legal ? 0x7dffb0 : 0xffffff);
      M.hover.material.opacity = legal ? 0.9 : 0.4;
    },
    setLast(from, to) {
      if (!M) return;
      if (from) { place(M.lastA, from); place(M.lastB, to); } else { M.lastA.visible = M.lastB.visible = false; }
    },
    setHint(from, to) {
      if (!M) return;
      if (from) { place(M.hintA, from, 0.001); place(M.hintB, to, 0.001); } else { M.hintA.visible = M.hintB.visible = false; }
    },
    setCheck(sq) {
      if (!M) return;
      if (sq) place(M.check, sq, 0.002); else M.check.visible = false;
    },
    setSelected(sq, moves) {
      if (!M) return;
      M.moves.forEach(m => M.group.remove(m));
      M.moves = [];
      if (!sq) { M.select.visible = false; return; }
      place(M.select, sq, 0.003);
      (moves || []).forEach(mv => {
        const cap = !!mv.captured;
        const m = flat(cap ? M.capGeo : M.dotGeo, cap ? M.capMat : M.dotMat);
        place(m, mv.to, 0.004);
        M.group.add(m);
        M.moves.push(m);
      });
    },
    clear() {
      this.setLast(null); this.setHint(null); this.setCheck(null); this.setSelected(null);
    },
    update(t) {
      if (!M) return;
      const s = 1 + 0.06 * Math.sin(t * 5);
      M.select.scale.set(s, s, 1);
      M.check.material.opacity = 0.4 + 0.25 * Math.sin(t * 6);
      M.capMat.opacity = 0.65 + 0.2 * Math.sin(t * 5);
    },
  };

  // --- Klik/tap: bedakan dari seret kamera ---
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function squareAt(ev) {
    const W = CK.world, el = W.renderer.domElement;
    const r = el.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, W.camera);
    const hitP = ray.intersectObjects(W.pieceGroup.children, true)[0];
    if (hitP) {
      let o = hitP.object;
      while (o && !o.userData.square) o = o.parent;
      if (o) return o.userData.square;
    }
    const hitS = ray.intersectObjects(Object.values(W.squares), false)[0];
    return hitS ? hitS.object.userData.square : null;
  }

  CK.bindPicking = function (onSquare) {
    let down = null;
    const el = CK.world.renderer.domElement;
    el.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    el.addEventListener('pointerup', e => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      const quick = performance.now() - down.t < 600;
      down = null;
      if (moved < 8 && quick) {
        const sq = squareAt(e);
        if (sq) onSquare(sq);
      }
    });
  };
})(window.CK);
