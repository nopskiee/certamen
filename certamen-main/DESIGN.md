# Certamen — Design (diturunkan dari `public/styles.css`)

## Tipografi
Geist (variabel, 300-700). Judul bobot 400, ukuran besar, letter-spacing -.035 sampai -.045em, `text-wrap: balance`. Tubuh teks bobot 400-600. Angka memakai `.num` (tabular-nums). H1 `clamp(2.3rem, 6vw, 4rem)`.

## Warna (referensi: weaveos.com; dua tema setara)
| Token | Gelap | Terang |
|---|---|---|
| bg | #111111 | #F4F3F0 |
| card | #1A1A1A | #FFFFFF |
| text | #F4F3F0 | #131313 |
| muted | #A3A19B | #5E5C57 |
| accent | #6B9BFF (biru kobalt) | #1D4ED8 |
| accent-2 | #E8D5C4 | #131313 |
| good / bad / warn | #5BE38A / #FF6B7A / #FFC04D | #087A3F / #CF2A3D / #8A5200 |

Netral hangat, satu aksen biru kobalt yang dipakai hemat (sorotan, data, status aktif). Tombol utama = pil berwarna teks (terbalik terhadap latar), bukan aksen. Tanpa glow atau gradien latar.

## Bentuk dan ruang
Radius 14px (kartu), 10px (kontrol), tombol dan chip pil (999px). Lebar maks 1180px. Garis tipis `--line`, bayangan hanya untuk kartu hero dan dialog.

## Interaksi
Fokus: outline 3px `--accent-2`, offset 2px. Tautan lewati-ke-konten tersedia. Navigasi bawah (tabbar) untuk ponsel, nav atas untuk desktop. Toast `aria-live=polite`.

## Aturan
- Jangan menambah warna di luar token; tambahkan token di kedua tema.
- Status memakai teks + warna, tidak pernah warna saja.
- Ikon SVG satu keluarga (`.ico`), tanpa emoji dekoratif.

## Anti-generik (tipografi dan gaya)
- Geist Mono untuk semua label, angka, pil, tier, dan catatan sistem; Geist untuk teks dan judul.
- Radius kecil (4-8px). Hanya tombol utama/sekunder dan nav yang pil.
- Tanpa bayangan lembut, blur kaca, gradien kartu, atau latar tint berwarna pada status. Status = teks berwarna + garis tipis.
- Nav aktif = garis bawah aksen. Chip aktif = terbalik (teks/latar). Biru kobalt hanya untuk detail kecil.
- Judul kedua pada hero memakai warna muted, bukan aksen.
