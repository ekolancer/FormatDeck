# FormatDeck
Kumpulan 26 formatter dan viewer yang berjalan sepenuhnya di browser.

Landing page gelap di `/` menampilkan demo JSON interaktif, showcase WhatsApp/Markdown, katalog kartu visual dengan filter kategori dan pencarian, serta alur input–hasil–salin. Tombol **Buka formatter** membuka WhatsApp Formatter di `/#wa`; landing dan editor memakai tema hitam netral, font Inter, serta aksen biru sesuai [DESIGN.md](./DESIGN.md). Konten preview HTML tetap pada permukaan terang agar hasil dokumen terbaca. Pencarian tersedia lewat **Cari tool** atau `Ctrl/Cmd+K`, dengan tombol **Tutup** dan dukungan Escape. Pada layar kecil, editor menyediakan **Pilih tool**.

Komponen landing: `src/Hero.tsx` (hero dan demo), `src/main.tsx` (navigasi dan susunan halaman), `src/LandingSections.tsx` (showcase, katalog, alur kerja), serta style berawalan `.landing-` di `src/style.css`. Konteks produk dan keputusan visual tercatat di [PRODUCT.md](./PRODUCT.md) dan [DESIGN.md](./DESIGN.md).

    npm install
    npm run dev
    npm run build   # hasil di dist/, siap untuk Cloudflare Pages
    node tests/landing.mjs   # cek render hero, tautan, dan contoh JSON

Menambah tool: tambahkan satu entri di `src/tools.ts`.

Belum ada: cURL ke kode, Docker ke Compose, dekoder sertifikat, header email, SSH builder, PWA, share via URL.
