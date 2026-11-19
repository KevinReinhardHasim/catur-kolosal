// Animasi langkah di papan 3D: jalan berat, rokade, en passant, tangkapan,
// promosi, efek skak, dan raja tumbang saat skakmat / menyerah.
(function (CK) {
  'use strict';
  const fx = CK.fx;
  const V3 = THREE.Vector3;
  let glow = null, spark = null;
  const texs = () => { if (!glow) { glow = CK.tex.glow(); spark = CK.tex.spark(); } };

  function puff(pos, n) {
    texs();
    for (let i = 0; i < n; i++) {
      const d = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0x8c8073, transparent: true, opacity: 0.4, depthWrite: false }));
      d.position.set(pos.x + (Math.random() - 0.5) * 0.4, 0.06, pos.z + (Math.random() - 0.5) * 0.4);
      d.scale.setScalar(0.35);
      const a = Math.random() * Math.PI * 2;
      fx.spawn(d, { vel: new V3(Math.cos(a) * 0.6, 0.15, Math.sin(a) * 0.6), drag: 2, life: 0.9, grow: 2, fade: 0 });
    }
  }

  // Patung batu berjalan: tiap petak satu pijakan berat (goyang, debu, dentum).
  // Kuda melompat melengkung. fast: versi sangat singkat (mode tanpa animasi).
  function slide(fromSq, toSq, fast, fromPos) {
    const W = CK.world;
    const p = W.pieces[fromSq];
    if (!p) return Promise.resolve();
    const a = fromPos ? fromPos.clone() : p.position.clone(), b = CK.sqToPos(toSq);
    const dist = a.distanceTo(b);
    const knight = p.userData.type === 'knight';
    delete W.pieces[fromSq];
    W.pieces[toSq] = p;
    p.userData.square = toSq;
    p.userData.busy = true;
    const steps = Math.max(1, Math.round(dist));
    const dur = fast ? 0.14 : knight ? 0.5 : Math.min(1.2, 0.3 + steps * 0.2);
    let last = 0;
    const yaw0 = p.rotation.y, face = Math.atan2(b.x - a.x, b.z - a.z);
    let dy = face - p.userData.baseYaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    const turn = fast || dist < 0.1 ? 0 : Math.max(-0.6, Math.min(0.6, dy)) * 0.5;
    return fx.tween(dur, k => {
      p.position.lerpVectors(a, b, k);
      if (knight) {
        p.position.y = a.y * (1 - k) + Math.sin(Math.PI * k) * (0.5 + dist * 0.12);
        p.rotation.x = -0.35 * Math.sin(Math.PI * Math.min(1, k * 1.6));
      } else if (!fast) {
        const ph = k * steps;
        p.position.y = a.y * (1 - k) + Math.abs(Math.sin(Math.PI * ph)) * 0.08;
        p.rotation.z = Math.sin(Math.PI * ph) * 0.06;
        const s = Math.floor(ph);
        if (s > last) { last = s; CK.sfx.step(); puff(p.position, 2); fx.addShake(0.02); }
      }
      p.rotation.y = yaw0 + turn * Math.sin(Math.PI * k);
    }, fast ? fx.ease.inOut : fx.ease.lin).then(() => {
      p.position.y = 0; p.rotation.x = 0; p.rotation.z = 0; p.rotation.y = yaw0;
      p.userData.busy = false;
      if (!fast) { CK.sfx.thud(); puff(p.position, knight ? 5 : 3); fx.addShake(knight ? 0.06 : 0.03); }
    });
  }
  CK.slidePiece = slide;

  function removeInstant(sq) {
    const W = CK.world, p = W.pieces[sq];
    if (!p) return;
    if (p.parent) p.parent.remove(p);
    CK.disposePiece(p);
    delete W.pieces[sq];
  }

  function burst(pos, color, n, up) {
    texs();
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: spark, color, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.position.set(pos.x + (Math.random() - 0.5) * 0.5, Math.random() * (up || 1.6), pos.z + (Math.random() - 0.5) * 0.5);
      s.scale.setScalar(0.1 + Math.random() * 0.25);
      const vel = new V3(Math.random() - 0.5, Math.random() * 1.2, Math.random() - 0.5).multiplyScalar(2.5);
      fx.spawn(s, { vel, drag: 1.8, life: 0.8 + Math.random() * 0.7, fade: 0.3 });
    }
  }

  async function promote(sq, color, letter, style) {
    const W = CK.world;
    removeInstant(sq);
    const p = CK.placePiece(W, CK.TYPE_NAME[letter], color, sq);
    const pos = p.position.clone();
    const col = new THREE.Color(style === 'anime' ? (color === 'w' ? 0x5fd8ff : 0xff4fa8) : 0xffb060);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 6, 32, 1, true), new THREE.MeshBasicMaterial({
      color: col, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false,
    }));
    pillar.position.set(pos.x, 3, pos.z);
    fx.spawn(pillar, { life: 0.9, fade: 0, tick: (pp, dt, k) => pp.obj.scale.set(1 - k * 0.8, 1, 1 - k * 0.8) });
    burst(pos, col, 30, 2);
    CK.sfx.shing();
    p.userData.busy = true;
    p.scale.setScalar(0.01);
    await fx.tween(0.55, k => p.scale.setScalar(Math.max(0.01, k)), fx.ease.back);
    p.scale.setScalar(1);
    p.userData.busy = false;
  }

  // settings: {style, anim: 'full'|'quick'|'off'}; opts.dropped: bidak diseret dan dilepas di tujuan.
  CK.playMove = async function (desc, settings, opts) {
    const style = settings.style === 'acak' ? (Math.random() < 0.5 ? 'anime' : 'barbar') : settings.style;
    const mode = settings.anim;
    const dropped = opts && opts.dropped;
    const W = CK.world;
    const mover = W.pieces[desc.from];
    if (desc.captured) {
      const victimSq = desc.epSquare || desc.to;
      if (dropped && mover) { mover.position.copy(CK.sqToPos(desc.from)); mover.userData.busy = false; }
      if (mode === 'off') {
        const v = W.pieces[victimSq];
        if (v) burst(v.position, new THREE.Color(0xd8c8a8), 10, 1);
        removeInstant(victimSq);
        await slide(desc.from, victimSq, true);
        CK.sfx.thud();
      } else if (mode === 'quick') {
        await CK.quickCapture(desc.from, victimSq, style);
      } else {
        await CK.capture(desc.from, victimSq, style);
      }
      if (desc.epSquare) await slide(victimSq, desc.to, mode === 'off');
    } else if (desc.flags.indexOf('k') >= 0 || desc.flags.indexOf('q') >= 0) {
      const rank = desc.color === 'w' ? '1' : '8';
      const king = desc.flags.indexOf('k') >= 0;
      await Promise.all([
        slide(desc.from, desc.to, mode === 'off' || dropped, dropped && mover ? mover.position : null),
        slide((king ? 'h' : 'a') + rank, (king ? 'f' : 'd') + rank, mode === 'off'),
      ]);
    } else if (dropped && mover) {
      // Dilepas langsung di petak tujuan: turun dan mendarat dengan dentum.
      await slide(desc.from, desc.to, true, mover.position);
      CK.sfx.thud(); puff(mover.position, 3); fx.addShake(0.03);
    } else {
      await slide(desc.from, desc.to, mode === 'off');
    }
    if (desc.promotion) await promote(desc.to, desc.color, desc.promotion, style);
  };

  CK.checkEffect = function (kingSq) {
    const p = CK.world.pieces[kingSq];
    CK.sfx.check();
    if (!p) return;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 48), new THREE.MeshBasicMaterial({
      color: 0xff3020, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false,
    }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(p.position.x, 0.05, p.position.z);
    fx.spawn(ring, { life: 0.7, grow: 2.5, fade: 0 });
  };

  // Raja tumbang (skakmat / menyerah / kalah waktu): pedang jatuh, tubuh roboh.
  CK.toppleKing = async function (kingSq, style) {
    const p = CK.world.pieces[kingSq];
    if (!p) return;
    p.userData.busy = true;
    CK.sfx.heavyHit();
    fx.addShake(style === 'anime' ? 0.12 : 0.3);
    CK.pose(p, 'armR', 1.2, 0, 0);
    const start = p.rotation.z;
    const dir = Math.random() < 0.5 ? 1 : -1;
    await fx.tween(1.1, k => {
      const a = start + dir * 1.45 * k;
      p.rotation.z = a;
      p.position.y = Math.abs(Math.sin(a - start)) * 0.36;
    }, fx.ease.in);
    CK.sfx.thud();
    fx.addShake(0.25);
    if (style === 'anime') burst(p.position, new THREE.Color(0xffd27a), 26, 1);
    else puff(p.position, 8);
  };

  CK.viewFor = function (color, dur) {
    const v = CK.VIEWS[color === 'b' ? 'black' : 'white'];
    return fx.camTo(v.pos, v.target, dur || 1.0);
  };
})(window.CK);
