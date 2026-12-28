# FormatDeck — Rencana implementasi

**Status:** usulan, belum diimplementasikan. **Tujuan rilis pertama:** hasil format tidak mengubah data diam-diam, editor tetap responsif, dan input tetap lokal.

Pertahankan arsitektur statis, 26 tool, navigasi hash, impor UTF-8 hingga 5 MiB, serta pengaturan sementara sesuai [PRODUCT.md](./PRODUCT.md). Tidak perlu API, akun, database, atau pengiriman telemetri. Angka performa di bawah adalah target awal, bukan hasil produksi.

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
| 8. Offline dan lintas perangkat | P3 | Keputusan produk terpisah | Studi kebutuhan, bukan komitmen implementasi |

Tahap 2–4 bisa berjalan paralel setelah tes dasar tersedia. Sebelum rilis, uji kebijakan keamanan tahap 3 bersama worker tahap 2 dan pemuatan modul tahap 4. Pisahkan perubahan menjadi PR kecil agar setiap perbaikan bisa dirilis atau dibatalkan sendiri.

## 1. Pengujian dan integritas data

**PR 1 — pulihkan baseline.** [Tes landing](./tests/landing.mjs) mengharapkan `JSON valid` saat render statis, sedangkan [Hero](./src/Hero.tsx) menghitung hasil setelah komponen aktif di browser.

- [ ] Tetapkan apa yang harus terlihat sebelum dan sesudah demo aktif. Uji markup awal secara statis; uji contoh valid, input tidak valid, lalu pemulihan di browser. Jangan sekadar menghapus assertion gagal.
- [ ] Satukan tiga skrip tes dalam perintah `npm test`. Tambahkan CI untuk `npm ci`, tes, build, dan pemeriksaan browser pada hasil build. Gunakan data sintetis saja.
- [ ] Catat ukuran JS awal `/` dan `/#json` secara terpisah, durasi pengolahan, tugas main thread lebih dari 50 ms, dan penggunaan memori untuk input kecil, 256 KiB, 1 MiB, dan 5 MiB. Catat browser dan perangkat agar hasil bisa dibandingkan.

**PR 2–4 — satu kelompok format per PR.** Tambahkan kasus gagal di [tes processing](./tests/processing.mjs) sebelum mengubah [processing.ts](./src/processing.ts) atau [tools.ts](./src/tools.ts). Pastikan demo dan editor memakai aturan yang sama jika keduanya menyediakan format tersebut.

| PR | Perubahan | Kriteria penerimaan |
|---|---|---|
| 2. JSON | Gunakan formatter berbasis token yang memvalidasi sintaks tanpa mengonversi angka ke `Number`. Deteksi kunci duplikat per objek; tampilkan peringatan tanpa membuang pasangan. | `9007199254740993`, `1e400`, `-0`, urutan kunci dan kedua nilai duplikat tetap ada dalam mode indentasi dan minify. Lokasi error tetap akurat. |
| 3. YAML dan CSV | Format dokumen YAML langsung tanpa perantara objek JS. Tangani newline dalam sel Markdown, karakter `|`, serta diagnostik parser CSV. | Komentar dan anchor YAML tetap ada. Sel multiline tetap satu baris tabel. CSV dengan kutip tidak tertutup tidak dilaporkan berhasil. |
| 4. Base64 | Hindari menyebarkan seluruh buffer sebagai argumen. Gunakan API native bila tersedia dan fallback bertahap dengan batas blok yang benar. | Teks UTF-8 termasuk emoji dapat dikodekan dan dipulihkan persis pada 256 KiB dan 5 MiB. Uji panjang di sekitar batas blok. |

**Syarat rilis:** seluruh tes dan build lulus. Jika suatu format belum dapat diproses tanpa kehilangan informasi, tampilkan penjelasan dan pertahankan input; jangan tawarkan hasil rusak untuk disalin.

## 2. Responsivitas dan penggunaan memori

- [x] Ganti matriks number bersarang Text Diff dengan satu `Uint32Array`; pertahankan batas kerja 4 juta sel. Tambah regressions untuk input kosong, format keliru, duplikasi, dan batas.
- [x] Pindahkan Text Diff ke worker mulai 40.000 sel atau input 64 KiB; JSON, YAML, SQL, CSV dan Base64 ke worker mulai 64 KiB. Input yang lebih kecil tetap jalankan jalur langsung.
- [x] Batalkan worker saat input/pengaturan/tool berubah atau saat pengguna memilih **Batalkan proses**. Abaikan hasil basi; pertahankan input. Worker punya timeout 30 detik dan tidak mengulang pekerjaan berat di main thread.
- [x] Gunakan `Set` untuk deteksi kunci berulang `.env`.
- [ ] Profilkan beban, latensi input dan memori pada Chrome/Firefox/Safari desktop serta mobile dengan input representatif 64 KiB, 256 KiB, 1 MiB dan 5 MiB. Bandingkan satu baris panjang dengan banyak baris. Kalibrasi ambang dari data nyata sebelum menurunkannya. Pastikan worker tidak mengunci jalur UI.
- [ ] Tambahkan uji browser untuk worker nyata, hasil akhir, pembatalan, pergantian input, dan pemulihan setelah timeout/kegagalan worker. Unit test saat ini memverifikasi siklus client dengan worker tiruan; browser integration test belum ditambahkan.
- [ ] Kurangi alokasi nomor baris dan ukur batas pratinjau terpisah dari hasil penuh.

**Lulus jika:** tes unit, build worker, dan cek browser menyatakan hasil tetap benar; mengetik atau berpindah tool tidak menampilkan hasil basi; cancel/timeout menjaga input; pekerjaan berikutnya sukses. Verifikasi target tugas utama di bawah 50 ms lewat profiler browser pada perangkat yang dicatat. Ambang ukuran worker saat ini heuristik; belum dianggap target performa terukur.

## 3. Keamanan dan privasi

- [ ] Inventarisasi header aktual pada deployment pratinjau dan produksi. Konfigurasi hosting belum dapat disimpulkan dari repository. Evaluasi CSP, `frame-ancestors`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` dan HSTS setelah cakupan HTTPS terkonfirmasi.
- [ ] Pisahkan kebijakan halaman utama dari konten `srcDoc`. Pertahankan sandbox tanpa akses same-origin. Blokir pemuatan sumber eksternal oleh konten preview secara default. Untuk HTML, usulkan JavaScript nonaktif sampai pengguna memilih menjalankannya; minta persetujuan karena perilaku saat ini mengizinkan skrip.
- [ ] Uji CSP dalam mode pelaporan di staging sebelum penegakan. Gunakan konten sintetis dan jangan kirim cuplikan input dalam laporan. Verifikasi worker Regex, parser dinamis, Mermaid, KaTeX, Markdown, HTML, salin dan unduh.
- [ ] Gunakan font lokal berlisensi sesuai atau font sistem. Validasi struktur favorit dari penyimpanan lokal. Pastikan pesan diagnostik, URL dan log tidak menyimpan isi file atau hasil. Tinjau pembaruan dependensi lewat CI.

**Lulus jika:** tes jaringan tidak menemukan permintaan eksternal yang dipicu konten preview dengan pengaturan default. Input tidak tersimpan setelah sesi. Header aktual diverifikasi pada respons deployment, bukan hanya berkas konfigurasi.

## 4. Muatan awal dan rendering

- [ ] Pisahkan landing dan workspace di [main.tsx](./src/main.tsx). Muat Three.js hanya ketika visual [Hero](./src/Hero.tsx) atau [showcase](./src/LandingSections.tsx) terlihat dan perangkat mendukungnya.
- [ ] Hentikan animasi di luar viewport atau ketika tab tersembunyi. Sediakan tampilan statis jika WebGL gagal. Kegagalan modul visual tidak boleh memblokir editor.
- [ ] Gunakan cache jangka panjang hanya untuk aset ber-hash. Pastikan HTML memeriksa versi terbaru. Jika modul gagal setelah deployment, sediakan pemulihan tanpa reload otomatis yang menghapus input.

**Lulus jika:** buka langsung `/#json` dengan cache kosong tanpa unduhan Three.js. Bandingkan dengan baseline build sebelumnya (entry 220,67 kB gzip). Target awal JS workspace kurang dari 120 kB gzip, dihitung dari seluruh JS yang dimuat sampai editor siap. Catat LCP, CLS dan latensi interaksi secara terpisah.

## 5. Editor dan perlindungan input

- [ ] Prioritaskan konfirmasi saat meninggalkan input yang sudah diedit, termasuk tautan, pencarian, pemilih mobile, serta Back/Forward. Membatalkan navigasi harus menjaga URL dan isi editor tetap konsisten.
- [ ] Tambahkan pencarian dan penggantian, undo/redo, word wrap, statistik baris dan byte, fullscreen serta pembagi panel dengan kontrol keyboard. Mulai dari textarea native; evaluasi editor tambahan hanya jika syntax highlighting atau folding membutuhkannya.
- [ ] Perluas `Ctrl/Cmd+K` dengan alias dan aksi. Pertahankan pintasan sistem dan akses tanpa mouse.

**Lulus jika:** alur impor, edit, batal pindah, salin dan unduh berfungsi di desktop dan mobile. Fokus kembali ke kontrol yang benar. Tidak ada draft persisten.

## 6. Alur antartool

- [ ] **Deteksi format:** gunakan sampel terbatas dan heuristik lokal. Berikan pilihan jika ambigu; jangan mengganti tool otomatis.
- [ ] **Buka hasil dengan…:** mulai dari JSON ke YAML dan JSON ke TypeScript. Transfer hanya hasil valid atas tindakan pengguna, lewat memori, bukan URL atau clipboard. Untuk WhatsApp gunakan teks asli, bukan HTML preview.
- [ ] **Bandingkan:** tampilkan perubahan input dan hasil dengan batas kerja Text Diff. Jangan menyatakan dua dokumen setara hanya berdasarkan tampilan.

**Lulus jika:** input ambigu tidak berpindah sendiri, hasil lama tidak dapat diteruskan, dan pembatalan tidak menghilangkan pekerjaan. Uji satu alur penuh dari impor sampai unduh.

## 7–8. Backlog dengan persetujuan produk

[PRODUCT.md](./PRODUCT.md) saat ini mengecualikan tool baru, draft, riwayat dan PWA. Revisi batasan secara eksplisit sebelum mengerjakan fitur tersebut.

1. **Gelombang pertama:** JSON Tree Viewer, JSON ↔ CSV, YAML ke JSON. Tentukan aturan untuk nilai kosong, tipe angka, objek bersarang dan data yang tidak bisa direpresentasikan tanpa kehilangan informasi.
2. **Gelombang kedua:** JSON Schema Validator, JSON Path dan Cron Builder dengan pratinjau jadwal serta zona waktu. Pilih berdasarkan kebutuhan pengguna yang dikonfirmasi.
3. **Offline:** evaluasi cache aset aplikasi saja, pembaruan versi dan pemulihan cache. Jangan cache dokumen pengguna. Sinkronisasi akun atau dokumen perlu keputusan arsitektur dan privasi terpisah; tidak termasuk rilis ini.

## Checklist setiap rilis

- [ ] Tes regresi terkait, build produksi dan pemeriksaan browser lulus. Uji Chromium, Firefox dan WebKit untuk perubahan pada editor atau sandbox.
- [ ] Catat perbandingan sebelum/sesudah untuk perubahan kinerja. Jangan memakai input pengguna sebagai fixture atau log.
- [ ] Perbarui [README.md](./README.md) untuk perilaku, batas atau perintah baru. Verifikasi deployment pratinjau sebelum promosi.
- [ ] Jika ada perubahan data diam-diam, input hilang, atau konten terkirim keluar tanpa persetujuan, hentikan rilis dan kembalikan versi stabil terakhir.
