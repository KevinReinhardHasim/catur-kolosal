// Tekstur prosedural (tanpa file gambar): marmer, batu, ubin, sprite cahaya, retakan.
window.CK = window.CK || {};
(function (CK) {
  'use strict';

  function rng(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }
  CK.rng = rng;

  // Value noise yang bisa di-tile (period) supaya tekstur berulang tanpa sambungan.
  function makeNoise(seed) {
    const r = rng(seed);
    const base = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const t = base[i]; base[i] = base[j]; base[j] = t;
    }
    const perm = new Uint16Array(512);
    for (let i = 0; i < 512; i++) perm[i] = base[i & 255];
    const vals = new Float32Array(256);
    for (let i = 0; i < 256; i++) vals[i] = r();
    const fade = t => t * t * (3 - 2 * t);
    const h = (x, y) => vals[perm[(x & 255) + perm[y & 255]]];
    return function (x, y, period) {
      const P = period || 256;
      const xi = Math.floor(x), yi = Math.floor(y);
      const xf = x - xi, yf = y - yi;
      const x0 = ((xi % P) + P) % P, y0 = ((yi % P) + P) % P;
      const x1 = (x0 + 1) % P, y1 = (y0 + 1) % P;
      const u = fade(xf), v = fade(yf);
      const a = h(x0, y0), b = h(x1, y0), c = h(x0, y1), d = h(x1, y1);
      return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
    };
  }

  function fbm(n, x, y, oct, period) {
    let sum = 0, amp = 0.5, norm = 0, f = 1;
    for (let i = 0; i < oct; i++) {
      sum += amp * n(x * f, y * f, period * f);
      norm += amp; amp *= 0.5; f *= 2;
    }
    return sum / norm;
  }

  function newCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h || w;
    return c;
  }

  // Kanvas batu/marmer. o.base & o.vein = [r,g,b]
  function stoneCanvas(o) {
    const size = o.size || 256;
    const c = newCanvas(size);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const d = img.data;
    const n = makeNoise(o.seed || 7);
    const F = o.freq || 4;
    const def = (v, d) => (v === undefined ? d : v);
    const lo = def(o.lo, 0.82), hi = def(o.hi, 1.08);
    const vf = def(o.veinFreq, 2), vt = def(o.veinTilt, 1), turb = def(o.turb, 3);
    const sharp = def(o.veinSharp, 12), vs = def(o.veinStrength, 0.8);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size, v = y / size;
        const f = fbm(n, u * F, v * F, 5, F);
        const t = Math.abs(Math.sin((u * vf + v * vt + f * turb) * Math.PI));
        const vein = Math.pow(1 - t, sharp) * vs;
        const g = fbm(n, u * F * 8, v * F * 8, 2, F * 8);
        const shade = lo + (hi - lo) * (0.6 * f + 0.4 * g);
        const i = (y * size + x) * 4;
        for (let k = 0; k < 3; k++) {
          const b = o.base[k] * shade;
          d[i + k] = Math.max(0, Math.min(255, b + (o.vein[k] - b) * vein));
        }
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // Garis nat (mortar) untuk dinding blok / ubin lantai.
  function drawBlocks(c, rows, cols, stagger, color, width) {
    const ctx = c.getContext('2d');
    const W = c.width, H = c.height;
    ctx.strokeStyle = color; ctx.lineWidth = width;
    const rh = H / rows, cw = W / cols;
    for (let r = 0; r <= rows; r++) {
      ctx.beginPath(); ctx.moveTo(0, r * rh); ctx.lineTo(W, r * rh); ctx.stroke();
    }
    for (let r = 0; r < rows; r++) {
      const off = stagger && r % 2 ? cw / 2 : 0;
      for (let k = 0; k <= cols; k++) {
        const x = (k * cw + off) % W;
        ctx.beginPath(); ctx.moveTo(x, r * rh); ctx.lineTo(x, (r + 1) * rh); ctx.stroke();
      }
    }
    return c;
  }

  function toTextures(c, repeatX, repeatY) {
    const map = new THREE.CanvasTexture(c);
    map.encoding = THREE.sRGBEncoding;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 8;
    map.repeat.set(repeatX || 1, repeatY || 1);
    const bump = new THREE.CanvasTexture(c);
    bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
    bump.repeat.copy(map.repeat);
    return { map, bump, canvas: c };
  }

  function glowCanvas(inner, mid) {
    const c = newCanvas(128);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, inner || 'rgba(255,255,255,1)');
    g.addColorStop(0.3, mid || 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    return c;
  }

  function sparkCanvas() {
    const c = glowCanvas('rgba(255,255,255,1)', 'rgba(255,255,255,0.15)');
    const ctx = c.getContext('2d');
    ctx.globalCompositeOperation = 'lighter';
    for (let a = 0; a < 4; a++) {
      ctx.save(); ctx.translate(64, 64); ctx.rotate(a * Math.PI / 4);
      const g = ctx.createLinearGradient(-64, 0, 64, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, a % 2 ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,1)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(-64, -1.5, 128, 3);
      ctx.restore();
    }
    return c;
  }

  function crackCanvas(seed) {
    const c = newCanvas(512);
    const ctx = c.getContext('2d');
    const r = rng(seed || 3);
    const g = ctx.createRadialGradient(256, 256, 0, 256, 256, 150);
    g.addColorStop(0, 'rgba(10,8,6,0.85)');
    g.addColorStop(0.5, 'rgba(20,16,12,0.35)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(8,6,5,0.95)'; ctx.lineCap = 'round';
    function branch(x, y, ang, len, w, depth) {
      let px = x, py = y;
      const steps = 8;
      for (let i = 0; i < steps; i++) {
        ang += (r() - 0.5) * 0.7;
        const nx = px + Math.cos(ang) * len / steps, ny = py + Math.sin(ang) * len / steps;
        ctx.lineWidth = Math.max(0.6, w * (1 - i / steps));
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(nx, ny); ctx.stroke();
        px = nx; py = ny;
        if (depth > 0 && r() < 0.25) branch(px, py, ang + (r() - 0.5) * 1.6, len * 0.5, w * 0.6, depth - 1);
      }
    }
    const n = 9;
    for (let i = 0; i < n; i++) branch(256, 256, (i / n) * Math.PI * 2 + r() * 0.5, 170 + r() * 70, 5, 2);
    return c;
  }

  function labelCanvas(text, color) {
    const c = newCanvas(64);
    const ctx = c.getContext('2d');
    ctx.fillStyle = color || 'rgba(214,190,140,0.9)';
    ctx.font = '600 44px Cinzel, "Times New Roman", serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 32, 35);
    return c;
  }

  function simpleTex(c) {
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  CK.tex = {
    stone: (o, rx, ry) => toTextures(stoneCanvas(o), rx, ry),
    blocks: (o, rows, cols, stagger, rx, ry) =>
      toTextures(drawBlocks(stoneCanvas(o), rows, cols, stagger, 'rgba(12,10,9,0.85)', 3), rx, ry),
    glow: (inner, mid) => simpleTex(glowCanvas(inner, mid)),
    spark: () => simpleTex(sparkCanvas()),
    crack: seed => simpleTex(crackCanvas(seed)),
    label: (text, color) => simpleTex(labelCanvas(text, color)),
  };
})(window.CK);
