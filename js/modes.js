// Mode teka-teki skakmat dan tutorial pemula.
(function (CK) {
  'use strict';
  const G = () => CK.game;
  const OTHER = { w: 'b', b: 'w' };
  const M = CK.modes = { puzzle: null, lesson: null };

  // ---------- Pencari mat (sama dengan yang dipakai saat membuat soal) ----------
  function givesCheck(c, m) { c._make(m); const k = c.inCheck(); c._unmake(); return k; }
  function mateIn(c, n, checksOnly) {
    for (const m of c._legal()) {
      if ((checksOnly || n === 1) && !givesCheck(c, m)) continue;
      c._make(m);
      const replies = c._legal();
      let ok;
      if (!replies.length) ok = c.inCheck();
      else if (n === 1) ok = false;
      else {
        ok = true;
        for (const r of replies) { c._make(r); const w = mateIn(c, n - 1, checksOnly); c._unmake(); if (!w) { ok = false; break; } }
      }
      c._unmake();
      if (ok) return m;
    }
    return null;
  }
  const uciOf = m => CKChess.sqName(m.from) + CKChess.sqName(m.to) + (m.promo ? ['', '', 'n', 'b', 'r', 'q'][m.promo] : '');
  // Balasan bertahan terpanjang.
  function bestDefense(c, k, checksOnly) {
    const replies = c._legal();
    let pick = replies[0], longest = -1;
    for (const r of replies) {
      c._make(r);
      let need = 1;
      while (need < k && !mateIn(c, need, checksOnly)) need++;
      c._unmake();
      if (need > longest) { longest = need; pick = r; }
    }
    return pick ? uciOf(pick) : null;
  }

  // ---------- Bintang target (tutorial) ----------
  let stars = [];
  function clearStars() { stars.forEach(s => CK.world.scene.remove(s.obj)); stars = []; }
  function addStar(sq) {
    const g = new THREE.Group();
    const p = CK.sqToPos(sq);
    g.position.set(p.x, 0, p.z);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.42, 5), new THREE.MeshBasicMaterial({
      color: 0xffd27a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false,
    }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.01;
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: CK.tex.spark(), color: 0xffe2a0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    spr.scale.setScalar(0.7); spr.position.y = 0.6;
    g.add(ring, spr);
    CK.world.scene.add(g);
    stars.push({ sq, obj: g, ring, spr });
  }
  M.update = function (t) {
    stars.forEach((s, i) => { s.ring.rotation.z = t * 1.2 + i; s.spr.position.y = 0.6 + Math.sin(t * 2.5 + i) * 0.12; });
  };
  M.rebuildStars = function () { const sqs = stars.map(s => s.sq); clearStars(); sqs.forEach(addStar); };

  function resetTurnToWhite() {
    const parts = G().chess.fen().split(' ');
    parts[1] = 'w'; parts[3] = '-';
    const g = G();
    g.chess = new CKChess(parts.join(' '));
    g.refreshMarkers(g.chess);
  }

  function leave() {
    clearStars();
    M.puzzle = null;
    M.lesson = null;
  }
  M.leave = leave;

  // ---------- Teka-teki ----------
  M.startPuzzle = function (index) {
    leave();
    const list = CK.PUZZLES;
    const p = list[(index + list.length) % list.length];
    const idx = list.indexOf(p);
    const color = / b /.test(p.fen) ? 'b' : 'w';
    M.puzzle = { index: idx, p, color, ply: 0, remaining: p.n, solved: false, mistakes: 0, hintShown: false };
    G().start({
      mode: 'puzzle', fen: p.fen, color,
      names: { [color]: 'Anda', [OTHER[color]]: 'Lawan' }, onAfterMove: puzzleAfterMove,
    });
    CK.ui.toast(`${color === 'w' ? 'Putih' : 'Hitam'} jalan: skakmat dalam ${p.n} langkah.`);
  };

  async function puzzleAfterMove(d, out, source) {
    const S = M.puzzle, g = G();
    if (!S) return;
    if (source === 'puzzle-reply') { g.locked = false; return; }
    const expected = S.p.line[S.ply];
    if (out && out.reason === 'checkmate') return puzzleSolved();
    const checksOnly = S.remaining - 1 > 2;
    const stillForced = d.uci === expected || (S.remaining > 1 && mateIn(new CKChess(g.chess.fen()), S.remaining - 1, checksOnly));
    if (!stillForced || S.remaining <= 1) {
      S.mistakes++;
      CK.records.markPuzzle(S.p.id, false);
      CK.ui.toast('Belum tepat. Langkah itu tidak memaksa skakmat, coba lagi.');
      g.locked = true;
      await CK.fx.wait(0.9, true);
      g.chess.undo(); g.metas.pop();
      CK.syncPieces(CK.world, g.chess);
      g.refreshMarkers(g.chess);
      g.locked = false;
      CK.ui.render();
      return;
    }
    S.remaining--;
    S.ply++;
    // Balasan lawan: ikuti garis solusi bila pemain mengikutinya, kalau tidak hitung pertahanan terbaik.
    let reply = d.uci === expected ? S.p.line[S.ply] : null;
    const c = new CKChess(g.chess.fen());
    if (!reply || !c.move(reply)) reply = bestDefense(new CKChess(g.chess.fen()), S.remaining, S.remaining > 2);
    if (d.uci !== expected) S.p = Object.assign({}, S.p, { line: [] });
    S.ply++;
    g.locked = true;
    CK.ui.toast('Tepat! Lawan membalas…');
    await CK.fx.wait(0.6, true);
    if (reply) await g.commit(reply, 'puzzle-reply');
    g.locked = false;
    CK.ui.render();
  }

  async function puzzleSolved() {
    const S = M.puzzle, g = G();
    S.solved = true;
    g.locked = true;
    CK.records.markPuzzle(S.p.id, true);
    CK.sfx.gameEnd();
    CK.ui.toast(S.mistakes ? 'Teka-teki selesai.' : 'Sempurna! Teka-teki selesai tanpa salah.');
    CK.ui.render();
    const king = g.kingSquare(g.chess, g.chess.turnColor());
    await CK.toppleKing(king, g.settings.style === 'barbar' ? 'barbar' : 'anime');
  }

  M.puzzleHint = function () {
    const S = M.puzzle;
    if (!S || S.solved) return;
    const c = new CKChess(G().chess.fen());
    let mv = S.p.line[S.ply];
    if (!mv) { const m = mateIn(c, S.remaining, S.remaining > 2); mv = m ? uciOf(m) : null; }
    if (!mv) return;
    S.hintShown = true;
    CK.markers.setHint(mv.slice(0, 2), mv.slice(0, 2));
    CK.ui.toast('Petunjuk: gerakkan bidak yang ditandai hijau.');
  };

  M.puzzleSolution = async function () {
    const S = M.puzzle, g = G();
    if (!S || S.solved || g.busy) return;
    S.mistakes++;
    g.locked = true;
    let k = S.remaining;
    while (k >= 1 && !g.over) {
      const m = mateIn(new CKChess(g.chess.fen()), k, k > 2);
      if (!m) break;
      await g.commit(uciOf(m), 'puzzle-reply');
      if (g.chess.isCheckmate()) break;
      const r = bestDefense(new CKChess(g.chess.fen()), k - 1, k - 1 > 2);
      if (!r) break;
      await CK.fx.wait(0.4, true);
      await g.commit(r, 'puzzle-reply');
      k--;
    }
    S.solved = true;
    g.locked = true;
    CK.ui.toast('Itulah solusinya. Coba teka-teki berikutnya.');
    CK.ui.render();
  };

  // ---------- Tutorial ----------
  const KINGS = '7k/8/8/8/8/8/8/';
  CK.LESSONS = [
    { id: 'pawn', title: 'Pion', tasks: [
      { type: 'reach', fen: '7k/8/8/8/8/8/4P3/6K1 w - - 0 1', squares: ['e4'], text: 'Pion maju lurus. Dari baris awal, pion boleh maju 1 atau 2 petak. Bawa pion ke bintang di e4.' },
      { type: 'move', fen: '7k/8/8/3p4/4P3/8/8/6K1 w - - 0 1', accept: ['e4d5'], text: 'Pion memakan secara diagonal, satu petak ke depan. Makan pion hitam di d5.' },
    ] },
    { id: 'rook', title: 'Benteng', tasks: [
      { type: 'reach', fen: KINGS + 'R5K1 w - - 0 1', squares: ['a6', 'd6', 'd2'], text: 'Benteng bergerak lurus, mendatar atau tegak, sejauh apa pun selama jalannya kosong. Kumpulkan semua bintang.' },
    ] },
    { id: 'bishop', title: 'Gajah', tasks: [
      { type: 'reach', fen: KINGS + '2B3K1 w - - 0 1', squares: ['f4', 'd6', 'b4'], text: 'Gajah bergerak diagonal dan selalu tetap di warna petak yang sama. Kumpulkan semua bintang.' },
    ] },
    { id: 'queen', title: 'Menteri', tasks: [
      { type: 'reach', fen: KINGS + '3Q2K1 w - - 0 1', squares: ['d5', 'a5', 'e1'], text: 'Menteri menggabungkan benteng dan gajah: lurus atau diagonal, sejauh apa pun. Kumpulkan semua bintang.' },
    ] },
    { id: 'knight', title: 'Kuda', tasks: [
      { type: 'reach', fen: '7k/8/8/8/8/8/2P5/1N4K1 w - - 0 1', squares: ['c3', 'e4', 'f6'], text: 'Kuda melompat membentuk huruf L (2 petak lalu 1 petak menyamping) dan boleh melompati bidak lain. Kumpulkan semua bintang.' },
    ] },
    { id: 'king', title: 'Raja', tasks: [
      { type: 'reach', fen: '7k/8/8/8/8/8/8/4K3 w - - 0 1', squares: ['e2', 'f3'], text: 'Raja bergerak 1 petak ke segala arah, dan tidak boleh melangkah ke petak yang diserang lawan. Kumpulkan semua bintang.' },
    ] },
    { id: 'castle', title: 'Rokade', tasks: [
      { type: 'move', fen: '4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1', accept: ['e1g1', 'e1c1'], text: 'Rokade: raja melangkah 2 petak ke arah benteng, lalu benteng melompat ke sisi lain raja. Syaratnya raja dan benteng belum pernah bergerak, jalannya kosong, dan raja tidak sedang diskak atau melewati petak yang diserang. Klik raja lalu petak g1 atau c1.' },
    ] },
    { id: 'ep', title: 'En passant', tasks: [
      { type: 'move', fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', accept: ['e5d6'], text: 'Pion hitam baru saja maju 2 petak dari d7 ke d5, tepat di samping pionmu. Kamu boleh memakannya "sambil lewat" (en passant) dengan melangkah ke d6, tetapi hanya pada giliran ini.' },
    ] },
    { id: 'promo', title: 'Promosi', tasks: [
      { type: 'move', fen: '4k3/P7/8/8/8/8/8/4K3 w - - 0 1', accept: ['a7a8'], text: 'Pion yang mencapai baris terakhir wajib berubah menjadi menteri, benteng, gajah, atau kuda. Majukan pion ke a8 dan pilih bidaknya.' },
    ] },
    { id: 'mate', title: 'Skak & skakmat', tasks: [
      { type: 'mate', fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', text: 'Skak berarti raja diserang. Skakmat berarti raja diskak dan tidak punya cara lolos: itulah tujuan permainan. Berikan skakmat dalam 1 langkah.' },
      { type: 'info', fen: '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', text: 'Hati-hati dengan PAT: di posisi ini hitam jalan, rajanya tidak diskak tetapi tidak punya langkah legal. Hasilnya remis, bukan menang. Remis juga terjadi bila posisi terulang 3 kali, 50 langkah tanpa makan/gerak pion, atau materi tidak cukup untuk skakmat.' },
    ] },
  ];

  M.startLesson = function (index, taskIdx) {
    leave();
    const lesson = CK.LESSONS[index];
    if (!lesson) return;
    M.lesson = { index, lesson, task: taskIdx || 0, remaining: [] };
    loadTask();
  };

  function loadTask() {
    const L = M.lesson, t = L.lesson.tasks[L.task];
    clearStars();
    G().start({ mode: 'tutorial', fen: t.fen, names: { w: 'Anda', b: 'Lawan' }, onAfterMove: tutorialAfterMove });
    if (t.type === 'info') G().locked = true;
    L.remaining = (t.squares || []).slice();
    L.remaining.forEach(addStar);
    CK.ui.render();
  }

  async function tutorialAfterMove(d, out) {
    const L = M.lesson, g = G();
    if (!L) return;
    const t = L.lesson.tasks[L.task];
    if (t.type === 'reach') {
      const i = L.remaining.indexOf(d.to);
      if (i >= 0) {
        L.remaining.splice(i, 1);
        const s = stars.find(x => x.sq === d.to);
        if (s) { CK.world.scene.remove(s.obj); stars.splice(stars.indexOf(s), 1); }
        CK.sfx.shing();
      }
      if (!L.remaining.length) return taskDone();
      resetTurnToWhite();
      return;
    }
    let ok = false;
    if (t.type === 'move') ok = t.accept.some(a => d.uci.indexOf(a) === 0);
    if (t.type === 'mate') ok = !!(out && out.reason === 'checkmate');
    if (ok) return taskDone(out);
    CK.ui.toast(t.type === 'mate' ? 'Itu belum skakmat. Coba lagi.' : 'Belum tepat. Coba lagi.');
    g.locked = true;
    await CK.fx.wait(0.8, true);
    loadTask();
  }

  async function taskDone(out) {
    const L = M.lesson, g = G();
    g.locked = true;
    CK.sfx.notify();
    if (out && out.reason === 'checkmate') CK.toppleKing(g.kingSquare(g.chess, g.chess.turnColor()), 'anime');
    const last = L.task >= L.lesson.tasks.length - 1;
    CK.ui.toast(last ? `Pelajaran "${L.lesson.title}" selesai!` : 'Bagus! Lanjut ke tugas berikutnya.');
    await CK.fx.wait(1.4, true);
    if (!M.lesson || M.lesson !== L) return;
    if (!last) { L.task++; loadTask(); return; }
    CK.records.markLesson(L.lesson.id);
    L.done = true;
    CK.ui.render();
  }

  M.lessonNext = function () {
    const L = M.lesson;
    if (!L) return;
    const t = L.lesson.tasks[L.task];
    if (t.type === 'info' && L.task < L.lesson.tasks.length - 1) { L.task++; loadTask(); return; }
    if (t.type === 'info' || L.done) {
      CK.records.markLesson(L.lesson.id);
      if (L.index + 1 < CK.LESSONS.length) M.startLesson(L.index + 1);
      else { CK.ui.toast('Semua pelajaran selesai. Saatnya bermain!'); CK.ui.openMenu(); }
    }
  };
})(window.CK);
