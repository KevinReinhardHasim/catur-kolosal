// Bot catur buatan sendiri: negamax alpha-beta + quiescence + iterative deepening.
// Juga dipakai untuk saran langkah dan analisis blunder. Berjalan di Web Worker
// bila tersedia, atau di halaman sebagai cadangan.
(function (root) {
  'use strict';
  const INF = 1e9, MATE = 100000;
  const VAL = [0, 100, 320, 330, 500, 900, 0];
  // Tabel posisi (baris pertama = rank 8, dari sudut pandang putih).
  const T = {
    1: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5,
      0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    2: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30,
      -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    3: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10,
      -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    4: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    5: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5,
      0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
    km: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30,
      -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10,
      20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
    ke: [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30,
      -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30,
      -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50],
  };

  const LEVELS = {
    1: { name: 'Pemula', depth: 1, ms: 300, noise: 220, random: 0.2, exact: true },
    2: { name: 'Mudah', depth: 2, ms: 500, noise: 90, random: 0.05, exact: true },
    3: { name: 'Sedang', depth: 3, ms: 900, noise: 25, exact: true },
    4: { name: 'Sulit', depth: 5, ms: 1800, noise: 0 },
    5: { name: 'Ahli', depth: 7, ms: 3500, noise: 0 },
  };

  function evaluate(c) {
    const b = c.board;
    let npm = 0, bishops = [0, 0];
    for (let s = 0; s < 64; s++) {
      const p = b[s], t = p & 7;
      if (t && t !== 1 && t !== 6) npm += VAL[t];
      if (t === 3) bishops[p & 8 ? 1 : 0]++;
    }
    const end = npm < 1400;
    let score = 0;
    for (let s = 0; s < 64; s++) {
      const p = b[s];
      if (!p) continue;
      const t = p & 7, white = !(p & 8);
      const idx = white ? (7 - (s >> 3)) * 8 + (s & 7) : (s >> 3) * 8 + (s & 7);
      const tbl = t === 6 ? (end ? T.ke : T.km) : T[t];
      const v = VAL[t] + tbl[idx];
      score += white ? v : -v;
    }
    if (bishops[0] >= 2) score += 30;
    if (bishops[1] >= 2) score -= 30;
    return c.turn ? -score : score;
  }

  function orderScore(m, pv, killers) {
    if (pv && m.from === pv.from && m.to === pv.to && m.promo === pv.promo) return 1e7;
    let s = 0;
    if (m.cap) s += 100000 + 10 * VAL[m.cap & 7] - VAL[m.piece & 7];
    if (m.promo) s += 90000 + VAL[m.promo];
    if (killers && killers.some(k => k && k.from === m.from && k.to === m.to)) s += 50000;
    return s;
  }
  function order(moves, pv, killers) {
    for (const m of moves) m._o = orderScore(m, pv, killers);
    moves.sort((a, b) => b._o - a._o);
    return moves;
  }

  function makeSearcher(c, deadline) {
    const S = { nodes: 0, stop: false, killers: [] };
    function quiesce(alpha, beta, ply) {
      if ((++S.nodes & 2047) === 0 && Date.now() > deadline) S.stop = true;
      if (S.stop) return 0;
      const stand = evaluate(c);
      if (stand >= beta) return stand;
      if (stand > alpha) alpha = stand;
      if (ply > 32) return stand;
      const us = c.turn;
      for (const m of order(c._gen(true))) {
        c._make(m);
        if (c.attacked(c.kings[us], us ^ 1)) { c._unmake(); continue; }
        const sc = -quiesce(-beta, -alpha, ply + 1);
        c._unmake();
        if (S.stop) return 0;
        if (sc >= beta) return sc;
        if (sc > alpha) alpha = sc;
      }
      return alpha;
    }
    function negamax(depth, alpha, beta, ply) {
      if ((++S.nodes & 2047) === 0 && Date.now() > deadline) S.stop = true;
      if (S.stop) return 0;
      if (ply > 0 && c.half >= 100) return 0;
      const inCheck = c.inCheck();
      if (inCheck && ply < 16) depth++;
      if (depth <= 0) return quiesce(alpha, beta, ply);
      const us = c.turn;
      let legal = 0, best = -INF;
      const killers = S.killers[ply] || (S.killers[ply] = [null, null]);
      for (const m of order(c._gen(), null, killers)) {
        c._make(m);
        if (c.attacked(c.kings[us], us ^ 1)) { c._unmake(); continue; }
        legal++;
        const sc = -negamax(depth - 1, -beta, -alpha, ply + 1);
        c._unmake();
        if (S.stop) return 0;
        if (sc > best) best = sc;
        if (sc > alpha) alpha = sc;
        if (alpha >= beta) {
          if (!m.cap) { killers[1] = killers[0]; killers[0] = m; }
          break;
        }
      }
      if (!legal) return inCheck ? -MATE + ply : 0;
      return best;
    }
    S.negamax = negamax;
    return S;
  }

  // Cari langkah terbaik. Mengembalikan {uci, score, depth, nodes}.
  function search(c, levelOrOpts) {
    const L = typeof levelOrOpts === 'object' ? levelOrOpts : LEVELS[levelOrOpts] || LEVELS[3];
    const start = Date.now(), deadline = start + L.ms;
    const S = makeSearcher(c, deadline);
    const us = c.turn;
    const rootMoves = [];
    for (const m of c._gen()) {
      c._make(m);
      if (!c.attacked(c.kings[us], us ^ 1)) rootMoves.push(m);
      c._unmake();
    }
    if (!rootMoves.length) return null;
    let best = rootMoves[0], bestScore = -INF, scores = new Map(), reached = 0;
    for (let d = 1; d <= L.depth; d++) {
      order(rootMoves, best);
      let alpha = -INF, iterBest = null, iterScore = -INF;
      const iterScores = new Map();
      for (const m of rootMoves) {
        c._make(m);
        const sc = -S.negamax(d - 1, -INF, L.exact ? INF : -alpha, 1);
        c._unmake();
        if (S.stop) break;
        iterScores.set(m, sc);
        if (sc > iterScore) { iterScore = sc; iterBest = m; }
        if (sc > alpha) alpha = sc;
      }
      if (S.stop && d > 1) break;
      if (iterBest) { best = iterBest; bestScore = iterScore; scores = iterScores; reached = d; }
      if (Math.abs(bestScore) > MATE - 200) break;
      if (S.stop) break;
    }
    // Level rendah: tambahkan "ketidaksempurnaan" manusiawi.
    // Hanya aman bila skor tiap langkah akar dihitung penuh (exact).
    let pick = best;
    const noise = L.exact ? L.noise : 0;
    if (noise > 0 && Math.abs(bestScore) < MATE - 200) {
      let top = -INF;
      for (const [m, sc] of scores) {
        const v = sc + (Math.random() - 0.5) * 2 * noise;
        if (v > top) { top = v; pick = m; }
      }
      if (L.random && Math.random() < L.random) pick = rootMoves[Math.floor(Math.random() * rootMoves.length)];
    }
    const name = s => 'abcdefgh'[s & 7] + ((s >> 3) + 1);
    const pl = ['', '', 'n', 'b', 'r', 'q'];
    return {
      uci: name(pick.from) + name(pick.to) + (pick.promo ? pl[pick.promo] : ''),
      score: scores.get(pick) !== undefined ? scores.get(pick) : bestScore,
      depth: reached, nodes: S.nodes, ms: Date.now() - start,
    };
  }

  // Analisis seluruh partai: nilai tiap posisi (dari sudut pandang putih) + langkah terbaik.
  function analyze(Chess, startFen, ucis, msPerPos) {
    const c = new Chess(startFen);
    const out = [];
    const opts = { depth: 4, ms: msPerPos || 250, noise: 0 };
    for (let i = 0; i <= ucis.length; i++) {
      const o = c.outcome();
      let score, bestUci = null;
      if (o && o.reason === 'checkmate') score = -MATE;
      else if (o) score = 0;
      else {
        const r = search(c, opts);
        score = r ? r.score : 0;
        bestUci = r ? r.uci : null;
      }
      out.push({ white: c.turn ? -score : score, best: bestUci });
      if (i < ucis.length && !c.move(ucis[i])) break;
    }
    return out;
  }

  const API = { search, analyze, evaluate, LEVELS, MATE };
  root.CKAI = API;

  // --- Mode Web Worker ---
  if (typeof importScripts === 'function' && typeof window === 'undefined') {
    root.onmessage = e => {
      const d = e.data;
      let res = null;
      try {
        if (d.type === 'search') res = search(new root.CKChess(d.fen), d.level);
        else if (d.type === 'analyze') res = analyze(root.CKChess, d.startFen, d.moves, d.ms);
      } catch (err) { res = { error: String(err) }; }
      root.postMessage({ id: d.id, res });
    };
    return;
  }

  // --- Klien di halaman: coba Worker, jatuh ke eksekusi langsung bila gagal ---
  let worker = null, seq = 0;
  const pending = new Map();
  async function initWorker() {
    try {
      const [a, b] = await Promise.all([fetch('js/chess.js').then(r => r.text()), fetch('js/ai.js').then(r => r.text())]);
      const url = URL.createObjectURL(new Blob([a, '\n', b], { type: 'text/javascript' }));
      worker = new Worker(url);
      worker.onmessage = e => { const p = pending.get(e.data.id); if (p) { pending.delete(e.data.id); p(e.data.res); } };
      worker.onerror = () => { worker = null; };
    } catch (err) { worker = null; }
  }
  const ready = initWorker();
  function call(msg, fallback) {
    return ready.then(() => new Promise(resolve => {
      if (worker) {
        const id = ++seq;
        pending.set(id, resolve);
        worker.postMessage(Object.assign({ id }, msg));
      } else {
        setTimeout(() => resolve(fallback()), 30);
      }
    }));
  }
  API.request = {
    search: (fen, level) => call({ type: 'search', fen, level }, () => search(new root.CKChess(fen), level)),
    analyze: (startFen, moves, ms) => call({ type: 'analyze', startFen, moves, ms }, () => analyze(root.CKChess, startFen, moves, ms)),
  };
})(typeof self !== 'undefined' ? self : this);
