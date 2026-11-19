// Pengendali permainan: mode lokal / bot / online, giliran, jam, undo, remis,
// menyerah, saran langkah, analisis blunder, dan melihat ulang posisi.
(function (CK) {
  'use strict';
  const Chess = window.CKChess;
  const OTHER = { w: 'b', b: 'w' };
  const DEFAULTS = { style: 'anime', anim: 'full', sound: true, music: false, life: true, showLegal: true, autoFlip: true };

  function loadSettings() {
    try { return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem('ck.settings') || '{}')); } catch (e) { return Object.assign({}, DEFAULTS); }
  }

  const G = CK.game = {
    mode: null, chess: new Chess(), startFen: Chess.START_FEN, playerColor: 'w', level: 3,
    tc: { base: 0, inc: 0 }, clocks: { w: 0, b: 0 }, clockOn: false,
    selected: null, selMoves: [], busy: false, over: null, metas: [], analysis: null, analyzing: false,
    viewPly: null, names: { w: 'Putih', b: 'Hitam' }, botThinking: false, hintsUsed: 0,
    token: 0, queue: [], settings: loadSettings(),
  };
  CK.sfx.muted = !G.settings.sound;

  G.saveSettings = function () {
    CK.sfx.muted = !G.settings.sound;
    try { localStorage.setItem('ck.settings', JSON.stringify(G.settings)); } catch (e) { /* abaikan */ }
  };

  G.kingSquare = function (chess, color) {
    for (let i = 0; i < 64; i++) {
      const n = Chess.sqName(i), p = chess.get(n);
      if (p && p.type === 'k' && p.color === color) return n;
    }
    return null;
  };

  G.perspective = function () {
    if (G.mode === 'local') return G.settings.autoFlip ? G.chess.turnColor() : 'w';
    if (G.mode === 'tutorial') return 'w';
    return G.playerColor || 'w';
  };

  G.canControl = function (color) {
    if (G.locked) return false;
    if (G.mode === 'local') return true;
    if (G.mode === 'bot' || G.mode === 'puzzle') return color === G.playerColor;
    if (G.mode === 'tutorial') return color === 'w';
    if (G.mode === 'online') return color === G.playerColor && CK.online && CK.online.canPlay();
    return false;
  };

  function refreshMarkers(chess) {
    const hist = chess.history();
    const last = hist[hist.length - 1];
    CK.markers.setLast(last ? last.from : null, last ? last.to : null);
    CK.markers.setCheck(chess.inCheck() ? G.kingSquare(chess, chess.turnColor()) : null);
    CK.life.refresh(chess);
  }
  G.refreshMarkers = refreshMarkers;

  // opts: {mode, color: 'w'|'b'|'random', level, tc: {base, inc}, names, moves: [uci] (lanjutan online)}
  G.start = function (opts) {
    G.token++;
    if (opts.mode !== 'puzzle' && opts.mode !== 'tutorial' && CK.modes) CK.modes.leave();
    if (CK.replay) CK.replay.stop();
    G.reviewRec = null;
    G.mode = opts.mode;
    G.chess = new Chess(opts.fen || Chess.START_FEN);
    G.startFen = G.chess.fen();
    G.playerColor = opts.color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : (opts.color || 'w');
    G.level = opts.level || 3;
    G.tc = opts.tc || { base: 0, inc: 0 };
    G.clocks = { w: G.tc.base * 1000, b: G.tc.base * 1000 };
    G.clockOn = false;
    G.metas = []; G.over = null; G.analysis = null; G.viewPly = null; G.queue = [];
    G.busy = false; G.botThinking = false; G.hintsUsed = 0;
    G.assisted = false; G.eloChange = null; G.locked = false;
    G.onAfterMove = opts.onAfterMove || null;
    G.names = Object.assign({ w: 'Putih', b: 'Hitam' }, opts.names || {});
    G.select(null);
    CK.ui.hideGameOver();
    CK.fx.clearParticles();
    CK.debris.clear();
    CK.fx.timeScale = 1;
    (opts.moves || []).forEach(u => G.applySilent(u.uci || u, u.clock));
    CK.syncPieces(CK.world, G.chess);
    CK.markers.clear();
    refreshMarkers(G.chess);
    CK.viewFor(G.perspective(), 1.2);
    CK.ui.render();
    if (G.mode === 'bot' && G.chess.turnColor() !== G.playerColor) G.botMove();
  };

  // Terapkan langkah tanpa animasi (untuk melanjutkan partai online).
  G.applySilent = function (uci, clock) {
    const d = G.chess.move(uci);
    if (!d) return null;
    if (G.tc.base) { G.clockOn = true; if (typeof clock === 'number') G.clocks[d.color] = clock; }
    G.metas.push({ uci: d.uci, san: d.san, color: d.color, clock: G.clocks[d.color], at: Date.now() });
    return d;
  };

  G.select = function (sq) {
    G.selected = sq;
    G.selMoves = sq ? G.chess.moves({ square: sq }) : [];
    CK.markers.setSelected(sq, G.settings.showLegal ? G.selMoves : []);
  };

  G.onSquare = async function (sq) {
    if (!G.mode || G.busy || G.over || G.viewPly !== null || G.botThinking) return;
    const turn = G.chess.turnColor();
    if (!G.canControl(turn)) return;
    if (G.selected) {
      const cands = G.selMoves.filter(m => m.to === sq);
      if (cands.length) {
        G.select(null);
        let pick = cands[0];
        if (cands.length > 1) {
          const letter = await CK.ui.askPromotion(turn);
          if (!letter) return;
          pick = cands.find(m => m.promotion === letter) || cands[0];
        }
        return G.commit(pick.uci, 'local');
      }
    }
    const p = G.chess.get(sq);
    if (p && p.color === turn && G.selected !== sq) G.select(sq);
    else G.select(null);
  };

  // clock (opsional): sisa waktu pelaku langkah menurut lawan online.
  // Bidak diseret lalu dilepas di petak tujuan.
  G.dropMove = async function (from, to) {
    const turn = G.chess.turnColor();
    const cands = G.chess.moves({ square: from }).filter(m => m.to === to);
    const piece = CK.world.pieces[from];
    const putBack = () => { if (piece) { piece.position.copy(CK.sqToPos(from)); piece.userData.busy = false; } };
    if (!cands.length || G.busy || !G.canControl(turn)) { putBack(); return; }
    G.select(null);
    let pick = cands[0];
    if (cands.length > 1) {
      const letter = await CK.ui.askPromotion(turn);
      if (!letter) { putBack(); return; }
      pick = cands.find(m => m.promotion === letter) || cands[0];
    }
    return G.commit(pick.uci, 'local', undefined, { dropped: true });
  };

  G.commit = async function (uci, source, clock, moveOpts) {
    if (G.busy) { G.queue.push([uci, source, clock]); return true; }
    if (G.over) return false;
    const token = G.token;
    const d = G.chess.move(uci);
    if (!d) return false;
    if (G.tc.base) {
      if (G.clockOn) G.clocks[d.color] += G.tc.inc * 1000;
      if (typeof clock === 'number') G.clocks[d.color] = clock;
      G.clockOn = true;
    }
    G.metas.push({ uci: d.uci, san: d.san, color: d.color, clock: G.clocks[d.color], at: Date.now() });
    CK.markers.setHint(null);
    CK.markers.setCheck(null);
    if (source === 'local' && G.mode === 'online') CK.online.pushState();
    G.busy = true;
    CK.ui.render();
    try { await CK.playMove(d, G.settings, moveOpts); } catch (e) { console.error(e); CK.syncPieces(CK.world, G.chess); }
    if (token !== G.token) return true;
    G.busy = false;
    refreshMarkers(G.chess);
    if (G.onAfterMove) {
      const o = G.chess.outcome();
      if (G.chess.inCheck() && !o) CK.checkEffect(G.kingSquare(G.chess, G.chess.turnColor()));
      await G.onAfterMove(d, o, source);
      CK.ui.render();
      return true;
    }
    const out = G.chess.outcome();
    if (G.chess.inCheck() && !out) CK.checkEffect(G.kingSquare(G.chess, G.chess.turnColor()));
    if (out) await G.finish(out);
    else if (G.mode === 'local' && G.settings.autoFlip) CK.viewFor(G.chess.turnColor(), 1.2);
    CK.ui.render();
    if (G.queue.length) { const [u, s, c] = G.queue.shift(); return G.commit(u, s, c); }
    if (!G.over && G.mode === 'bot' && G.chess.turnColor() !== G.playerColor) G.botMove();
    return true;
  };

  // Simpan partai ke riwayat; partai lawan bot tanpa Saran/Undo ikut menggeser rating Elo.
  function saveRecord(out) {
    if (['local', 'bot', 'online'].indexOf(G.mode) < 0 || !G.metas.length) return;
    if (G.mode === 'online' && CK.online.role === 'spec') return;
    const rec = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      date: new Date().toISOString(), mode: G.mode, level: G.mode === 'bot' ? G.level : null,
      playerColor: G.mode === 'local' ? null : G.playerColor, names: Object.assign({}, G.names),
      result: out.result, reason: out.reason, startFen: G.startFen, moves: G.metas.map(m => m.uci),
      tc: G.tc, rated: G.mode === 'bot' && !G.assisted,
    };
    if (rec.rated) {
      G.eloChange = CK.records.applyBotResult(G.level, CK.records.scoreOf(rec));
      rec.elo = G.eloChange;
    }
    CK.records.save(rec);
  }

  G.finish = async function (out) {
    if (G.over) return;
    G.over = out;
    G.clockOn = false;
    G.select(null);
    CK.sfx.gameEnd();
    saveRecord(out);
    CK.ui.render();
    if (G.mode === 'online') CK.online.pushState();
    const token = G.token;
    if (out.winner && ['checkmate', 'resign', 'timeout'].indexOf(out.reason) >= 0) {
      const style = G.settings.style === 'acak' ? 'barbar' : G.settings.style;
      await CK.toppleKing(G.kingSquare(G.chess, OTHER[out.winner]), style);
    }
    if (token === G.token) CK.ui.showGameOver(out);
  };

  // Dipanggil tiap frame dan tiap 250 ms. Memakai jam dinding (bukan dt frame) supaya
  // tetap akurat saat tab disembunyikan. Lokal/bot: jam berhenti selama animasi.
  // Online: jam tidak berhenti, supaya kedua pihak menghitung waktu yang sama.
  let lastTick = 0;
  G.tick = function () {
    const now = performance.now();
    const elapsed = lastTick ? now - lastTick : 0;
    lastTick = now;
    if (!G.tc.base || !G.clockOn || G.over || G.viewPly !== null && G.mode !== 'online') return;
    if (G.busy && G.mode !== 'online') return;
    const turn = G.chess.turnColor();
    G.clocks[turn] = Math.max(0, G.clocks[turn] - Math.min(elapsed, 5000) * (CK.debugSpeed || 1));
    if (G.clocks[turn] === 0) {
      // Kalah waktu; remis jika lawan hanya punya raja (tidak bisa skakmat).
      let onlyKing = true;
      for (let i = 0; i < 64; i++) {
        const p = G.chess.get(Chess.sqName(i));
        if (p && p.color !== turn && p.type !== 'k') { onlyKing = false; break; }
      }
      G.finish(onlyKing ? { result: '1/2-1/2', reason: 'timeout-draw' }
        : { result: turn === 'w' ? '0-1' : '1-0', reason: 'timeout', winner: OTHER[turn] });
    }
  };

  G.botMove = async function () {
    const token = G.token;
    G.botThinking = true;
    CK.ui.render();
    const t0 = performance.now();
    const res = await CKAI.request.search(G.chess.fen(), G.level);
    const wait = 450 - (performance.now() - t0);
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    if (token !== G.token || G.over) return;
    G.botThinking = false;
    if (res && res.uci) await G.commit(res.uci, 'bot');
    else CK.ui.render();
  };

  function restoreClocks() {
    if (!G.tc.base) return;
    G.clocks = { w: G.tc.base * 1000, b: G.tc.base * 1000 };
    G.metas.forEach(m => { G.clocks[m.color] = m.clock; });
    G.clockOn = G.metas.length > 0;
  }

  G.canUndo = () => (G.mode === 'local' || G.mode === 'bot') && !G.busy && G.metas.length > 0 && G.viewPly === null;
  G.undo = function () {
    if (!G.canUndo()) return;
    G.token++;
    G.botThinking = false;
    let n = 1;
    if (G.mode === 'bot') {
      // Mundur sampai giliran pemain lagi.
      n = G.chess.turnColor() === G.playerColor ? 2 : 1;
      if (n > G.metas.length) n = G.metas.length;
    }
    for (let i = 0; i < n; i++) { G.chess.undo(); G.metas.pop(); }
    if (G.mode === 'bot') G.assisted = true;
    G.over = null; G.analysis = null;
    restoreClocks();
    G.select(null);
    CK.fx.clearParticles();
    CK.syncPieces(CK.world, G.chess);
    refreshMarkers(G.chess);
    CK.markers.setHint(null);
    CK.ui.hideGameOver();
    if (G.mode === 'local' && G.settings.autoFlip) CK.viewFor(G.chess.turnColor(), 0.8);
    CK.ui.render();
    if (G.mode === 'bot' && G.chess.turnColor() !== G.playerColor && G.metas.length === 0) G.botMove();
  };

  G.resign = function (color) {
    if (G.over || !G.mode) return;
    const loser = color || (G.mode === 'local' ? G.chess.turnColor() : G.playerColor);
    G.finish({ result: loser === 'w' ? '0-1' : '1-0', reason: 'resign', winner: OTHER[loser] });
  };

  G.agreeDraw = function () { G.finish({ result: '1/2-1/2', reason: 'agreement' }); };

  G.offerDraw = async function () {
    if (G.over || G.busy) return;
    if (G.mode === 'local') {
      const other = OTHER[G.chess.turnColor()];
      if (await CK.ui.confirm(`${G.names[other]}, terima tawaran remis?`, 'Terima', 'Tolak')) G.agreeDraw();
    } else if (G.mode === 'bot') {
      CK.ui.toast('Bot sedang menimbang tawaran remis...');
      const res = await CKAI.request.search(G.chess.fen(), 3);
      // Skor dari sudut pandang pihak yang jalan; ubah ke sudut pandang bot.
      const turnIsBot = G.chess.turnColor() !== G.playerColor;
      const botScore = res ? (turnIsBot ? res.score : -res.score) : 0;
      if (G.metas.length >= 30 && botScore <= 40) { CK.ui.toast('Bot menerima remis.'); G.agreeDraw(); }
      else CK.ui.toast('Bot menolak remis.');
    } else if (G.mode === 'online') {
      CK.online.offerDraw();
    }
  };

  G.canHint = () => (G.mode === 'local' || G.mode === 'bot') && !G.over && !G.busy && !G.botThinking && G.viewPly === null && G.canControl(G.chess.turnColor());
  G.hint = async function () {
    if (!G.canHint()) return;
    const token = G.token, ply = G.metas.length;
    CK.ui.toast('Mencari saran langkah...');
    const res = await CKAI.request.search(G.chess.fen(), 4);
    if (token !== G.token || ply !== G.metas.length || !res) return;
    G.hintsUsed++;
    if (G.mode === 'bot') G.assisted = true;
    const from = res.uci.slice(0, 2), to = res.uci.slice(2, 4);
    const mv = G.chess.moves({ square: from }).find(m => m.uci === res.uci);
    CK.markers.setHint(from, to);
    CK.ui.toast('Saran: ' + (mv ? CK.ui.figurine(mv.san, G.chess.turnColor()) : res.uci));
  };

  // Analisis blunder setelah partai selesai.
  G.analyze = async function () {
    if (G.analyzing || !G.metas.length) return;
    G.analyzing = true;
    CK.ui.render();
    const res = await CKAI.request.analyze(G.startFen, G.metas.map(m => m.uci), 220);
    G.analyzing = false;
    if (!res || res.error) { CK.ui.toast('Analisis gagal dijalankan.'); CK.ui.render(); return; }
    const clamp = v => Math.max(-2000, Math.min(2000, v));
    const temp = new Chess(G.startFen);
    G.analysis = G.metas.map((m, i) => {
      const before = clamp(res[i].white), after = clamp(res[i + 1] ? res[i + 1].white : res[i].white);
      const loss = m.color === 'w' ? before - after : after - before;
      let tag = '';
      if (loss >= 250) tag = '??'; else if (loss >= 120) tag = '?'; else if (loss >= 60) tag = '?!';
      let bestSan = null;
      if (tag && res[i].best && res[i].best !== m.uci) {
        const bm = temp.moves({ square: res[i].best.slice(0, 2) }).find(x => x.uci === res[i].best);
        bestSan = bm ? bm.san : null;
      }
      temp.move(m.uci);
      return { tag, loss, bestSan, eval: res[i + 1] ? res[i + 1].white : 0 };
    });
    CK.ui.render();
  };

  // Lihat posisi setelah n langkah (null = kembali ke posisi terkini).
  G.view = function (n) {
    if (G.busy) return;
    if (n === null || n >= G.metas.length) {
      G.viewPly = null;
      CK.syncPieces(CK.world, G.chess);
      refreshMarkers(G.chess);
    } else {
      G.viewPly = Math.max(0, n);
      const c = new Chess(G.startFen);
      for (let i = 0; i < G.viewPly; i++) c.move(G.metas[i].uci);
      CK.syncPieces(CK.world, c);
      refreshMarkers(c);
    }
    G.select(null);
    CK.ui.render();
  };

  G.pgn = function () {
    const tc = G.tc.base ? `${G.tc.base}+${G.tc.inc}` : '-';
    return G.chess.pgn({ White: G.names.w, Black: G.names.b, TimeControl: tc }, G.over ? G.over.result : '*');
  };

  G.flip = function () {
    const cam = CK.world.camera.position;
    CK.viewFor(cam.z >= 0 ? 'b' : 'w', 1.0);
  };

  G.setTheme = function (key) {
    if (!CK.THEMES[key] || G.busy) return;
    const W = CK.world;
    const prevCam = { pos: W.camera.position.toArray(), target: W.controls.target.toArray() };
    CK.fx.clearParticles();
    CK.debris.clear();
    W.dispose();
    CK.themeKey = key;
    try { localStorage.setItem('ck.theme', key); } catch (e) { /* abaikan */ }
    CK.setupWorld(prevCam);
    if (G.viewPly !== null) G.view(G.viewPly);
    else { CK.syncPieces(CK.world, G.chess); refreshMarkers(G.chess); }
    CK.modes.rebuildStars();
    CK.music.retheme();
    CK.ui.render();
  };
})(window.CK);
