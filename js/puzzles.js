// Teka-teki skakmat. Semua diverifikasi otomatis dengan pencari mat (tidak ada mat lebih cepat,
// langkah kunci unik). Sebagian pola klasik, sisanya diambil dari partai bot.
window.CK = window.CK || {};
window.CK.PUZZLES = [
 {
  "id": "m1-1",
  "n": 1,
  "title": "Mat lorong belakang",
  "fen": "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1",
  "line": [
   "a1a8"
  ]
 },
 {
  "id": "m1-2",
  "n": 1,
  "title": "Mat tercekik (smothered)",
  "fen": "6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1",
  "line": [
   "g5f7"
  ]
 },
 {
  "id": "m1-3",
  "n": 1,
  "title": "Mat Scholar",
  "fen": "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
  "line": [
   "h5f7"
  ]
 },
 {
  "id": "m1-4",
  "n": 1,
  "title": "Mat Fool (hitam jalan)",
  "fen": "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2",
  "line": [
   "d8h4"
  ]
 },
 {
  "id": "m1-5",
  "n": 1,
  "title": "Mat Arab",
  "fen": "7k/R7/5N2/8/8/8/8/6K1 w - - 0 1",
  "line": [
   "a7h7"
  ]
 },
 {
  "id": "m1-6",
  "n": 1,
  "title": "Lorong belakang (hitam jalan)",
  "fen": "3r2k1/8/8/8/8/8/5PPP/6K1 b - - 0 1",
  "line": [
   "d8d1"
  ]
 },
 {
  "id": "m1-7",
  "n": 1,
  "title": "Dari partai bot #7",
  "fen": "5R1R/5p2/5P1p/5P1P/8/2kpn3/4r3/2K5 b - - 6 59",
  "line": [
   "e2e1"
  ]
 },
 {
  "id": "m1-8",
  "n": 1,
  "title": "Dari partai bot #8",
  "fen": "2k1r3/1p1b4/1Q1Pp3/1P3p2/8/7p/3rBR2/4KNq1 w - - 3 43",
  "line": [
   "b6c7"
  ]
 },
 {
  "id": "m2-1",
  "n": 2,
  "title": "Korban menteri, mat tercekik",
  "fen": "4r2k/6pp/8/3Q2N1/8/1B6/5PPP/6K1 w - - 0 1",
  "line": [
   "d5g8",
   "e8g8",
   "g5f7"
  ]
 },
 {
  "id": "m2-2",
  "n": 2,
  "title": "Dari partai bot #2",
  "fen": "r1k3r1/p1p3p1/1p4B1/3Qp1P1/1BN5/1P6/P4P2/b4K2 w - - 11 37",
  "line": [
   "d5a8",
   "c8d7",
   "g6f5"
  ]
 },
 {
  "id": "m2-3",
  "n": 2,
  "title": "Dari partai bot #3",
  "fen": "1R4R1/5p2/5P1p/7P/1nk2P2/3p4/r3N3/3K4 b - - 5 55",
  "line": [
   "d3e2",
   "d1e1",
   "b4d3"
  ]
 },
 {
  "id": "m2-4",
  "n": 2,
  "title": "Dari partai bot #4",
  "fen": "5R1R/5p2/5P1p/3n1P1P/8/2kp4/4r3/3K4 b - - 4 58",
  "line": [
   "d5e3",
   "d1c1",
   "e2e1"
  ]
 },
 {
  "id": "m2-5",
  "n": 2,
  "title": "Dari partai bot #5",
  "fen": "3kr3/1p1b4/3Pp3/1P3p2/8/4Q2p/3rBR2/4KNq1 w - - 1 42",
  "line": [
   "e3b6",
   "d8c8",
   "b6c7"
  ]
 },
 {
  "id": "m2-6",
  "n": 2,
  "title": "Dari partai bot #6",
  "fen": "4kr2/2p2p2/1rp1p1p1/p3P2p/P3NP1n/1P2p2P/2P3P1/2KR2R1 w - - 2 28",
  "line": [
   "e4f6",
   "e8e7",
   "d1d7"
  ]
 },
 {
  "id": "m2-7",
  "n": 2,
  "title": "Dari partai bot #7",
  "fen": "rqk1nb2/ppp1pN1r/2n5/3p4/1P1P2p1/2P1P3/P2N1PPP/R1BQ2KR w - - 0 19",
  "line": [
   "d1g4",
   "e7e6",
   "g4e6"
  ]
 },
 {
  "id": "m2-8",
  "n": 2,
  "title": "Dari partai bot #8",
  "fen": "k6r/2p2p2/2P1b3/6Bp/P3q1pP/R2p2P1/6P1/3K2R1 b - - 4 36",
  "line": [
   "e4e2",
   "d1c1",
   "e2c2"
  ]
 },
 {
  "id": "m2-9",
  "n": 2,
  "title": "Dari partai bot #9",
  "fen": "k6r/2p2p2/2q1b3/6Bp/P5pP/3p2P1/6P1/R2K2R1 b - - 1 37",
  "line": [
   "c6c2",
   "d1e1",
   "c2e2"
  ]
 },
 {
  "id": "m3-1",
  "n": 3,
  "title": "Dari partai bot #1",
  "fen": "5rr1/p1p3p1/1p3k2/3Bp3/1BN3P1/1P6/P4P1Q/b4K2 w - - 3 31",
  "line": [
   "h2h4",
   "f6g6",
   "h4h5",
   "g6f6",
   "h5f5"
  ]
 },
 {
  "id": "m3-2",
  "n": 3,
  "title": "Dari partai bot #2",
  "fen": "r3k1r1/p1p3p1/1p6/4p1P1/1BN1B3/1P3Q2/P4P2/b4K2 w - - 7 35",
  "line": [
   "e4c6",
   "e8d8",
   "f3d5",
   "d8c8",
   "d5g8"
  ]
 },
 {
  "id": "m3-3",
  "n": 3,
  "title": "Dari partai bot #3",
  "fen": "r1bq1bn1/pp2pppr/2p2k1p/8/P1NPP2P/5NBR/1Q3PB1/3R1K2 w - - 1 19",
  "line": [
   "d4d5",
   "e7e5",
   "b2e5",
   "f6g6",
   "h4h5"
  ]
 },
 {
  "id": "m3-4",
  "n": 3,
  "title": "Dari partai bot #4",
  "fen": "rqk1nb2/ppp1pN1r/2n5/3p3p/1P1P2b1/2P1P3/P2NBPPP/R1BQ2KR w - - 1 18",
  "line": [
   "e2g4",
   "h5g4",
   "d1g4",
   "e7e6",
   "g4e6"
  ]
 },
 {
  "id": "m3-5",
  "n": 3,
  "title": "Dari partai bot #5",
  "fen": "7r/5k1p/p5p1/P1bP1p2/5P2/P5NP/5rP1/1K4R1 b - - 0 39",
  "line": [
   "h8b8",
   "b1c1",
   "c5e3",
   "c1d1",
   "b8b1"
  ]
 },
 {
  "id": "m3-6",
  "n": 3,
  "title": "Dari partai bot #6",
  "fen": "8/8/1R6/1P1kp3/7P/2r5/4p2P/1K6 b - - 0 57",
  "line": [
   "e2e1q",
   "b1b2",
   "e1c1",
   "b2a2",
   "c3a3"
  ]
 },
 {
  "id": "m3-7",
  "n": 3,
  "title": "Dari partai bot #7",
  "fen": "1k1B4/1b6/8/1p2p2p/4P1n1/6P1/R5K1/1r6 b - - 1 57",
  "line": [
   "b7e4",
   "g2h3",
   "b1h1",
   "a2h2",
   "h1h2"
  ]
 }
];
