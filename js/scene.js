// Renderer, kamera, pencahayaan, dan ruangan tempat papan berada (mengikuti tema aktif).
(function (CK) {
  'use strict';

  // Sudut pandang bermain: rendah di belakang barisan sendiri, seperti adegan film.
  CK.VIEWS = {
    white: { pos: [0, 3.9, 8.1], target: [0, 0.6, -0.5] },
    black: { pos: [0, 3.9, -8.1], target: [0, 0.6, 0.5] },
    top: { pos: [0, 15.5, 0.01], target: [0, 0, 0] },
    topBlack: { pos: [0, 15.5, -0.01], target: [0, 0, 0] },
    low: { pos: [8.2, 2.2, 7.4], target: [0, 0.9, 0] },
  };

  CK.initScene = function (container, prevCam) {
    const th = CK.theme();
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = th.exposure;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(th.bg);
    scene.fog = new THREE.FogExp2(th.bg, th.fog);

    const camera = new THREE.PerspectiveCamera(42, container.clientWidth / container.clientHeight, 0.1, 120);
    const v = CK.VIEWS.white;
    camera.position.set(...(prevCam ? prevCam.pos : v.pos));

    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.target.set(...(prevCam ? prevCam.target : v.target));
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = 1.46;
    controls.minDistance = 3.5;
    controls.maxDistance = 22;
    controls.autoRotateSpeed = 0.55;
    controls.enablePan = false;
    // Klik kiri dipakai untuk memilih/menyeret bidak; kamera diputar dengan klik kanan.
    controls.mouseButtons = { LEFT: -1, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    controls.touches = { ONE: -1, TWO: THREE.TOUCH.DOLLY_ROTATE };
    controls.update();

    // --- Cahaya ---
    scene.add(new THREE.HemisphereLight(th.hemi[0], th.hemi[1], th.hemi[2]));
    const moon = new THREE.SpotLight(th.moon, th.moonI, 45, 0.5, 0.65, 1.1);
    moon.position.set(2.5, 17, 4.5);
    moon.target.position.set(0, 0, 0);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    moon.shadow.bias = -0.0004;
    moon.shadow.normalBias = 0.02;
    moon.shadow.camera.near = 6;
    moon.shadow.camera.far = 30;
    scene.add(moon, moon.target);
    const rim = new THREE.DirectionalLight(th.rim, 0.35);
    rim.position.set(-4, 6, -10);
    scene.add(rim);

    const shaftLen = moon.position.length();
    const shaft = new THREE.Mesh(
      new THREE.ConeGeometry(4.6, shaftLen, 40, 1, true),
      new THREE.MeshBasicMaterial({ color: th.shaft, transparent: true, opacity: 0.045, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })
    );
    const dir = moon.position.clone().normalize();
    shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    shaft.position.copy(dir.clone().multiplyScalar(shaftLen / 2));
    scene.add(shaft);

    // --- Lantai, dinding, pilar ---
    const stoneOpts = (o, seed, extra) => Object.assign({ base: o.base, vein: o.vein, seed, freq: 4 }, extra);
    const floorTex = CK.tex.blocks(stoneOpts(th.floor, 5, { veinStrength: 0.25, lo: 0.7, hi: 1.1 }), 4, 4, false, 14, 14);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60),
      new THREE.MeshStandardMaterial({ map: floorTex.map, bumpMap: floorTex.bump, bumpScale: 0.04, roughness: 0.92 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.045;
    floor.receiveShadow = true;
    scene.add(floor);

    const wallTex = CK.tex.blocks(stoneOpts(th.wall, 9, { veinStrength: 0.2, lo: 0.65, hi: 1.1 }), 6, 4, true, 10, 3);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(17, 17, 16, 48, 1, true),
      new THREE.MeshStandardMaterial({ map: wallTex.map, bumpMap: wallTex.bump, bumpScale: 0.05, roughness: 0.95, side: THREE.BackSide }));
    wall.position.y = 7.9;
    scene.add(wall);

    const pillarTex = CK.tex.stone(stoneOpts(th.pillar, 17, { freq: 3, veinStrength: 0.35 }), 2, 5);
    const pillarMat = new THREE.MeshStandardMaterial({ map: pillarTex.map, bumpMap: pillarTex.bump, bumpScale: 0.05, roughness: 0.9 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a2522, metalness: 0.7, roughness: 0.55 });
    const flameTex = CK.tex.glow(th.flame[0], th.flame[1]);
    const torches = [];
    const N = 8, R = 10.6;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 + Math.PI / 8;
      const x = Math.cos(a) * R, z = Math.sin(a) * R;
      const pillar = new THREE.Group();
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 11, 20), pillarMat); col.position.y = 5.5;
      const foot = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.6, 1.7), pillarMat); foot.position.y = 0.26;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 1.6), pillarMat); cap.position.y = 11;
      [col, foot, cap].forEach(m => { m.castShadow = true; m.receiveShadow = true; pillar.add(m); });
      pillar.position.set(x, 0, z);
      scene.add(pillar);
      if (i % 2 === 0) {
        const inward = new THREE.Vector3(-x, 0, -z).normalize();
        const p = new THREE.Vector3(x, 3.3, z).addScaledVector(inward, 0.8);
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.09, 0.3, 12), ironMat);
        cup.position.copy(p);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.7), ironMat);
        arm.position.copy(p).addScaledVector(inward, -0.35); arm.position.y -= 0.12;
        arm.lookAt(x, arm.position.y, z);
        scene.add(cup, arm);
        const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
        flame.position.copy(p); flame.position.y += 0.35;
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, color: th.halo, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.35, fog: false }));
        halo.position.copy(flame.position); halo.scale.set(2.6, 2.6, 1);
        const light = new THREE.PointLight(th.torch, 1.5, 15, 2);
        light.position.copy(flame.position);
        scene.add(flame, halo, light);
        torches.push({ flame, halo, light, seed: i * 1.37 });
      }
    }

    const r = CK.rng(42);
    for (let i = 0; i < 70; i++) {
      const a = r() * Math.PI * 2, d = 7.4 + r() * 8, s = 0.08 + r() * 0.3;
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), pillarMat);
      m.position.set(Math.cos(a) * d, -0.045 + s * 0.5, Math.sin(a) * d);
      m.rotation.set(r() * 3, r() * 3, r() * 3);
      m.castShadow = true; m.receiveShadow = true;
      scene.add(m);
    }

    const dustCount = 420;
    const dpos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dpos[i * 3] = (r() - 0.5) * 22; dpos[i * 3 + 1] = r() * 9; dpos[i * 3 + 2] = (r() - 0.5) * 22;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
    const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
      size: 0.06, map: CK.tex.glow(), color: th.dust, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    scene.add(dust);

    function onResize() {
      const w = container.clientWidth, h = container.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      // Layar potret (ponsel): perlebar FOV supaya seluruh papan tetap terlihat.
      camera.fov = camera.aspect < 1 ? Math.min(80, 48 / Math.pow(camera.aspect, 0.75)) : 48;
      camera.updateProjectionMatrix();
    }
    window.addEventListener('resize', onResize);
    onResize();

    function update(dt, t) {
      for (const tc of torches) {
        const f = 0.82 + 0.1 * Math.sin(t * 13 + tc.seed) + 0.08 * Math.sin(t * 31 + tc.seed * 2.1);
        tc.light.intensity = 1.5 * f;
        tc.flame.scale.set(0.62 + 0.08 * f, 0.9 + 0.25 * f, 1);
        tc.halo.material.opacity = 0.3 * f;
      }
      const p = dust.geometry.attributes.position;
      for (let i = 0; i < dustCount; i++) {
        let y = p.getY(i) + dt * 0.05;
        if (y > 9) y = 0;
        p.setY(i, y);
        p.setX(i, p.getX(i) + Math.sin(t * 0.3 + i) * dt * 0.03);
      }
      p.needsUpdate = true;
    }

    function dispose() {
      window.removeEventListener('resize', onResize);
      controls.dispose();
      scene.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        mats.forEach(m => { ['map', 'bumpMap', 'alphaMap'].forEach(k => m[k] && m[k].dispose()); m.dispose(); });
      });
      renderer.dispose();
      renderer.domElement.remove();
    }

    CK.world = { renderer, scene, camera, controls, update, container, dispose };
    return CK.world;
  };
})(window.CK);
