/* ==========================================================================
   NadiSehat — Mesin Konsultasi Kesehatan Pribadi (Per-Orang + Riwayat Sakit)
   ========================================================================== */

let currentUser = window.NadiAuth ? window.NadiAuth.requireAuth() : null;
let userBucket = window.NadiAuth?.getUserBucket() || {
  state: null,
  submitted: null,
  history: [],
  consultChat: []
};

const CONSULT_TOPICS = [
  {
    keywords: ["pola hidup", "analisis", "skor", "persentase", "evaluasi"],
    id: "analyze-lifestyle",
    title: "Analisis Pola Hidup dari Kalkulator"
  },
  {
    keywords: ["nyeri dada", "sesak napas", "pingsan", "kejang", "lumpuh", "muntah darah", "darurat"],
    title: "Peringatan Gejala Darurat Medis",
    summary: "Gejala yang Anda sebutkan berpotensi merupakan kondisi darurat medis.",
    steps: [
      "Hentikan aktivitas fisik segera dan duduk atau berbaring dalam posisi nyaman.",
      "Jangan menunda pemeriksaan dengan menunggu gejala hilang sendiri.",
      "Segera hubungi layanan gawat darurat 119 atau datangi IGD rumah sakit terdekat."
    ],
    whenDoctor: "SEGERA ke IGD / hubungi 119 saat ini juga."
  },
  {
    keywords: ["tidur", "insomnia", "begadang", "susah tidur", "ngantuk"],
    title: "Gangguan Tidur & Insomnia Ringan",
    summary: "Kualitas tidur kurang dari 7 jam mengganggu pemulihan sel, hormon lapar, dan fokus.",
    steps: [
      "Tetapkan jam tidur dan bangun yang sama setiap hari, termasuk akhir pekan.",
      "Matikan atau jauhkan layar ponsel/laptop minimal 45 menit sebelum tidur.",
      "Hindari kafein (kopi, teh pekat, minuman energi) setelah pukul 14.00.",
      "Lakukan relaksasi napas 4-7-8 atau redupkan lampu kamar."
    ],
    whenDoctor: "Jika susah tidur berlangsung lebih dari 3 minggu atau disertai sesak/mendengkur berat, konsultasikan ke Dokter Umum atau Klinik Tidur."
  },
  {
    keywords: ["maag", "asam lambung", "gerd", "perih", "mual", "perut", "kembung"],
    title: "Keluhan Lambung / Maag / Asam Lambung",
    summary: "Biasanya dipicu pola makan terlambat, makanan pedas/berminyak, kopi saat perut kosong, atau stres.",
    steps: [
      "Makan dalam porsi kecil namun lebih sering (4–5 kali sehari) dan jangan telat makan.",
      "Kurangi gorengan, makanan sangat pedas, asam, soda, dan kafein.",
      "Hindari langsung berbaring minimal 2–3 jam setelah makan.",
      "Minum air putih hangat secara bertahap."
    ],
    whenDoctor: "Segera periksa ke Dokter Umum / Spesialis Penyakit Dalam jika disertai muntah terus-menerus, BAB hitam, atau nyeri ulu hati hebat."
  },
  {
    keywords: ["lemas", "capek", "lelah", "lesu", "kurang energi", "pusing ringan"],
    title: "Tubuh Mudah Lelah & Kurang Energi",
    summary: "Kelelahan sering berkaitan dengan dehidrasi ringan, kurang tidur, anemia, atau asupan nutrisi tidak seimbang.",
    steps: [
      "Penuhi target air putih harian sesuai berat badan Anda.",
      "Pastikan sarapan mengandung protein dan karbohidrat kompleks (misal telur + nasi merah/oat).",
      "Lakukan peregangan atau jalan santai 15 menit di luar ruangan untuk melancarkan oksigen."
    ],
    whenDoctor: "Jika lemas menetap >2 minggu disertai pucat atau jantung berdebar, cek darah (Hb/gula darah/tiroid) ke Puskesmas atau Dokter."
  },
  {
    keywords: ["diet", "berat badan", "kurus", "gemuk", "obesitas", "kalori", "turun berat"],
    title: "Pengaturan Berat Badan & Gizi Seimbang",
    summary: "Penurunan atau kenaikan berat badan yang sehat mengandalkan keseimbangan kalori dan kualitas nutrisi sesuai riwayat tubuh.",
    steps: [
      "Gunakan metode 'Isi Piringku': 1/2 piring sayur & buah, 1/4 karbohidrat kompleks, 1/4 protein.",
      "Ganti minuman manis kemasan dengan air putih atau teh tawar (bisa memangkas 200–400 kkal/hari).",
      "Kombinasikan olahraga aman (jalan cepat/sepeda) dengan latihan kekuatan 2–3x seminggu."
    ],
    whenDoctor: "Untuk program khusus (obesitas, diabetes, atau kondisi metabolik), konsultasikan dengan Dokter Spesialis Gizi Klinik (Sp.GK) atau Ahli Gizi."
  },
  {
    keywords: ["stres", "cemas", "pikiran", "burnout", "mental", "sedih", "overthinking"],
    title: "Manajemen Stres & Kesehatan Mental",
    summary: "Stres berkepanjangan meningkatkan kortisol, memicu gangguan lambung, ketegangan otot, dan sulit tidur.",
    steps: [
      "Coba teknik pernapasan kotak (tarik 4 detik, tahan 4 detik, hembuskan 4 detik, tahan 4 detik).",
      "Batasi konsumsi berita/media sosial berlebihan dan jadwalkan jeda 10 menit tiap 2 jam kerja.",
      "Ceritakan beban pikiran kepada orang terpercaya dan tetap lakukan aktivitas fisik ringan."
    ],
    whenDoctor: "Jika kecemasan atau rasa sedih mengganggu aktivitas harian >2 minggu, hubungi Psikolog Klinis, Psikiater, atau layanan konseling."
  },
  {
    keywords: ["sakit kepala", "migrain", "pusing", "kepala berat", "tegang"],
    title: "Sakit Kepala Ringan / Tegang",
    summary: "Sering dipicu kelelahan mata di depan layar, dehidrasi, telat makan, atau ketegangan leher.",
    steps: [
      "Minum 1–2 gelas air putih dan istirahatkan mata dari layar (aturan 20-20-20).",
      "Kompres hangat pada leher/bahu atau kompres dingin di dahi, lalu istirahat di ruangan tenang.",
      "Periksa apakah Anda melewatkan jam makan atau tekanan darah sedang tinggi."
    ],
    whenDoctor: "Segera ke dokter jika sakit kepala muncul mendadak sangat hebat, disertai demam tinggi, kaku leher, penglihatan kabur, atau pasca cedera."
  },
  {
    keywords: ["flu", "batuk", "pilek", "demam", "radang", "tenggorokan"],
    title: "Gejala Flu, Batuk & Demam Ringan",
    summary: "Infeksi saluran napas ringan umumnya membaik dengan istirahat cukup dan hidrasi optimal.",
    steps: [
      "Perbanyak minum air hangat, sup kaldu, dan istirahat penuh.",
      "Gunakan masker saat berinteraksi agar tidak menulari orang sekitar.",
      "Kumur air garam hangat bila tenggorokan terasa gatal atau nyeri."
    ],
    whenDoctor: "Periksa ke Dokter bila demam >3 hari tidak turun, sesak napas, nyeri telinga, atau batuk berdahak kental >1 minggu."
  },
  {
    keywords: ["olahraga", "otot", "pegal", "nyeri sendi", "kram", "kebugaran"],
    title: "Kebugaran, Nyeri Otot & Pemulihan Olahraga",
    summary: "Pegal ringan (DOMS) 1–2 hari setelah olahraga wajar terjadi saat otot beradaptasi.",
    steps: [
      "Selalu lakukan pemanasan dinamis 5–10 menit sebelum latihan dan pendinginan setelahnya.",
      "Penuhi asupan protein (telur, ikan, tempe, ayam) dan air putih untuk pemulihan otot.",
      "Jika memiliki riwayat nyeri sendi atau asma, prioritaskan olahraga low-impact."
    ],
    whenDoctor: "Hentikan latihan dan periksa ke Dokter/Fisioterapis bila nyeri terasa tajam di sendi, bengkak hebat, atau tidak membaik >5 hari."
  }
];

function getConditionNamesText() {
  const conds = currentUser?.profile?.riwayatPenyakit || ["sehat"];
  const metaMap = window.NadiAuth?.CONDITION_META || {};
  return conds.map((c) => metaMap[c]?.short || c).join(", ");
}

function buildLifestyleAnalysisReply() {
  const submitted = userBucket.submitted;
  const condText = getConditionNamesText();

  if (!submitted || !submitted.scores) {
    return {
      title: `Halo ${currentUser?.nama || ""}, Data Pola Hidup Belum Disubmit`,
      summary: `Riwayat kesehatan akun Anda tercatat: ${condText}. Namun Anda belum menekan tombol Submit di Kalkulator Pola Hidup.`,
      steps: [
        "Buka halaman Kalkulator Pola Hidup lalu lengkapi makanan, kegiatan, air putih, dan tidur.",
        "Klik tombol 'Submit & Lihat Hasil, Grafik & Saran' untuk menghitung skor sesuai riwayat Anda.",
        "Kembali ke sini untuk mendapatkan evaluasi konsultasi yang lengkap."
      ],
      whenDoctor: "Anda tetap bisa menanyakan keluhan kesehatan apa saja langsung di chat ini."
    };
  }

  const { scores, snapshot } = submitted;
  const steps = [
    `Skor Makanan Anda ${scores.foodScore}% dan Aktivitas Fisik ${scores.activityScore}% (${scores.totalActiveMinutes} menit aktif).`,
    `Hidrasi ${scores.hydrationScore}% (${snapshot.waterGlasses}/${scores.targetWater || 8} gelas) dan Tidur ${scores.sleepScore}% (${snapshot.sleepHours} jam).`
  ];

  const conds = currentUser?.profile?.riwayatPenyakit || [];
  if (conds.includes("maag")) {
    steps.push("Catatan Riwayat Maag/GERD: Pastikan tidak telat makan dan hindari pemicu pedas/berminyak.");
  }
  if (conds.includes("hipertensi")) {
    steps.push("Catatan Riwayat Hipertensi: Batasi makanan tinggi natrium/instan dan jaga rutin kardio ringan.");
  }
  if (conds.includes("diabetes")) {
    steps.push("Catatan Riwayat Diabetes: Prioritaskan karbohidrat kompleks dan hindari minuman tinggi gula.");
  }
  if (conds.includes("kolesterol")) {
    steps.push("Catatan Riwayat Kolesterol: Kurangi gorengan tepung dan perbanyak ikan/sayur berserat.");
  }

  return {
    title: `Evaluasi Pola Hidup ${currentUser?.nama || "Anda"}: ${scores.totalPercentage}% (${scores.category?.label || "Terpantau"})`,
    summary: `Dihitung khusus dengan mempertimbangkan riwayat: ${condText}.`,
    steps,
    whenDoctor: scores.totalPercentage < 55
      ? "Skor pola hidup cukup rendah untuk kondisi Anda. Pertimbangkan berkonsultasi ke Dokter Umum atau Ahli Gizi."
      : "Pertahankan kebiasaan sehat ini dan lakukan pemeriksaan rutin sesuai riwayat kesehatan Anda."
  };
}

function generateBotReply(userText) {
  const lower = userText.toLowerCase();

  for (const topic of CONSULT_TOPICS) {
    if (topic.keywords.some((kw) => lower.includes(kw))) {
      if (topic.id === "analyze-lifestyle") {
        return buildLifestyleAnalysisReply();
      }
      return topic;
    }
  }

  return {
    title: "Saran Kesehatan untuk Pertanyaan Anda",
    summary: `Halo ${currentUser?.nama || ""}, terkait pertanyaan "${userText}" (riwayat akun: ${getConditionNamesText()}), perhatikan langkah dasar berikut:`,
    steps: [
      "Pastikan asupan cairan harian dan pola makan teratur sesuai riwayat kondisi Anda.",
      "Cukupi istirahat 7–9 jam dan catat pemicu gejala yang Anda rasakan.",
      "Isi formulir Ringkasan Konsultasi di samping agar riwayat sakit dan skor pola hidup Anda terangkum rapi untuk dokter."
    ],
    whenDoctor: "Jika keluhan berlanjut lebih dari 3–5 hari, memberat, atau mengganggu aktivitas, periksakan langsung ke Puskesmas atau Dokter Umum."
  };
}

function formatBotMessageHtml(reply) {
  const stepsHtml = (reply.steps || []).map((s) => `<li>${escapeHtml(s)}</li>`).join("");
  return `
    <strong>${escapeHtml(reply.title)}</strong><br>
    <span>${escapeHtml(reply.summary)}</span>
    <ul>${stepsHtml}</ul>
    <div style="margin-top:8px; padding:8px 10px; border-radius:8px; background:#f0fdf4; border:1px solid #bbf7d0; font-size:0.83rem;">
      <strong>🩺 Kapan ke Dokter:</strong> ${escapeHtml(reply.whenDoctor)}
    </div>
  `;
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.remove("show"), 2600);
}

/* ---------- Isolated Per-User Chat History ---------- */
let chatHistory = Array.isArray(userBucket.consultChat) ? userBucket.consultChat : [];

function saveChatHistory() {
  userBucket.consultChat = chatHistory.slice(-30);
  window.NadiAuth?.saveUserBucket(userBucket);
}

function renderChat() {
  const box = document.getElementById("chatMessages");
  if (!box) return;

  if (chatHistory.length === 0) {
    const submitted = userBucket.submitted;
    const condText = getConditionNamesText();
    const scoreHint = submitted?.scores
      ? `Halo <strong>${escapeHtml(currentUser?.nama || "")}</strong>! Riwayat akun Anda: <strong>${escapeHtml(condText)}</strong> dan skor pola hidup terakhir <strong>${submitted.scores.totalPercentage}%</strong>.`
      : `Halo <strong>${escapeHtml(currentUser?.nama || "")}</strong>! Riwayat akun Anda tercatat: <strong>${escapeHtml(condText)}</strong>. Chat ini bersifat privat khusus untuk akun Anda.`;

    box.innerHTML = `
      <div class="msg msg-bot">
        <strong>Selamat datang di Ruang Konsultasi Pribadi 👋</strong><br>
        <span>${scoreHint}</span>
        <span class="msg-meta">Ruang Privat ${escapeHtml(currentUser?.nama || "")} • Tersimpan terpisah</span>
      </div>
    `;
    return;
  }

  box.innerHTML = chatHistory.map((m) => {
    if (m.role === "user") {
      return `
        <div class="msg msg-user">
          ${escapeHtml(m.text)}
          <span class="msg-meta">${escapeHtml(m.time)}</span>
        </div>
      `;
    }
    return `
      <div class="msg msg-bot">
        ${m.html}
        <span class="msg-meta">${escapeHtml(m.time)}</span>
      </div>
    `;
  }).join("");

  box.scrollTop = box.scrollHeight;
}

function sendConsultationMessage(text) {
  const trimmed = text.trim();
  if (!trimmed) return;

  const time = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  chatHistory.push({ role: "user", text: trimmed, time });
  saveChatHistory();
  renderChat();

  const box = document.getElementById("chatMessages");
  if (box) {
    const typingEl = document.createElement("div");
    typingEl.className = "msg msg-bot";
    typingEl.id = "typingIndicator";
    typingEl.innerHTML = `<div class="typing-dots"><span></span><span></span><span></span></div>`;
    box.appendChild(typingEl);
    box.scrollTop = box.scrollHeight;
  }

  setTimeout(() => {
    const reply = generateBotReply(trimmed);
    const replyTime = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    chatHistory.push({ role: "bot", html: formatBotMessageHtml(reply), time: replyTime });
    saveChatHistory();
    renderChat();
  }, 300);
}

const GUIDE_TABLE_ROWS = [
  {
    title: "Maag / Asam Lambung (GERD)",
    specialist: "Dokter Umum / Sp.PD",
    urgency: "Sedang",
    urgencyClass: "tag-mid",
    step: "Makan porsi kecil teratur, hindari pedas & kopi",
    triageTopic: "pencernaan",
    prompt: "Perut perih seperti maag dan asam lambung naik"
  },
  {
    title: "Susah Tidur / Insomnia",
    specialist: "Dokter Umum / Klinik Tidur",
    urgency: "Terjadwal",
    urgencyClass: "tag-good",
    step: "Stop layar 45 menit sebelum tidur, jaga jam tidur",
    triageTopic: "tidur-stres",
    prompt: "Saya sering susah tidur dan begadang"
  },
  {
    title: "Diet & Berat Badan Ideal",
    specialist: "Dokter Gizi (Sp.GK) / Ahli Gizi",
    urgency: "Terjadwal",
    urgencyClass: "tag-good",
    step: "Pola Isi Piringku & kurangi minuman manis",
    triageTopic: "gizi",
    prompt: "Bagaimana cara diet sehat menurunkan berat badan?"
  },
  {
    title: "Stres, Cemas & Burnout",
    specialist: "Psikolog Klinis / Psikiater",
    urgency: "Terjadwal",
    urgencyClass: "tag-mid",
    step: "Latihan napas 4-7-8 & jeda istirahat kerja",
    triageTopic: "tidur-stres",
    prompt: "Saya merasa stres dan cemas akhir-akhir ini"
  },
  {
    title: "Nyeri Otot / Cedera Olahraga",
    specialist: "Dokter Olahraga (Sp.KO) / Fisioterapis",
    urgency: "Terjadwal",
    urgencyClass: "tag-good",
    step: "Istirahatkan otot, cukupi protein & hidrasi",
    triageTopic: "kebugaran",
    prompt: "Otot terasa pegal dan nyeri setelah olahraga"
  },
  {
    title: "Nyeri Dada / Sesak Berat",
    specialist: "IGD / Layanan Darurat 119",
    urgency: "Darurat Segera",
    urgencyClass: "tag-bad",
    step: "Hentikan aktivitas dan segera ke IGD terdekat",
    triageTopic: "umum",
    prompt: "Bagaimana tanda bahaya nyeri dada atau sesak napas?"
  }
];

function renderConsultGuideTable() {
  const tbody = document.getElementById("consultGuideBody");
  if (!tbody) return;

  tbody.innerHTML = GUIDE_TABLE_ROWS.map((row, idx) => `
    <tr class="is-clickable" data-guide-idx="${idx}">
      <td><strong>${escapeHtml(row.title)}</strong></td>
      <td>${escapeHtml(row.specialist)}</td>
      <td><span class="tag-pill ${row.urgencyClass}">${escapeHtml(row.urgency)}</span></td>
      <td style="color: var(--text-secondary);">${escapeHtml(row.step)}</td>
      <td><button type="button" class="btn btn-secondary btn-sm">Tanya Ini →</button></td>
    </tr>
  `).join("");

  tbody.addEventListener("click", (e) => {
    const tr = e.target.closest("tr[data-guide-idx]");
    if (!tr) return;
    const item = GUIDE_TABLE_ROWS[Number(tr.dataset.guideIdx)];
    if (!item) return;

    const topicSelect = document.getElementById("triageTopic");
    if (topicSelect) topicSelect.value = item.triageTopic;
    sendConsultationMessage(item.prompt);
    document.querySelector(".chat-box")?.scrollIntoView({ behavior: "smooth", block: "center" });
    showToast(`Konsultasi topik "${item.title}" dibuka`);
  });

  window.NadiMotion?.refresh();
}

/* ---------- Triage & Summary Generator ---------- */
function getSpecialistRecommendation(topic, severity) {
  if (severity === "berat") {
    return {
      specialist: "IGD / Dokter Umum Segera",
      urgency: "Prioritas Tinggi — Segera Periksa Langsung",
      advice: "Keluhan dengan tingkat keparahan berat sebaiknya tidak ditunda. Kunjungi fasilitas kesehatan terdekat atau hubungi 119 bila ada nyeri dada/sesak."
    };
  }
  const map = {
    "gizi": {
      specialist: "Dokter Spesialis Gizi Klinik (Sp.GK) / Ahli Gizi",
      urgency: "Konsultasi Terjadwal",
      advice: "Siapkan catatan makanan 3 hari terakhir dan hasil skor pola hidup dari NadiSehat saat berkonsultasi."
    },
    "pencernaan": {
      specialist: "Dokter Umum / Spesialis Penyakit Dalam (Sp.PD)",
      urgency: "Konsultasi dalam 1–3 hari jika menetap",
      advice: "Catat jam makan, makanan pemicu, serta obat yang sudah diminum."
    },
    "tidur-stres": {
      specialist: "Psikolog Klinis / Dokter Umum / Psikiater",
      urgency: "Konsultasi Terjadwal",
      advice: "Catat jam tidur harian selama 1 minggu dan pemicu stres utama."
    },
    "kebugaran": {
      specialist: "Dokter Kedokteran Olahraga (Sp.KO) / Fisioterapis",
      urgency: "Konsultasi Terjadwal",
      advice: "Hindari gerakan yang memicu nyeri tajam sambil menunggu pemeriksaan."
    },
    "umum": {
      specialist: "Dokter Umum / Puskesmas / Telemedicine Resmi",
      urgency: "Konsultasi jika >3 hari belum membaik",
      advice: "Pantau suhu tubuh, hidrasi, dan istirahat cukup."
    }
  };
  return map[topic] || map["umum"];
}

/* ---------- Init ---------- */
document.addEventListener("DOMContentLoaded", () => {
  if (!currentUser) return;

  const menuToggle = document.getElementById("menuToggle");
  const navLinks = document.getElementById("navLinks");
  menuToggle?.addEventListener("click", () => navLinks?.classList.toggle("open"));

  document.getElementById("logoutBtn")?.addEventListener("click", () => {
    window.NadiAuth?.logoutUser();
  });
  document.getElementById("mobileLogoutBtn")?.addEventListener("click", () => {
    window.NadiAuth?.logoutUser();
  });

  // Navbar user & score
  const navUserEl = document.getElementById("navUserName");
  const mobileUserEl = document.getElementById("mobileNavUserName");
  if (navUserEl) navUserEl.textContent = currentUser.nama;
  if (mobileUserEl) mobileUserEl.textContent = currentUser.nama;

  const scores = userBucket.submitted?.scores;
  const navScoreEl = document.getElementById("navScoreValue");
  const contextScoreEl = document.getElementById("consultContextScore");
  const condText = getConditionNamesText();

  if (scores) {
    if (navScoreEl) navScoreEl.textContent = `${scores.totalPercentage}%`;
    if (contextScoreEl) {
      contextScoreEl.innerHTML = `👤 <strong>${escapeHtml(currentUser.nama)}</strong> • Riwayat: <strong>${escapeHtml(condText)}</strong> • Skor Pola Hidup: <strong>${scores.totalPercentage}% (${scores.category?.label || "-"})</strong>`;
    }
  } else {
    if (navScoreEl) navScoreEl.textContent = "--%";
    if (contextScoreEl) {
      contextScoreEl.innerHTML = `👤 <strong>${escapeHtml(currentUser.nama)}</strong> • Riwayat: <strong>${escapeHtml(condText)}</strong> • Skor belum disubmit di <a href="index.html" style="text-decoration:underline; font-weight:700;">Kalkulator Pola Hidup</a>.`;
    }
  }

  // Pre-fill Triage Form from User Profile
  const p = currentUser.profile || {};
  const triageNameInput = document.getElementById("triageName");
  const triageAgeSelect = document.getElementById("triageAge");
  if (triageNameInput && !triageNameInput.value) triageNameInput.value = currentUser.nama;
  if (triageAgeSelect && p.usia) {
    if (p.usia <= 17) triageAgeSelect.value = "Remaja (13–17 tahun)";
    else if (p.usia <= 35) triageAgeSelect.value = "Dewasa Muda (18–35 tahun)";
    else if (p.usia <= 55) triageAgeSelect.value = "Dewasa (36–55 tahun)";
    else triageAgeSelect.value = "Lansia (>55 tahun)";
  }

  renderChat();
  renderConsultGuideTable();

  document.getElementById("chatForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("chatInput");
    if (!input.value.trim()) return;
    sendConsultationMessage(input.value);
    input.value = "";
  });

  document.getElementById("quickTopics")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-topic-prompt]");
    if (!btn) return;
    sendConsultationMessage(btn.dataset.topicPrompt);
  });

  document.getElementById("clearChatBtn")?.addEventListener("click", () => {
    chatHistory = [];
    saveChatHistory();
    renderChat();
    showToast("Percakapan pribadi Anda dibersihkan.");
  });

  const triageForm = document.getElementById("triageForm");
  const triageOutput = document.getElementById("triageResult");
  let lastSummaryPlainText = "";

  triageForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("triageName").value.trim() || currentUser.nama;
    const age = document.getElementById("triageAge").value;
    const topic = document.getElementById("triageTopic").value;
    const topicLabel = document.getElementById("triageTopic").selectedOptions[0].text;
    const duration = document.getElementById("triageDuration").value;
    const severity = document.getElementById("triageSeverity").value;
    const notes = document.getElementById("triageNotes").value.trim() || "-";

    const latestScores = userBucket.submitted?.scores;
    const rec = getSpecialistRecommendation(topic, severity);

    const scoreSummary = latestScores
      ? `${latestScores.totalPercentage}% (Makan ${latestScores.foodScore}%, Gerak ${latestScores.activityScore}%, Air ${latestScores.hydrationScore}%, Tidur ${latestScores.sleepScore}%)`
      : "Belum disubmit di kalkulator";

    const medicalProfileSummary = `${condText}${p.catatanSakit ? ` (${p.catatanSakit})` : ""}`;

    lastSummaryPlainText = [
      "=== RINGKASAN KONSULTASI PRIBADI NADISEHAT ===",
      `Nama         : ${name}`,
      `Kelompok Usia: ${age} (${p.usia || "-"} thn, ${p.jenisKelamin || "-"})`,
      `Riwayat Sakit: ${medicalProfileSummary}`,
      `Topik        : ${topicLabel}`,
      `Lama Keluhan : ${duration}`,
      `Keparahan    : ${severity.toUpperCase()}`,
      `Skor Pola Hidup: ${scoreSummary}`,
      `Catatan      : ${notes}`,
      `Rekomendasi Layanan: ${rec.specialist} (${rec.urgency})`,
      `Saran Awal   : ${rec.advice}`
    ].join("\n");

    triageOutput.style.display = "block";
    triageOutput.innerHTML = `
      <h4 style="margin:0 0 8px;">📋 Ringkasan Kondisi &amp; Rujukan Layanan</h4>
      <p style="margin:0 0 6px; font-size:0.86rem;"><strong>Nama &amp; Usia:</strong> ${escapeHtml(name)} (${escapeHtml(age)})</p>
      <p style="margin:0 0 6px; font-size:0.86rem;"><strong>Riwayat Penyakit Akun:</strong> ${escapeHtml(medicalProfileSummary)}</p>
      <p style="margin:0 0 6px; font-size:0.86rem;"><strong>Keluhan/Topik:</strong> ${escapeHtml(topicLabel)} • ${escapeHtml(duration)} • Tingkat: <strong>${escapeHtml(severity.toUpperCase())}</strong></p>
      <p style="margin:0 0 6px; font-size:0.86rem;"><strong>Skor Pola Hidup:</strong> ${escapeHtml(scoreSummary)}</p>
      <p style="margin:0 0 6px; font-size:0.86rem;"><strong>Catatan:</strong> ${escapeHtml(notes)}</p>
      <hr style="border:none; border-top:1px solid #bbf7d0; margin:10px 0;">
      <p style="margin:0 0 4px; font-size:0.88rem;"><strong>Rekomendasi Tujuan Konsultasi:</strong> ${escapeHtml(rec.specialist)}</p>
      <p style="margin:0 0 4px; font-size:0.84rem; color:#065f46;"><strong>Status Prioritas:</strong> ${escapeHtml(rec.urgency)}</p>
      <p style="margin:0 0 12px; font-size:0.84rem; color:var(--text-secondary);">${escapeHtml(rec.advice)}</p>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn btn-primary btn-sm" id="copySummaryBtn">📋 Salin Ringkasan</button>
        <button type="button" class="btn btn-secondary btn-sm" id="printSummaryBtn">🖨️ Cetak Ringkasan</button>
      </div>
    `;

    document.getElementById("copySummaryBtn")?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(lastSummaryPlainText);
        showToast("Ringkasan disalin! Siap ditempel ke WhatsApp/Telemedicine.");
      } catch {
        showToast("Gagal menyalin otomatis, silakan salin manual.");
      }
    });

    document.getElementById("printSummaryBtn")?.addEventListener("click", () => {
      window.print();
    });

    showToast("Ringkasan konsultasi siap!");
  });
});
