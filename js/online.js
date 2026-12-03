// Mode online lewat kapabilitas `room` milik lingkungan halaman (tanpa server sendiri); di versi web tidak aktif.
// Setiap pemain menyimpan status mutlak partai di "presence" miliknya di room bernama
// ck-<kode>. Daftar langkah terpanjang yang konsisten dipakai oleh kedua pihak.
(function (CK) {
  'use strict';
  const OTHER = { w: 'b', b: 'w' };
  const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const PROMO = { n: '(', b: ')', r: '[', q: ']' };
  const PROMO_BACK = { '(': 'n', ')': 'b', '[': 'r', ']': 'q' };
  const COMM = ['resign', 'timeout', 'timeout-draw', 'agreement'];

  const O = CK.online = {
    room: null, named: null, code: null, role: null, nick: 'Pemain', myColor: null, gameNo: 1,
    connected: false, oppPresent: false, oppNick: null, spectators: 0,
    myDraw: null, myAccept: null, myAgain: null, askedDraw: null,
    chat: [], myChat: [], chatSeq: 0, chatSeen: {}, unread: 0, unsubs: [], status: '',
  };

  function encode(metas) {
    let s = '';
    for (const m of metas) {
      const u = m.uci || m;
      s += ALPHA[CKChess.sqParse(u.slice(0, 2))] + ALPHA[CKChess.sqParse(u.slice(2, 4))] + (u[4] ? PROMO[u[4]] : '');
    }
    const out = [];
    for (let i = 0; i < s.length; i += 900) out.push(s.slice(i, i + 900));
    return out;
  }
  function decode(chunks) {
    const s = Array.isArray(chunks) ? chunks.join('') : '';
    const out = [];
    for (let i = 0; i + 1 < s.length;) {
      const f = ALPHA.indexOf(s[i]), t = ALPHA.indexOf(s[i + 1]);
      if (f < 0 || t < 0) break;
      let u = CKChess.sqName(f) + CKChess.sqName(t);
      i += 2;
      if (PROMO_BACK[s[i]]) { u += PROMO_BACK[s[i]]; i++; }
      out.push(u);
    }
    return out;
  }
  const isPrefix = (a, b) => a.every((x, i) => b[i] === x);
  const cleanNick = n => String(n || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 20) || 'Pemain';

  O.makeCode = function () {
    const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    let c = '';
    for (let i = 0; i < 5; i++) c += chars[Math.floor(Math.random() * chars.length)];
    return c;
  };

  O.available = async function () {
    if (!window.claude || typeof window.claude.use !== 'function') return false;
    if (!O.room) O.room = await window.claude.use('room');
    return !!O.room;
  };

  O.canPlay = () => O.connected && O.oppPresent && O.role !== 'spec';

  function save() {
    try {
      localStorage.setItem('ck.online', JSON.stringify({ code: O.code, role: O.role, nick: O.nick, color: O.myColor, g: O.gameNo, tc: O.tc }));
    } catch (e) { /* abaikan */ }
  }
  O.saved = function () {
    try { return JSON.parse(localStorage.getItem('ck.online') || 'null'); } catch (e) { return null; }
  };

  O.pushState = function () {
    if (!O.named) return;
    const G = CK.game;
    const last = G.metas[G.metas.length - 1];
    const res = G.over && COMM.indexOf(G.over.reason) >= 0 ? { r: G.over.result, why: G.over.reason, w: G.over.winner || null } : null;
    O.named.presence({
      v: 1, code: O.code, nick: O.nick, role: O.role, color: O.myColor, tc: [G.tc.base, G.tc.inc], g: O.gameNo,
      mv: encode(G.metas), lc: last ? Math.round(last.clock) : null, res,
      dr: O.myDraw, da: O.myAccept, ch: O.myChat.slice(-4), again: O.myAgain,
    }).catch(e => console.warn('presence', e && e.code));
    save();
  };

  function players() {
    return O.named.peers().filter(p => !p.sameTab && p.presence && p.presence.code === O.code && (p.presence.color === 'w' || p.presence.color === 'b'));
  }

  function startGame(moves) {
    const tc = O.tc || { base: 0, inc: 0 };
    const names = {};
    if (O.myColor) { names[O.myColor] = O.nick + ' (Anda)'; names[OTHER[O.myColor]] = O.oppNick || 'Lawan'; }
    CK.game.start({ mode: 'online', color: O.myColor || 'w', tc, names, moves: moves || [] });
    O.myDraw = null; O.myAccept = null; O.myAgain = null; O.askedDraw = null;
    O.pushState();
  }

  function sync() {
    if (!O.named) return;
    const G = CK.game;
    const ps = players();
    let opp = null;
    if (O.role === 'spec') {
      // Penonton mengikuti pemain dengan daftar langkah terpanjang.
      opp = ps.slice().sort((a, b) => decode(b.presence.mv).length - decode(a.presence.mv).length)[0] || null;
      const w = ps.find(p => p.presence.color === 'w'), b = ps.find(p => p.presence.color === 'b');
      G.names = { w: w ? cleanNick(w.presence.nick) : 'Putih', b: b ? cleanNick(b.presence.nick) : 'Hitam' };
    } else {
      opp = ps.find(p => p.presence.color === OTHER[O.myColor]) || null;
    }
    O.oppPresent = !!opp;
    O.spectators = O.named.peers().filter(p => !p.sameTab && p.presence && p.presence.role === 'spec').length;
    if (!opp) { O.status = O.role === 'spec' ? 'Menunggu pemain…' : 'Menunggu lawan bergabung'; CK.ui.render(); return; }
    const pr = opp.presence;
    if (O.role !== 'spec') {
      O.oppNick = cleanNick(pr.nick);
      G.names[OTHER[O.myColor]] = O.oppNick;
    }
    O.status = O.role === 'spec' ? 'Menonton' : 'Lawan terhubung';

    // Main lagi: keduanya menyetujui nomor partai yang sama -> partai baru, warna bertukar.
    if (O.role !== 'spec' && O.myAgain === O.gameNo && pr.again === O.gameNo) {
      O.gameNo++;
      O.myColor = OTHER[O.myColor];
      O.chatSeen = {};
      startGame([]);
      return;
    }
    if (pr.g > O.gameNo) {
      O.gameNo = pr.g;
      if (O.role !== 'spec') O.myColor = OTHER[pr.color];
      startGame(decode(pr.mv));
      return;
    }
    if (pr.g < O.gameNo) { CK.ui.render(); return; }

    // Langkah.
    // Langkah yang masih menunggu animasi ikut dihitung supaya tidak diterapkan dua kali.
    const theirs = decode(pr.mv);
    const mine = G.metas.map(m => m.uci).concat(G.queue.map(q => q[0]));
    if (theirs.length > mine.length && isPrefix(mine, theirs)) {
      if (theirs.length - mine.length > 1 || G.over) {
        startGame(theirs);
      } else {
        G.commit(theirs[theirs.length - 1], 'remote', typeof pr.lc === 'number' ? pr.lc : undefined);
      }
    }

    // Hasil yang perlu dikabarkan (menyerah, waktu habis, remis disepakati).
    if (pr.res && !G.over && G.metas.length === theirs.length) {
      G.finish({ result: pr.res.r, reason: pr.res.why, winner: pr.res.w || undefined });
    }
    // Tawaran remis.
    if (O.role !== 'spec' && !G.over) {
      if (pr.da !== null && pr.da !== undefined && pr.da === O.myDraw) {
        G.agreeDraw();
      } else if (pr.dr !== null && pr.dr !== undefined && pr.dr === G.metas.length && O.askedDraw !== pr.dr) {
        O.askedDraw = pr.dr;
        const ply = pr.dr;
        CK.ui.confirm(`${O.oppNick} menawarkan remis. Terima?`, 'Terima', 'Tolak').then(ok => {
          if (ok && !G.over && G.metas.length === ply) { O.myAccept = ply; G.agreeDraw(); }
        });
      }
    }
    // Chat.
    ps.forEach(p => {
      const key = p.presence.color;
      (Array.isArray(p.presence.ch) ? p.presence.ch : []).forEach(msg => {
        if (!msg || typeof msg.i !== 'number' || typeof msg.m !== 'string') return;
        if (msg.i <= (O.chatSeen[key] || 0)) return;
        O.chatSeen[key] = msg.i;
        O.chat.push({ nick: cleanNick(p.presence.nick), color: key, m: msg.m.slice(0, 160), mine: false });
        O.unread++;
        CK.sfx.notify();
      });
    });
    if (O.chat.length > 80) O.chat.splice(0, O.chat.length - 80);
    CK.ui.render();
  }

  async function enter(code) {
    if (!(await O.available())) throw new Error('Mode online belum tersedia di versi ini.');
    await O.leave(true);
    O.code = code;
    O.named = await O.room.join('ck-' + code.toLowerCase());
    O.connected = O.named.connected();
    O.unsubs.push(O.named.onConnection(c => { O.connected = c; CK.ui.render(); }, err => { O.status = 'Koneksi room berakhir (' + err.code + ')'; O.connected = false; CK.ui.render(); }));
    O.chat = []; O.myChat = []; O.chatSeen = {}; O.unread = 0;
  }

  // Buat room baru. opts: {nick, color: 'w'|'b'|'random', tc}
  O.create = async function (opts) {
    const code = opts.code || O.makeCode();
    await enter(code);
    O.role = 'host';
    O.nick = cleanNick(opts.nick);
    O.myColor = opts.color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : opts.color;
    O.gameNo = opts.g || 1;
    O.tc = opts.tc;
    O.oppNick = null;
    O.status = 'Menunggu lawan bergabung';
    startGame([]);
    O.unsubs.push(O.named.onPeers(() => sync()));
    return code;
  };

  // Gabung dengan kode. Menunggu presence tuan rumah hingga ~12 detik.
  O.join = async function (code, nick) {
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 4) throw new Error('Kode room tidak valid.');
    await enter(code);
    O.nick = cleanNick(nick);
    O.status = 'Mencari room…';
    CK.ui.render();
    const host = await new Promise(resolve => {
      const t0 = Date.now();
      (function look() {
        const ps = players();
        const h = ps.find(p => p.presence.role === 'host') || ps[0];
        if (h) return resolve(h);
        if (Date.now() - t0 > 12000) return resolve(null);
        setTimeout(look, 300);
      })();
    });
    if (!host) { await O.leave(); throw new Error('Room ' + code + ' tidak ditemukan atau tuan rumah sedang tidak membuka halaman.'); }
    const hp = host.presence;
    O.gameNo = hp.g || 1;
    O.tc = Array.isArray(hp.tc) ? { base: +hp.tc[0] || 0, inc: +hp.tc[1] || 0 } : { base: 0, inc: 0 };
    const taken = players().map(p => p.presence.color);
    const want = OTHER[hp.color];
    if (taken.indexOf(want) >= 0 && taken.indexOf(hp.color) >= 0) { O.role = 'spec'; O.myColor = null; }
    else { O.role = 'guest'; O.myColor = want; }
    O.oppNick = cleanNick(hp.nick);
    startGame(decode(hp.mv));
    O.unsubs.push(O.named.onPeers(() => sync()));
    sync();
    return O.role;
  };

  O.offerDraw = function () {
    if (!O.canPlay() || CK.game.over) return;
    O.myDraw = CK.game.metas.length;
    O.pushState();
    CK.ui.toast('Tawaran remis dikirim.');
  };

  O.requestRematch = function () {
    if (O.role === 'spec') return;
    O.myAgain = O.gameNo;
    O.pushState();
    CK.ui.toast('Menunggu lawan menyetujui main lagi…');
    sync();
  };

  O.sendChat = function (text) {
    const m = String(text || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 120);
    if (!m || !O.named || O.role === 'spec') return;
    O.myChat.push({ i: ++O.chatSeq, m });
    O.chat.push({ nick: O.nick, color: O.myColor, m, mine: true });
    O.pushState();
    CK.ui.render();
  };

  O.leave = async function (keepSaved) {
    O.unsubs.forEach(u => { try { u(); } catch (e) { /* abaikan */ } });
    O.unsubs = [];
    if (O.named) { try { await O.named.leave(); } catch (e) { /* abaikan */ } }
    O.named = null; O.oppPresent = false; O.connected = false;
    if (!keepSaved) { try { localStorage.removeItem('ck.online'); } catch (e) { /* abaikan */ } }
  };
})(window.CK);
