# Certamen - Court & Sparring Matchmaker

Website full-stack untuk **booking lapangan olahraga** dan **mencari lawan sparring** berdasarkan
rating Elo, riwayat fair play, dan lokasi terdekat. Multi olahraga (badminton, futsal, padel, tenis, basket),
mode gelap & terang, UI berbahasa Indonesia.

## Menjalankan

Butuh **Node.js >= 22.13** (memakai `node:sqlite` bawaan — tanpa `npm install`, tanpa dependensi).

```bash
node server.js          # http://localhost:3000   (ubah dengan PORT=4000)
node test/api.test.js   # tes end-to-end API (30 pemeriksaan)
```

Akun demo: `demo@smartcourt.id` / `demo1234`. Database tersimpan di `data/smartcourt.db`
(hapus file itu untuk reset; `DB_PATH` mengubah lokasinya).

## Algoritma matchmaking

Untuk setiap permintaan sparring terbuka yang waktunya beririsan dan berada dalam radius:

```
skill = 1 − |ΔElo| / 400
fair  = skor fair play / 100
dekat = 1 − jarak / jarak_maks
kecocokan = 45·skill + 25·fair + 30·dekat        (0–100)
peluang menang = 1 / (1 + 10^((Elo lawan − Elo kamu) / 400))
```

- **Elo**: `R' = R + K·(S − E)`, K = 40 (< 10 laga), 28 (< 30 laga), 20 setelahnya. Awal: Pemula 1000 / Menengah 1200 / Mahir 1400.
  Rating hanya berubah **sekali**, setelah lawan menyetujui hasil; hasil yang disengketakan tidak mengubah rating.
- **Fair play** (0–100): rata-rata bintang × 20 dengan prior Bayesian (4 penilaian semu bernilai 4,2). Tag negatif
  ("curang", "tidak hadir") menurunkan bobot bintang; batal mendadak (< 3 jam) dihitung 1 bintang.
- **Jarak**: Haversine dari lokasi (area atau GPS). Usulan lapangan dipilih dari venue terdekat ke titik tengah kedua pemain.
- Double booking dicegah di level database (`slots` dengan PRIMARY KEY court+tanggal+jam).

## Struktur

```
server.js        HTTP server + router + keamanan dasar (cookie HttpOnly, cek Origin/JSON, throttle login)
lib/domain.js    logika bisnis (booking, matchmaking, alur pertandingan, Elo, fair play)
lib/elo.js       rumus Elo   · lib/seed.js data awal & penyegaran harian · lib/db.js skema SQLite
public/          SPA vanilla JS (core, pages-*, motion.js, styles.css)
public/vendor/   GSAP 3.15 + ScrollTrigger (lisensi "no charge") dan Lenis 1.3 (MIT) — salinan dist dari paket npm; tanpa npm install
test/api.test.js tes alur penuh
```

## Catatan mode demo

- Pembayaran **disimulasikan** (tidak ada gateway).
- Pemain berlabel **Simulasi** otomatis menerima tantangan dan menyetujui hasil. Permintaan sparring mereka
  dan keterisian lapangan dibuat ulang relatif terhadap hari ini setiap server start dan tiap jam.
- Laporan hasil bisa dikirim kapan saja (tidak menunggu jam main selesai).
- Sparring dimodelkan 1 lawan 1 (olahraga tim memakai rating kapten).
- Cookie sesi belum `Secure`; pasang di belakang HTTPS (reverse proxy) untuk produksi.
