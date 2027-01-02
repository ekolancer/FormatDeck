# FormatDeck
Kumpulan 33 formatter, converter, dan viewer yang berjalan sepenuhnya di browser.

Beranda `/` menampilkan prosesor SVG interaktif, demo JSON/YAML/SQL/CSV, pratinjau WhatsApp dan Markdown, serta alur input–hasil–salin. Buka **Tools** di `/#tools` untuk mencari alat, memfilter kategori, atau menampilkan contoh pada kartu. Tombol **Buka formatter** membuka WhatsApp Formatter di `/#wa`; landing dan editor memakai tema hitam netral, font Inter, serta aksen biru sesuai [DESIGN.md](./DESIGN.md). Konten preview HTML tetap pada permukaan terang agar hasil dokumen terbaca. Pencarian tersedia lewat **Cari tool** atau `Ctrl/Cmd+K`, dengan tombol **Tutup** dan dukungan Escape. Pada layar kecil, editor menyediakan **Pilih tool**.

Komponen landing: `src/Landing.tsx` (susunan halaman), `src/Hero.tsx` (hero dan demo), dan `src/LandingSections.tsx` (showcase, katalog, alur kerja). Navigasi di `src/main.tsx` memuat landing dan workspace secara terpisah. Ilustrasi utama di `src/Processor.tsx` mengikuti penunjuk dan pilihan format. Animasi piksel tetap terlihat di beranda, halaman Tools dan editor. Tombol jeda di dekat prosesor atau di navigasi menghentikan gerakan di semua halaman sampai diputar kembali atau tab dimuat ulang. Preferensi pengurangan gerakan membuat ilustrasi statis. Three.js hanya dipakai untuk pratinjau di bawah demo pada layar yang mendukung WebGL2 mulai lebar 640 px. Konteks produk dan keputusan visual tercatat di [PRODUCT.md](./PRODUCT.md) dan [DESIGN.md](./DESIGN.md).

    npm install
    npm run dev
    npm run build   # hasil di dist/, siap untuk Cloudflare Pages
    npm test   # landing, formatter, UTF-8, editor, dan recovery

## Tab, bahasa dan pintasan

Setiap tool memiliki tab dokumen sendiri. Pilih **+ Tab baru** untuk bekerja dengan input kosong. Setiap dokumen menyimpan input, pengaturan, serta riwayat undo dalam memori. Titik di samping nama tab menandai perubahan. Menutup tab yang diedit memerlukan konfirmasi. Berpindah tool atau meninggalkan editor mengakhiri semua tab tool tersebut setelah konfirmasi jika ada perubahan. Simpan hasil sebelum memuat ulang. Izin JavaScript pada pratinjau HTML direset saat berpindah tab.

| Pintasan | Tindakan |
| --- | --- |
| Ctrl/Cmd+K atau Ctrl/Cmd+Shift+P | Buka palet perintah |
| ↑ / ↓ lalu Enter | Pilih dan jalankan perintah atau buka tool |
| Alt+N / Alt+W | Tambah tab / tutup tab aktif jika ada lebih dari satu |
| Alt+[ / Alt+] | Pindah ke tab sebelumnya / berikutnya |

Di **Cari tool**, pilih **Bahasa · English** atau **Language · Indonesia**. Pilihan bahasa disimpan di perangkat. Antarmuka utama, katalog dan kontrol editor tersedia dalam dua bahasa. Contoh, sebagian diagnostik parser, dan hasil tool berbahasa Indonesia tidak diterjemahkan otomatis.

## Akses offline

Jalankan `npm run build` dan sajikan seluruh `dist/` pada root HTTPS atau gunakan `npm run preview` di localhost. Build menghasilkan `sw.js` beserta daftar aset berversi. Mode offline tidak tersedia pada server pengembangan.

Saat daring, buka **Cari tool** dan pilih **Aktifkan offline**. Tunggu **Offline aktif** sebelum memutus koneksi. Gunakan menu instalasi browser jika tersedia. Cache berisi halaman aplikasi, perantara pratinjau, ikon, manifest, font dan modul build. Input, hasil, dan file yang dibuka tidak dimasukkan ke cache. Permintaan eksternal dan URL dengan parameter kueri tidak disimpan.

Setelah pembaruan terunduh, tutup seluruh tab FormatDeck untuk beralih versi. Pilih **Offline aktif · Nonaktifkan** untuk melepas service worker dan menghapus cache FormatDeck. Jika browser menghapus cache, nonaktifkan lalu aktifkan lagi saat daring.

## Workflow editor

- **Buka file** atau drag-and-drop ke panel editor: satu file UTF-8, maksimum **5 MiB**. BOM UTF-8 diterima; file biner atau encoding tidak valid ditolak tanpa mengubah input. Impor berikutnya meminta konfirmasi jika input sudah diedit atau berasal dari file sebelumnya. Batal/Escape mempertahankan input.
- **Unduh hasil** membuat file lokal sesuai tool: JSON, YAML, SQL, Markdown, HTML/SVG, atau teks. WhatsApp menyalin dan mengunduh teks bersintaks WhatsApp, bukan markup HTML preview. Proses berat otomatis dipindah ke worker, dengan tombol **Batalkan proses**.
- JSON mendukung indentasi 2/4 spasi, tab, dan minify tanpa mengonversi angka lewat JavaScript `Number`; kunci duplikat dipertahankan dan diberi peringatan di editor. YAML mempertahankan komentar dan integer besar; indentasi 2/4 spasi. CSV menolak baris tak konsisten dan kutip tidak valid, serta menangani sel multiline. Base64 mengonversi UTF-8 per blok dan mempertahankan U+FEFF di awal teks saat dekode. SQL mendukung PostgreSQL, MySQL, SQLite, Transact-SQL, SQL standar, serta pengaturan keyword dan indentasi. Case Converter menyediakan pilihan format teks tertentu atau semua format.
- Toolbar WhatsApp menyisipkan bold, italic, coret, monospace, atau kutipan pada seleksi input; tanpa seleksi, caret ditempatkan untuk melanjutkan pengetikan.
- Error JSON/YAML menampilkan baris/kolom jika tersedia dari parser. **Temukan error di input** memfokuskan dan memilih lokasi yang bermasalah. Tidak ada lokasi rekaan untuk error tanpa metadata.
- Editor mengonfirmasi perubahan input saat berpindah tool (termasuk Back/Forward) atau menutup maupun memuat ulang halaman. Membatalkan perpindahan mempertahankan URL dan isi editor. Salin atau unduh hasil tidak mengubah status perubahan input.
- **Cari dan ganti** mencocokkan teks literal dan membedakan huruf besar/kecil. **Urungkan/Ulangi** mencakup edit teks, penggantian, impor, dan toolbar WhatsApp (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`, atau `Ctrl+Y`). Kontrol editor juga mencakup word wrap, statistik baris dan byte UTF-8, layar penuh, serta slider lebar panel di desktop.
- **Palet perintah** (`Ctrl/Cmd+K`) mencari tool lewat nama atau alias seperti `beautify` dan `epoch`, serta menjalankan aksi editor seperti `undo`, `find`, dan `copy`.
- Input, hasil, pengaturan, dan riwayat undo/redo hanya berada dalam memori selama tool terbuka. Tidak ada draft persisten. Favorit tetap menyimpan ID tool saja.

Editor ada di `src/Workspace.tsx`; routing pemrosesan ada di `src/processing.ts`, Web Worker module di `src/processing.worker.ts`, dan klien serta ambang worker di `src/processing-client.ts`. Text Cleaner, JSON, YAML, SQL, CSV, dan Base64 dengan input minimal 65.536 unit kode UTF-16 memakai worker; Text Diff memakai worker mulai 40.000 sel kerja atau input 64 KiB. Input lebih kecil diproses langsung. Worker dihentikan saat input berubah atau proses dibatalkan, dengan batas waktu 30 detik. Input tetap di editor dan tidak disimpan sebagai draft. Worker memakai modul ES agar parser dimuat sesuai kebutuhan. Tes browser lokal membatasi skrip worker JSON beserta impor yang diminta saat pengujian di bawah 100.000 byte gzip. Base64 memproses byte per blok; Text Diff memakai matriks satu blok typed array yang dibatasi 4 juta sel. Regex tetap memakai worker dan timeout tersendiri.

## Tool data tambahan

- **JSON Tree Viewer** (`/#json-tree`): buka/tutup cabang dengan keyboard atau klik. Token angka dan kunci berulang tetap terlihat. Salin dan unduh memakai JSON asli. Pratinjau dibatasi 5.000 simpul dan kedalaman 100.
- **JSON ke CSV** (`/#json-csv`): menerima array objek datar dengan kolom yang sama dan nama kolom unik. String kosong dipertahankan; `null`, objek, dan array ditolak. Token angka dan boolean ditulis tanpa pembulatan, dengan peringatan bahwa CSV tidak membawa tipe dan spreadsheet bisa menafsirkan nilainya. Teks yang menyerupai formula ditolak, bukan diubah diam-diam.
- **CSV ke JSON** (`/#csv-json`): wajib punya header dengan nama kolom unik dan tidak kosong, serta minimal satu record. Setiap nilai menjadi string, termasuk sel kosong, `0012`, dan `true`. Koma, titik koma, dan tab terdeteksi otomatis; kolom tak konsisten ditolak.
- **YAML ke JSON** (`/#yaml-json`): menerima satu dokumen YAML 1.2 dengan kunci teks. Nilai JSON dipertahankan tanpa pembulatan; notasi numerik khusus YAML disesuaikan saat diperlukan. Komentar tidak ikut. Alias, anchor, merge key, tag eksplisit, NaN, dan Infinity ditolak.

Konverter dan tree viewer tetap lokal. Input dan output dibatasi 5 MiB; input besar diproses di worker.

- **JSON Schema Validator** (`/#json-schema`): tempel atau impor Draft-07 di pengaturan, lalu isi data pada panel Input. Referensi `$ref` lokal didukung; referensi eksternal ditolak tanpa permintaan jaringan. Hasil JSON memuat status dan maksimal 100 rincian kesalahan. Ukuran schema dibatasi 32.768 unit UTF-16.
- **JSONPath Explorer** (`/#json-path`): jalankan ekspresi RFC 9535, misalnya `$.items[?@.id > 1].id`. Hasil JSON berisi path dan nilai, maksimal 5.000 kecocokan atau 5 MiB. Query tanpa filter mempertahankan token angka asli. Validator dan query berfilter menolak kunci duplikat serta angka yang tidak aman untuk perbandingan JavaScript; query tanpa filter juga menolak kunci duplikat.
- **Cron Builder** (`/#cron-builder`): pakai preset atau edit lima kolom numerik. Pilih zona waktu IANA yang tersedia untuk melihat hingga lima jadwal berikutnya, dalam waktu lokal dan UTC. Jika tanggal dan hari dalam minggu dibatasi, keduanya mengikuti aturan OR parser. Alat hanya mempratinjau jadwal, tidak menjalankan tugas.

Ketiga tool analisis memakai worker lokal dengan batas waktu 30 detik. Meta-schema Draft-07 dibundel dari Ajv v8.17.1 dengan [lisensi MIT](./public/licenses/ajv.txt).

## Alur antartool

- **Saran format** membaca maksimal 8.192 unit teks dari awal input, secara lokal. Saran bukan validasi; jika ada beberapa kemungkinan, pilih tool sendiri. **Gunakan …** membuka tool pilihan dengan input asli.
- **Buka hasil dengan…** meneruskan hasil JSON ke YAML, TypeScript, CSV, atau JSON Tree Viewer. YAML bisa diteruskan ke YAML ke JSON, dan hasil konversi tabel bisa diteruskan ke tool terkait. JSON juga bisa diteruskan ke JSON Schema Validator atau JSONPath Explorer. Hasil yang masih diproses, tidak valid, atau memiliki kunci duplikat tidak dapat diteruskan. WhatsApp meneruskan teks asli ke Text Cleaner, bukan HTML pratinjau. Transfer maksimum 5 MiB, hanya sekali lewat memori, tanpa URL, clipboard, atau penyimpanan. Membatalkan perpindahan mempertahankan input.
- **Bandingkan** menampilkan diff per baris antara input dan teks yang disalin atau diunduh, dengan batas kerja Text Diff. Hasilnya menunjukkan perubahan teks, bukan kesetaraan makna.

## Privasi dan deployment

- Pratinjau default memblokir skrip, sumber jaringan, dan navigasi tautan. Salin dan unduh tetap memakai hasil asli, bukan dokumen pratinjau.
- HTML Sandbox dapat menjalankan JavaScript setelah pengguna memilih **Jalankan JavaScript**. Izin direset saat input berubah. Aktifkan hanya untuk dokumen tepercaya: skrip tetap dapat menavigasi iframe-nya sendiri. Menjalankan skrip atau membuka hasil unduhan sebagai halaman terpisah tidak memberi jaminan privasi yang sama dengan pratinjau default.
- Font Inter dan JetBrains Mono dilayani lokal dengan lisensi SIL OFL di [`public/fonts`](./public/fonts). Aplikasi tidak memasang telemetri input/hasil.
- Cloudflare Workers Static Assets dan Pages membaca [`public/_headers`](./public/_headers) dari hasil build. Deploy seluruh `dist/`, termasuk `_headers` dan `preview/index.html`. Jika respons dibuat oleh skrip Worker, terapkan header di skrip tersebut. CSP halaman utama tidak mengizinkan JavaScript inline. Dokumen perantara `/preview/` punya kebijakan terpisah; konten pengguna dijalankan hanya di iframe anak tanpa akses same-origin.
- CI menguji build produksi di Chromium: `npm run build`, `npx playwright install chromium`, lalu `npm run test:browser`. Pengujian lokal memeriksa pemulihan demo JSON, pemrosesan contoh setiap tool tanpa perubahan input, dan penempelan 2.100 baris melalui clipboard Chromium. Regresi lokal mencakup batas 120 kB gzip untuk workspace JSON dan kebijakan cache. HTML dan berkas tanpa hash divalidasi ulang; aset Vite ber-hash diberi cache satu tahun. Jika modul gagal dimuat, editor menawarkan tab baru tanpa menghapus input di tab asal. Simulasi lokal tidak membuktikan konfigurasi edge.
- CI juga menjalankan `node tests/cross-browser.mjs firefox webkit` setelah `npx playwright install --with-deps firefox webkit`. Pengujian pada viewport sentuh 390 × 844 mencakup navigasi, kontrol animasi, presisi JSON, perlindungan perubahan dan sandbox HTML.
- Sebelum promosi, uji CSP dalam mode `Content-Security-Policy-Report-Only` di deployment staging dengan contoh sintetis tanpa endpoint pelaporan. Setelah header final diterapkan, jalankan smoke test di staging dan ulangi di produksi. Aktifkan HSTS di pengaturan domain hanya setelah semua endpoint yang tercakup siap untuk HTTPS.

```sh
FORMATDECK_BASE_URL=https://formatdeck.eko-lancer.workers.dev npm run test:browser
```

Ganti URL dengan origin staging saat menguji sebelum promosi. Tes ini mengecek header nyata di `/` dan `/preview/`, lalu menjalankan skenario dengan data sintetis dalam profil browser terpisah.

Menambah tool: tambahkan satu entri di `src/tools.ts`.

Belum ada: cURL ke kode, Docker ke Compose, dekoder sertifikat, header email, SSH builder, share via URL.
