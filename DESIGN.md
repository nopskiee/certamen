# SmartCourt — Design (diturunkan dari `public/styles.css`)

## Tipografi
Archivo (variabel, lebar 62–125, bobot 400–900). Judul memakai `font-stretch: 112%`, bobot 800–850, letter-spacing −.02em, `text-wrap: balance`. Angka memakai `.num` (tabular-nums). H1 `clamp(2.1rem, 5.2vw, 3.7rem)`.

## Warna (dua tema setara)
| Token | Gelap | Terang |
|---|---|---|
| bg | #0B1220 | #F7F9FC |
| card | #14213A | #FFFFFF |
| text | #F2F5FA | #101828 |
| muted | #9AA9C2 | #536380 |
| accent | #B6F23A (lime) | #1E4FD8 (biru) |
| accent-2 | #5AD1FF | #E5620A |
| good / bad / warn | #5BE38A / #FF6B7A / #FFC04D | #0B8A4A / #CF2A3D / #9A5B00 |

Aksen berganti per tema, bukan hanya digelapkan. Teks di atas aksen memakai `--on-accent`.

## Bentuk dan ruang
Radius 16px (kartu) dan 10px (kontrol). Lebar maks 1180px, padding horizontal 20px. Topbar lengket 64px dengan blur. Latar memakai dua glow radial tetap (`--glow`).

## Interaksi
Fokus: outline 3px `--accent-2`, offset 2px. Tautan lewati-ke-konten tersedia. Navigasi bawah (tabbar) untuk ponsel, nav atas untuk desktop. Toast `aria-live=polite`.

## Aturan
- Jangan menambah warna di luar token; tambahkan token di kedua tema.
- Status memakai teks + warna, tidak pernah warna saja.
- Ikon SVG satu keluarga (`.ico`), tanpa emoji dekoratif.
