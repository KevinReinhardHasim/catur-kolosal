// Mesin aturan catur lengkap: langkah legal, rokade, en passant, promosi,
// skak/skakmat/pat, aturan 50 langkah, pengulangan 3 kali, materi tidak cukup,
// notasi SAN, FEN, dan PGN. Bisa dipakai di halaman maupun di Web Worker.
(function (root) {
  'use strict';
  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6, BLACK = 8;
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const FILES = 'abcdefgh';
  const LETTER = { 1: 'p', 2: 'n', 3: 'b', 4: 'r', 5: 'q', 6: 'k' };
  const FROM_LETTER = { p: P, n: N, b: B, r: R, q: Q, k: K };

  const sqName = s => FILES[s & 7] + ((s >> 3) + 1);
  const sqParse = n => (n && n.length === 2 ? (n.charCodeAt(1) - 49) * 8 + (n.charCodeAt(0) - 97) : -1);

  // Tabel serangan yang dihitung sekali.
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const KNIGHT_T = [], KING_T = [], RAYS = [];
  for (let s = 0; s < 64; s++) {
    const f = s & 7, r = s >> 3;
    KNIGHT_T[s] = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]
      .filter(([df, dr]) => f + df >= 0 && f + df < 8 && r + dr >= 0 && r + dr < 8)
      .map(([df, dr]) => s + dr * 8 + df);
    KING_T[s] = DIRS.filter(([df, dr]) => f + df >= 0 && f + df < 8 && r + dr >= 0 && r + dr < 8)
      .map(([df, dr]) => s + dr * 8 + df);
    RAYS[s] = DIRS.map(([df, dr]) => {
      const out = [];
      let x = f + df, y = r + dr;
      while (x >= 0 && x < 8 && y >= 0 && y < 8) { out.push(y * 8 + x); x += df; y += dr; }
      return out;
    });
  }
  const CASTLE_MASK = new Array(64).fill(15);
  CASTLE_MASK[0] = 15 & ~2; CASTLE_MASK[7] = 15 & ~1; CASTLE_MASK[4] = 15 & ~3;
  CASTLE_MASK[56] = 15 & ~8; CASTLE_MASK[63] = 15 & ~4; CASTLE_MASK[60] = 15 & ~12;

  class Chess {
    constructor(fen) { this.load(fen || START_FEN); }

    load(fen) {
      const parts = fen.trim().split(/\s+/);
      const b = new Int8Array(64);
      let r = 7, f = 0;
      for (const ch of parts[0]) {
        if (ch === '/') { r--; f = 0; continue; }
        if (/\d/.test(ch)) { f += +ch; continue; }
        const t = FROM_LETTER[ch.toLowerCase()];
        b[r * 8 + f] = t | (ch === ch.toLowerCase() ? BLACK : 0);
        f++;
      }
      this.board = b;
      this.turn = parts[1] === 'b' ? 1 : 0;
      const c = parts[2] || '-';
      this.castling = (c.includes('K') ? 1 : 0) | (c.includes('Q') ? 2 : 0) | (c.includes('k') ? 4 : 0) | (c.includes('q') ? 8 : 0);
      this.ep = parts[3] && parts[3] !== '-' ? sqParse(parts[3]) : -1;
      this.half = +(parts[4] || 0);
      this.full = +(parts[5] || 1);
      this.kings = [b.indexOf(K), b.indexOf(K | BLACK)];
      this._undo = [];
      this._hist = [];
      this._keys = [this.key()];
      this.startFen = fen;
    }

    fen() {
      let s = '';
      for (let r = 7; r >= 0; r--) {
        let empty = 0;
        for (let f = 0; f < 8; f++) {
          const p = this.board[r * 8 + f];
          if (!p) { empty++; continue; }
          if (empty) { s += empty; empty = 0; }
          const l = LETTER[p & 7];
          s += p & BLACK ? l : l.toUpperCase();
        }
        if (empty) s += empty;
        if (r) s += '/';
      }
      const c = (this.castling & 1 ? 'K' : '') + (this.castling & 2 ? 'Q' : '') + (this.castling & 4 ? 'k' : '') + (this.castling & 8 ? 'q' : '');
      return `${s} ${this.turn ? 'b' : 'w'} ${c || '-'} ${this.ep >= 0 ? sqName(this.ep) : '-'} ${this.half} ${this.full}`;
    }

    // Kunci posisi untuk deteksi pengulangan (en passant hanya jika bisa dimakan).
    key() {
      let epPart = '-';
      if (this.ep >= 0) {
        const dir = this.turn ? 8 : -8, pawn = P | (this.turn ? BLACK : 0), f = this.ep & 7;
        const from = this.ep + dir;
        if ((f > 0 && this.board[from - 1] === pawn) || (f < 7 && this.board[from + 1] === pawn)) epPart = this.ep;
      }
      return this.board.join(',') + '|' + this.turn + this.castling + epPart;
    }

    attacked(s, by) {
      const b = this.board, f = s & 7, cb = by ? BLACK : 0;
      if (by === 0) {
        if (f > 0 && s - 9 >= 0 && b[s - 9] === P) return true;
        if (f < 7 && s - 7 >= 0 && b[s - 7] === P) return true;
      } else {
        if (f > 0 && s + 7 < 64 && b[s + 7] === (P | BLACK)) return true;
        if (f < 7 && s + 9 < 64 && b[s + 9] === (P | BLACK)) return true;
      }
      for (const t of KNIGHT_T[s]) if (b[t] === (N | cb)) return true;
      for (const t of KING_T[s]) if (b[t] === (K | cb)) return true;
      const rays = RAYS[s];
      for (let d = 0; d < 8; d++) {
        const ray = rays[d];
        for (let i = 0; i < ray.length; i++) {
          const p = b[ray[i]];
          if (!p) continue;
          if ((p & BLACK) === cb) {
            const t = p & 7;
            if (t === Q || (d < 4 ? t === R : t === B)) return true;
          }
          break;
        }
      }
      return false;
    }

    inCheck(side) {
      const s = side === undefined ? this.turn : side;
      return this.attacked(this.kings[s], s ^ 1);
    }

    // Langkah pseudo-legal (belum dicek apakah raja sendiri jadi terancam).
    _gen(capturesOnly) {
      const out = [], b = this.board, us = this.turn, cb = us ? BLACK : 0;
      const push = (from, to, piece, cap, flag, promo) => out.push({ from, to, piece, cap, flag: flag || 0, promo: promo || 0 });
      for (let s = 0; s < 64; s++) {
        const p = b[s];
        if (!p || (p & BLACK) !== cb) continue;
        const t = p & 7;
        if (t === P) {
          const dir = us ? -8 : 8, r = s >> 3, f = s & 7;
          const startRank = us ? 6 : 1, lastRank = us ? 0 : 7;
          const one = s + dir;
          const addPawn = (to, cap, flag) => {
            if ((to >> 3) === lastRank) for (const pr of [Q, R, B, N]) push(s, to, p, cap, flag, pr);
            else push(s, to, p, cap, flag);
          };
          if (!capturesOnly && !b[one]) {
            addPawn(one, 0, 0);
            if (r === startRank && !b[one + dir]) push(s, one + dir, p, 0, 1);
          } else if (capturesOnly && !b[one] && (one >> 3) === lastRank) {
            push(s, one, p, 0, 0, Q);
          }
          for (const df of [-1, 1]) {
            if (f + df < 0 || f + df > 7) continue;
            const to = one + df, q = b[to];
            if (q && (q & BLACK) !== cb) addPawn(to, q, 0);
            else if (to === this.ep) push(s, to, p, P | (cb ^ BLACK), 2);
          }
        } else if (t === N || t === K) {
          for (const to of (t === N ? KNIGHT_T : KING_T)[s]) {
            const q = b[to];
            if (q && (q & BLACK) === cb) continue;
            if (capturesOnly && !q) continue;
            push(s, to, p, q);
          }
          if (t === K && !capturesOnly) this._genCastle(s, p, push);
        } else {
          const d0 = t === B ? 4 : 0, d1 = t === R ? 4 : 8;
          for (let d = d0; d < d1; d++) {
            for (const to of RAYS[s][d]) {
              const q = b[to];
              if (q) { if ((q & BLACK) !== cb) push(s, to, p, q); break; }
              if (!capturesOnly) push(s, to, p, 0);
            }
          }
        }
      }
      return out;
    }

    _genCastle(s, p, push) {
      const b = this.board, us = this.turn, them = us ^ 1;
      const base = us ? 56 : 0;
      if (s !== base + 4) return;
      const kRight = us ? 4 : 1, qRight = us ? 8 : 2;
      if ((this.castling & kRight) && !b[base + 5] && !b[base + 6] && b[base + 7] === (R | (us ? BLACK : 0)) &&
        !this.attacked(base + 4, them) && !this.attacked(base + 5, them) && !this.attacked(base + 6, them)) {
        push(s, base + 6, p, 0, 3);
      }
      if ((this.castling & qRight) && !b[base + 3] && !b[base + 2] && !b[base + 1] && b[base] === (R | (us ? BLACK : 0)) &&
        !this.attacked(base + 4, them) && !this.attacked(base + 3, them) && !this.attacked(base + 2, them)) {
        push(s, base + 2, p, 0, 4);
      }
    }

    _make(m) {
      const b = this.board, us = this.turn;
      this._undo.push({ m, castling: this.castling, ep: this.ep, half: this.half });
      b[m.from] = 0;
      b[m.to] = m.promo ? (m.promo | (us ? BLACK : 0)) : m.piece;
      if (m.flag === 2) b[m.to + (us ? 8 : -8)] = 0;
      else if (m.flag === 3) { b[m.to - 1] = b[m.to + 1]; b[m.to + 1] = 0; }
      else if (m.flag === 4) { b[m.to + 1] = b[m.to - 2]; b[m.to - 2] = 0; }
      if ((m.piece & 7) === K) this.kings[us] = m.to;
      this.castling &= CASTLE_MASK[m.from] & CASTLE_MASK[m.to];
      this.ep = m.flag === 1 ? (m.from + m.to) >> 1 : -1;
      this.half = ((m.piece & 7) === P || m.cap) ? 0 : this.half + 1;
      if (us) this.full++;
      this.turn = us ^ 1;
    }

    _unmake() {
      const u = this._undo.pop(), m = u.m, b = this.board;
      this.turn ^= 1;
      const us = this.turn;
      if (us) this.full--;
      b[m.from] = m.piece;
      b[m.to] = m.flag === 2 ? 0 : m.cap;
      if (m.flag === 2) b[m.to + (us ? 8 : -8)] = m.cap;
      else if (m.flag === 3) { b[m.to + 1] = b[m.to - 1]; b[m.to - 1] = 0; }
      else if (m.flag === 4) { b[m.to - 2] = b[m.to + 1]; b[m.to + 1] = 0; }
      if ((m.piece & 7) === K) this.kings[us] = m.from;
      this.castling = u.castling; this.ep = u.ep; this.half = u.half;
    }

    // Langkah legal (format internal).
    _legal(capturesOnly) {
      const us = this.turn, out = [];
      for (const m of this._gen(capturesOnly)) {
        this._make(m);
        if (!this.attacked(this.kings[us], us ^ 1)) out.push(m);
        this._unmake();
      }
      return out;
    }

    _san(m, legal) {
      let s;
      if (m.flag === 3) s = 'O-O';
      else if (m.flag === 4) s = 'O-O-O';
      else {
        const t = m.piece & 7, to = sqName(m.to);
        if (t === P) {
          s = (m.cap ? FILES[m.from & 7] + 'x' : '') + to + (m.promo ? '=' + LETTER[m.promo].toUpperCase() : '');
        } else {
          const rivals = legal.filter(o => o.piece === m.piece && o.to === m.to && o.from !== m.from);
          let dis = '';
          if (rivals.length) {
            const sameFile = rivals.some(o => (o.from & 7) === (m.from & 7));
            const sameRank = rivals.some(o => (o.from >> 3) === (m.from >> 3));
            if (!sameFile) dis = FILES[m.from & 7];
            else if (!sameRank) dis = String((m.from >> 3) + 1);
            else dis = sqName(m.from);
          }
          s = LETTER[t].toUpperCase() + dis + (m.cap ? 'x' : '') + to;
        }
      }
      this._make(m);
      if (this.inCheck()) s += this._legal().length ? '+' : '#';
      this._unmake();
      return s;
    }

    _describe(m, san) {
      const flags = ['n', 'b', 'e', 'k', 'q'][m.flag] + (m.cap && m.flag !== 2 ? 'c' : '') + (m.promo ? 'p' : '');
      return {
        from: sqName(m.from), to: sqName(m.to), color: m.piece & BLACK ? 'b' : 'w',
        piece: LETTER[m.piece & 7], captured: m.cap ? LETTER[m.cap & 7] : null,
        promotion: m.promo ? LETTER[m.promo] : null, flags, san,
        uci: sqName(m.from) + sqName(m.to) + (m.promo ? LETTER[m.promo] : ''),
        epSquare: m.flag === 2 ? sqName(m.to + (m.piece & BLACK ? 8 : -8)) : null,
      };
    }

    // Daftar langkah legal untuk UI. opts.square = 'e2' untuk satu petak.
    moves(opts) {
      const legal = this._legal();
      const sq = opts && opts.square ? sqParse(opts.square) : -1;
      return legal.filter(m => sq < 0 || m.from === sq).map(m => this._describe(m, this._san(m, legal)));
    }

    // Terima SAN ("Nf3"), UCI ("g1f3", "e7e8q"), atau {from, to, promotion}.
    move(input) {
      const legal = this._legal();
      let found = null;
      if (typeof input === 'string') {
        const str = input.trim();
        if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(str)) {
          input = { from: str.slice(0, 2), to: str.slice(2, 4), promotion: str[4] };
        } else {
          const clean = str.replace(/[+#!?]/g, '').replace(/0/g, 'O');
          found = legal.find(m => this._san(m, legal).replace(/[+#]/g, '') === clean) || null;
        }
      }
      if (!found && typeof input === 'object' && input) {
        const f = sqParse(input.from), t = sqParse(input.to);
        const pr = input.promotion ? FROM_LETTER[input.promotion] : 0;
        found = legal.find(m => m.from === f && m.to === t && (m.promo ? m.promo === (pr || Q) : true)) || null;
      }
      if (!found) return null;
      const san = this._san(found, legal);
      const desc = this._describe(found, san);
      this._make(found);
      this._hist.push(desc);
      this._keys.push(this.key());
      return desc;
    }

    undo() {
      if (!this._hist.length) return null;
      this._unmake();
      this._keys.pop();
      return this._hist.pop();
    }

    history() { return this._hist.slice(); }
    get(sq) {
      const p = this.board[sqParse(sq)];
      return p ? { type: LETTER[p & 7], color: p & BLACK ? 'b' : 'w' } : null;
    }
    turnColor() { return this.turn ? 'b' : 'w'; }

    isCheckmate() { return this.inCheck() && this._legal().length === 0; }
    isStalemate() { return !this.inCheck() && this._legal().length === 0; }
    isFiftyMoves() { return this.half >= 100; }
    isThreefold() {
      const k = this._keys[this._keys.length - 1];
      let n = 0;
      for (const x of this._keys) if (x === k) n++;
      return n >= 3;
    }
    isInsufficient() {
      const minors = [], others = [];
      for (let s = 0; s < 64; s++) {
        const p = this.board[s], t = p & 7;
        if (!p || t === K) continue;
        if (t === B || t === N) minors.push({ t, s, c: p & BLACK }); else others.push(p);
      }
      if (others.length) return false;
      if (minors.length <= 1) return true;
      // Semua gajah di warna petak yang sama.
      if (minors.every(m => m.t === B)) {
        const shade = m => ((m.s & 7) + (m.s >> 3)) & 1;
        return minors.every(m => shade(m) === shade(minors[0]));
      }
      return false;
    }

    // Hasil permainan dari posisi saat ini, atau null jika masih berjalan.
    outcome() {
      if (this.isCheckmate()) return { result: this.turn ? '1-0' : '0-1', reason: 'checkmate', winner: this.turn ? 'w' : 'b' };
      if (this.isStalemate()) return { result: '1/2-1/2', reason: 'stalemate' };
      if (this.isInsufficient()) return { result: '1/2-1/2', reason: 'insufficient' };
      if (this.isThreefold()) return { result: '1/2-1/2', reason: 'threefold' };
      if (this.isFiftyMoves()) return { result: '1/2-1/2', reason: 'fifty' };
      return null;
    }

    pgn(headers, result) {
      const h = Object.assign({ Event: 'Catur Kolosal', Site: 'Catur Kolosal', Date: new Date().toISOString().slice(0, 10).replace(/-/g, '.'), White: 'Putih', Black: 'Hitam', Result: result || '*' }, headers || {});
      if (this.startFen !== START_FEN) { h.SetUp = '1'; h.FEN = this.startFen; }
      let out = Object.keys(h).map(k => `[${k} "${String(h[k]).replace(/"/g, "'")}"]`).join('\n') + '\n\n';
      const startBlack = / b /.test(this.startFen);
      let num = +(this.startFen.split(/\s+/)[5] || 1);
      const parts = [];
      this._hist.forEach((m, i) => {
        const black = startBlack ? i % 2 === 0 : i % 2 === 1;
        if (!black) parts.push(num + '.');
        else if (i === 0) parts.push(num + '...');
        parts.push(m.san);
        if (black) num++;
      });
      parts.push(h.Result);
      return out + parts.join(' ');
    }
  }

  Chess.START_FEN = START_FEN;
  Chess.sqName = sqName;
  Chess.sqParse = sqParse;
  Chess.PIECE = { P, N, B, R, Q, K, BLACK };
  Chess.TABLES = { KNIGHT_T, KING_T, RAYS };
  root.CKChess = Chess;
})(typeof self !== 'undefined' ? self : this);
