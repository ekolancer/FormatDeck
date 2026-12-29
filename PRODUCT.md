# FormatDeck

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Developer yang membutuhkan formatter, converter, dan viewer saat bekerja dengan teks, kode, dan dokumen.

## Product Purpose

Mengumpulkan tool pemrosesan teks dalam satu aplikasi browser. Pengunjung memilih tool, memasukkan teks, melihat hasil, lalu menyalinnya.

## Capabilities and Constraints

- Daftar kemampuan dan jumlah tool bersumber dari `src/tools.ts`.
- Pemrosesan input dilakukan di browser; beberapa parser dimuat sesuai kebutuhan.
- Navigasi tool menggunakan hash, termasuk `#wa`, `#json`, dan `#sql`.
- Palet perintah tersedia lewat tombol Cari tool atau Ctrl/Cmd+K, dengan alias tool dan aksi editor. Favorit hanya menyimpan ID tool di localStorage.
- Polish yang disetujui mencakup landing page `/` dan editor formatter. Keduanya mengikuti font Inter, hitam netral, serta aksen biru dari `DESIGN.md`; fungsi tool dan navigasi hash dipertahankan.
- Bahasa antarmuka Indonesia; nama tool dan sintaks kode mempertahankan istilah aslinya.
- Impor satu file UTF-8 hingga 5 MiB lewat picker atau drag-and-drop, konfirmasi penggantian input, dan unduh hasil sesuai format tool.
- Pengaturan JSON/YAML/SQL/Case Converter, toolbar seleksi WhatsApp, dan lokasi error JSON/YAML disetujui pengguna.
- Formatter JSON mempertahankan presisi angka dan kunci duplikat; editor memberi peringatan duplikat tanpa membuang pasangan. YAML mempertahankan komentar dan integer besar. CSV menolak baris tidak konsisten dan menangani sel multiline. Base64 memproses UTF-8 dalam blok.
- Editor mendukung pencarian/penggantian literal, undo/redo, word wrap, statistik baris dan byte, layar penuh, serta ukuran panel desktop yang dapat diubah. Pindah tool meminta konfirmasi selama input berubah.
- Saran format lokal tidak mengganti tool otomatis. Pengguna dapat meneruskan hasil JSON ke YAML/TypeScript, atau teks WhatsApp ke Text Cleaner. Perbandingan input/hasil bersifat tekstual, bukan semantik.
- Phase 7 gelombang pertama menambah JSON Tree Viewer, konversi dua arah JSON/CSV, dan YAML ke JSON. CSV menerima angka dan boolean dengan peringatan perubahan tipe, serta menolak `null` dan nilai bersarang. CSV ke JSON mempertahankan nilai sebagai teks.
- Phase 7 gelombang kedua menambah JSON Schema Validator Draft-07, JSONPath Explorer, dan Cron Builder dengan pratinjau jadwal di zona waktu pilihan. Validasi dan pratinjau diproses lokal; referensi schema eksternal tidak dimuat dan Cron Builder tidak menjalankan tugas.
- Input, pengaturan, dan undo/redo hanya berada di memori. Transfer antartool berlaku sekali. Tidak ada draft persisten, riwayat lintas tool, atau PWA/offline.

## Brand Commitments

Nama dan konten FormatDeck dipertahankan. Pengguna menyediakan `DESIGN.md` berisi fondasi visual referensi TernaryCode dan menyetujui penerapannya pada landing serta editor, tanpa menyalin konten produk referensi.

## Evidence on Hand

Implementasi tool di `src/tools.ts`, editor di `src/main.tsx`, dan instruksi penggunaan di `README.md`. Tidak ada testimoni, metrik pemakaian, atau bukti klaim performa untuk ditampilkan.

## Product Principles

- Tampilkan kemampuan yang benar-benar tersedia.
- Utamakan akses langsung ke formatter dan katalog lengkap.
- Pertahankan pemrosesan input di browser.
- Jangan menambah pricing, testimoni, atau klaim tanpa bukti.
