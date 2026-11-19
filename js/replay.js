// Tonton ulang partai (dari riwayat) dan replay sorotan tangkapan paling dramatis.
(function (CK) {
  'use strict';
  const G = () => CK.game;
  const R = CK.replay = { playing: false, highlighting: false };
  const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

  function chessAt(n) {
    const g = G(), c = new CKChess(g.startFen);
    for (let i = 0; i < n; i++) c.move(g.metas[i].uci);
    return c;
  }
  function styleNow() {
    const s = G().settings.style;
    return s === 'acak' ? (Math.random() < 0.5 ? 'anime' : 'barbar') : s;
  }

  R.review = function (rec) {
    CK.modes.leave();
    const g = G();
    g.start({ mode: 'review', fen: rec.startFen, color: rec.playerColor || 'w', names: rec.names, moves: rec.moves });
    g.over = { result: rec.result, reason: rec.reason, winner: rec.result === '1-0' ? 'w' : rec.result === '0-1' ? 'b' : undefined };
    g.reviewRec = rec;
    g.view(0);
  };

  // Maju satu langkah dengan animasi (mode tonton ulang).
  R.step = async function () {
    const g = G();
    if (g.viewPly === null || g.busy) return false;
    const c = chessAt(g.viewPly);
    const d = c.move(g.metas[g.viewPly].uci);
    if (!d) return false;
    g.busy = true;
    CK.ui.render();
    await CK.playMove(d, { style: styleNow(), anim: g.settings.anim === 'full' ? 'quick' : g.settings.anim });
    g.busy = false;
    g.viewPly++;
    if (g.viewPly >= g.metas.length) g.viewPly = null;
    g.refreshMarkers(g.viewPly === null ? g.chess : c);
    CK.ui.render();
    return g.viewPly !== null;
  };

  R.togglePlay = async function () {
    if (R.playing) { R.playing = false; CK.ui.render(); return; }
    const g = G();
    if (g.viewPly === null) g.view(0);
    R.playing = true;
    CK.ui.render();
    while (R.playing) {
      const more = await R.step();
      if (!more) break;
      await CK.fx.wait(0.55, true);
    }
    R.playing = false;
    CK.ui.render();
  };

  // Pilih hingga 3 tangkapan paling dramatis lalu tayangkan dengan kamera sinematik.
  R.highlights = async function () {
    const g = G();
    if (!g.metas.length || g.busy || R.highlighting) return;
    const c = new CKChess(g.startFen);
    const cands = [];
    g.metas.forEach((m, i) => {
      const d = c.move(m.uci);
      if (!d || !d.captured) return;
      let s = VALUE[d.captured] * 10 - VALUE[d.piece] * 2;
      if (d.san.indexOf('+') >= 0) s += 12;
      if (d.san.indexOf('#') >= 0) s += 40;
      if (d.piece === 'k' || d.piece === 'q') s += 6;
      cands.push({ i, s, d });
    });
    if (!cands.length) { CK.ui.toast('Tidak ada tangkapan untuk disorot di partai ini.'); return; }
    const top = cands.sort((a, b) => b.s - a.s).slice(0, 3).sort((a, b) => a.i - b.i);
    const prev = g.viewPly;
    R.highlighting = true;
    CK.ui.hideGameOver();
    const cap = document.getElementById('caption');
    for (let k = 0; k < top.length && R.highlighting; k++) {
      const h = top[k];
      g.view(h.i);
      const num = Math.floor(h.i / 2) + 1 + (h.d.color === 'w' ? '.' : '...');
      const who = CK.PIECE_NAMES[CK.TYPE_NAME[h.d.piece]], whom = CK.PIECE_NAMES[CK.TYPE_NAME[h.d.captured]];
      cap.textContent = `Sorotan ${k + 1}/${top.length} · ${num} ${CK.ui.figurine(h.d.san, h.d.color)} · ${who} memakan ${whom.toLowerCase()}`;
      cap.hidden = false;
      await CK.fx.wait(0.7, true);
      g.busy = true;
      await CK.capture(h.d.from, h.d.epSquare || h.d.to, styleNow());
      g.busy = false;
      await CK.fx.wait(0.6, true);
    }
    cap.hidden = true;
    R.highlighting = false;
    g.view(prev);
  };

  R.stop = function () { R.playing = false; R.highlighting = false; };
})(window.CK);
