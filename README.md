# Catur Kolosal

Game catur 3D di browser dengan bidak berupa patung prajurit batu raksasa yang benar-benar bertarung saat memakan bidak lawan. Suasananya terinspirasi adegan catur sihir di film fantasi: ruang batu gelap, bidak raksasa, dan bidak yang hancur berkeping-keping.

Dibuat dengan [three.js](https://threejs.org/) r128 (dimuat dari CDN). Tidak ada file gambar, model 3D, atau audio: semua tekstur, model, suara, dan musik dibuat langsung oleh kode.

## Fitur

**Mode permainan**
- **Lokal**: dua pemain bergantian di satu perangkat.
- **Lawan bot**: 5 level (Pemula sampai Ahli), dengan mesin catur buatan sendiri (alpha-beta + quiescence).
- **Online**: buat room dan bagikan kodenya ke lawan. Ada chat, penonton, dan main lagi. Mode ini memakai kapabilitas `room` milik artifact Claude, jadi hanya berjalan saat dibuka lewat link artifact Claude (lihat catatan di bawah).
- **Teka-teki**: 24 soal skakmat dalam 1–3 langkah, semuanya diverifikasi otomatis dengan pencari mat.
- **Tutorial**: 10 pelajaran interaktif (gerak tiap bidak, rokade, en passant, promosi, skakmat, pat).
- **Riwayat & statistik**: partai tersimpan di browser, bisa ditonton ulang, plus rekap menang/remis/kalah.
- **Rating Elo vs bot**: rating naik-turun sesuai hasil melawan bot, dan menyarankan level yang pas.

**Aturan catur lengkap**: rokade, en passant, promosi, skak/skakmat/pat, pengulangan 3 kali, aturan 50 langkah, materi tidak cukup, jam catur dengan tambahan detik, undo, tawaran remis, menyerah, ekspor PGN, saran langkah, dan analisis blunder setelah partai.

**Efek & visual**
- Bidak berupa patung prajurit: pion berpedang dan berperisai, benteng berlengan dengan palu perang, kuda dengan kesatria, gajah bertongkat, ratu dengan pedang dan bola sihir, serta raja dengan pedang besar.
- Dua gaya tangkapan: **Anime** (garis tinta, aura, garis kecepatan, impact frame) dan **Barbar** (guncangan berat, debu, percikan api, retakan).
- Serangan khas tiap bidak dengan kamera sinematik: close-up, kamera mengikuti penyerang, sudut rendah yang miring, jeda saat benturan, dan gerak lambat.
- Korban retak lalu pecah per bagian. Puingnya tersapu ke luar papan dan menumpuk di lantai.
- Bidak terasa hidup: bernapas, menoleh ke ancaman, dan gemetar saat diskak.
- Tiga tema (Ruang Batu, Aula Emas, Gua Kristal) dan musik latar ambient.
- Replay sorotan untuk 3 tangkapan paling dramatis.

## Kontrol

- **Klik** bidak lalu klik petak tujuan, atau **seret** bidak ke tujuan.
- **Klik kanan + seret** untuk memutar kamera; **scroll** untuk zoom.
- Di ponsel: ketuk atau seret bidak, dan pakai **dua jari** untuk memutar atau zoom kamera.
- Bidak yang menutupi petak yang ditunjuk otomatis jadi tembus pandang.

## Menjalankan secara lokal

Jalankan server statis apa saja dari folder ini, lalu buka di browser:

```bash
python -m http.server 5178
```

Lalu buka `http://localhost:5178`.

Jalankan lewat server seperti di atas, jangan membuka `index.html` langsung dari file. Bot memuat mesinnya ke Web Worker dengan `fetch`, dan browser umumnya membatasi `fetch` untuk halaman `file://`.

**Catatan mode online:** mode online memakai `window.claude.use("room")` yang hanya tersedia saat halaman dibuka sebagai artifact di claude.ai. Di salinan lokal atau di hosting lain, tab Online menampilkan pemberitahuan dan mode lainnya tetap berjalan normal.

## Struktur file

| File | Isi |
| --- | --- |
| `index.html` | Halaman, gaya tampilan, dan seluruh antarmuka |
| `js/chess.js` | Mesin aturan catur (langkah legal, SAN, FEN, PGN, hasil partai) |
| `js/ai.js` | Bot catur, saran langkah, analisis blunder (Web Worker) |
| `js/pieces.js` | Model patung prajurit dan rig lengan |
| `js/scene.js`, `js/board.js`, `js/themes.js`, `js/textures.js` | Ruangan, papan, tema, tekstur prosedural |
| `js/fx-capture.js`, `js/debris.js`, `js/camdir.js`, `js/fx-core.js` | Koreografi serangan, kehancuran, kamera sinematik, partikel |
| `js/moves3d.js`, `js/life.js`, `js/markers.js`, `js/input.js` | Animasi langkah, bidak hidup, penanda petak, kontrol klik/seret |
| `js/game.js`, `js/online.js` | Alur permainan, jam, undo, remis, mode online |
| `js/puzzles.js`, `js/modes.js`, `js/replay.js`, `js/records.js` | Teka-teki, tutorial, tonton ulang/sorotan, riwayat & Elo |
| `js/ui.js`, `js/ui2.js`, `js/audio.js`, `js/main.js` | Antarmuka, suara & musik, titik masuk |
