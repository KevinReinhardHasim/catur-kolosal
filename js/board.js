// Papan catur: 64 lempeng batu, bingkai perunggu, koordinat a-h / 1-8, dan penempatan bidak.
(function (CK) {
  'use strict';

  CK.sqToPos = function (sq) {
    const f = sq.charCodeAt(0) - 97, r = +sq[1] - 1;
    return new THREE.Vector3(f - 3.5, 0, 3.5 - r);
  };

  const START = {
    1: ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'],
    8: ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'],
  };
  const FILES = 'abcdefgh';

  CK.buildBoard = function (world) {
    const { scene } = world;
    const th = CK.theme();
    const lightTex = CK.tex.stone({ base: th.light.base, vein: th.light.vein, seed: 31, freq: 3, veinStrength: 0.45, lo: 0.85, hi: 1.08 });
    const darkTex = CK.tex.stone({ base: th.dark.base, vein: th.dark.vein, seed: 37, freq: 3, veinStrength: 0.4, lo: 0.75, hi: 1.12 });
    const lightMat = new THREE.MeshStandardMaterial({ map: lightTex.map, bumpMap: lightTex.bump, bumpScale: 0.02, roughness: 0.62 });
    const darkMat = new THREE.MeshStandardMaterial({ map: darkTex.map, bumpMap: darkTex.bump, bumpScale: 0.02, roughness: 0.55 });
    const r = CK.rng(77);

    const boardGroup = new THREE.Group();
    const squares = {};
    for (let f = 0; f < 8; f++) {
      for (let k = 0; k < 8; k++) {
        const geo = new THREE.BoxGeometry(0.965, 0.2, 0.965);
        // Geser UV acak supaya tiap lempeng punya urat batu berbeda.
        const uv = geo.attributes.uv, ou = r(), ov = r();
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5 + ou, uv.getY(i) * 0.5 + ov);
        const isLight = (f + k) % 2 === 1;
        const m = new THREE.Mesh(geo, isLight ? lightMat : darkMat);
        const sq = FILES[f] + (k + 1);
        const p = CK.sqToPos(sq);
        m.position.set(p.x, -0.1, p.z);
        m.receiveShadow = true;
        m.userData.square = sq;
        boardGroup.add(m);
        squares[sq] = m;
      }
    }

    // Bingkai batu gelap + garis perunggu.
    const frameTex = CK.tex.stone({ base: th.frame.base, vein: th.frame.vein, seed: 41, freq: 4, veinStrength: 0.3 }, 3, 3);
    const frameMat = new THREE.MeshStandardMaterial({ map: frameTex.map, bumpMap: frameTex.bump, bumpScale: 0.03, roughness: 0.8 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.22, 9.5), frameMat);
    frame.position.y = -0.135;
    frame.receiveShadow = true;
    boardGroup.add(frame);

    const bronze = new THREE.MeshStandardMaterial({ color: th.trim, metalness: 0.9, roughness: 0.35 });
    const L = 8.12, T = 0.05;
    [[0, L / 2, L + T, T], [0, -L / 2, L + T, T], [L / 2, 0, T, L + T], [-L / 2, 0, T, L + T]].forEach(([x, z, w, d]) => {
      const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, d), bronze);
      s.position.set(x, -0.02, z);
      boardGroup.add(s);
    });

    // Label koordinat (terbaca dari sisi putih dan sisi hitam).
    const labelGeo = new THREE.PlaneGeometry(0.36, 0.36);
    function label(text, x, z, rot) {
      const m = new THREE.Mesh(labelGeo, new THREE.MeshBasicMaterial({ map: CK.tex.label(text, th.label), transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = rot;
      m.position.set(x, -0.02, z);
      boardGroup.add(m);
    }
    for (let i = 0; i < 8; i++) {
      label(FILES[i], i - 3.5, 4.42, 0);
      label(FILES[i], i - 3.5, -4.42, Math.PI);
      label(String(i + 1), -4.42, 3.5 - i, 0);
      label(String(i + 1), 4.42, 3.5 - i, Math.PI);
    }
    scene.add(boardGroup);

    const pieceGroup = new THREE.Group();
    scene.add(pieceGroup);

    world.squares = squares;
    world.pieceGroup = pieceGroup;
    world.pieces = {};
    return world;
  };

  CK.placePiece = function (world, type, color, sq) {
    const p = CK.createPiece(type, color);
    p.position.copy(CK.sqToPos(sq));
    p.userData.square = sq;
    world.pieceGroup.add(p);
    world.pieces[sq] = p;
    return p;
  };

  CK.movePieceInstant = function (world, from, to) {
    const p = world.pieces[from];
    if (!p) return null;
    delete world.pieces[from];
    p.position.copy(CK.sqToPos(to));
    p.userData.square = to;
    world.pieces[to] = p;
    return p;
  };

  const TYPE_NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  CK.TYPE_NAME = TYPE_NAME;

  // Susun ulang semua bidak 3D agar sama persis dengan posisi mesin aturan.
  CK.syncPieces = function (world, chess) {
    while (world.pieceGroup.children.length) { const c = world.pieceGroup.children[0]; CK.disposePiece(c); world.pieceGroup.remove(c); }
    world.pieces = {};
    for (let i = 0; i < 64; i++) {
      const name = CKChess.sqName(i);
      const p = chess.get(name);
      if (p) CK.placePiece(world, TYPE_NAME[p.type], p.color, name);
    }
  };

  CK.resetPieces = function (world) {
    while (world.pieceGroup.children.length) { const c = world.pieceGroup.children[0]; CK.disposePiece(c); world.pieceGroup.remove(c); }
    world.pieces = {};
    for (let f = 0; f < 8; f++) {
      CK.placePiece(world, START[1][f], 'w', FILES[f] + '1');
      CK.placePiece(world, 'pawn', 'w', FILES[f] + '2');
      CK.placePiece(world, 'pawn', 'b', FILES[f] + '7');
      CK.placePiece(world, START[8][f], 'b', FILES[f] + '8');
    }
  };
})(window.CK);
