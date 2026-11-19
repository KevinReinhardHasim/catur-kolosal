// "Bidak terasa hidup": bernapas pelan, bergoyang sedikit, menoleh ke bidak lawan
// yang mengancamnya, dan raja gemetar saat diskak.
(function (CK) {
  'use strict';
  const L = CK.life = { threats: {}, checkSq: null };

  function wrap(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }

  // Hitung ulang siapa mengancam siapa dari posisi mesin aturan.
  L.refresh = function (chess) {
    L.threats = {};
    L.checkSq = null;
    if (!chess) return;
    const parts = chess.fen().split(' ');
    for (const side of ['w', 'b']) {
      parts[1] = side; parts[3] = '-';
      let c;
      try { c = new CKChess(parts.join(' ')); } catch (e) { continue; }
      for (const m of c._gen(true)) {
        if (!m.cap) continue;
        const victim = CKChess.sqName(m.to);
        if (!L.threats[victim]) L.threats[victim] = CKChess.sqName(m.from);
      }
    }
    if (chess.inCheck()) L.checkSq = CK.game.kingSquare(chess, chess.turnColor());
  };

  L.update = function (t, dt) {
    const W = CK.world;
    if (!W || !W.pieces || !CK.game.settings.life) return;
    const k = Math.min(1, dt * 3);
    for (const sq in W.pieces) {
      const p = W.pieces[sq];
      const u = p.userData;
      if (u.busy || u.square !== sq) continue;
      const ph = u.phase || 0;
      const breath = Math.sin(t * 1.6 + ph);
      p.scale.set(1 - 0.004 * breath, 1 + 0.012 * breath, 1 - 0.004 * breath);
      let target = u.baseYaw + 0.05 * Math.sin(t * 0.5 + ph);
      const from = L.threats[sq];
      if (from) {
        const a = CK.sqToPos(from), b = CK.sqToPos(sq);
        const face = Math.atan2(a.x - b.x, a.z - b.z);
        const d = wrap(face - u.baseYaw);
        target = u.baseYaw + Math.max(-0.9, Math.min(0.9, d));
      }
      p.rotation.y += wrap(target - p.rotation.y) * k;
      // Lengan berayun pelan; saat terancam, senjata diangkat siaga.
      const rig = u.rig;
      if (rig) {
        u.guard = (u.guard || 0) + ((from ? 1 : 0) - (u.guard || 0)) * k;
        const sway = 0.05 * Math.sin(t * 1.1 + ph);
        ['armR', 'armL'].forEach((part, i) => {
          if (!rig[part]) return;
          const r = rig.rest[part];
          rig[part].rotation.set(r[0] + (i ? -sway : sway) - u.guard * (i ? 0.35 : 0.7), r[1], r[2]);
        });
      }
      const base = CK.sqToPos(sq);
      if (sq === L.checkSq) {
        p.position.set(base.x + (Math.random() - 0.5) * 0.025, 0, base.z + (Math.random() - 0.5) * 0.025);
        p.rotation.z = (Math.random() - 0.5) * 0.03;
      } else {
        p.position.set(base.x, 0, base.z);
        p.rotation.z = 0;
      }
    }
  };
})(window.CK);
