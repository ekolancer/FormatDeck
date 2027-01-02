# FormatDeck — Rencana implementasi

**Status:** stabilisasi sebelum rilis. Verifikasi header di Cloudflare dan pengujian lintas browser masih terbuka. **Tujuan rilis pertama:** hasil format tidak mengubah data diam-diam, editor tetap responsif, dan input tetap lokal.

Pertahankan arsitektur statis, 33 tool, navigasi hash, impor UTF-8 hingga 5 MiB, serta pengaturan sementara sesuai [PRODUCT.md](./PRODUCT.md). Tidak perlu API, akun, database, atau pengiriman telemetri. Angka performa di bawah adalah target awal, bukan hasil produksi.

## Urutan pengerjaan

| Tahap | Prioritas | Prasyarat | Hasil yang ditinjau |
|---|---|---|---|
| 1. Pengujian dan integritas data | P0 | Tidak ada | CI dan perbaikan per format |
| 2. Responsivitas | P1 | Baseline tahap 1 | Pengukuran sebelum/sesudah dan pembatalan proses — selesai; ambang awal masih perlu profiling perangkat nyata |
| 3. Keamanan dan privasi | P1 | Tes dasar tahap 1 | Kebijakan preview dan verifikasi deployment |
| 4. Muatan awal | P1 | Baseline tahap 1 | Bundle workspace terpisah dari animasi |
| 5. Editor | P1 | Status pemrosesan tahap 2 | Pengeditan tanpa kehilangan input |
| 6. Alur antartool | P2 | Tahap 1 dan 5 | Saran format, transfer hasil, dan perbandingan |
| 7. Perluasan tool | P2 | Persetujuan produk dan tahap 1 | Konversi dan visualisasi tambahan |
| 8. Offline dan lintas perangkat | P3 | Keputusan produk terpisah | Offline opsional tersedia. Sinkronisasi di luar cakupan. |

Tahap 2–4 bisa berjalan paralel setelah tes dasar tersedia. Sebelum rilis, uji kebijakan keamanan tahap 3 bersama worker tahap 2 dan pemuatan modul tahap 4. Pisahkan perubahan menjadi PR kecil agar setiap perbaikan bisa dirilis atau dibatalkan sendiri.

## 1. Pengujian dan integritas data

**Baseline demo.** [Tes landing](./tests/landing.mjs) memeriksa keadaan awal tanpa hasil. [Tes katalog](./tests/catalog-browser.mjs) memeriksa hasil setelah demo aktif di browser.

- [x] Tetapkan apa yang harus terlihat sebelum dan sesudah demo aktif. Uji markup awal secara statis; uji contoh valid, input tidak valid, lalu pemulihan di browser. Jangan sekadar menghapus assertion gagal.
- [x] Satukan tiga skrip tes dalam perintah `npm test`. Tambahkan CI untuk `npm ci`, tes, build, dan pemeriksaan browser pada hasil build. Gunakan data sintetis saja.
- [ ] Catat ukuran JS awal `/` dan `/#json` secara terpisah, durasi pengolahan, tugas main thread lebih dari 50 ms, dan penggunaan memori untuk input kecil, 256 KiB, 1 MiB, dan 5 MiB. Catat browser dan perangkat agar hasil bisa dibandingkan.

**PR 2–4 — satu kelompok format per PR.** Tambahkan kasus gagal di [tes processing](./tests/processing.mjs) sebelum mengubah [processing.ts](./src/processing.ts) atau [tools.ts](./src/tools.ts). Pastikan demo dan editor memakai aturan yang sama jika keduanya menyediakan format tersebut.

| PR | Perubahan | Kriteria penerimaan |
|---|---|---|
| 2. JSON | Gunakan formatter berbasis token yang memvalidasi sintaks tanpa mengonversi angka ke `Number`. Deteksi kunci duplikat per objek; tampilkan peringatan tanpa membuang pasangan. | `9007199254740993`, `1e400`, `-0`, urutan kunci dan kedua nilai duplikat tetap ada dalam mode indentasi dan minify. Lokasi error tetap akurat. |
| 3. YAML dan CSV | Format dokumen YAML langsung tanpa perantara objek JS. Tangani newline dalam sel Markdown, karakter `|`, serta diagnostik parser CSV. | Komentar dan anchor YAML tetap ada. Sel multiline tetap satu baris tabel. CSV dengan kutip tidak tertutup tidak dilaporkan berhasil. |
| 4. Base64 | Hindari menyebarkan seluruh buffer sebagai argumen. Gunakan API native bila tersedia dan fallback bertahap dengan batas blok yang benar. | Teks UTF-8 termasuk emoji dapat dikodekan dan dipulihkan persis pada 256 KiB dan 5 MiB. Uji panjang di sekitar batas blok. |

**Syarat rilis:** seluruh tes dan build lulus. Jika suatu format belum dapat diproses tanpa kehilangan informasi, tampilkan penjelasan dan pertahankan input; jangan tawarkan hasil rusak untuk disalin.

## 2. Responsivitas dan penggunaan memori

**Pengukuran lokal.** Pada Chromium 156 di Linux cloud dengan viewport 390 × 844, satu percobaan Playwright `fill` untuk 2.100 baris angka memerlukan 19,69 detik di textarea polos dan 17,79 detik di Text Cleaner. Tempel lewat clipboard di Text Cleaner memerlukan 0,53 detik sampai nilai input cocok. Ini mengukur cara memasukkan data. Waktu pemrosesan hasil dan performa perangkat fisik perlu diukur terpisah. Tes regresi memeriksa seluruh hasil pengurutan serta batas Text Diff dengan timeout standar 10 detik.

- [x] Ganti matriks number bersarang Text Diff dengan satu `Uint32Array`; pertahankan batas kerja 4 juta sel. Tambah regressions untuk input kosong, format keliru, duplikasi, dan batas.
- [x] Pindahkan Text Diff ke worker mulai 40.000 sel atau input 64 KiB; Text Cleaner, JSON, YAML, SQL, CSV dan Base64 ke worker mulai 65.536 unit kode UTF-16. Input yang lebih kecil tetap jalankan jalur langsung.
- [x] Batalkan worker saat input/pengaturan/tool berubah atau saat pengguna memilih **Batalkan proses**. Abaikan hasil basi; pertahankan input. Worker punya timeout 30 detik dan tidak mengulang pekerjaan berat di main thread.
- [x] Gunakan `Set` untuk deteksi kunci berulang `.env`.
- [ ] Profilkan beban, latensi input dan memori pada Chrome/Firefox/Safari desktop serta mobile dengan input representatif 64 KiB, 256 KiB, 1 MiB dan 5 MiB. Bandingkan satu baris panjang dengan banyak baris. Kalibrasi ambang dari data nyata sebelum menurunkannya. Pastikan worker tidak mengunci jalur UI.
- [ ] Lengkapi uji browser untuk pembatalan, pergantian input, dan pemulihan setelah timeout atau kegagalan worker. Tes browser sudah memeriksa worker nyata dan hasil akhir JSON serta Text Cleaner.
- [ ] Kurangi alokasi nomor baris dan ukur batas pratinjau terpisah dari hasil penuh.

**Lulus jika:** tes unit, build worker, dan cek browser menyatakan hasil tetap benar; mengetik atau berpindah tool tidak menampilkan hasil basi; cancel/timeout menjaga input; pekerjaan berikutnya sukses. Verifikasi target tugas utama di bawah 50 ms lewat profiler browser pada perangkat yang dicatat. Ambang ukuran worker saat ini heuristik; belum dianggap target performa terukur.

## 3. Keamanan dan privasi

- [x] Pisahkan CSP halaman utama dan pratinjau. Pratinjau default memblokir skrip, sumber jaringan, serta navigasi tautan. JavaScript HTML hanya berjalan setelah persetujuan per input, di iframe tanpa akses same-origin.
- [x] Sajikan font lokal berlisensi SIL OFL. Validasi favorit sebagai ID tool; input dan hasil tidak masuk ke URL, penyimpanan, atau telemetri aplikasi. Aktifkan pembaruan dependensi dan pin GitHub Actions ke commit.
- [x] Uji build produksi di Chromium dengan simulasi header Pages dan input sintetis. Verifikasi request jaringan, pemrosesan Regex dan JSON dengan worker, pratinjau Markdown/WhatsApp/LaTeX/Mermaid/HTML, salin, unduh, serta pemulihan favorit tidak valid.
- [ ] Verifikasi header respons setelah build Phase 3 terpasang di Cloudflare Workers. Uji CSP Report-Only di staging tanpa endpoint pelaporan, lalu ulangi smoke test dengan kebijakan final. Aktifkan HSTS hanya setelah cakupan HTTPS terkonfirmasi.

**Status:** implementasi dan verifikasi lokal selesai. Smoke test untuk deployment tersedia melalui `FORMATDECK_BASE_URL` (lihat [README.md](./README.md)). Cek 28 Desember 2026: [deployment FormatDeck](https://formatdeck.eko-lancer.workers.dev/) masih menyajikan build lama tanpa CSP; `/preview/` menyajikan landing, bukan dokumen perantara. Verifikasi edge menunggu deploy Phase 3.

## 4. Muatan awal dan rendering

- [x] Pisahkan landing dan workspace di [main.tsx](./src/main.tsx). Three.js hanya diminta saat visual terlihat, tab aktif, viewport minimal 640 px, animasi diizinkan, dan konteks WebGL2 tersedia.
- [x] Jeda animasi di luar viewport atau saat tab tersembunyi. Pertahankan tampilan statis jika WebGL atau modul visual gagal. Showcase hanya menggambar ulang saat perlu.
- [x] Validasi ulang HTML dan aset tanpa hash. Simpan aset build ber-hash selama satu tahun. Jika parser gagal dimuat, editor mempertahankan input dan menawarkan tab baru tanpa reload otomatis.

Pengukuran lokal `/#json`: median lima cold load dengan Chromium 161, viewport 1280 × 800, CPU diperlambat 4×. Sampel memakai parser JSON sampai hasil pertama tampil. Latensi adalah durasi interaksi keyboard yang tercatat, bukan INP pengguna produksi.

| Metrik | Sebelum | Phase 4 |
|---|---:|---:|
| JavaScript kumulatif (gzip) | 226.112 byte | 90.677 byte |
| LCP | 468 ms | 456 ms |
| CLS | 0,0232 | 0,0232 |
| Latensi interaksi | 32 ms | 32 ms |

**Status:** target kurang dari 120 kB gzip lulus; `/#json` tidak mengunduh landing atau Three.js. Regresi Chromium mencakup pemisahan chunk, cache, fallback visual, dan pemulihan input. Header cache edge baru bisa diverifikasi setelah build dipasang di Cloudflare.

## 5. Editor dan perlindungan input

- [x] Lindungi input yang berubah saat berpindah lewat tautan, palet perintah, pemilih mobile, atau Back/Forward. Batal mempertahankan URL dan isi editor. Browser juga diberi peringatan saat halaman ditutup atau dimuat ulang.
- [x] Tambahkan cari/ganti literal, undo/redo dalam memori, word wrap, statistik baris dan byte, layar penuh, serta slider panel yang bisa dipakai dengan keyboard. Tetap gunakan textarea native.
- [x] Perluas `Ctrl/Cmd+K` dengan alias dan aksi editor. Pertahankan pintasan sistem yang tidak terkait dan kembalikan fokus saat dialog ditutup.

**Status:** alur editor, batal navigasi, dan impor/unduh pada ukuran desktop serta mobile lulus di Chromium, Firefox, dan WebKit lokal. Tes Chromium juga mencakup clipboard dan anggaran bundle Phase 4. Tidak ada draft persisten.

## 6. Alur antartool

- [x] **Deteksi format:** pakai heuristik lokal pada sampel maksimal 8.192 unit teks. Tampilkan semua kandidat tanpa navigasi otomatis.
- [x] **Buka hasil dengan…:** JSON ke YAML/TypeScript dan teks WhatsApp ke Text Cleaner. Transfer sekali dalam memori, hanya atas pilihan pengguna. Hasil lama, hasil tidak valid, dan JSON berkunci duplikat tidak diteruskan.
- [x] **Bandingkan:** tampilkan diff per baris di worker dengan batas 4 juta sel Text Diff. Tidak ada klaim kesetaraan semantik.

**Status:** regresi mencakup pilihan format ambigu, batal pindah tanpa kehilangan input, blokir hasil lama, transfer sekali, dan alur impor JSON sampai unduh YAML tanpa membulatkan angka.

## 7. Tool data tambahan

- [x] **Gelombang pertama:** JSON Tree Viewer, JSON ↔ CSV, dan YAML ke JSON. Pengguna menyetujui angka/boolean pada JSON ke CSV dengan peringatan perubahan tipe; `null` dan struktur bersarang ditolak. Output CSV ke JSON seluruhnya bertipe string. Konversi YAML menolak bentuk yang tidak dapat direpresentasikan secara aman dalam JSON.
- [x] **Gelombang kedua:** JSON Schema Validator Draft-07 dengan referensi lokal, JSONPath Explorer RFC 9535 dengan lokasi dan nilai, serta Cron Builder lima kolom dengan preset dan pratinjau jadwal per zona waktu. Pemrosesan di browser melalui worker; tidak ada eksekusi jadwal atau permintaan schema eksternal.

## 8. Offline dan lintas perangkat

Mode offline menyimpan aset publik dari daftar build berversi. Tes Chromium memeriksa isi cache, pemrosesan JSON besar tanpa koneksi serta penghapusan cache. Sinkronisasi akun atau dokumen perlu keputusan arsitektur dan privasi terpisah; tidak termasuk rilis ini.

## Checklist setiap rilis

- [ ] Tes regresi terkait, build produksi dan pemeriksaan browser lulus. Uji Chromium, Firefox dan WebKit untuk perubahan pada editor atau sandbox.
- [ ] Catat perbandingan sebelum/sesudah untuk perubahan kinerja. Jangan memakai input pengguna sebagai fixture atau log.
- [ ] Perbarui [README.md](./README.md) untuk perilaku, batas atau perintah baru. Verifikasi deployment pratinjau sebelum promosi.
- [ ] Jika ada perubahan data diam-diam, input hilang, atau konten terkirim keluar tanpa persetujuan, hentikan rilis dan kembalikan versi stabil terakhir.

## Sprint 2 — hasil verifikasi lokal

Animasi latar kembali di ketiga halaman. Kontrol jeda dibagikan antarhalaman dan preferensi pengurangan gerakan tetap dihormati. Build memeriksa variabel dan parameter TypeScript yang tidak digunakan.

Pada Chromium 156 dengan input JSON sintetis 70.000 karakter, skrip worker dan impor yang diminta turun dari 1.236.464 ke 14.100 byte gzip setelah pemisahan modul ES. Total aset di disk naik dari sekitar 8,6 ke 9,0 MiB. Anggaran regresi worker JSON adalah 100.000 byte gzip.

| Lighthouse 13.9.1 mobile lokal | Performa | Aksesibilitas | LCP | TBT | CLS |
| --- | ---: | ---: | ---: | ---: | ---: |
| Beranda | 98 | 100 | 2,3 dtk | 90 ms | 0 |
| Tools | 99 | 100 | 2,1 dtk | 40 ms | 0 |
| Editor JSON | 97 | 100 | 2,1 dtk | 180 ms | 0 |

Tools mendapat 90 saat CPU dipakai bersama dan 99 saat diuji ulang sendiri. Angka ini merupakan simulasi lokal. INP pengguna nyata, perangkat fisik, dan pemeriksaan manual pembaca layar masih perlu diverifikasi.

## Sprint 3 — alur dokumen

- Tab per tool memisahkan input, pengaturan dan riwayat tanpa menyimpan draf ke disk.
- Palet mendukung navigasi panah, pilihan bahasa Indonesia atau Inggris, dan mode offline opsional. Kontrol tab juga tersedia melalui pintasan.
- Saran tambahan mencakup Mermaid, .env, timestamp Unix, JWT dan CIDR IPv4. Deteksi hanya mengusulkan tool. Pengguna tetap memilih sebelum data diproses oleh tool lain.
- Lihat [petunjuk penggunaan](README.md#tab-bahasa-dan-pintasan) serta [pengujian dokumen](tests/documents-browser.mjs).
