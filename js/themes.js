// Tema papan & ruangan. Setiap tema mengatur warna batu, cahaya, kabut, dan api obor.
(function (CK) {
  'use strict';
  CK.THEMES = {
    batu: {
      name: 'Ruang Batu',
      bg: 0x06070c, fog: 0.04, exposure: 1.1,
      hemi: [0x7184b0, 0x1c1510, 0.42], moon: 0xc4d4ff, moonI: 2.4, rim: 0x8090ff, shaft: 0x7088c8,
      torch: 0xff8a3c, flame: ['rgba(255,230,170,1)', 'rgba(255,120,30,0.55)'], halo: 0xff7a2a,
      dust: 0xaebbe0,
      floor: { base: [74, 70, 68], vein: [40, 38, 38] },
      wall: { base: [62, 58, 56], vein: [30, 28, 28] },
      pillar: { base: [92, 86, 80], vein: [50, 46, 44] },
      light: { base: [176, 166, 148], vein: [128, 116, 98] },
      dark: { base: [52, 50, 58], vein: [96, 88, 84] },
      frame: { base: [40, 37, 36], vein: [70, 64, 60] }, trim: 0xa47b3f, label: 'rgba(214,190,140,0.9)',
      white: { base: [232, 226, 214], vein: [150, 142, 132], accent: 0xc9a45c, detail: 0x2b2622, glow: 0x000000 },
      black: { base: [46, 45, 52], vein: [120, 100, 88], accent: 0x8f3a2a, detail: 0x120706, glow: 0x7a1a08 },
    },
    emas: {
      name: 'Aula Emas',
      bg: 0x0c0805, fog: 0.032, exposure: 1.05,
      hemi: [0xc0a070, 0x2a180a, 0.5], moon: 0xffdcaa, moonI: 2.6, rim: 0xffb070, shaft: 0xd8a860,
      torch: 0xffb050, flame: ['rgba(255,240,190,1)', 'rgba(255,160,50,0.55)'], halo: 0xffa040,
      dust: 0xffd9a0,
      floor: { base: [98, 56, 42], vein: [150, 110, 80] },
      wall: { base: [112, 86, 60], vein: [70, 50, 34] },
      pillar: { base: [196, 168, 118], vein: [140, 104, 60] },
      light: { base: [212, 194, 158], vein: [170, 140, 96] },
      dark: { base: [96, 42, 32], vein: [150, 90, 60] },
      frame: { base: [62, 38, 22], vein: [110, 80, 40] }, trim: 0xd4a94a, label: 'rgba(240,210,140,0.95)',
      white: { base: [238, 228, 204], vein: [196, 170, 120], accent: 0xd8b04c, detail: 0x3a2a18, glow: 0x000000 },
      black: { base: [44, 30, 24], vein: [140, 100, 50], accent: 0xb8862e, detail: 0x1a0d04, glow: 0x9a6410 },
    },
    kristal: {
      name: 'Gua Kristal',
      bg: 0x030810, fog: 0.05, exposure: 1.15,
      hemi: [0x6fb0e0, 0x0a1420, 0.5], moon: 0xa8dcff, moonI: 2.5, rim: 0x60a0ff, shaft: 0x60b0ff,
      torch: 0x48c8ff, flame: ['rgba(220,250,255,1)', 'rgba(60,180,255,0.55)'], halo: 0x40b0ff,
      dust: 0xb8e8ff,
      floor: { base: [52, 70, 86], vein: [110, 150, 180] },
      wall: { base: [40, 58, 74], vein: [90, 130, 160] },
      pillar: { base: [120, 152, 174], vein: [190, 220, 240] },
      light: { base: [186, 210, 226], vein: [140, 180, 210] },
      dark: { base: [34, 54, 82], vein: [90, 140, 190] },
      frame: { base: [24, 34, 50], vein: [60, 90, 130] }, trim: 0x8fd4ff, label: 'rgba(170,225,255,0.95)',
      white: { base: [226, 240, 250], vein: [150, 200, 230], accent: 0x9fe0ff, detail: 0x1a2a3a, glow: 0x000000 },
      black: { base: [24, 30, 50], vein: [80, 120, 200], accent: 0x3c7cff, detail: 0x050a20, glow: 0x1a4cff },
    },
  };

  CK.themeKey = 'batu';
  try { const k = localStorage.getItem('ck.theme'); if (k && CK.THEMES[k]) CK.themeKey = k; } catch (e) { /* abaikan */ }
  CK.theme = () => CK.THEMES[CK.themeKey];
})(window.CK);
