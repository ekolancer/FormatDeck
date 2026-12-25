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
- Pencarian tool tersedia lewat tombol dan Ctrl/Cmd+K. Favorit disimpan di localStorage.
- Polish yang disetujui mencakup landing page `/` dan editor formatter. Keduanya mengikuti font Inter, hitam netral, serta aksen biru dari `DESIGN.md`; fungsi tool dan navigasi hash dipertahankan.
- Bahasa antarmuka Indonesia; nama tool dan sintaks kode mempertahankan istilah aslinya.

## Brand Commitments

Nama dan konten FormatDeck dipertahankan. Pengguna menyediakan `DESIGN.md` berisi fondasi visual referensi TernaryCode dan menyetujui penerapannya pada landing serta editor, tanpa menyalin konten produk referensi.

## Evidence on Hand

Implementasi tool di `src/tools.ts`, editor di `src/main.tsx`, dan instruksi penggunaan di `README.md`. Tidak ada testimoni, metrik pemakaian, atau bukti klaim performa untuk ditampilkan.

## Product Principles

- Tampilkan kemampuan yang benar-benar tersedia.
- Utamakan akses langsung ke formatter dan katalog lengkap.
- Pertahankan pemrosesan input di browser.
- Jangan menambah pricing, testimoni, atau klaim tanpa bukti.
