# FormatDeck
Kumpulan 26 formatter dan viewer yang berjalan sepenuhnya di browser.

Landing page gelap di `/` menampilkan demo JSON interaktif, showcase WhatsApp/Markdown, katalog kartu visual dengan filter kategori dan pencarian, serta alur input–hasil–salin. Tombol **Buka formatter** membuka WhatsApp Formatter di `/#wa`; landing dan editor memakai tema hitam netral, font Inter, serta aksen biru sesuai [DESIGN.md](./DESIGN.md). Konten preview HTML tetap pada permukaan terang agar hasil dokumen terbaca. Pencarian tersedia lewat **Cari tool** atau `Ctrl/Cmd+K`, dengan tombol **Tutup** dan dukungan Escape. Pada layar kecil, editor menyediakan **Pilih tool**.

Komponen landing: `src/Hero.tsx` (hero dan demo), `src/main.tsx` (navigasi dan susunan halaman), `src/LandingSections.tsx` (showcase, katalog, alur kerja), serta style berawalan `.landing-` di `src/style.css`. Konteks produk dan keputusan visual tercatat di [PRODUCT.md](./PRODUCT.md) dan [DESIGN.md](./DESIGN.md).

    npm install
    npm run dev
    npm run build   # hasil di dist/, siap untuk Cloudflare Pages
    npm test   # landing, formatter, UTF-8, editor, dan recovery

## Workflow editor

- **Buka file** atau drag-and-drop ke panel editor: satu file UTF-8, maksimum **5 MiB**. BOM UTF-8 diterima; file biner atau encoding tidak valid ditolak tanpa mengubah input. Impor berikutnya meminta konfirmasi jika input sudah diedit atau berasal dari file sebelumnya. Batal/Escape mempertahankan input.
- **Unduh hasil** membuat file lokal sesuai tool: JSON, YAML, SQL, Markdown, HTML/SVG, atau teks. WhatsApp menyalin dan mengunduh teks bersintaks WhatsApp, bukan markup HTML preview. Proses berat otomatis dipindah ke worker, dengan tombol **Batalkan proses**.
- JSON mendukung indentasi 2/4 spasi, tab, dan minify tanpa mengonversi angka lewat JavaScript `Number`; kunci duplikat dipertahankan dan diberi peringatan di editor. YAML mempertahankan komentar dan integer besar; indentasi 2/4 spasi. CSV menolak baris tak konsisten dan kutip tidak valid, serta menangani sel multiline. Base64 mengonversi UTF-8 per blok. SQL mendukung PostgreSQL, MySQL, SQLite, Transact-SQL, SQL standar, serta pengaturan keyword dan indentasi. Case Converter menyediakan pilihan format teks tertentu atau semua format.
- Toolbar WhatsApp menyisipkan bold, italic, coret, monospace, atau kutipan pada seleksi input; tanpa seleksi, caret ditempatkan untuk melanjutkan pengetikan.
- Error JSON/YAML menampilkan baris/kolom jika tersedia dari parser. **Temukan error di input** memfokuskan dan memilih lokasi yang bermasalah. Tidak ada lokasi rekaan untuk error tanpa metadata.
- File, input, hasil, dan pengaturan hanya berada dalam memori selama tool terbuka. Tidak ada draft lokal, riwayat input, PWA, atau dukungan offline baru. Favorit tetap menyimpan ID tool saja.

Editor ada di `src/Workspace.tsx`; routing pemrosesan ada di `src/processing.ts`, Web Worker module di `src/processing.worker.ts`, dan klien serta ambang worker di `src/processing-client.ts`. JSON/YAML/SQL/CSV/Base64 dengan input minimal 64 KiB memakai worker; Text Diff memakai worker mulai 40.000 sel kerja atau input 64 KiB. Input lebih kecil diproses langsung. Worker dihentikan saat input berubah atau proses dibatalkan, dengan batas waktu 30 detik. Input tetap di editor dan tidak disimpan sebagai draft. Parser dimuat sesuai kebutuhan. Base64 memproses byte per blok; Text Diff memakai matriks satu blok typed array yang dibatasi 4 juta sel. Regex tetap memakai worker dan timeout tersendiri.

Menambah tool: tambahkan satu entri di `src/tools.ts`.

Belum ada: cURL ke kode, Docker ke Compose, dekoder sertifikat, header email, SSH builder, PWA, share via URL.
