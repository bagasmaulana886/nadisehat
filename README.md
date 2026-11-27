# NadiSehat — Web Kesehatan, Persentase Pola Hidup & Konsultasi Pribadi

Aplikasi web kesehatan modern berbasis HTML, CSS, dan JavaScript yang dirancang untuk memantau pola hidup harian, menganalisis keseimbangan gizi dan aktivitas, serta menyediakan halaman konsultasi kesehatan yang disesuaikan dengan **data diri dan riwayat sakit masing-masing pengguna**.

## Fitur Utama

- **Akun Pribadi & Isolasi Data Per-Orang (`masuk.html`)**:
  - Pengguna baru mendaftar lengkap dengan **data diri** (usia, jenis kelamin, berat badan, tinggi badan, tujuan kesehatan) dan **riwayat penyakit** (*Maag/GERD*, *Hipertensi*, *Diabetes*, *Kolesterol*, *Asma*, *Nyeri Sendi*, *Anemia*, *Insomnia*, atau catatan khusus).
  - Pengguna terdaftar cukup masuk menggunakan username/email dan password.
  - Setiap akun memiliki ruang penyimpanan terpisah sehingga pengguna lain tidak dapat melihat catatan, riwayat skor, atau percakapan konsultasi akun lain.
- **Kalkulator Persentase Pola Hidup (`index.html`)**:
  - Pencatatan **Asupan Makanan** (preset menu Indonesia & input manual) dan **Kegiatan Fisik / Sedentari**.
  - Pelacakan **Hidrasi Air Putih** (target menyesuaikan berat badan), **Durasi Tidur**, **Tingkat Stres**, dan **IMT**.
  - **Wajib Submit**: Persentase skor, grafik, dan saran baru tampil setelah menekan tombol **Submit**. Perubahan data setelah submit akan mengunci ulang hasil hingga **Submit Ulang**.
  - Penyesuaian skor dan saran otomatis mengikuti riwayat penyakit dan tujuan masing-masing akun.
- **Grafik Analisis & Tabel Animasi Interaktif**:
  - Donut / Radial Ring skor total.
  - Grafik Radar 5 Pilar (Makanan, Aktivitas, Hidrasi, Tidur, Keseimbangan).
  - Grafik Batang Perbandingan Skor vs Target (80%) & Grafik Tren Skor Harian (SVG Area Chart).
  - Tabel rincian item dan tabel riwayat dengan animasi bertahap serta efek kursor interaktif.
- **Halaman Konsultasi Kesehatan (`konsultasi.html`)**:
  - Asisten chat konsultasi yang membaca skor pola hidup serta riwayat penyakit akun Anda.
  - Tabel panduan keluhan & rujukan spesialis yang dapat diklik langsung.
  - Pembuatan ringkasan kondisi untuk dibawa ke dokter/Puskesmas/telemedicine (bisa disalin atau dicetak).

## Link Web & Hosting Gratis (GitHub Pages)

- **Repositori**: https://github.com/bagasmaulana886/nadisehat
- **URL Publik (setelah GitHub Pages diaktifkan)**: https://bagasmaulana886.github.io/nadisehat/

## Cara Menjalankan di Lokal (Laragon)

1. Simpan folder proyek di `C:\laragon\www\sehatku`.
2. Jalankan **Laragon** lalu klik **Start All**.
3. Buka browser dan akses `http://localhost/sehatku/`.
