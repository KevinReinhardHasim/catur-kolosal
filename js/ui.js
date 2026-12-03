// Antarmuka: menu, panel pemain + jam, daftar langkah, aksi, dialog, analisis, chat.
(function (CK) {
  'use strict';
  const $ = id => document.getElementById(id);
  const OTHER = { w: 'b', b: 'w' };
  const FIG = {
    w: { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', p: '♙', n: '♘', b: '♗', r: '♖', q: '♕', k: '♔' },
    b: { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' },
  };
  const TCS = [['0+0', 'Tanpa jam'], ['1+0', '1 menit · Bullet'], ['3+2', '3 + 2 · Blitz'], ['5+0', '5 menit · Blitz'],
    ['10+0', '10 menit · Rapid'], ['15+10', '15 + 10 · Rapid'], ['30+0', '30 menit · Klasik']];
  const REASONS = {
    checkmate: 'Skakmat.', stalemate: 'Pat: pihak yang jalan tidak punya langkah legal.',
    insufficient: 'Materi tidak cukup untuk skakmat.', threefold: 'Posisi yang sama terulang tiga kali.',
    fifty: 'Aturan 50 langkah tanpa makan bidak atau gerak pion.', resign: 'Lawan menyerah.',
    timeout: 'Waktu habis.', 'timeout-draw': 'Waktu habis, tetapi lawan tidak punya materi untuk skakmat.',
    agreement: 'Remis disepakati kedua pemain.',
  };
  const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  const START_COUNT = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const G = () => CK.game;
  let menuTab = 'local', botColor = 'w', botLevel = 3, lastConfig = null, listKey = '', chatKey = -1, lastClockText = {};

  const UI = CK.ui = {};

  UI.figurine = function (san, color) {
    const c = san[0];
    return FIG[color][c] && c !== c.toLowerCase() ? FIG[color][c] + san.slice(1) : san;
  };
  const parseTc = v => { const [b, i] = v.split('+').map(Number); return { base: b * 60, inc: i }; };
  const fmtClock = ms => {
    if (ms < 10000) return (ms / 1000).toFixed(1);
    const s = Math.ceil(ms / 1000);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };

  let toastTimer = null;
  UI.toast = function (msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
  };

  UI.confirm = function (text, yes, no) {
    return new Promise(resolve => {
      $('cfText').textContent = text;
      $('cfYes').textContent = yes || 'Ya';
      $('cfNo').textContent = no || 'Batal';
      $('confirm').hidden = false;
      const done = v => { $('confirm').hidden = true; $('cfYes').onclick = $('cfNo').onclick = null; resolve(v); };
      $('cfYes').onclick = () => done(true);
      $('cfNo').onclick = () => done(false);
    });
  };

  UI.askPromotion = function (color) {
    return new Promise(resolve => {
      const row = $('promoRow');
      row.textContent = '';
      [['q', 'Menteri'], ['r', 'Benteng'], ['b', 'Gajah'], ['n', 'Kuda']].forEach(([l, name]) => {
        const b = document.createElement('button');
        b.id = 'promo-' + l;
        b.textContent = FIG[color][l];
        const s = document.createElement('small'); s.textContent = name; b.appendChild(s);
        b.onclick = () => { $('promo').hidden = true; resolve(l); };
        row.appendChild(b);
      });
      $('promoCancel').onclick = () => { $('promo').hidden = true; resolve(null); };
      $('promo').hidden = false;
      row.firstChild.focus();
    });
  };

  UI.showGameOver = function (out) {
    const g = G();
    $('goTitle').textContent = out.result === '1/2-1/2' ? 'Remis' : `${g.names[out.winner]} menang`;
    let reason = REASONS[out.reason] || '';
    if (out.reason === 'resign') reason = `${g.names[OTHER[out.winner]]} menyerah.`;
    if (out.reason === 'timeout') reason = `Waktu ${g.names[OTHER[out.winner]]} habis.`;
    $('goReason').textContent = `${reason} Hasil: ${out.result.replace('1/2', '½')}.`;
    $('goAgain').hidden = g.mode === 'online' && CK.online.role === 'spec';
    $('gameover').hidden = false;
  };
  UI.hideGameOver = () => { $('gameover').hidden = true; };

  function material(chess) {
    const count = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
    for (let i = 0; i < 64; i++) {
      const p = chess.get(CKChess.sqName(i));
      if (p && p.type !== 'k') count[p.color][p.type]++;
    }
    return count;
  }

  function renderCard(el, color, count, turnActive) {
    const g = G();
    el.querySelector('.chip').className = 'chip ' + color;
    let name = g.names[color] || (color === 'w' ? 'Putih' : 'Hitam');
    if (g.mode === 'bot' && g.botThinking && color !== g.playerColor) name += ' · berpikir…';
    el.querySelector('.name').textContent = name;
    // Bidak lawan yang sudah dimakan oleh warna ini + selisih material.
    const opp = OTHER[color];
    let caps = '';
    ['q', 'r', 'b', 'n', 'p'].forEach(t => { caps += FIG[opp][t].repeat(Math.max(0, START_COUNT[t] - count[opp][t])); });
    const mat = c => Object.keys(VALUE).reduce((s, t) => s + VALUE[t] * count[c][t], 0);
    const diff = mat(color) - mat(opp);
    const capsEl = el.querySelector('.caps');
    capsEl.textContent = caps;
    if (diff > 0) { const b = document.createElement('b'); b.textContent = '+' + diff; capsEl.appendChild(b); }
    const clock = el.querySelector('.clock');
    clock.classList.toggle('off', !g.tc.base);
    el.dataset.color = color;
    el.classList.toggle('active', turnActive);
    el.classList.toggle('low', !!g.tc.base && turnActive && g.clocks[color] < 20000);
  }

  UI.tickClocks = function () {
    const g = G();
    if (!g.mode || !g.tc.base) return;
    ['cardTop', 'cardBottom'].forEach(id => {
      const el = $(id), c = el.dataset.color;
      if (!c) return;
      const txt = fmtClock(g.clocks[c]);
      if (lastClockText[id] !== txt) { el.querySelector('.clock').textContent = txt; lastClockText[id] = txt; }
      const active = !g.over && g.chess.turnColor() === c;
      el.classList.toggle('low', active && g.clocks[c] < 20000);
    });
  };

  function statusText() {
    const g = G(), O = CK.online;
    const turn = g.chess.turnColor(), who = g.names[turn];
    if (g.viewPly !== null) return [`Melihat posisi setelah langkah ke-${g.viewPly}. Tekan ⏭ untuk kembali.`, false];
    if (g.over) return [$('goTitle').textContent || 'Permainan selesai', false];
    if (g.mode === 'online' && !O.canPlay()) {
      const base = O.role === 'spec' ? 'Menonton' : (O.connected ? O.status : 'Menghubungkan ke room…');
      return [`${base} · Kode room ${O.code}`, false];
    }
    if (g.botThinking) return ['Bot sedang berpikir…', false];
    const check = g.chess.inCheck();
    let s = (check ? 'Skak! ' : '') + `Giliran ${who}`;
    if (g.mode === 'online' && O.role === 'spec') s += ' · Menonton';
    return [s, check];
  }

  function renderMoves() {
    const g = G();
    const key = g.metas.length + '|' + (g.analysis ? 'a' : '') + '|' + g.viewPly;
    if (key === listKey) return;
    listKey = key;
    const list = $('moveList');
    list.textContent = '';
    const startBlack = / b /.test(g.startFen);
    const current = g.viewPly === null ? g.metas.length : g.viewPly;
    let li = null;
    g.metas.forEach((m, i) => {
      const black = m.color === 'b';
      if (!black || i === 0) {
        li = document.createElement('li');
        li.style.display = 'contents';
        const num = document.createElement('span');
        num.className = 'num';
        num.textContent = (Math.floor((i + (startBlack ? 1 : 0)) / 2) + 1) + '.';
        li.appendChild(num);
        if (black) li.appendChild(document.createElement('span'));
        list.appendChild(li);
      }
      const b = document.createElement('button');
      b.id = 'mv-' + i;
      const fig = UI.figurine(m.san, m.color);
      if (fig !== m.san) {
        const f = document.createElement('span'); f.className = 'f'; f.textContent = fig[0];
        b.appendChild(f); b.appendChild(document.createTextNode(fig.slice(1)));
      } else b.textContent = m.san;
      const a = g.analysis && g.analysis[i];
      if (a && a.tag) {
        const t = document.createElement('span');
        t.className = 'tag ' + (a.tag === '??' ? 't1' : a.tag === '?' ? 't2' : 't3');
        t.textContent = a.tag;
        b.appendChild(t);
      }
      if (i + 1 === current) b.classList.add('on');
      b.onclick = () => g.view(i + 1);
      li.appendChild(b);
    });
    if (g.viewPly === null) list.scrollTop = list.scrollHeight;
  }

  function renderAnalysis() {
    const g = G(), box = $('analysisBox');
    if (!g.analysis) { box.hidden = true; return; }
    box.hidden = false;
    box.textContent = '';
    const counts = { w: { '??': 0, '?': 0, '?!': 0 }, b: { '??': 0, '?': 0, '?!': 0 } };
    g.analysis.forEach((a, i) => { if (a.tag) counts[g.metas[i].color][a.tag]++; });
    ['w', 'b'].forEach(c => {
      const p = document.createElement('div');
      const s = document.createElement('strong'); s.textContent = g.names[c] + ': ';
      p.appendChild(s);
      p.appendChild(document.createTextNode(`${counts[c]['??']} blunder, ${counts[c]['?']} kesalahan, ${counts[c]['?!']} kurang tepat`));
      box.appendChild(p);
    });
    g.analysis.map((a, i) => ({ a, i })).filter(x => x.a.tag).sort((x, y) => y.a.loss - x.a.loss).slice(0, 6).forEach(({ a, i }) => {
      const m = g.metas[i];
      const d = document.createElement('div');
      const n = Math.floor(i / 2) + 1;
      d.textContent = `${n}${m.color === 'w' ? '.' : '...'} ${UI.figurine(m.san, m.color)}${a.tag}` + (a.bestSan ? ` · lebih baik ${UI.figurine(a.bestSan, m.color)}` : '');
      box.appendChild(d);
    });
    if (!g.analysis.some(a => a.tag)) box.appendChild(document.createTextNode('Tidak ada blunder yang terdeteksi.'));
  }

  function renderChat() {
    const O = CK.online, g = G();
    const show = g.mode === 'online';
    $('chatBox').hidden = !show;
    if (!show) return;
    $('chatInput').disabled = $('chatSend').disabled = O.role === 'spec' || !O.named;
    if (chatKey === O.chat.length) return;
    chatKey = O.chat.length;
    const log = $('chatLog');
    log.textContent = '';
    O.chat.forEach(c => {
      const li = document.createElement('li');
      const n = document.createElement('span'); n.className = 'n'; n.textContent = c.nick + ':';
      li.appendChild(n); li.appendChild(document.createTextNode(c.m));
      log.appendChild(li);
    });
    log.scrollTop = log.scrollHeight;
  }

  UI.render = function () {
    const g = G(), O = CK.online;
    $('hud').hidden = !g.mode;
    if (!g.mode) { $('modeLabel').textContent = 'Pilih mode permainan'; return; }
    const lv = CKAI.LEVELS[g.level];
    $('modeLabel').textContent = g.mode === 'local' ? 'Lokal · 2 pemain' : g.mode === 'bot' ? `Lawan bot · ${lv ? lv.name : ''}` : `Online · Room ${O.code || ''}`;
    const persp = g.perspective();
    const chess = g.viewPly === null ? g.chess : null;
    const count = material(g.chess);
    const turn = g.chess.turnColor();
    renderCard($('cardBottom'), persp, count, !g.over && turn === persp);
    renderCard($('cardTop'), OTHER[persp], count, !g.over && turn === OTHER[persp]);
    lastClockText = {};
    UI.tickClocks();
    const [st, alert] = statusText();
    $('status').textContent = st;
    $('status').classList.toggle('alert', alert);
    renderMoves();
    const len = g.metas.length, at = g.viewPly === null ? len : g.viewPly;
    $('navFirst').disabled = $('navPrev').disabled = g.busy || at === 0;
    $('navNext').disabled = $('navLive').disabled = g.busy || g.viewPly === null;
    const online = g.mode === 'online', spec = online && O.role === 'spec';
    const special = ['puzzle', 'tutorial', 'review'].indexOf(g.mode) >= 0;
    $('actUndo').hidden = online || special; $('actHint').hidden = online || special;
    $('actDraw').hidden = special; $('actResign').hidden = special;
    $('actUndo').disabled = !g.canUndo();
    $('actHint').disabled = !g.canHint();
    $('actDraw').disabled = !!g.over || g.busy || len === 0 || spec || (online && !O.canPlay());
    $('actResign').disabled = !!g.over || spec || len === 0 && g.mode !== 'local';
    $('actPgn').disabled = len === 0;
    $('actAnalyze').hidden = !g.over;
    $('actAnalyze').disabled = g.analyzing || !!g.analysis;
    $('actAnalyze').textContent = g.analyzing ? 'Menganalisis…' : 'Analisis';
    $('actAgain').hidden = !g.over || spec || special;
    $('goAnalyze').disabled = g.analyzing || !!g.analysis;
    renderAnalysis();
    renderChat();
    void chess;
  };

  // --- Menu ---
  UI.openMenu = function () { $('menu').hidden = false; refreshResume(); };
  UI.closeMenu = function () { $('menu').hidden = true; };

  function setTab(t) {
    menuTab = t;
    document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === t)));
    document.querySelectorAll('[data-pane]').forEach(p => { p.hidden = p.dataset.pane !== t; });
    if (t === 'online') checkOnline();
    if (UI.onTab) UI.onTab(t);
  }

  async function checkOnline() {
    const n = $('onlineNotice');
    n.textContent = 'Memeriksa koneksi room…';
    const ok = await CK.online.available();
    $('createRoom').disabled = $('joinRoom').disabled = !ok;
    n.textContent = ok
      ? 'Lawan harus diundang ke halaman ini lewat menu Share. Buat room, lalu kirim kodenya ke lawan. Orang ketiga dengan kode yang sama ikut sebagai penonton.'
      : 'Mode online belum tersedia di versi ini. Gunakan mode Lokal atau Lawan Bot.';
    refreshResume();
  }

  function refreshResume() {
    const s = CK.online.saved();
    const row = $('resumeRow');
    row.hidden = !(s && s.code);
    if (s && s.code) $('resumeRoom').textContent = `Lanjutkan room ${s.code}`;
  }

  function fillTc(sel, def) {
    TCS.forEach(([v, label]) => { const o = document.createElement('option'); o.value = v; o.textContent = label; sel.appendChild(o); });
    sel.value = def;
  }

  function startBotGame(cfg) {
    const color = cfg.color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : cfg.color;
    const lvName = CKAI.LEVELS[cfg.level].name;
    const names = { [color]: 'Anda', [OTHER[color]]: `Bot (${lvName})` };
    G().start({ mode: 'bot', color, level: cfg.level, tc: cfg.tc, names });
  }

  function playAgain() {
    UI.hideGameOver();
    const g = G();
    if (g.mode === 'online') return CK.online.requestRematch();
    if (!lastConfig) return UI.openMenu();
    if (lastConfig.mode === 'bot') startBotGame(lastConfig);
    else g.start(lastConfig);
  }

  async function runDemo(name) {
    const g = G();
    if (g.busy || CK.fx.busy) return;
    $('settings').hidden = true;
    const style = g.settings.style === 'acak' ? (Math.random() < 0.5 ? 'anime' : 'barbar') : g.settings.style;
    CK.markers.clear();
    g.busy = true;
    await CK.runDemo(name, style);
    g.busy = false;
    if (g.mode) g.view(g.viewPly); else CK.resetPieces(CK.world);
  }

  function syncSettingsUI() {
    const s = G().settings;
    document.querySelectorAll('#setStyle [data-style]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.style === s.style)));
    document.querySelectorAll('#setAnim [data-anim]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.anim === s.anim)));
    document.querySelectorAll('#setTheme [data-theme]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.theme === CK.themeKey)));
    $('optLegal').checked = s.showLegal; $('optFlip').checked = s.autoFlip; $('optSound').checked = s.sound;
  }

  UI.init = function () {
    fillTc($('tcLocal'), '10+0'); fillTc($('tcBot'), '0+0'); fillTc($('tcOnline'), '5+0');
    Object.keys(CKAI.LEVELS).forEach(k => {
      const b = document.createElement('button');
      b.id = 'lvl' + k; b.dataset.level = k; b.textContent = CKAI.LEVELS[k].name;
      b.setAttribute('aria-pressed', String(+k === botLevel));
      b.onclick = () => { botLevel = +k; document.querySelectorAll('[data-level]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); };
      $('botLevel').appendChild(b);
    });
    Object.keys(CK.THEMES).forEach(k => {
      const b = document.createElement('button');
      b.id = 'theme-' + k; b.dataset.theme = k; b.textContent = CK.THEMES[k].name;
      b.onclick = () => { G().setTheme(k); syncSettingsUI(); };
      $('setTheme').appendChild(b);
    });
    try { $('nick').value = localStorage.getItem('ck.nick') || ''; } catch (e) { /* abaikan */ }
    $('autoFlipMenu').checked = G().settings.autoFlip;

    document.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => setTab(b.dataset.tab); });
    // Tab Online hanya tampil bila kapabilitas room tersedia; di versi web (GitHub Pages, itch.io) disembunyikan.
    $('tabOnline').hidden = !(window.claude && typeof window.claude.use === 'function');
    document.querySelectorAll('#botColor [data-color]').forEach(b => {
      b.onclick = () => { botColor = b.dataset.color; document.querySelectorAll('#botColor [data-color]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); };
    });
    $('startLocal').onclick = () => {
      CK.sfx.unlock();
      G().settings.autoFlip = $('autoFlipMenu').checked; G().saveSettings();
      lastConfig = { mode: 'local', tc: parseTc($('tcLocal').value), names: { w: 'Putih', b: 'Hitam' } };
      G().start(lastConfig); UI.closeMenu();
    };
    $('startBot').onclick = () => {
      CK.sfx.unlock();
      lastConfig = { mode: 'bot', color: botColor, level: botLevel, tc: parseTc($('tcBot').value) };
      startBotGame(lastConfig); UI.closeMenu();
    };
    const nick = () => { const v = $('nick').value.trim() || 'Pemain'; try { localStorage.setItem('ck.nick', v); } catch (e) { /* abaikan */ } return v; };
    const onlineAction = async fn => {
      CK.sfx.unlock();
      $('onlineMsg').textContent = 'Menghubungkan…';
      $('createRoom').disabled = $('joinRoom').disabled = true;
      try { await fn(); $('onlineMsg').textContent = ''; UI.closeMenu(); }
      catch (e) { $('onlineMsg').textContent = e.message || String(e); }
      $('createRoom').disabled = $('joinRoom').disabled = false;
    };
    $('createRoom').onclick = () => onlineAction(async () => {
      const code = await CK.online.create({ nick: nick(), color: $('onColor').value, tc: parseTc($('tcOnline').value) });
      UI.toast(`Room dibuat. Kirim kode ${code} ke lawan Anda.`);
    });
    $('joinRoom').onclick = () => onlineAction(async () => {
      const role = await CK.online.join($('joinCode').value, nick());
      UI.toast(role === 'spec' ? 'Kedua kursi sudah terisi. Anda menonton.' : 'Berhasil bergabung.');
    });
    $('resumeRoom').onclick = () => onlineAction(async () => {
      const s = CK.online.saved();
      if (s.role === 'host') await CK.online.create({ code: s.code, nick: s.nick || nick(), color: s.color, g: s.g, tc: s.tc || { base: 0, inc: 0 } });
      else await CK.online.join(s.code, s.nick || nick());
    });
    $('menuClose').onclick = () => UI.closeMenu();
    $('btnMenu').onclick = () => UI.openMenu();
    $('btnSettings').onclick = () => { syncSettingsUI(); $('settings').hidden = false; };
    $('settingsClose').onclick = () => { $('settings').hidden = true; };
    $('togglePanel').onclick = () => document.body.classList.toggle('panel-hidden');

    document.querySelectorAll('#setStyle [data-style]').forEach(b => { b.onclick = () => { G().settings.style = b.dataset.style; G().saveSettings(); syncSettingsUI(); }; });
    document.querySelectorAll('#setAnim [data-anim]').forEach(b => { b.onclick = () => { G().settings.anim = b.dataset.anim; G().saveSettings(); syncSettingsUI(); }; });
    $('optLegal').onchange = e => { G().settings.showLegal = e.target.checked; G().saveSettings(); G().select(G().selected); };
    $('optFlip').onchange = e => { G().settings.autoFlip = e.target.checked; G().saveSettings(); UI.render(); };
    $('optSound').onchange = e => { G().settings.sound = e.target.checked; G().saveSettings(); };
    document.querySelectorAll('[data-demo]').forEach(b => { b.onclick = () => { CK.sfx.unlock(); runDemo(b.dataset.demo); }; });

    $('navFirst').onclick = () => G().view(0);
    $('navPrev').onclick = () => { const g = G(); g.view((g.viewPly === null ? g.metas.length : g.viewPly) - 1); };
    $('navNext').onclick = () => { const g = G(); if (g.viewPly !== null) g.view(g.viewPly + 1); };
    $('navLive').onclick = () => G().view(null);
    $('actUndo').onclick = () => G().undo();
    $('actHint').onclick = () => G().hint();
    $('actDraw').onclick = () => G().offerDraw();
    $('actResign').onclick = async () => {
      const g = G();
      const who = g.mode === 'local' ? g.names[g.chess.turnColor()] : 'Anda';
      if (await UI.confirm(`${who} yakin menyerah?`, 'Menyerah', 'Batal')) g.resign();
    };
    $('actFlip').onclick = () => G().flip();
    $('actPgn').onclick = () => { $('pgnText').value = G().pgn(); $('pgnBox').hidden = false; };
    $('actAnalyze').onclick = () => G().analyze();
    $('actAgain').onclick = playAgain;
    $('pgnClose').onclick = () => { $('pgnBox').hidden = true; };
    $('pgnCopy').onclick = () => {
      const t = $('pgnText');
      const fallback = () => { t.focus(); t.select(); UI.toast('Teks sudah dipilih. Tekan Ctrl+C untuk menyalin.'); };
      try { navigator.clipboard.writeText(t.value).then(() => UI.toast('PGN disalin.'), fallback); } catch (e) { fallback(); }
    };
    $('goClose').onclick = UI.hideGameOver;
    $('goAnalyze').onclick = () => { UI.hideGameOver(); G().analyze(); };
    $('goAgain').onclick = playAgain;
    $('chatForm').onsubmit = e => { e.preventDefault(); CK.online.sendChat($('chatInput').value); $('chatInput').value = ''; };

    document.addEventListener('keydown', e => {
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      const g = G();
      if (e.key === 'Escape') { ['settings', 'pgnBox', 'gameover'].forEach(id => { $(id).hidden = true; }); if (g.mode) UI.closeMenu(); g.select(null); }
      if (!g.mode) return;
      if (e.key === 'ArrowLeft') $('navPrev').click();
      if (e.key === 'ArrowRight') $('navNext').click();
    });
    setTab('local');
  };
})(window.CK);
