// Kehancuran patung: retak dulu, lalu pecah per bagian. Bagian kecil (kepala, lengan,
// senjata, mahkota) terlempar utuh; badan besar remuk jadi bongkahan. Puing memantul,
// diam di papan, lalu tersapu ke luar papan dan menumpuk di lantai (gaya Barbar),
// atau berpendar lalu lenyap jadi cahaya (gaya Anime).
(function (CK) {
  'use strict';
  const V3 = THREE.Vector3, rnd = Math.random;
  const D = CK.debris = { list: [], MAX: 280 };
  const EDGE = 4.72;
  const floorAt = (x, z) => (Math.abs(x) < EDGE && Math.abs(z) < EDGE ? 0 : -0.045);
  const chunkGeos = [];
  function chunkGeo() {
    if (!chunkGeos.length) for (let i = 0; i < 6; i++) chunkGeos.push(new THREE.DodecahedronGeometry(1, 0));
    return chunkGeos[Math.floor(rnd() * chunkGeos.length)];
  }

  function add(obj, o) {
    CK.world.scene.add(obj);
    const d = Object.assign({ obj, age: 0, state: 'fly', vel: new V3(), spin: new V3(), r: 0.1, sweepAt: null, dissolveAt: null }, o);
    D.list.push(d);
    while (D.list.length > D.MAX) remove(D.list[0]);
    return d;
  }
  function remove(d) {
    if (d.obj.parent) d.obj.parent.remove(d.obj);
    const i = D.list.indexOf(d);
    if (i >= 0) D.list.splice(i, 1);
  }
  D.clear = function () { D.list.slice().forEach(remove); };

  // Retakan bercahaya/gelap di permukaan korban sesaat sebelum pecah.
  D.crack = function (vic, anime, energy) {
    const mat = anime
      ? new THREE.MeshBasicMaterial({ color: energy, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
      : new THREE.MeshBasicMaterial({ color: 0x0b0806 });
    const h = vic.userData.height;
    for (let i = 0; i < 9; i++) {
      const y = 0.2 + rnd() * (h - 0.3);
      const a = rnd() * Math.PI * 2, rad = y > h * 0.7 ? 0.11 : 0.19;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.12 + rnd() * 0.22, 0.012), mat);
      m.position.set(Math.sin(a) * rad, y, Math.cos(a) * rad);
      m.rotation.set((rnd() - 0.5) * 1.2, a, (rnd() - 0.5) * 1.4);
      m.userData.isCrack = true;
      vic.add(m);
    }
    CK.sfx.crumble();
  };

  // Pecahkan patung. dir: arah pukulan; power: kekuatan; crush: dihantam dari atas.
  D.breakApart = function (vic, dir, power, anime, energy, crush) {
    vic.updateMatrixWorld(true);
    const parts = [];
    vic.traverse(o => { if (o.isMesh && !o.userData.isOutline && !o.userData.isCrack) parts.push(o); });
    const center = vic.position.clone();
    if (vic.parent) vic.parent.remove(vic);
    const chunkMat = vic.userData.bodyMat.clone();
    chunkMat.flatShading = true;
    chunkMat.transparent = false; chunkMat.opacity = 1; chunkMat.depthWrite = true;
    if (anime) { chunkMat.emissive = energy.clone(); chunkMat.emissiveIntensity = 0.35; }
    const sweepAt = () => (anime ? null : 6 + rnd() * 4);
    const dissolveAt = () => (anime ? 1.4 + rnd() * 0.8 : null);
    const wpos = new V3(), wq = new THREE.Quaternion(), ws = new V3();
    parts.forEach(o => {
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const bs = o.geometry.boundingSphere;
      o.matrixWorld.decompose(wpos, wq, ws);
      const R = bs.radius * Math.max(ws.x, ws.y, ws.z);
      const cw = bs.center.clone().applyMatrix4(o.matrixWorld);
      const out = cw.clone().sub(center).setY(0);
      if (out.lengthSq() < 1e-4) out.set(rnd() - 0.5, 0, rnd() - 0.5);
      out.normalize();
      if (R > 0.19) {
        // Bagian besar: remuk jadi bongkahan.
        const n = Math.min(12, Math.round(R * 24));
        for (let i = 0; i < n; i++) {
          const s = 0.05 + rnd() * (R > 0.3 ? 0.13 : 0.09);
          const m = new THREE.Mesh(chunkGeo(), chunkMat);
          m.scale.set(s, s * (0.6 + rnd() * 0.7), s * (0.8 + rnd() * 0.4));
          m.castShadow = true; m.receiveShadow = true;
          m.position.set(cw.x + (rnd() - 0.5) * R * 0.9, Math.max(0.05, cw.y + (rnd() - 0.5) * R * 1.2), cw.z + (rnd() - 0.5) * R * 0.9);
          m.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
          const vel = out.clone().multiplyScalar((crush ? 2.2 : 0.8) + rnd() * 2.2)
            .addScaledVector(dir, crush ? 0.4 : (1.2 + rnd() * 2.4) * power);
          vel.y = crush ? 0.6 + rnd() * 1.8 : 1 + rnd() * 3 * power;
          add(m, { vel, spin: new V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(14), r: s * 0.7, sweepAt: sweepAt(), dissolveAt: dissolveAt() });
        }
      } else {
        // Bagian kecil: terlempar utuh (kepala, lengan, senjata, mahkota).
        const wrap = new THREE.Group();
        wrap.position.copy(cw);
        const m = new THREE.Mesh(o.geometry, o.material);
        m.castShadow = true;
        m.quaternion.copy(wq); m.scale.copy(ws);
        m.position.copy(wpos).sub(cw);
        wrap.add(m);
        const light = R < 0.08 ? 1.5 : 1;
        const vel = out.clone().multiplyScalar((1 + rnd() * 2) * light)
          .addScaledVector(dir, (2 + rnd() * 3) * power * light);
        vel.y = (crush ? 1 : 2) + rnd() * 3.5 * light;
        add(wrap, { vel, spin: new V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(16), r: Math.max(0.03, R * 0.55), sweepAt: sweepAt(), dissolveAt: dissolveAt() });
      }
    });
  };

  const tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler();
  function spinObj(o, spin, dt) {
    tmpE.set(spin.x * dt, spin.y * dt, spin.z * dt);
    tmpQ.setFromEuler(tmpE);
    o.quaternion.premultiply(tmpQ);
  }

  D.update = function (dt) {
    if (!D.list.length || !CK.world) return;
    const movers = [];
    const W = CK.world;
    for (const sq in W.pieces) { const p = W.pieces[sq]; if (p.userData.busy) movers.push(p.position); }
    for (let i = D.list.length - 1; i >= 0; i--) {
      const d = D.list[i], o = d.obj, p = o.position;
      d.age += dt;
      if (d.state === 'fly') {
        d.vel.y -= 12 * dt;
        p.addScaledVector(d.vel, dt);
        spinObj(o, d.spin, dt);
        const fy = floorAt(p.x, p.z) + d.r;
        if (p.y < fy) {
          p.y = fy;
          if (d.vel.y < -1.2) { d.vel.y = -d.vel.y * 0.3; d.vel.x *= 0.6; d.vel.z *= 0.6; d.spin.multiplyScalar(0.55); }
          else {
            d.vel.y = 0;
            const f = Math.pow(0.02, dt);
            d.vel.x *= f; d.vel.z *= f; d.spin.multiplyScalar(f);
            if (d.vel.x * d.vel.x + d.vel.z * d.vel.z < 0.004) d.state = 'rest';
          }
        }
      } else if (d.state === 'rest') {
        if (d.dissolveAt !== null && d.age > d.dissolveAt) { d.state = 'dissolve'; d.t = 0; d.s0 = o.scale.clone(); }
        else if (d.sweepAt !== null && d.age > d.sweepAt && Math.abs(p.x) < EDGE && Math.abs(p.z) < EDGE) {
          d.state = 'sweep';
          d.sdir = Math.abs(p.x) > Math.abs(p.z) ? new V3(Math.sign(p.x), 0, 0) : new V3(0, 0, Math.sign(p.z) || 1);
        }
      } else if (d.state === 'sweep') {
        p.addScaledVector(d.sdir, 2.2 * dt);
        spinObj(o, new V3(d.sdir.z * 6, 0, -d.sdir.x * 6), dt);
        if (Math.abs(p.x) > EDGE || Math.abs(p.z) > EDGE) {
          d.state = 'fly'; d.sweepAt = null;
          d.vel.copy(d.sdir).multiplyScalar(1.2 + rnd()); d.vel.y = 0.5;
        }
      } else if (d.state === 'dissolve') {
        d.t += dt;
        const k = Math.min(1, d.t / 0.6);
        o.scale.copy(d.s0).multiplyScalar(Math.max(0.001, 1 - k));
        p.y += dt * 0.6;
        if (k >= 1) { remove(d); continue; }
      }
      // Puing tertendang oleh bidak yang sedang bergerak.
      if (d.state === 'rest' || d.state === 'fly') {
        for (const m of movers) {
          const dx = p.x - m.x, dz = p.z - m.z, q = dx * dx + dz * dz;
          if (q < 0.18 && q > 1e-6) {
            const inv = 1 / Math.sqrt(q);
            d.vel.set(dx * inv * 2.4, 1.2, dz * inv * 2.4);
            d.state = 'fly';
          }
        }
      }
    }
  };
})(window.CK);
