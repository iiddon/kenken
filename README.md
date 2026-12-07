# KenKen

Teka-teki angka KenKen untuk HP, iPad, dan laptop. Main langsung: https://iiddon.github.io/kenken/

- Papan 3×3 sampai 9×9, empat tingkat (Mudah, Sedang, Sulit, Ahli). Setiap papan dijamin punya tepat satu jawaban.
- Tantangan harian: papan yang sama untuk semua orang tiap hari, dengan seri hari.
- Petunjuk yang menjelaskan alasan langkahnya. Membuka petunjuk yang sama lagi tidak memotong jatah.
- Isi catatan otomatis, Batalkan/Ulangi, Cek papan, tanda bentrok otomatis.
- 25 tema dengan ornamen dan konfeti sendiri; tema baru terbuka tiap 2 kemenangan.
- Statistik per ukuran dan tingkat, riwayat permainan.
- PWA: bisa dipasang ke layar utama dan dimainkan offline. Progres tersimpan otomatis.

File: `index.html`, `style.css`, `app.js` (tampilan), `engine.js` (pembuat papan, solver, petunjuk), `themes.js`, `sw.js`.
Naikkan `VERSION` di `sw.js` dan `APP_VERSION` di `app.js` setiap kali upload.
