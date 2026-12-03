// Antarmuka tambahan: teka-teki, tutorial, riwayat & statistik, rating, panel tugas,
// replay sorotan, musik latar, dan bidak hidup.
(function (CK) {
  'use strict';
  const $ = id => document.getElementById(id);
  const UI = CK.ui;
  const G = () => CK.game;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const btn = (id, text, onclick, disabled) => { const b = el('button', '', text); b.id = id; b.onclick = onclick; b.disabled = !!disabled; return b; };
  const MODE_NAME = { local: 'Lokal', bot: 'Lawan bot', online: 'Online' };
  const REASON_SHORT = { checkmate: 'skakmat', stalemate: 'pat', insufficient: 'materi kurang', threefold: 'pengulangan', fifty: '50 langkah', resign: 'menyerah', timeout: 'waktu habis', 'timeout-draw': 'waktu habis', agreement: 'sepakat remis' };

  // ---------- Panel menu ----------
  function renderRating() {
    const box = $('ratingInfo');
    const r = CK.records.rating(), sug = CK.records.suggestLevel(r.elo);
    box.textContent = '';
    const p = el('div', '', `Rating Anda: ${r.elo} (perkiraan, dari ${r.games} partai, puncak ${r.peak}). Level yang paling pas: ${CKAI.LEVELS[sug].name} (≈${CK.records.BOT_ELO[sug]}). `);
    const s = el('small', '', 'Partai yang memakai Saran atau Undo tidak mengubah rating.');
    box.appendChild(p); box.appendChild(s);
    const use = btn('useSuggested', 'Pakai level ini', () => { const b = $('lvl' + sug); if (b) b.click(); });
    use.style.marginTop = '6px';
    box.appendChild(el('div')).appendChild(use);
  }

  function renderPuzzles() {
    const list = $('puzzleList');
    list.textContent = '';
    const prog = CK.records.progress().puzzles;
    const solved = CK.PUZZLES.filter(p => prog[p.id] === 'solved').length;
    list.appendChild(el('p', '', `Selesai ${solved} dari ${CK.PUZZLES.length} teka-teki.`));
    [1, 2, 3].forEach(n => {
      list.appendChild(el('h3', '', `Skakmat dalam ${n}`));
      const grid = el('div', 'tile-grid');
      CK.PUZZLES.forEach((p, i) => {
        if (p.n !== n) return;
        const st = prog[p.id];
        const b = btn('pz-' + p.id, '', () => { UI.closeMenu(); CK.sfx.unlock(); CK.modes.startPuzzle(i); });
        b.appendChild(el('span', '', `#${p.id.split('-')[1]} · ${/ b /.test(p.fen) ? 'Hitam' : 'Putih'} jalan`));
        b.appendChild(el('small', '', st === 'solved' ? 'Selesai' : st === 'tried' ? 'Pernah dicoba' : p.title));
        if (st === 'solved') b.classList.add('done');
        grid.appendChild(b);
      });
      list.appendChild(grid);
    });
  }

  function renderLessons() {
    const list = $('lessonList');
    list.textContent = '';
    const done = CK.records.progress().lessons;
    CK.LESSONS.forEach((l, i) => {
      const b = btn('ls-' + l.id, '', () => { UI.closeMenu(); CK.sfx.unlock(); CK.modes.startLesson(i); });
      b.appendChild(el('span', '', `${i + 1}. ${l.title}`));
      b.appendChild(el('small', '', done[l.id] ? 'Selesai' : `${l.tasks.length} tugas`));
      if (done[l.id]) b.classList.add('done');
      list.appendChild(b);
    });
  }

  function resultFor(rec) {
    const sc = CK.records.scoreOf(rec);
    if (sc === null) return { cls: rec.result === '1/2-1/2' ? 'res-d' : '', text: rec.result.replace('1/2', '½') };
    return sc === 1 ? { cls: 'res-w', text: 'Menang' } : sc === 0.5 ? { cls: 'res-d', text: 'Remis' } : { cls: 'res-l', text: 'Kalah' };
  }

  function renderHistory() {
    const st = CK.records.stats(), r = CK.records.rating();
    const box = $('statsBox');
    box.textContent = '';
    box.appendChild(el('div', '', `${st.total} partai tersimpan · ${st.local} partai lokal · Rating vs bot ${r.elo}`));
    const tbl = el('table');
    const head = el('tr');
    ['', 'Menang', 'Remis', 'Kalah'].forEach(h => head.appendChild(el('th', '', h)));
    tbl.appendChild(head);
    const row = (label, o) => { const tr = el('tr'); [label, o.w, o.d, o.l].forEach(v => tr.appendChild(el('td', '', String(v)))); tbl.appendChild(tr); };
    Object.keys(st.bot).forEach(k => row('Bot ' + CKAI.LEVELS[k].name, st.bot[k]));
    if (st.online.w + st.online.d + st.online.l > 0) row('Online', st.online);
    box.appendChild(tbl);

    const list = $('historyList');
    list.textContent = '';
    const recs = CK.records.list();
    if (!recs.length) list.appendChild(el('p', '', 'Belum ada partai. Partai yang selesai otomatis tersimpan di sini (hanya di browser ini).'));
    recs.forEach(rec => {
      const item = el('div', 'hist-item');
      const meta = el('div', 'meta');
      meta.appendChild(el('b', '', `${rec.names.w} vs ${rec.names.b}`));
      const res = resultFor(rec);
      const line = el('span');
      const d = new Date(rec.date);
      line.appendChild(document.createTextNode(`${d.toLocaleDateString('id-ID')} ${d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} · ${MODE_NAME[rec.mode] || rec.mode}${rec.level ? ' ' + CKAI.LEVELS[rec.level].name : ''} · `));
      line.appendChild(el('span', res.cls, res.text));
      line.appendChild(document.createTextNode(` (${REASON_SHORT[rec.reason] || rec.reason}) · ${Math.ceil(rec.moves.length / 2)} langkah` + (rec.elo ? ` · Elo ${rec.elo.delta >= 0 ? '+' : ''}${rec.elo.delta}` : '')));
      meta.appendChild(line);
      const btns = el('div', 'btns');
      btns.appendChild(btn('hv-' + rec.id, 'Tonton', () => { UI.closeMenu(); CK.replay.review(rec); }));
      btns.appendChild(btn('hh-' + rec.id, 'Sorotan', () => { UI.closeMenu(); CK.replay.review(rec); setTimeout(() => CK.replay.highlights(), 300); }));
      btns.appendChild(btn('hd-' + rec.id, 'Hapus', () => { CK.records.remove(rec.id); renderHistory(); }));
      item.appendChild(meta); item.appendChild(btns);
      list.appendChild(item);
    });
  }

  UI.onTab = function (t) {
    if (t === 'bot') renderRating();
    if (t === 'puzzle') renderPuzzles();
    if (t === 'lesson') renderLessons();
    if (t === 'history') renderHistory();
  };

  // ---------- Panel tugas (teka-teki / tutorial / tonton ulang) ----------
  let taskKey = '';
  function renderTask() {
    const g = G(), box = $('taskBox');
    const show = ['puzzle', 'tutorial', 'review'].indexOf(g.mode) >= 0;
    box.hidden = !show;
    if (!show) { taskKey = ''; return; }
    const P = CK.modes.puzzle, L = CK.modes.lesson, R = CK.replay;
    let title = '', text = '', actions = [];
    if (g.mode === 'puzzle' && P) {
      const side = P.color === 'w' ? 'Putih' : 'Hitam';
      title = `Teka-teki ${P.index + 1}/${CK.PUZZLES.length} · Mat dalam ${P.p.n}`;
      text = P.solved ? 'Teka-teki selesai! Lanjut ke soal berikutnya.' : `${side} (Anda) jalan. Temukan skakmat dalam ${P.remaining} langkah lagi.` + (P.mistakes ? ` Salah: ${P.mistakes}.` : '');
      actions = [
        ['tkHint', 'Petunjuk', () => CK.modes.puzzleHint(), P.solved],
        ['tkSolve', 'Solusi', () => CK.modes.puzzleSolution(), P.solved || g.busy],
        ['tkRetry', 'Ulangi', () => CK.modes.startPuzzle(P.index), g.busy],
        ['tkPrev', 'Sebelumnya', () => CK.modes.startPuzzle(P.index - 1), g.busy],
        ['tkNext', 'Berikutnya', () => CK.modes.startPuzzle(P.index + 1), g.busy],
        ['tkList', 'Daftar soal', () => { UI.openMenu(); $('tabPuzzle').click(); }],
      ];
    } else if (g.mode === 'tutorial' && L) {
      const t = L.lesson.tasks[L.task];
      title = `Pelajaran ${L.index + 1}/${CK.LESSONS.length}: ${L.lesson.title}` + (L.lesson.tasks.length > 1 ? ` · tugas ${L.task + 1}/${L.lesson.tasks.length}` : '');
      text = L.done ? `Pelajaran "${L.lesson.title}" selesai.` : t.text + (t.type === 'reach' ? ` Bintang tersisa: ${L.remaining.length}.` : '');
      const canNext = L.done || t.type === 'info';
      actions = [
        ['tkRetry', 'Ulangi', () => CK.modes.startLesson(L.index, L.done ? 0 : L.task), g.busy],
        ['tkNext', L.index + 1 < CK.LESSONS.length ? 'Lanjut' : 'Selesai', () => CK.modes.lessonNext(), !canNext],
        ['tkList', 'Daftar pelajaran', () => { UI.openMenu(); $('tabLesson').click(); }],
      ];
    } else if (g.mode === 'review') {
      const rec = g.reviewRec || {};
      title = 'Tonton ulang';
      text = `${g.names.w} vs ${g.names.b} · hasil ${String(rec.result || '').replace('1/2', '½')}. Pakai ⏮ ◀ ▶ ⏭ atau putar otomatis.`;
      actions = [
        ['tkPlay', R.playing ? 'Jeda' : 'Putar otomatis', () => CK.replay.togglePlay(), R.highlighting],
        ['tkHigh', 'Sorotan', () => CK.replay.highlights(), g.busy || R.playing],
        ['tkMenu', 'Riwayat', () => { CK.replay.stop(); UI.openMenu(); $('tabHistory').click(); }],
      ];
    }
    const key = [title, text, actions.map(a => a[0] + a[1] + !!a[3]).join()].join('|');
    if (key === taskKey) return;
    taskKey = key;
    $('taskTitle').textContent = title;
    $('taskText').textContent = text;
    const acts = $('taskActions');
    acts.textContent = '';
    actions.forEach(([id, label, fn, dis]) => acts.appendChild(btn(id, label, fn, dis)));
  }

  const baseRender = UI.render;
  UI.render = function () {
    baseRender();
    const g = G();
    if (g.mode === 'puzzle') $('modeLabel').textContent = 'Teka-teki skakmat';
    if (g.mode === 'tutorial') $('modeLabel').textContent = 'Tutorial pemula';
    if (g.mode === 'review') { $('modeLabel').textContent = 'Tonton ulang'; if (g.viewPly === null) $('status').textContent = 'Posisi akhir partai.'; }
    const last = g.metas[g.metas.length - 1];
    $('lastMove').textContent = last
      ? `Langkah ${Math.ceil(g.metas.length / 2)}${last.color === 'w' ? '.' : '...'} ${UI.figurine(last.san, last.color)}`
      : 'Belum ada langkah';
    renderTask();
  };

  const baseGameOver = UI.showGameOver;
  UI.showGameOver = function (out) {
    baseGameOver(out);
    const g = G(), e = g.eloChange, p = $('goElo');
    p.hidden = g.mode !== 'bot';
    if (g.mode === 'bot') p.textContent = e ? `Rating Anda: ${e.before} → ${e.after} (${e.delta >= 0 ? '+' : ''}${e.delta}). Partai tersimpan di Riwayat.` : 'Partai ini memakai Saran atau Undo, jadi rating tidak berubah. Partai tersimpan di Riwayat.';
  };

  UI.initExtras = function () {
    // Daftar langkah ringkas: tertutup secara default, bisa dibuka.
    const setMoves = open => {
      $('movesWrap').hidden = !open;
      $('toggleMoves').setAttribute('aria-expanded', String(open));
      $('toggleMoves').textContent = open ? 'Tutup ▴' : 'Daftar ▾';
      try { localStorage.setItem('ck.movesOpen', open ? '1' : '0'); } catch (e) { /* abaikan */ }
    };
    let open = false;
    try { open = localStorage.getItem('ck.movesOpen') === '1'; } catch (e) { /* abaikan */ }
    setMoves(open);
    $('toggleMoves').onclick = () => setMoves($('movesWrap').hidden);
    $('goHighlight').onclick = () => { UI.hideGameOver(); CK.replay.highlights(); };
    $('clearHistory').onclick = async () => {
      if (await UI.confirm('Hapus semua riwayat partai di browser ini?', 'Hapus semua', 'Batal')) { CK.records.clear(); renderHistory(); }
    };
    $('btnSettings').addEventListener('click', () => { $('optMusic').checked = G().settings.music; $('optLife').checked = G().settings.life; });
    $('optMusic').onchange = e => {
      G().settings.music = e.target.checked; G().saveSettings();
      if (e.target.checked) CK.music.start(); else CK.music.stop();
    };
    $('optLife').onchange = e => {
      G().settings.life = e.target.checked; G().saveSettings();
      if (!e.target.checked && G().mode) G().view(G().viewPly);
    };
    // Musik baru boleh mulai setelah interaksi pertama pengguna.
    document.addEventListener('pointerdown', () => { if (G().settings.music) CK.music.start(); }, { once: true });
  };
})(window.CK);
