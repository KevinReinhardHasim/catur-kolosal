// Bidak catur 3D berbentuk patung prajurit batu bersenjata, dengan "rig" lengan
// yang bisa dianimasikan. Semua bidak dibangun menghadap +Z (kanan bidak = -X);
// bidak putih diputar 180 derajat.
//   Pion: prajurit pedang + perisai   Benteng: menara bertangan + palu perang
//   Kuda: kuda + kesatria berpedang    Gajah: pendeta bertongkat gembala
//   Menteri: ratu berpedang + bola sihir   Raja: raja dengan pedang besar dua tangan
(function (CK) {
  'use strict';
  const V2 = THREE.Vector2, V3 = THREE.Vector3;
  const geo = {};
  const cache = (k, fn) => geo[k] || (geo[k] = fn());
  const lathe = (k, pts, seg) => cache(k, () => new THREE.LatheGeometry(pts.map(p => new V2(p[0], p[1])), seg || 32));
  const sphere = (r, w, h) => cache('s' + r + (w || 0), () => new THREE.SphereGeometry(r, w || 18, h || 14));
  const box = (x, y, z) => cache('b' + x + ',' + y + ',' + z, () => new THREE.BoxGeometry(x, y, z));
  const torus = (r, t, arc) => cache('t' + r + ',' + t + ',' + (arc || 0), () => new THREE.TorusGeometry(r, t, 8, 28, arc || Math.PI * 2));
  const cone = (r, h, s) => cache('c' + r + ',' + h + ',' + (s || 12), () => new THREE.ConeGeometry(r, h, s || 12));

  function mesh(g, mat) { const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return m; }
  function at(o, x, y, z) { o.position.set(x, y, z); return o; }
  function rot(o, x, y, z) { o.rotation.set(x || 0, y || 0, z || 0); return o; }

  function base(M) {
    const g = cache('base', () => {
      const b = new THREE.LatheGeometry([[0, 0], [0.44, 0], [0.44, 0.07], [0.4, 0.09], [0.4, 0.13], [0.36, 0.15], [0, 0.15]].map(p => new V2(p[0], p[1])), 8).toNonIndexed();
      b.rotateY(Math.PI / 8); b.computeVertexNormals();
      return b;
    });
    return mesh(g, M.body);
  }

  // Lengan berporos di bahu, menggantung ke bawah (-Y). Senjata dipasang pada `hand`.
  function arm(M, x, y, z, len, th) {
    const pivot = new THREE.Group();
    pivot.rotation.order = 'YXZ';
    at(pivot, x, y, z);
    const upper = mesh(cache('arm' + len + th, () => { const g = new THREE.CylinderGeometry(th, th * 0.82, len, 10); g.translate(0, -len / 2, 0); return g; }), M.body);
    const hand = new THREE.Group();
    hand.position.y = -len;
    hand.add(mesh(sphere(+(th * 1.2).toFixed(3), 10, 8), M.body));
    pivot.add(mesh(sphere(+(th * 1.4).toFixed(3), 10, 8), M.body), upper, hand);
    return { pivot, hand };
  }

  // Tabung di antara dua titik (lengan raja yang memegang pedang dua tangan).
  function limb(M, a, b, r) {
    const d = new V3().subVectors(b, a), len = d.length();
    const m = mesh(new THREE.CylinderGeometry(r, r * 0.85, len, 10), M.body);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize());
    return m;
  }

  // Senjata menjulur searah lengan (-Y dari tangan). Mengembalikan grup + titik ujung.
  function sword(M, blade, w) {
    const g = new THREE.Group();
    g.add(at(mesh(cache('grip', () => new THREE.CylinderGeometry(0.017, 0.017, 0.13, 8)), M.detail), 0, 0.02, 0));
    g.add(at(mesh(sphere(0.026, 8, 6), M.accent), 0, 0.1, 0));
    g.add(at(mesh(box(+(w * 3.4).toFixed(3), 0.026, 0.045), M.accent), 0, -0.06, 0));
    g.add(at(mesh(box(w, blade, 0.016), M.body), 0, -0.075 - blade / 2, 0));
    g.add(at(rot(mesh(cone(+(w * 0.72).toFixed(3), 0.09, 4), M.body), Math.PI, Math.PI / 4, 0), 0, -0.075 - blade - 0.045, 0));
    const tip = at(new THREE.Object3D(), 0, -0.075 - blade - 0.08, 0);
    g.add(tip);
    return { g, tip };
  }
  function hammer(M) {
    const g = new THREE.Group();
    g.add(at(mesh(cache('hhandle', () => new THREE.CylinderGeometry(0.024, 0.024, 0.66, 8)), M.detail), 0, -0.2, 0));
    g.add(at(mesh(box(0.32, 0.17, 0.17), M.body), 0, -0.55, 0));
    g.add(at(mesh(box(0.34, 0.04, 0.19), M.accent), 0, -0.55, 0));
    const tip = at(new THREE.Object3D(), 0, -0.6, 0);
    g.add(tip);
    return { g, tip };
  }
  function staff(M) {
    const g = new THREE.Group();
    g.add(at(mesh(cache('staff', () => new THREE.CylinderGeometry(0.019, 0.019, 1.3, 8)), M.accent), 0, 0.15, 0));
    g.add(at(rot(mesh(torus(0.075, 0.018, Math.PI * 1.25), M.accent), 0, 0, -0.3), 0.075, 0.82, 0));
    g.add(at(mesh(sphere(0.035, 10, 8), M.detail), 0, 0.82, 0));
    const tip = at(new THREE.Object3D(), 0.05, 0.9, 0);
    g.add(tip);
    return { g, tip };
  }
  function shield(M) {
    const g = new THREE.Group();
    g.add(rot(mesh(cache('shield', () => new THREE.CylinderGeometry(0.15, 0.15, 0.035, 22)), M.body), Math.PI / 2, 0, 0));
    g.add(mesh(torus(0.15, 0.016), M.accent));
    g.add(at(mesh(sphere(0.035, 10, 8), M.accent), 0, 0, 0.025));
    return g;
  }
  function helmet(M, y, r) {
    const g = new THREE.Group();
    g.add(at(mesh(cache('helm' + r, () => new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2)), M.body), 0, y, 0));
    g.add(at(rot(mesh(torus(r, 0.014), M.body), Math.PI / 2, 0, 0), 0, y, 0));
    g.add(at(mesh(box(+(r * 1.2).toFixed(3), 0.016, 0.02), M.detail), 0, y - 0.01, r * 0.9));
    return g;
  }

  function rig(g, parts) {
    g.userData.rig = parts;
    Object.keys(parts.rest).forEach(k => { const r = parts.rest[k]; parts[k].rotation.set(r[0], r[1], r[2]); });
  }

  const builders = {
    pawn(M) {
      const g = new THREE.Group();
      g.add(base(M));
      g.add(mesh(lathe('pSkirt', [[0, 0.15], [0.21, 0.15], [0.2, 0.21], [0.155, 0.42], [0.17, 0.47], [0, 0.47]]), M.body));
      g.add(mesh(lathe('pTorso', [[0, 0.46], [0.165, 0.46], [0.175, 0.57], [0.16, 0.69], [0.1, 0.76], [0, 0.76]]), M.body));
      g.add(at(rot(mesh(torus(0.168, 0.018), M.accent), Math.PI / 2), 0, 0.47, 0));
      g.add(at(mesh(sphere(0.092), M.body), 0, 0.865, 0));
      g.add(helmet(M, 0.875, 0.102));
      g.add(at(mesh(box(0.028, 0.07, 0.19), M.accent), 0, 0.985, -0.01));
      const sh = shield(M);
      at(sh, 0.13, 0.56, 0.17); sh.rotation.y = 0.25;
      g.add(sh);
      const R = arm(M, -0.2, 0.72, 0, 0.3, 0.045), L = arm(M, 0.2, 0.72, 0, 0.27, 0.045);
      const s = sword(M, 0.36, 0.034);
      R.hand.add(s.g);
      g.add(R.pivot, L.pivot);
      rig(g, { armR: R.pivot, armL: L.pivot, tip: s.tip, shield: sh, rest: { armR: [-0.35, 0, -0.12], armL: [-0.95, 0, 0.35] } });
      g.userData.height = 1.06;
      return g;
    },

    rook(M) {
      const g = new THREE.Group();
      g.add(base(M));
      g.add(mesh(lathe('rTower', [[0, 0.15], [0.33, 0.15], [0.33, 0.2], [0.27, 0.26], [0.24, 0.36], [0.22, 0.8], [0.26, 0.86], [0.31, 0.92], [0.31, 1.05], [0.25, 1.05], [0.25, 1.0], [0, 1.0]]), M.body));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const b = mesh(box(0.13, 0.15, 0.1), M.body);
        b.position.set(Math.sin(a) * 0.27, 1.12, Math.cos(a) * 0.27);
        b.rotation.y = a;
        g.add(b);
      }
      g.add(at(rot(mesh(torus(0.235, 0.022), M.accent), Math.PI / 2), 0, 0.42, 0));
      [-0.075, 0.075].forEach(x => g.add(at(mesh(box(0.06, 0.035, 0.04), M.detail), x, 0.76, 0.215)));
      g.add(at(mesh(box(0.1, 0.16, 0.04), M.detail), 0, 0.3, 0.255));
      const R = arm(M, -0.28, 0.76, 0, 0.36, 0.075), L = arm(M, 0.28, 0.76, 0, 0.34, 0.075);
      const h = hammer(M);
      R.hand.add(h.g);
      g.add(R.pivot, L.pivot);
      rig(g, { armR: R.pivot, armL: L.pivot, tip: h.tip, rest: { armR: [-0.45, 0, -0.18], armL: [-0.3, 0, 0.2] } });
      g.userData.height = 1.2;
      return g;
    },

    knight(M) {
      const g = new THREE.Group();
      g.add(base(M));
      g.add(mesh(lathe('nPed', [[0, 0.15], [0.31, 0.15], [0.31, 0.19], [0.25, 0.24], [0.24, 0.32], [0, 0.32]]), M.body));
      // Batang tubuh kuda pendek sebagai pelana.
      g.add(at(rot(mesh(cache('nBody', () => new THREE.CylinderGeometry(0.15, 0.17, 0.42, 14)), M.body), Math.PI / 2), 0, 0.46, -0.2));
      const P = [[-0.22, 0], [0.24, 0], [0.2, 0.18], [0.14, 0.32], [0.22, 0.42], [0.36, 0.5], [0.41, 0.58],
        [0.37, 0.66], [0.2, 0.75], [0.12, 0.87], [0.06, 0.97], [0.0, 0.85], [-0.1, 0.82], [-0.2, 0.7],
        [-0.26, 0.5], [-0.28, 0.3], [-0.26, 0.12]];
      const headGeo = cache('nHead', () => {
        const e = new THREE.ExtrudeGeometry(new THREE.Shape(P.map(p => new V2(p[0], p[1]))), { depth: 0.22, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.035, bevelSegments: 3, curveSegments: 4 });
        e.translate(-0.02, 0, -0.11);
        return e;
      });
      const head = new THREE.Group();
      head.add(mesh(headGeo, M.body));
      [-1, 1].forEach(s => head.add(at(mesh(sphere(0.03, 8, 6), M.detail), 0.15, 0.67, s * 0.155)));
      [[-0.3, 0.32], [-0.29, 0.47], [-0.24, 0.62], [-0.15, 0.76]].forEach(([x, y], i) => {
        head.add(at(rot(mesh(box(0.09, 0.12, 0.1), M.accent), 0, 0, -0.3 - i * 0.25), x, y, 0));
      });
      head.rotation.y = -Math.PI / 2;
      head.position.set(0, 0.3, 0.06);
      head.scale.setScalar(0.92);
      g.add(head);
      // Kesatria penunggang.
      const rz = -0.3;
      g.add(at(mesh(lathe('nRider', [[0, 0.6], [0.12, 0.6], [0.125, 0.72], [0.1, 0.84], [0, 0.86]]), M.body), 0, 0, rz));
      g.add(at(mesh(sphere(0.07), M.body), 0, 0.93, rz));
      g.add(helmet(M, 0.94, 0.078).translateZ(rz));
      g.add(at(rot(mesh(cone(0.03, 0.18, 8), M.accent), -0.6), 0, 1.06, rz - 0.06));
      const R = arm(M, -0.135, 0.8, rz, 0.22, 0.034), L = arm(M, 0.135, 0.8, rz, 0.2, 0.034);
      const s = sword(M, 0.4, 0.03);
      R.hand.add(s.g);
      g.add(R.pivot, L.pivot);
      rig(g, { armR: R.pivot, armL: L.pivot, tip: s.tip, head, rest: { armR: [-2.0, 0, -0.15], armL: [-0.9, 0, 0.2] } });
      g.userData.height = 1.3;
      return g;
    },

    bishop(M) {
      const g = new THREE.Group();
      g.add(base(M));
      g.add(mesh(lathe('bRobe', [[0, 0.15], [0.3, 0.15], [0.29, 0.22], [0.22, 0.42], [0.16, 0.78], [0.15, 0.9], [0.19, 0.95], [0, 0.95]]), M.body));
      g.add(at(rot(mesh(box(0.05, 0.62, 0.02), M.accent), -0.12), 0, 0.6, 0.175));
      g.add(at(rot(mesh(torus(0.15, 0.03), M.accent), Math.PI / 2), 0, 0.95, 0));
      g.add(at(mesh(sphere(0.095), M.body), 0, 1.06, 0));
      const mitre = at(mesh(sphere(0.125), M.body), 0, 1.22, 0);
      mitre.scale.set(1, 1.5, 1);
      g.add(mitre);
      g.add(at(rot(mesh(box(0.025, 0.2, 0.26), M.detail), 0, 0, 0.6), 0.02, 1.27, 0));
      g.add(at(mesh(sphere(0.045, 10, 8), M.accent), 0, 1.43, 0));
      const R = arm(M, -0.17, 0.9, 0, 0.3, 0.042), L = arm(M, 0.17, 0.9, 0, 0.28, 0.042);
      const st = staff(M);
      st.g.rotation.set(0.35, 0, 0.15);
      R.hand.add(st.g);
      g.add(R.pivot, L.pivot);
      rig(g, { armR: R.pivot, armL: L.pivot, tip: st.tip, rest: { armR: [-0.35, 0, -0.15], armL: [-0.6, 0, 0.25] } });
      g.userData.height = 1.5;
      return g;
    },

    queen(M) {
      const g = new THREE.Group();
      g.add(base(M));
      g.add(mesh(lathe('qGown', [[0, 0.15], [0.34, 0.15], [0.32, 0.24], [0.23, 0.45], [0.16, 0.8], [0.14, 1.0], [0.17, 1.06], [0, 1.06]]), M.body));
      g.add(mesh(lathe('qBodice', [[0, 1.04], [0.155, 1.04], [0.15, 1.18], [0.1, 1.26], [0, 1.26]]), M.body));
      g.add(at(rot(mesh(torus(0.12, 0.034), M.body), Math.PI / 2), 0, 1.26, 0));
      g.add(at(mesh(sphere(0.09), M.body), 0, 1.36, 0));
      g.add(at(rot(mesh(torus(0.085, 0.02), M.accent), Math.PI / 2), 0, 1.43, 0));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.add(at(mesh(cone(0.022, 0.08, 6), M.accent), Math.sin(a) * 0.085, 1.48, Math.cos(a) * 0.085));
      }
      g.add(at(mesh(sphere(0.035, 10, 8), M.accent), 0, 1.56, 0));
      const R = arm(M, -0.16, 1.2, 0, 0.32, 0.04), L = arm(M, 0.16, 1.2, 0, 0.3, 0.04);
      const s = sword(M, 0.55, 0.034);
      R.hand.add(s.g);
      const orb = at(mesh(sphere(0.05, 12, 10), M.detail), 0, -0.04, 0);
      L.hand.add(orb);
      g.add(R.pivot, L.pivot);
      rig(g, { armR: R.pivot, armL: L.pivot, tip: s.tip, orb, rest: { armR: [-0.5, 0, -0.1], armL: [-0.7, 0, 0.3] } });
      g.userData.height = 1.65;
      return g;
    },

    king(M) {
      const g = new THREE.Group();
      g.add(base(M));
      g.add(mesh(lathe('kRobe', [[0, 0.15], [0.36, 0.15], [0.34, 0.25], [0.25, 0.45], [0.19, 0.9], [0.18, 1.12], [0.21, 1.18], [0, 1.18]]), M.body));
      g.add(mesh(lathe('kTorso', [[0, 1.16], [0.18, 1.16], [0.17, 1.32], [0.11, 1.4], [0, 1.4]]), M.body));
      const cape = mesh(cache('kCape', () => new THREE.CylinderGeometry(0.2, 0.34, 1.1, 16, 1, true, Math.PI - 0.95, 1.9)), M.body);
      cape.material = M.body;
      g.add(at(cape, 0, 0.78, -0.02));
      [-1, 1].forEach(s => g.add(at(mesh(sphere(0.075, 12, 10), M.accent), s * 0.18, 1.34, 0)));
      g.add(at(mesh(sphere(0.1), M.body), 0, 1.5, 0));
      g.add(at(rot(mesh(torus(0.092, 0.022), M.accent), Math.PI / 2), 0, 1.58, 0));
      g.add(at(mesh(box(0.05, 0.2, 0.05), M.accent), 0, 1.74, 0));
      g.add(at(mesh(box(0.15, 0.05, 0.05), M.accent), 0, 1.77, 0));
      // Kedua lengan memegang pedang besar di depan dada (satu poros).
      const pivot = new THREE.Group();
      pivot.rotation.order = 'YXZ';
      at(pivot, 0, 1.32, 0.03);
      const handPt = new V3(0, -0.36, 0.15);
      [-1, 1].forEach(s => {
        const sh = new V3(s * 0.18, 0, -0.03);
        pivot.add(limb(M, sh, new V3(s * 0.035, handPt.y, handPt.z), 0.045));
        pivot.add(at(mesh(sphere(0.05, 10, 8), M.body), s * 0.035, handPt.y, handPt.z));
      });
      const hand = at(new THREE.Group(), handPt.x, handPt.y, handPt.z);
      const s = sword(M, 0.72, 0.05);
      hand.add(s.g);
      pivot.add(hand);
      g.add(pivot);
      rig(g, { armR: pivot, tip: s.tip, rest: { armR: [-0.1, 0, 0] } });
      g.userData.height = 1.9;
      return g;
    },
  };

  let mats = null, matsKey = null;
  function materials() {
    if (mats && matsKey === CK.themeKey) return mats;
    const th = CK.theme();
    const marble = CK.tex.stone({ base: th.white.base, vein: th.white.vein, seed: 11, freq: 3, turb: 2.4, veinSharp: 10, veinStrength: 0.7, lo: 0.9, hi: 1.05 });
    const obsidian = CK.tex.stone({ base: th.black.base, vein: th.black.vein, seed: 23, freq: 3, turb: 2.8, veinSharp: 16, veinStrength: 0.55, lo: 0.75, hi: 1.15 });
    mats = {
      w: {
        body: new THREE.MeshStandardMaterial({ map: marble.map, bumpMap: marble.bump, bumpScale: 0.012, roughness: 0.36, metalness: 0 }),
        accent: new THREE.MeshStandardMaterial({ color: th.white.accent, metalness: 0.85, roughness: 0.32 }),
        detail: new THREE.MeshStandardMaterial({ color: th.white.detail, roughness: 0.9 }),
      },
      b: {
        body: new THREE.MeshStandardMaterial({ map: obsidian.map, bumpMap: obsidian.bump, bumpScale: 0.018, roughness: 0.5, metalness: 0.05 }),
        accent: new THREE.MeshStandardMaterial({ color: th.black.accent, metalness: 0.7, roughness: 0.38 }),
        detail: new THREE.MeshStandardMaterial({ color: th.black.detail, emissive: th.black.glow, emissiveIntensity: 0.9, roughness: 0.6 }),
      },
    };
    matsKey = CK.themeKey;
    return mats;
  }

  CK.PIECE_NAMES = { pawn: 'Pion', knight: 'Kuda', bishop: 'Gajah', rook: 'Benteng', queen: 'Menteri', king: 'Raja' };

  CK.createPiece = function (type, color) {
    const B = materials()[color];
    // Material per bidak supaya bisa dibuat tembus pandang sendiri-sendiri (x-ray).
    const M = { body: B.body.clone(), accent: B.accent.clone(), detail: B.detail.clone() };
    const g = builders[type](M);
    g.userData.type = type;
    g.userData.color = color;
    g.userData.bodyMat = M.body;
    g.userData.mats = [M.body, M.accent, M.detail];
    g.userData.fade = 1;
    g.rotation.order = 'YXZ';
    g.rotation.y = color === 'w' ? Math.PI : 0;
    g.userData.baseYaw = g.rotation.y;
    g.userData.phase = Math.random() * Math.PI * 2;
    return g;
  };
  CK.disposePiece = function (p) { (p.userData.mats || []).forEach(m => m.dispose()); };
  CK.pieceMaterials = materials;

  // Atur pose lengan: rig.armR.rotation = rest + delta.
  CK.pose = function (piece, part, x, y, z) {
    const r = piece.userData.rig;
    if (!r || !r[part]) return;
    const rest = r.rest[part] || [0, 0, 0];
    r[part].rotation.set(rest[0] + (x || 0), rest[1] + (y || 0), rest[2] + (z || 0));
  };
})(window.CK);
