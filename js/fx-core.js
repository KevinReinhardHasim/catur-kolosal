// Inti efek: tween, gerak lambat, kamera, getaran layar, partikel, overlay 2D, outline anime.
(function (CK) {
  'use strict';
  const fx = (CK.fx = { timeScale: 1, tweens: [], parts: [], shake: 0 });

  fx.ease = {
    lin: k => k,
    inOut: k => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2),
    out: k => 1 - Math.pow(1 - k, 3),
    in: k => k * k * k,
    back: k => { const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); },
  };

  // real=true: tidak terpengaruh slow-motion (dipakai untuk kamera & UI).
  fx.tween = function (dur, fn, ease, real) {
    return new Promise(res => fx.tweens.push({ t: 0, dur: Math.max(dur, 0.0001), fn, ease: ease || fx.ease.inOut, res, real }));
  };
  fx.wait = (s, real) => fx.tween(s, () => {}, fx.ease.lin, real);

  fx.camTo = function (pos, target, dur, ease) {
    const { camera, controls } = CK.world;
    const p0 = camera.position.clone(), t0 = controls.target.clone();
    const p1 = new THREE.Vector3(...pos), t1 = new THREE.Vector3(...target);
    return fx.tween(dur, k => {
      camera.position.lerpVectors(p0, p1, k);
      controls.target.lerpVectors(t0, t1, k);
    }, ease || fx.ease.inOut, true);
  };

  fx.slowmo = function (scale, holdReal, rampReal) {
    fx.timeScale = scale;
    return fx.wait(holdReal, true).then(() =>
      fx.tween(rampReal || 0.25, k => { fx.timeScale = scale + (1 - scale) * k; }, fx.ease.inOut, true));
  };

  fx.addShake = a => { fx.shake = Math.max(fx.shake, a); };

  // --- Overlay DOM ---
  fx.flash = function (color, peak, dur) {
    const el = document.getElementById('flash');
    el.style.background = color;
    return fx.tween(dur, k => { el.style.opacity = String(peak * (1 - k)); }, fx.ease.out, true);
  };

  // "Impact frame" ala anime: layar sejenak hitam-putih terbalik.
  fx.impactFrame = function (ms) {
    const c = CK.world.renderer.domElement;
    c.style.filter = 'invert(1) grayscale(1) contrast(3)';
    return fx.wait(ms / 1000, true).then(() => { c.style.filter = ''; });
  };

  // Garis kecepatan (speed lines) di kanvas 2D.
  const lines = { on: false, strength: 0, cx: 0.5, cy: 0.5 };
  fx.speedLines = function (on, cx, cy) {
    lines.on = on;
    if (cx !== undefined) { lines.cx = cx; lines.cy = cy; }
  };
  function drawLines() {
    const cv = document.getElementById('fx2d');
    const ctx = cv.getContext('2d');
    const w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    lines.strength += ((lines.on ? 1 : 0) - lines.strength) * 0.25;
    ctx.clearRect(0, 0, w, h);
    if (lines.strength < 0.02) return;
    const cx = lines.cx * w, cy = lines.cy * h, R = Math.hypot(w, h);
    ctx.save();
    ctx.globalAlpha = lines.strength * 0.85;
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * Math.PI * 2;
      const r0 = R * (0.18 + Math.random() * 0.25);
      const wdt = 1 + Math.random() * 3.5;
      ctx.strokeStyle = i % 3 ? 'rgba(255,255,255,0.9)' : 'rgba(150,230,255,0.9)';
      ctx.lineWidth = wdt;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      ctx.stroke();
    }
    ctx.restore();
  }

  fx.screenPos = function (v3) {
    const p = v3.clone().project(CK.world.camera);
    return [(p.x + 1) / 2, (1 - p.y) / 2];
  };

  // --- Outline tinta (inverted hull) ---
  let outlineMat = null;
  fx.setOutline = function (piece, on) {
    if (!outlineMat) {
      outlineMat = new THREE.ShaderMaterial({
        uniforms: { thick: { value: 0.022 }, color: { value: new THREE.Color(0x05060c) } },
        vertexShader: 'uniform float thick; void main(){ vec3 p = position + normal * thick; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
        fragmentShader: 'uniform vec3 color; void main(){ gl_FragColor = vec4(color, 1.0); }',
        side: THREE.BackSide,
      });
    }
    if (on && !piece.userData.outlines) {
      const list = [];
      piece.traverse(o => { if (o.isMesh && !o.userData.isOutline) list.push(o); });
      piece.userData.outlines = list.map(o => {
        const m = new THREE.Mesh(o.geometry, outlineMat);
        m.userData.isOutline = true;
        o.add(m);
        return m;
      });
    } else if (!on && piece.userData.outlines) {
      piece.userData.outlines.forEach(m => m.parent && m.parent.remove(m));
      piece.userData.outlines = null;
    }
  };

  // --- Partikel ---
  // opsi: mesh/sprite, vel, grav, life, floor (y lantai), bounce, spin, fade, grow, onDone
  fx.spawn = function (obj, o) {
    CK.world.scene.add(obj);
    const p = Object.assign({ obj, vel: new THREE.Vector3(), grav: 0, life: 1, age: 0, floor: null, bounce: 0.3,
      spin: null, fade: true, grow: 0, drag: 0, baseOpacity: obj.material ? obj.material.opacity : 1, baseScale: obj.scale.x }, o);
    fx.parts.push(p);
    return p;
  };

  fx.clearParticles = function () {
    fx.parts.forEach(p => CK.world.scene.remove(p.obj));
    fx.parts.length = 0;
  };

  function updateParticles(dt) {
    for (let i = fx.parts.length - 1; i >= 0; i--) {
      const p = fx.parts[i];
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) { CK.world.scene.remove(p.obj); fx.parts.splice(i, 1); continue; }
      if (p.tick) p.tick(p, dt, k);
      p.vel.y -= p.grav * dt;
      if (p.drag) p.vel.multiplyScalar(Math.max(0, 1 - p.drag * dt));
      p.obj.position.addScaledVector(p.vel, dt);
      if (p.floor !== null && p.obj.position.y < p.floor) {
        p.obj.position.y = p.floor;
        if (p.vel.y < 0) p.vel.y = -p.vel.y * p.bounce;
        p.vel.x *= 0.6; p.vel.z *= 0.6;
        if (p.spin) p.spin.multiplyScalar(0.6);
      }
      if (p.spin) { p.obj.rotation.x += p.spin.x * dt; p.obj.rotation.y += p.spin.y * dt; p.obj.rotation.z += p.spin.z * dt; }
      if (p.grow) p.obj.scale.setScalar(p.baseScale * (1 + p.grow * k));
      if (p.fade !== false && p.obj.material && p.obj.material.transparent) {
        const fadeStart = typeof p.fade === 'number' ? p.fade : 0;
        p.obj.material.opacity = k < fadeStart ? p.baseOpacity : p.baseOpacity * (1 - (k - fadeStart) / (1 - fadeStart));
      }
    }
  }

  fx.update = function (realDt) {
    const dt = realDt * fx.timeScale;
    for (let i = fx.tweens.length - 1; i >= 0; i--) {
      const tw = fx.tweens[i];
      tw.t += tw.real ? realDt : dt;
      const k = Math.min(1, tw.t / tw.dur);
      tw.fn(tw.ease(k));
      if (k >= 1) { fx.tweens.splice(i, 1); tw.res(); }
    }
    updateParticles(dt);
    drawLines();
    // Getaran kamera diterapkan sebagai offset sementara saat render.
    fx.shake *= Math.pow(0.02, realDt);
    if (fx.shake < 0.001) fx.shake = 0;
    return dt;
  };

  fx.applyShake = function (camera) {
    if (!fx.shake) return null;
    const off = new THREE.Vector3((Math.random() - 0.5), (Math.random() - 0.5), (Math.random() - 0.5)).multiplyScalar(fx.shake);
    camera.position.add(off);
    return off;
  };
})(window.CK);
