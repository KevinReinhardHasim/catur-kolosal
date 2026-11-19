// Riwayat partai, statistik, rating Elo vs bot, dan progres teka-teki/tutorial.
// Semua disimpan di localStorage browser pemain (tidak dikirim ke mana pun).
(function (CK) {
  'use strict';
  const KEY_H = 'ck.history', KEY_R = 'ck.rating', KEY_P = 'ck.progress';
  // Perkiraan kekuatan tiap level bot (bukan rating resmi FIDE).
  const BOT_ELO = { 1: 600, 2: 900, 3: 1200, 4: 1500, 5: 1800 };
  const R = CK.records = { BOT_ELO, MAX: 60 };

  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null || v === undefined ? d : v; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

  R.list = () => read(KEY_H, []);
  R.get = id => R.list().find(r => r.id === id) || null;
  R.save = function (rec) {
    const l = R.list();
    l.unshift(rec);
    if (l.length > R.MAX) l.length = R.MAX;
    return write(KEY_H, l);
  };
  R.remove = id => write(KEY_H, R.list().filter(r => r.id !== id));
  R.clear = () => write(KEY_H, []);

  R.rating = () => read(KEY_R, { elo: 1000, games: 0, peak: 1000 });
  R.expected = (me, opp) => 1 / (1 + Math.pow(10, (opp - me) / 400));
  // score: 1 menang, 0.5 remis, 0 kalah.
  R.applyBotResult = function (level, score) {
    const r = R.rating();
    const opp = BOT_ELO[level] || 1200;
    const k = r.games < 10 ? 48 : 32;
    const before = r.elo;
    const after = Math.max(100, Math.round(before + k * (score - R.expected(before, opp))));
    r.elo = after; r.games++; r.peak = Math.max(r.peak, after);
    write(KEY_R, r);
    return { before, after, delta: after - before };
  };
  R.suggestLevel = function (elo) {
    let best = 3, gap = Infinity;
    Object.keys(BOT_ELO).forEach(k => { const g = Math.abs(BOT_ELO[k] - elo); if (g < gap) { gap = g; best = +k; } });
    return best;
  };
  R.resetRating = () => write(KEY_R, { elo: 1000, games: 0, peak: 1000 });

  // Skor dari sudut pandang pemain untuk satu catatan (null untuk mode lokal).
  R.scoreOf = function (rec) {
    if (!rec.playerColor) return null;
    if (rec.result === '1/2-1/2') return 0.5;
    const whiteWon = rec.result === '1-0';
    return (rec.playerColor === 'w') === whiteWon ? 1 : 0;
  };

  R.stats = function () {
    const s = { total: 0, local: 0, bot: {}, online: { w: 0, d: 0, l: 0 } };
    Object.keys(BOT_ELO).forEach(k => { s.bot[k] = { w: 0, d: 0, l: 0 }; });
    R.list().forEach(rec => {
      s.total++;
      if (rec.mode === 'local') { s.local++; return; }
      const sc = R.scoreOf(rec);
      const bucket = rec.mode === 'bot' ? s.bot[rec.level] : s.online;
      if (!bucket || sc === null) return;
      if (sc === 1) bucket.w++; else if (sc === 0.5) bucket.d++; else bucket.l++;
    });
    return s;
  };

  // Progres teka-teki & tutorial.
  R.progress = () => read(KEY_P, { puzzles: {}, lessons: {} });
  R.markPuzzle = function (id, ok) {
    const p = R.progress();
    p.puzzles[id] = ok ? 'solved' : (p.puzzles[id] === 'solved' ? 'solved' : 'tried');
    write(KEY_P, p);
  };
  R.markLesson = function (id) { const p = R.progress(); p.lessons[id] = true; write(KEY_P, p); };
})(window.CK);
