// Koreografi penangkapan: prajurit batu benar-benar mengayunkan senjatanya.
// Alur sinematik: close-up penyerang -> kamera mengikuti langkah berat -> sudut rendah
// miring saat ancang-ancang -> jeda benturan (hit-stop) -> korban retak & pecah dalam
// gerak lambat -> kamera mundur melihat puing -> kembali ke sudut pandang pemain.
(function (CK) {
  'use strict';
  const fx = CK.fx, V3 = THREE.Vector3, rnd = Math.random;
  const UP = new V3(0, 1, 0);
  let T = null;
  const texs = () => T || (T = { glow: CK.tex.glow(), spark: CK.tex.spark(), cracks: [CK.tex.crack(3), CK.tex.crack(8), CK.tex.crack(13)] });

  function sprite(tex, color, opacity, additive) {
    return new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, blending: additive === false ? THREE.NormalBlending : THREE.AdditiveBlending }));
  }
  const addMat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
  function ring(pos, color, grow, life) {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.5, 64), addMat(color, 0.95));
    r.rotation.x = -Math.PI / 2; r.position.set(pos.x, 0.04, pos.z);
    fx.spawn(r, { life: life || 0.9, grow: grow || 7, fade: 0 });
  }
  function dust(pos, n, spread) {
    for (let i = 0; i < n; i++) {
      const d = sprite(texs().glow, new THREE.Color(0x8c8073), 0.5, false);
      d.position.set(pos.x + (rnd() - 0.5) * 0.4, 0.08 + rnd() * 0.25, pos.z + (rnd() - 0.5) * 0.4);
      d.scale.setScalar(0.45 + rnd() * 0.4);
      const a = rnd() * Math.PI * 2;
      fx.spawn(d, { vel: new V3(Math.cos(a), 0.2 + rnd() * 0.3, Math.sin(a)).multiplyScalar(spread * (0.5 + rnd())), drag: 1.6, life: 1.3 + rnd() * 0.9, grow: 2.5, fade: 0 });
    }
  }
  function sparks(pos, n, color, speed, grav) {
    for (let i = 0; i < n; i++) {
      const s = sprite(texs().spark, new THREE.Color(color), 1);
      s.position.copy(pos);
      s.scale.setScalar(0.08 + rnd() * 0.2);
      const vel = new V3(rnd() - 0.5, rnd() - 0.1, rnd() - 0.5).normalize().multiplyScalar(speed * (0.5 + rnd()));
      fx.spawn(s, { vel, drag: grav ? 0 : 2, grav: grav || 0, floor: grav ? 0.02 : null, life: 0.5 + rnd() * 0.7, fade: 0.3 });
    }
  }
  function crater(pos, size) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({
      map: texs().cracks[Math.floor(rnd() * 3)], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = rnd() * 6;
    m.position.set(pos.x, 0.004, pos.z);
    fx.spawn(m, { life: 14, fade: 0.8 });
  }
  function ghost(atk, color) {
    const g = atk.clone();
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false });
    g.traverse(o => { if (o.isMesh) { o.material = m; o.castShadow = false; } if (o.isSprite) o.visible = false; });
    fx.spawn(g, { life: 0.22, fade: false, tick: p => { m.opacity = 0.28 * (1 - p.age / p.life); } });
  }

  const wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  function turnTo(o, yaw, dur) { const a0 = o.rotation.y, d = wrap(yaw - a0); return fx.tween(dur, k => { o.rotation.y = a0 + d * k; }); }
  function leanTo(o, x, dur, ease) { const a = o.rotation.x; return fx.tween(dur, k => { o.rotation.x = a + (x - a) * k; }, ease); }
  function armTo(p, part, d, dur, ease) {
    const r = p.userData.rig;
    if (!r || !r[part]) return fx.wait(dur);
    const rest = r.rest[part], o = r[part].rotation;
    const a = [o.x, o.y, o.z], b = [rest[0] + d[0], rest[1] + d[1], rest[2] + d[2]];
    return fx.tween(dur, k => o.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k), ease);
  }
  const REST = [0, 0, 0];

  // Langkah berat patung: naik-turun, bergoyang, debu dan dentum tiap pijakan.
  function stomp(p, a, b, dur, heavy) {
    const n = Math.max(1, Math.round(a.distanceTo(b) / 0.55));
    let last = 0;
    return fx.tween(dur, k => {
      p.position.lerpVectors(a, b, k);
      const ph = k * n;
      p.position.y = Math.abs(Math.sin(Math.PI * ph)) * (heavy ? 0.1 : 0.07);
      p.rotation.z = Math.sin(Math.PI * ph) * 0.07;
      const step = Math.floor(ph);
      if (step > last) {
        last = step;
        CK.sfx.step();
        fx.addShake(heavy ? 0.06 : 0.03);
        dust(p.position, 3, 0.6);
      }
    }, fx.ease.lin).then(() => { p.position.y = 0; p.rotation.z = 0; });
  }
  function dash(p, a, b, dur, color) {
    let last = -1;
    return fx.tween(dur, k => {
      p.position.lerpVectors(a, b, k);
      const s = Math.floor(k * 7);
      if (s !== last) { last = s; ghost(p, color); }
    }, fx.ease.in);
  }
  function leap(p, a, b, dur, h, onK) {
    return fx.tween(dur, k => {
      p.position.lerpVectors(a, b, k);
      p.position.y = a.y + (b.y - a.y) * k + 4 * h * k * (1 - k);
      if (onK) onK(k);
    }, fx.ease.inOut);
  }

  // ---------------- Kamera ----------------
  function makeShots(c) {
    const C = CK.cam, ign = [c.atk, c.vic];
    const h = c.atk.userData.height, sgn = c.rollSign;
    const at = (v, s, d, y) => v.clone().addScaledVector(c.side, s).addScaledVector(c.dir, d).add(new V3(0, y, 0));
    return {
      intro: dur => C.shot(C.safe(at(c.P0, 0.9, 1.7, h * 0.55), ign), at(c.P0, 0, 0, h * 0.78), 0, dur),
      approach: dur => C.track(
        () => C.safe(at(c.atk.position, 2.3, -0.6, 1.0 + h * 0.3), ign),
        () => at(c.atk.position, 0, 0.8, h * 0.5), dur, 0.35),
      strike: dur => C.shot(C.safe(at(c.P1, 1.45, 0.6, 0.35), ign), c.atk.position.clone().lerp(c.P1, 0.5).add(new V3(0, h * 0.6, 0)), (c.anime ? 0.2 : 0.1) * sgn, dur, fx.ease.out),
      high: dur => C.shot(C.safe(at(c.P1, 2.2, -1.8, 2.6), ign), at(c.P1, 0, 0, 1.3), 0.06 * sgn, dur),
      after: dur => C.shot(C.safe(at(c.P1, 2.6, -1.7, 2.0), ign), at(c.P1, 0, 0, 0.4), 0, dur, fx.ease.out),
    };
  }

  // ---------------- Benturan ----------------
  function makeHit(c) {
    let done = false;
    return function hit(power, crush) {
      if (done) return;
      done = true;
      power = power || 1;
      const { vic, dir, anime, energy, P1 } = c;
      CK.debris.crack(vic, anime, energy);
      fx.addShake((anime ? 0.16 : 0.4) * power);
      if (anime) {
        fx.speedLines(false);
        CK.sfx.animeHit();
        fx.impactFrame(90);
        fx.flash('rgba(255,255,255,1)', 0.85, 0.35);
      } else {
        CK.sfx.heavyHit();
        fx.flash('rgba(255,110,35,1)', 0.45, 0.5);
      }
      // Jeda benturan (hit-stop), lalu korban pecah dalam gerak lambat.
      fx.timeScale = 0.02;
      fx.wait(c.full ? 0.1 : 0.05, true).then(() => {
        fx.timeScale = 1;
        CK.debris.breakApart(vic, dir, power, anime, energy, crush);
        const mid = P1.clone().setY(vic.userData.height * 0.5);
        if (anime) {
          ring(P1, energy); fx.wait(0.08).then(() => ring(P1, new THREE.Color(0xffffff), 6));
          sparks(mid, 40, energy.getHex(), 4);
        } else {
          dust(P1, 16, 1.8);
          sparks(mid, 22, 0xffa34a, 5, 9);
          crater(P1, crush ? 2.2 : 1.6);
          if (power > 1.4) ring(P1, new THREE.Color(0x9a8a74), 8, 1);
        }
        if (c.full) {
          fx.slowmo(anime ? 0.12 : 0.25, anime ? 0.55 : 0.4, 0.4);
          c.shots.after(1.8);
        }
      });
    };
  }

  // Korban menoleh ke penyerang dan mengangkat senjata untuk bertahan.
  function brace(c) {
    const { vic, P0, P1 } = c;
    const yaw = Math.atan2(P0.x - P1.x, P0.z - P1.z);
    turnTo(vic, yaw, 0.35);
    armTo(vic, 'armR', [-0.9, 0, 0], 0.4, fx.ease.out);
    if (vic.userData.rig && vic.userData.rig.armL) armTo(vic, 'armL', [-0.4, 0, 0], 0.4);
    leanTo(vic, -0.08, 0.4);
  }

  // Ayunan senjata per jenis bidak: [ancang-ancang], [ayunan] (delta dari pose istirahat).
  const SWING = {
    pawn: { w: [2.9, 0, 0], s: [-1.0, 0, 0], contact: 0.62, power: 1 },
    knight: { w: [-1.6, 0, 0], s: [1.1, 0, 0], contact: 0.45, power: 1.3 },
    bishop: { w: [-1.1, -1.25, 0.15], s: [-1.1, 1.35, 0.15], contact: 0.75, power: 1.1 },
    rook: { w: [3.15, 0, 0], s: [-1.15, 0, 0], contact: 0.6, power: 1.8 },
    queen: { w: [2.8, 0, -0.4], s: [-0.9, 0, 0.5], contact: 0.66, power: 1.4 },
    king: { w: [3.0, 0, 0], s: [-1.3, 0, 0], contact: 0.7, power: 2.0 },
  };

  // Pola umum: mendekat -> ancang-ancang -> ayun -> benturan -> masuk ke petak.
  async function melee(c, opt) {
    const { atk, P0, P1, dir, anime, energy, S } = c;
    const contact = P1.clone().addScaledVector(dir, -S.contact);
    const dist = P0.distanceTo(contact);
    if (dist > 0.05) {
      if (anime) {
        await fx.tween(0.3, k => atk.scale.set(1 + 0.06 * k, 1 - 0.1 * k, 1 + 0.06 * k), fx.ease.out);
        const sp = fx.screenPos(P1.clone().setY(0.7)); fx.speedLines(true, sp[0], sp[1]);
        CK.sfx.whoosh();
        c.shots.approach(0.5);
        await Promise.all([dash(atk, P0, contact, 0.2 + dist * 0.03, energy), fx.tween(0.2, k => atk.scale.set(1, 0.9 + 0.1 * k, 1))]);
        fx.speedLines(false);
      } else {
        const dur = 0.45 + dist * (opt && opt.slow ? 0.42 : 0.32);
        c.shots.approach(dur + 0.2);
        await stomp(atk, P0, contact, dur, opt && opt.slow);
      }
    }
    c.shots.strike(anime ? 0.2 : 0.32);
    CK.sfx.charge();
    const wind = opt && opt.windDur || (anime ? 0.24 : 0.42);
    await Promise.all([armTo(atk, 'armR', S.w, wind, fx.ease.out), leanTo(atk, -0.14, wind, fx.ease.out)]);
    if (opt && opt.twist) await fx.tween(0.12, k => { atk.rotation.y = c.faceYaw + 0.5 * k; });
    CK.sfx.whoosh();
    const sw = anime ? 0.08 : 0.12;
    const hitP = fx.wait(sw * 0.6).then(() => c.hit(S.power, opt && opt.crush));
    await Promise.all([
      armTo(atk, 'armR', S.s, sw, fx.ease.in), leanTo(atk, 0.22, sw, fx.ease.in), hitP,
      opt && opt.twist ? fx.tween(sw, k => { atk.rotation.y = c.faceYaw + 0.5 - 1.1 * k; }) : null,
    ]);
    if (opt && opt.arc) opt.arc();
    await fx.wait(0.35);
    await Promise.all([armTo(atk, 'armR', REST, 0.5), leanTo(atk, 0, 0.5), turnTo(atk, c.faceYaw, 0.3)]);
    await stomp(atk, contact, P1, 0.35 + S.contact * 0.3, opt && opt.slow);
  }

  const SIG = {
    pawn: c => melee(c),
    bishop: c => melee(c, {
      twist: true,
      arc: () => {
        const arc = new THREE.Mesh(new THREE.TorusGeometry(0.85, c.anime ? 0.05 : 0.09, 8, 40, Math.PI * 1.1), addMat(c.anime ? c.energy : new THREE.Color(0xd8c8a8), c.anime ? 0.9 : 0.35));
        arc.position.copy(c.atk.position).setY(1.0);
        arc.rotation.set(Math.PI / 2, 0, c.faceYaw - Math.PI * 0.9);
        fx.spawn(arc, { life: 0.5, fade: 0 });
        CK.sfx.shing();
      },
    }),
    king: async c => {
      const { atk, anime } = c;
      // Mengangkat pedang besar perlahan, penuh wibawa.
      const halo = sprite(texs().glow, new THREE.Color(anime ? 0xffd27a : 0x8c8073), 0, anime);
      halo.position.set(0, 1.9, 0);
      atk.add(halo);
      CK.sfx.charge();
      await Promise.all([armTo(atk, 'armR', [1.4, 0, 0], 0.6, fx.ease.out), fx.tween(0.6, k => { halo.material.opacity = 0.8 * k; halo.scale.setScalar(0.2 + 1.6 * k); })]);
      if (!anime) dust(atk.position, 10, 1.2);
      await melee(c, { slow: true, windDur: anime ? 0.3 : 0.55 });
      fx.tween(0.5, k => { halo.material.opacity = 0.8 * (1 - k); }).then(() => atk.remove(halo));
    },
    knight: async c => {
      const { atk, P0, P1, dir, anime, energy, S } = c;
      const contact = P1.clone().addScaledVector(dir, -S.contact);
      CK.sfx.charge();
      // Kuda berdiri dengan kaki belakang, kesatria mengangkat pedang.
      await Promise.all([leanTo(atk, -0.5, 0.45, fx.ease.out), armTo(atk, 'armR', S.w, 0.45, fx.ease.out)]);
      if (!anime) dust(P0, 6, 0.8);
      CK.sfx.whoosh();
      c.shots.high(0.5);
      const dur = anime ? 0.38 : 0.6;
      let last = -1;
      await Promise.all([
        leap(atk, P0, contact, dur, anime ? 1.4 : 1.8, k => { if (anime) { const s = Math.floor(k * 6); if (s !== last) { last = s; ghost(atk, energy); } } }),
        leanTo(atk, 0.25, dur, fx.ease.inOut),
      ]);
      c.shots.strike(0.15);
      const sw = anime ? 0.08 : 0.12;
      const hitP = fx.wait(sw * 0.5).then(() => c.hit(S.power));
      await Promise.all([armTo(atk, 'armR', S.s, sw, fx.ease.in), hitP]);
      ring(contact, anime ? energy : new THREE.Color(0x9a8a74), 5, 0.8);
      if (!anime) dust(contact, 10, 2.2);
      await fx.wait(0.3);
      await Promise.all([armTo(atk, 'armR', REST, 0.5), leanTo(atk, 0, 0.5)]);
      await stomp(atk, contact, P1, 0.4);
    },
    rook: async c => {
      const { atk, vic, P0, P1, anime, energy, S } = c;
      // Jongkok, melompat tinggi di atas korban sambil mengangkat palu, lalu menghantam.
      CK.sfx.charge();
      await fx.tween(0.3, k => atk.scale.set(1 + 0.05 * k, 1 - 0.12 * k, 1 + 0.05 * k), fx.ease.out);
      if (!anime) dust(P0, 10, 1.2);
      CK.sfx.whoosh();
      const top = P1.clone().setY(anime ? 2.6 : 2.3);
      c.shots.high(0.6);
      await Promise.all([
        leap(atk, P0, top, anime ? 0.45 : 0.65, 0.5),
        fx.tween(0.25, k => atk.scale.set(1.05 - 0.05 * k, 0.88 + 0.12 * k, 1.05 - 0.05 * k)),
        armTo(atk, 'armR', S.w, 0.5, fx.ease.out), armTo(atk, 'armL', [2.8, 0, 0], 0.5, fx.ease.out),
      ]);
      c.shots.strike(0.2);
      await fx.wait(anime ? 0.12 : 0.18);
      const vt = vic.userData.height * 0.9;
      await Promise.all([
        fx.tween(anime ? 0.13 : 0.18, k => { atk.position.y = top.y + (vt - top.y) * k; }, fx.ease.in),
        armTo(atk, 'armR', S.s, anime ? 0.13 : 0.18, fx.ease.in), armTo(atk, 'armL', [-1.0, 0, 0], anime ? 0.13 : 0.18, fx.ease.in),
      ]);
      c.hit(S.power, true);
      ring(P1, anime ? energy : new THREE.Color(0x9a8a74), 9, 1.0);
      await fx.tween(0.16, k => { atk.position.y = vt * (1 - k); }, fx.ease.in);
      atk.position.y = 0;
      CK.sfx.thud();
      fx.addShake(0.3);
      if (!anime) dust(P1, 14, 2.6);
      await fx.wait(0.35);
      await Promise.all([armTo(atk, 'armR', REST, 0.5), armTo(atk, 'armL', REST, 0.5)]);
    },
    queen: async c => {
      const { atk, vic, P1, anime, energy } = c;
      const col = anime ? energy : new THREE.Color(0xff7a2a);
      // Fase 1: bola sihir di tangan kiri, ditembakkan untuk meretakkan korban.
      CK.sfx.charge();
      const glow = sprite(texs().glow, col, 0);
      const orb = atk.userData.rig.orb;
      orb.add(glow);
      await Promise.all([armTo(atk, 'armL', [-0.9, 0, -0.3], 0.4, fx.ease.out), fx.tween(anime ? 0.6 : 0.8, k => { glow.material.opacity = k; glow.scale.setScalar(0.1 + k * 0.7); })]);
      const from = new V3(); orb.getWorldPosition(from);
      orb.remove(glow);
      const target = P1.clone().setY(vic.userData.height * 0.55);
      if (anime) {
        const d = from.distanceTo(target);
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1, 16, 1, true), addMat(energy, 0.95));
        beam.position.copy(from).lerp(target, 0.5);
        beam.quaternion.setFromUnitVectors(UP, target.clone().sub(from).normalize());
        beam.scale.set(1, d, 1);
        fx.spawn(beam, { life: 0.4, fade: 0, tick: (p, dt, k) => p.obj.scale.set(1 + k * 2, d, 1 + k * 2) });
        CK.sfx.shing();
      } else {
        const ball = sprite(texs().glow, col, 1);
        ball.scale.setScalar(0.7);
        CK.world.scene.add(ball);
        CK.sfx.whoosh();
        await fx.tween(0.35, k => ball.position.lerpVectors(from, target, k), fx.ease.in);
        CK.world.scene.remove(ball);
      }
      sparks(target, 24, col.getHex(), 4, anime ? 0 : 6);
      CK.debris.crack(vic, anime, energy);
      fx.addShake(0.12);
      leanTo(vic, -0.25, 0.25, fx.ease.out);
      await armTo(atk, 'armL', REST, 0.3);
      // Fase 2: meluncur dan menebas.
      atk.position.y = 0;
      await melee(c, { windDur: anime ? 0.2 : 0.35 });
    },
  };

  // ---------------- Orkestrasi ----------------
  fx.busy = false;
  CK.capture = async function (fromSq, toSq, style) {
    const W = CK.world;
    const atk = W.pieces[fromSq], vic = W.pieces[toSq];
    if (!atk || !vic || fx.busy) return;
    fx.busy = true;
    atk.userData.busy = true; vic.userData.busy = true;
    document.body.classList.add('cinematic');
    const anime = style === 'anime';
    const auto = W.controls.autoRotate;
    W.controls.autoRotate = false;
    W.controls.enabled = false;

    const P0 = atk.position.clone(), P1 = vic.position.clone();
    const dir = P1.clone().sub(P0).setY(0).normalize();
    const side = new V3(-dir.z, 0, dir.x);
    const mid = P0.clone().lerp(P1, 0.5);
    if (side.dot(W.camera.position.clone().sub(mid)) < 0) side.negate();
    const type = atk.userData.type;
    const c = {
      atk, vic, P0, P1, dir, side, anime, full: true, rollSign: rnd() < 0.5 ? 1 : -1,
      energy: new THREE.Color(atk.userData.color === 'w' ? 0x5fd8ff : 0xff4fa8),
      faceYaw: Math.atan2(dir.x, dir.z), S: SWING[type] || SWING.pawn,
    };
    c.shots = makeShots(c);
    c.hit = makeHit(c);
    CK.cam.begin();
    let aura = null;
    if (anime) {
      fx.setOutline(atk, true); fx.setOutline(vic, true);
      aura = sprite(texs().glow, c.energy, 0);
      aura.position.set(0, atk.userData.height * 0.5, 0);
      atk.add(aura);
      fx.tween(0.4, k => { aura.material.opacity = 0.65 * k; aura.scale.setScalar(atk.userData.height * 2.3 * (0.5 + 0.5 * k)); });
    }
    brace(c);
    await Promise.all([c.shots.intro(0.75), turnTo(atk, c.faceYaw, 0.5)]);
    try { await (SIG[type] || SIG.pawn)(c); } catch (e) { console.error(e); }
    c.hit(1);
    atk.position.copy(P1);
    atk.rotation.x = 0; atk.rotation.z = 0;
    atk.scale.set(1, 1, 1);
    CK.pose(atk, 'armR'); CK.pose(atk, 'armL');
    if (aura) { fx.tween(0.4, k => { aura.material.opacity = 0.65 * (1 - k); }, null, true).then(() => atk.remove(aura)); fx.setOutline(atk, false); CK.sfx.shing(); }
    delete W.pieces[fromSq];
    W.pieces[toSq] = atk;
    atk.userData.square = toSq;
    await Promise.all([turnTo(atk, atk.userData.baseYaw, 0.5), fx.wait(anime ? 0.5 : 0.8, true)]);
    await CK.cam.end(1.0);
    W.controls.enabled = true;
    W.controls.autoRotate = auto;
    atk.userData.busy = false;
    fx.busy = false;
    document.body.classList.remove('cinematic');
  };

  // Versi cepat: tanpa kamera sinematik, tetap ayunan senjata & pecahan.
  CK.quickCapture = async function (fromSq, toSq, style) {
    const W = CK.world;
    const atk = W.pieces[fromSq], vic = W.pieces[toSq];
    if (!atk || !vic) return;
    atk.userData.busy = true; vic.userData.busy = true;
    const anime = style === 'anime';
    const P0 = atk.position.clone(), P1 = vic.position.clone();
    const dir = P1.clone().sub(P0).setY(0).normalize();
    const S = SWING[atk.userData.type] || SWING.pawn;
    const c = { atk, vic, P0, P1, dir, anime, full: false, energy: new THREE.Color(atk.userData.color === 'w' ? 0x5fd8ff : 0xff4fa8) };
    c.hit = makeHit(c);
    const yaw = Math.atan2(dir.x, dir.z);
    const contact = P1.clone().addScaledVector(dir, -S.contact);
    CK.sfx.whoosh();
    await Promise.all([
      turnTo(atk, yaw, 0.15),
      atk.userData.type === 'knight' ? leap(atk, P0, contact, 0.32, 0.9) : fx.tween(0.24, k => atk.position.lerpVectors(P0, contact, k), fx.ease.in),
      armTo(atk, 'armR', S.w, 0.24, fx.ease.out),
    ]);
    atk.position.y = 0;
    const hitP = fx.wait(0.05).then(() => c.hit(S.power * 0.8, atk.userData.type === 'rook'));
    await Promise.all([armTo(atk, 'armR', S.s, 0.08, fx.ease.in), hitP]);
    await fx.wait(0.15);
    await Promise.all([armTo(atk, 'armR', REST, 0.25), fx.tween(0.2, k => atk.position.lerpVectors(contact, P1, k)), turnTo(atk, atk.userData.baseYaw, 0.25)]);
    atk.position.copy(P1);
    atk.userData.busy = false;
    delete W.pieces[fromSq];
    W.pieces[toSq] = atk;
    atk.userData.square = toSq;
  };

  CK.DEMOS = {
    pawn: { setup: [['e2', 'e4'], ['d7', 'd5']], capture: ['e4', 'd5'] },
    knight: { setup: [['g1', 'd4'], ['c8', 'e6']], capture: ['d4', 'e6'] },
    bishop: { setup: [['f1', 'c4'], ['f7', 'f5'], ['g8', 'e6']], capture: ['c4', 'e6'] },
    rook: { setup: [['a2', 'a4'], ['a1', 'a3'], ['b8', 'b3']], capture: ['a3', 'b3'] },
    queen: { setup: [['d1', 'd3'], ['a8', 'a6']], capture: ['d3', 'a6'] },
    king: { setup: [['e1', 'e3'], ['d7', 'd4']], capture: ['e3', 'd4'] },
    blackKnight: { setup: [['g8', 'f6'], ['e2', 'e4']], capture: ['f6', 'e4'] },
  };

  CK.resetBoard = function () {
    fx.clearParticles();
    CK.debris.clear();
    fx.timeScale = 1;
    CK.resetPieces(CK.world);
  };

  CK.runDemo = async function (name, style) {
    if (fx.busy) return;
    const d = CK.DEMOS[name];
    CK.resetBoard();
    d.setup.forEach(([a, b]) => CK.movePieceInstant(CK.world, a, b));
    await fx.wait(0.35, true);
    await CK.capture(d.capture[0], d.capture[1], style);
  };
})(window.CK);
