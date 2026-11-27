/* ==========================================================================
   NadiSehat — Database Makanan, Kegiatan & Pengetahuan Kesehatan
   ========================================================================== */

const FOOD_PRESETS = [
  { id: "nasi-merah", name: "Nasi Merah + Lauk Seimbang", category: "seimbang", score: 92, calories: 420, tag: "Serat & Karbo Kompleks" },
  { id: "sayur-bayam", name: "Sayur Bayam / Sup Sayuran", category: "sayur-buah", score: 96, calories: 120, tag: "Vitamin & Serat Tinggi" },
  { id: "gado-gado", name: "Gado-gado / Pecel Sayur", category: "sayur-buah", score: 88, calories: 360, tag: "Sayur & Protein Nabati" },
  { id: "ikan-bakar", name: "Ikan Bakar / Pepes Ikan", category: "protein", score: 94, calories: 250, tag: "Omega-3 & Protein" },
  { id: "ayam-panggang", name: "Dada Ayam Panggang / Rebus", category: "protein", score: 90, calories: 240, tag: "Protein Rendah Lemak" },
  { id: "tempe-tahu", name: "Tempe / Tahu Kukus atau Bacem", category: "protein", score: 87, calories: 180, tag: "Protein Nabati" },
  { id: "telur-rebus", name: "Telur Rebus (1-2 butir)", category: "protein", score: 89, calories: 150, tag: "Protein Lengkap" },
  { id: "buah-potong", name: "Buah Segar (Pepaya/Apel/Pisang)", category: "sayur-buah", score: 95, calories: 95, tag: "Antioksidan & Serat" },
  { id: "nasi-putih", name: "Nasi Putih Porsi Sedang", category: "karbo", score: 68, calories: 260, tag: "Energi Cepat" },
  { id: "bubur-ayam", name: "Bubur Ayam Pagi", category: "karbo", score: 72, calories: 320, tag: "Cukup Seimbang" },
  { id: "ayam-tepung", name: "Ayam Goreng Tepung / Fast Food", category: "olahan", score: 35, calories: 520, tag: "Tinggi Lemak Jenuh" },
  { id: "gorengan", name: "Gorengan (Bakwan/Tempe Tepung)", category: "olahan", score: 30, calories: 280, tag: "Minyak & Lemak Trans" },
  { id: "mie-instan", name: "Mie Instan", category: "olahan", score: 28, calories: 390, tag: "Tinggi Natrium" },
  { id: "seblak-pedas", name: "Seblak / Jajanan Tinggi MSG", category: "olahan", score: 26, calories: 450, tag: "Tinggi Natrium & Minyak" },
  { id: "minuman-manis", name: "Minuman Boba / Teh Manis Kental", category: "gula", score: 22, calories: 310, tag: "Tinggi Gula Tambahan" }
];

const ACTIVITY_PRESETS = [
  { id: "jalan-kaki", name: "Jalan Kaki Cepat", category: "kardio", pointsPer30Min: 28, defaultMin: 30, caloriesPerMin: 4.5, tag: "Kardio Ringan" },
  { id: "lari-jogging", name: "Lari / Jogging", category: "kardio", pointsPer30Min: 42, defaultMin: 30, caloriesPerMin: 9.0, tag: "Kardio Intensif" },
  { id: "bersepeda", name: "Bersepeda", category: "kardio", pointsPer30Min: 36, defaultMin: 30, caloriesPerMin: 7.5, tag: "Kardio & Kaki" },
  { id: "senam-yoga", name: "Yoga / Peregangan / Senam", category: "fleksibilitas", pointsPer30Min: 26, defaultMin: 25, caloriesPerMin: 3.5, tag: "Kelenturan & Relaksasi" },
  { id: "latihan-kekuatan", name: "Push-up / Gym / Latihan Beban", category: "kekuatan", pointsPer30Min: 38, defaultMin: 30, caloriesPerMin: 6.5, tag: "Massa Otot" },
  { id: "olahraga-tim", name: "Futsal / Badminton / Renang", category: "kardio", pointsPer30Min: 40, defaultMin: 45, caloriesPerMin: 8.5, tag: "Kardio Menyeluruh" },
  { id: "kerja-rumah", name: "Bersih-bersih Rumah / Berkebun", category: "ringan", pointsPer30Min: 18, defaultMin: 30, caloriesPerMin: 3.2, tag: "Aktivitas Harian" },
  { id: "duduk-lama", name: "Duduk / Menatap Layar Terus-menerus", category: "sedentari", pointsPer30Min: -8, defaultMin: 120, caloriesPerMin: 1.2, tag: "Kurang Gerak (Sedentari)" }
];

const FOOD_CATEGORY_DEFAULTS = {
  "sayur-buah": { label: "Sayur & Buah Segar", baseScore: 93 },
  "seimbang": { label: "Menu Gizi Seimbang", baseScore: 88 },
  "protein": { label: "Protein Sehat (Ikan/Telur/Tempe)", baseScore: 86 },
  "karbo": { label: "Karbohidrat Biasa", baseScore: 66 },
  "olahan": { label: "Gorengan / Makanan Olahan", baseScore: 32 },
  "gula": { label: "Makanan / Minuman Tinggi Gula", baseScore: 24 }
};

const ACTIVITY_CATEGORY_DEFAULTS = {
  "kardio": { label: "Olahraga Kardio", pointsPer30Min: 36 },
  "kekuatan": { label: "Latihan Kekuatan Otot", pointsPer30Min: 35 },
  "fleksibilitas": { label: "Yoga / Peregangan", pointsPer30Min: 26 },
  "ringan": { label: "Aktivitas Ringan Harian", pointsPer30Min: 18 },
  "sedentari": { label: "Duduk Lama / Minim Gerak", pointsPer30Min: -8 }
};
