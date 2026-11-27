/* ==========================================================================
   NadiSehat — Kalkulator Pola Hidup Pribadi (Per-Orang + Riwayat Penyakit)
   ========================================================================== */

let currentUser = window.NadiAuth ? window.NadiAuth.requireAuth() : null;

const DEFAULT_STATE = {
  foods: [],
  activities: [],
  waterGlasses: 4,
  sleepHours: 7,
  stressLevel: "rendah",
  badHabit: false,
  weightKg: currentUser?.profile?.beratKg ? String(currentUser.profile.beratKg) : "",
  heightCm: currentUser?.profile?.tinggiCm ? String(currentUser.profile.tinggiCm) : ""
};

let userBucket = window.NadiAuth?.getUserBucket() || {
  state: structuredClone(DEFAULT_STATE),
  submitted: null,
  history: [],
  consultChat: []
};

let state = userBucket.state
  ? { ...structuredClone(DEFAULT_STATE), ...userBucket.state }
  : structuredClone(DEFAULT_STATE);

let submittedData = userBucket.submitted || null;
let hasPendingChanges = false;

function persistBucket() {
  userBucket.state = state;
  userBucket.submitted = submittedData;
  window.NadiAuth?.saveUserBucket(userBucket);
}

function loadHistory() {
  return Array.isArray(userBucket.history) ? userBucket.history : [];
}

function saveHistory(list) {
  userBucket.history = list;
  window.NadiAuth?.saveUserBucket(userBucket);
}

function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.remove("show"), 2700);
}

function getTargetWaterGlasses() {
  const w = parseFloat(state.weightKg || currentUser?.profile?.beratKg);
  if (!w || w < 30) return 8;
  // ~30ml per kg / 250ml per gelas, dijaga di kisaran 7-11 gelas
  return Math.max(7, Math.min(11, Math.round((w * 30) / 250)));
}

/* ---------- Profile & Medical History UI ---------- */
function renderUserProfileStrip() {
  if (!currentUser) return;
  const p = currentUser.profile || {};
  const conditions = p.riwayatPenyakit || ["sehat"];
  const goalLabel = window.NadiAuth?.GOAL_LABELS?.[p.tujuan] || "Kebugaran";
  const targetWater = getTargetWaterGlasses();

  setText("navUserName", currentUser.nama);
  setText("mobileNavUserName", currentUser.nama);
  setText("heroTitle", `Halo ${currentUser.nama}, Ukur Pola Hidup Sehat Anda`);
  setText("profileStripTitle", `Profil Kesehatan: ${currentUser.nama} (${p.usia || "-"} thn, ${p.jenisKelamin || "-"})`);
  setText(
    "profileStripSubtitle",
    `Tujuan: ${goalLabel} • Berat ${p.beratKg || "-"} kg / Tinggi ${p.tinggiCm || "-"} cm • Target Air Harian: ${targetWater} gelas` +
    (p.catatanSakit ? ` • Catatan: ${p.catatanSakit}` : "")
  );

  const badgesEl = document.getElementById("profileConditionBadges");
  if (badgesEl) {
    const metaMap = window.NadiAuth?.CONDITION_META || {};
    badgesEl.innerHTML = conditions.map((c) => {
      const m = metaMap[c] || { short: c, icon: "🩺" };
      const cls = c === "sehat" ? "tag-good" : "tag-mid";
      return `<span class="tag-pill ${cls}">${m.icon} ${escapeHtml(m.short)}</span>`;
    }).join("");
  }
}

/* ---------- Calculation Engine (Adapted to Medical History) ---------- */
function calculateScores(targetState) {
  const profile = currentUser?.profile || {};
  const conditions = profile.riwayatPenyakit || ["sehat"];
  const hasCond = (c) => conditions.includes(c);

  // 1. Skor Makanan (40%) + Penyesuaian Riwayat Penyakit
  let foodScore = 0;
  let totalCaloriesIn = 0;
  let healthyFoodCount = 0;
  let unhealthyFoodCount = 0;
  let hasVeggieOrFruit = false;
  let conditionFoodPenalty = 0;
  const conditionAlerts = [];

  if (targetState.foods.length > 0) {
    let weightedSum = 0;
    let totalPortion = 0;

    targetState.foods.forEach((f) => {
      const portions = Number(f.portions) || 1;
      weightedSum += f.score * portions;
      totalPortion += portions;
      totalCaloriesIn += (Number(f.calories) || 200) * portions;

      if (f.score >= 75) healthyFoodCount += portions;
      if (f.score < 50) unhealthyFoodCount += portions;
      if (f.category === "sayur-buah") hasVeggieOrFruit = true;

      // Penyesuaian spesifik riwayat sakit
      if (hasCond("diabetes") && (f.category === "gula" || f.id === "minuman-manis" || f.id === "nasi-putih")) {
        conditionFoodPenalty += f.category === "gula" ? 9 : 4;
      }
      if (hasCond("hipertensi") && (f.id === "mie-instan" || f.id === "seblak-pedas" || f.category === "olahan")) {
        conditionFoodPenalty += 7;
      }
      if (hasCond("maag") && (f.id === "seblak-pedas" || f.id === "mie-instan" || f.id === "gorengan" || f.id === "minuman-manis")) {
        conditionFoodPenalty += 6;
      }
      if (hasCond("kolesterol") && (f.id === "gorengan" || f.id === "ayam-tepung" || f.category === "olahan")) {
        conditionFoodPenalty += 7;
      }
    });

    foodScore = weightedSum / Math.max(1, totalPortion);
    if (hasVeggieOrFruit) foodScore += 5;
    if (unhealthyFoodCount >= 2) foodScore -= Math.min(18, (unhealthyFoodCount - 1) * 6);
    foodScore -= Math.min(20, conditionFoodPenalty);
    foodScore = Math.max(0, Math.min(100, Math.round(foodScore)));

    if (conditionFoodPenalty >= 6) {
      conditionAlerts.push("Terdapat makanan yang kurang ramah bagi riwayat kesehatan Anda, sehingga skor nutrisi disesuaikan.");
    }
  }

  // 2. Skor Aktivitas Fisik (30%) + Penyesuaian Sendi/Asma/Tujuan
  let activityScore = 0;
  let totalActiveMinutes = 0;
  let totalSedentaryMinutes = 0;
  let totalCaloriesOut = 0;
  let highImpactCaution = false;

  if (targetState.activities.length > 0) {
    let rawPoints = 0;
    targetState.activities.forEach((a) => {
      const duration = Number(a.duration) || 30;
      const pts = (duration / 30) * a.pointsPer30Min;
      rawPoints += pts;
      totalCaloriesOut += Math.round(duration * (a.caloriesPerMin || 4));
      if (a.category === "sedentari") {
        totalSedentaryMinutes += duration;
      } else {
        totalActiveMinutes += duration;
      }
      if ((hasCond("sendi") || hasCond("asma")) && (a.id === "lari-jogging" || a.id === "olahraga-tim") && duration >= 40) {
        highImpactCaution = true;
      }
    });
    const targetPoints = profile.tujuan === "turun-bb" ? 65 : 55;
    activityScore = Math.round((rawPoints / targetPoints) * 100);
    activityScore = Math.max(0, Math.min(100, activityScore));
  }

  // 3. Skor Hidrasi (15%) dengan target air sesuai berat badan
  const targetWater = getTargetWaterGlasses();
  const glasses = Number(targetState.waterGlasses) || 0;
  const hydrationScore = Math.max(0, Math.min(100, Math.round((glasses / targetWater) * 100)));

  // 4. Skor Tidur & Pemulihan (15%)
  const sleep = Number(targetState.sleepHours) || 0;
  let sleepScore = 0;
  if (sleep >= 7 && sleep <= 9) {
    sleepScore = 100;
  } else if ((sleep >= 6 && sleep < 7) || (sleep > 9 && sleep <= 10)) {
    sleepScore = 76;
  } else if (sleep >= 5 && sleep < 6) {
    sleepScore = 52;
  } else if (sleep > 0) {
    sleepScore = 28;
  }

  if (targetState.stressLevel === "sedang") sleepScore -= 10;
  if (targetState.stressLevel === "tinggi") sleepScore -= 22;
  if (targetState.badHabit) sleepScore -= 18;
  if (hasCond("insomnia") && sleep < 7) sleepScore -= 6;
  sleepScore = Math.max(0, Math.min(100, sleepScore));

  // Pilar ke-5: Keseimbangan Gaya Hidup
  let balanceScore = 82;
  if (targetState.stressLevel === "sedang") balanceScore -= 12;
  if (targetState.stressLevel === "tinggi") balanceScore -= 28;
  if (targetState.badHabit) balanceScore -= 24;
  if (unhealthyFoodCount >= 2) balanceScore -= 15;
  if (conditionFoodPenalty >= 6) balanceScore -= 10;
  if (totalSedentaryMinutes >= 120 && totalActiveMinutes < 20) balanceScore -= 15;
  if (hasVeggieOrFruit && totalActiveMinutes >= 25) balanceScore += 12;
  balanceScore = Math.max(15, Math.min(100, balanceScore));

  const totalPercentage = Math.round(
    foodScore * 0.4 +
    activityScore * 0.3 +
    hydrationScore * 0.15 +
    sleepScore * 0.15
  );

  let category = { label: "Kurang Sehat", badgeClass: "badge-poor", color: "#e11d48", headline: "Perlu Perbaikan Segera" };
  if (totalPercentage >= 80) {
    category = { label: "Sangat Sehat", badgeClass: "badge-excellent", color: "#0d7a5f", headline: "Pola Hidup Sangat Terjaga!" };
  } else if (totalPercentage >= 65) {
    category = { label: "Cukup Sehat", badgeClass: "badge-good", color: "#0284c7", headline: "Berada di Jalur Sehat" };
  } else if (totalPercentage >= 45) {
    category = { label: "Perlu Perbaikan", badgeClass: "badge-fair", color: "#d97706", headline: "Beberapa Aspek Perlu Ditingkatkan" };
  }

  return {
    totalPercentage,
    foodScore,
    activityScore,
    hydrationScore,
    sleepScore,
    balanceScore,
    totalCaloriesIn,
    totalCaloriesOut,
    totalActiveMinutes,
    totalSedentaryMinutes,
    healthyFoodCount,
    unhealthyFoodCount,
    hasVeggieOrFruit,
    targetWater,
    highImpactCaution,
    conditionAlerts,
    category
  };
}

function generateRecommendations(targetState, scores) {
  const advice = [];
  const profile = currentUser?.profile || {};
  const conditions = profile.riwayatPenyakit || ["sehat"];
  const hasCond = (c) => conditions.includes(c);

  // Saran Khusus Berdasarkan Riwayat Sakit Pengguna
  if (hasCond("maag")) {
    advice.push({
      priority: "priority-high",
      icon: "🔥",
      title: "Penyesuaian Riwayat Maag / Asam Lambung",
      text: "Jaga jadwal makan teratur setiap 3–4 jam dalam porsi sedang, hindari seblak/makanan terlalu pedas, gorengan berminyak, kopi saat perut kosong, dan beri jeda 2–3 jam sebelum berbaring."
    });
  }
  if (hasCond("hipertensi")) {
    advice.push({
      priority: "priority-high",
      icon: "❤️",
      title: "Penyesuaian Riwayat Hipertensi",
      text: "Batasi mie instan, makanan tinggi natrium/MSG, dan gorengan. Utamakan sayur tinggi kalium (bayam/pisang), ikan panggang, jalan kaki 30 menit, serta kelola stres dengan relaksasi napas."
    });
  }
  if (hasCond("diabetes")) {
    advice.push({
      priority: "priority-alert",
      icon: "🩸",
      title: "Penyesuaian Riwayat Gula Darah / Diabetes",
      text: "Hindari minuman manis/boba dan kurangi porsi nasi putih berlebih. Ganti dengan nasi merah, sayur tinggi serat, dan protein tanpa lemak, serta biasakan jalan santai 10–15 menit setelah makan."
    });
  }
  if (hasCond("kolesterol")) {
    advice.push({
      priority: "priority-high",
      icon: "🧈",
      title: "Penyesuaian Riwayat Kolesterol Tinggi",
      text: "Kurangi gorengan tepung dan lemak jenuh. Perbanyak sumber omega-3 & serat larut seperti ikan bakar/pepes, tempe/tahu kukus, sayur bening, dan buah segar."
    });
  }
  if (hasCond("sendi") || hasCond("asma")) {
    advice.push({
      priority: scores.highImpactCaution ? "priority-alert" : "priority-good",
      icon: hasCond("sendi") ? "🦴" : "🌬️",
      title: `Panduan Olahraga Aman (${hasCond("sendi") ? "Nyeri Sendi" : "Asma"})`,
      text: scores.highImpactCaution
        ? "Terdeteksi olahraga intensitas tinggi/benturan cukup lama. Pastikan pemanasan memadai, perhatikan napas/sendi, dan pertimbangkan aktivitas low-impact seperti jalan santai, bersepeda santai, atau yoga."
        : "Pilih latihan low-impact seperti jalan kaki, bersepeda santai, renang, atau yoga/peregangan agar tubuh tetap bugar tanpa membebani sendi atau memicu sesak."
    });
  }
  if (hasCond("anemia")) {
    advice.push({
      priority: "priority-high",
      icon: "⚡",
      title: "Penyesuaian Riwayat Anemia",
      text: "Pastikan kecukupan zat besi dan protein dari sayur bayam, ikan, telur, serta tempe/tahu, dibantu vitamin C dari buah agar penyerapan zat besi maksimal."
    });
  }

  // Saran Umum Pola Makan & Aktivitas
  if (targetState.foods.length > 0) {
    if (!scores.hasVeggieOrFruit) {
      advice.push({
        priority: "priority-high",
        icon: "🥬",
        title: "Tambahkan Sayur atau Buah Segar",
        text: "Belum ada porsi sayur atau buah hari ini. Usahakan minimal 1 mangkuk sayur atau 1–2 potong buah untuk serat dan vitamin."
      });
    }
    if (scores.unhealthyFoodCount >= 2) {
      advice.push({
        priority: "priority-alert",
        icon: "⚠️",
        title: "Kurangi Gorengan, Tinggi Gula, atau Makanan Instan",
        text: `Tercatat ${scores.unhealthyFoodCount} porsi makanan tinggi minyak/gula/natrium. Ganti camilan berikutnya dengan buah potong atau air putih.`
      });
    }
    if (scores.foodScore >= 82 && scores.conditionAlerts.length === 0) {
      advice.push({
        priority: "priority-good",
        icon: "✅",
        title: "Kualitas Asupan Makanan Sangat Baik",
        text: "Kombinasi gizi Anda sudah selaras dengan profil kesehatan Anda. Pertahankan!"
      });
    }
  }

  if (targetState.activities.length === 0) {
    advice.push({
      priority: "priority-high",
      icon: "🏃",
      title: "Belum Ada Aktivitas Fisik Tercatat",
      text: "Luangkan 20–30 menit untuk aktivitas fisik aman sesuai kondisi Anda (misalnya jalan kaki atau peregangan)."
    });
  } else if (scores.totalSedentaryMinutes >= 120 && scores.totalActiveMinutes < 30) {
    advice.push({
      priority: "priority-alert",
      icon: "🪑",
      title: "Terlalu Lama Duduk / Menatap Layar",
      text: `Tercatat ${scores.totalSedentaryMinutes} menit aktivitas sedentari. Berdiri dan lakukan peregangan tiap 45–60 menit.`
    });
  } else if (scores.activityScore >= 70) {
    advice.push({
      priority: "priority-good",
      icon: "💪",
      title: "Aktivitas Fisik Harian Tercapai",
      text: `Bagus! Anda bergerak aktif selama ${scores.totalActiveMinutes} menit (±${scores.totalCaloriesOut} kkal terbakar).`
    });
  }

  if (targetState.waterGlasses < scores.targetWater) {
    const kurang = scores.targetWater - targetState.waterGlasses;
    advice.push({
      priority: targetState.waterGlasses < 4 ? "priority-alert" : "priority-high",
      icon: "💧",
      title: `Tambah ${kurang} Gelas Air Putih Lagi`,
      text: `Target harian sesuai berat badan Anda adalah ${scores.targetWater} gelas (saat ini ${targetState.waterGlasses} gelas).`
    });
  }

  if (targetState.sleepHours < 7) {
    advice.push({
      priority: "priority-alert",
      icon: "😴",
      title: "Durasi Tidur Masih Kurang",
      text: `Tidur Anda ${targetState.sleepHours} jam (ideal 7–9 jam). Kurangi paparan layar ponsel 30–45 menit sebelum tidur.`
    });
  }

  if (profile.tujuan === "turun-bb" && scores.totalCaloriesIn > 0) {
    advice.push({
      priority: "priority-good",
      icon: "🎯",
      title: "Fokus Tujuan: Penurunan Berat Badan Sehat",
      text: `Asupan tercatat ±${scores.totalCaloriesIn} kkal dan terbakar ±${scores.totalCaloriesOut} kkal. Utamakan defisit kalori ringan dengan protein cukup dan minim minuman manis.`
    });
  }

  return advice;
}

/* ---------- Draft Input Rendering (Before Submit) ---------- */
function markDirty() {
  if (submittedData) {
    hasPendingChanges = true;
  }
  persistBucket();
  renderInputsUI();
  renderResultsGate();
}

function renderPresets() {
  const foodPresetsEl = document.getElementById("foodPresets");
  const activityPresetsEl = document.getElementById("activityPresets");

  if (foodPresetsEl) {
    foodPresetsEl.innerHTML = FOOD_PRESETS.map((item) => {
      const isUnhealthy = item.score < 50;
      return `
        <button type="button" class="chip ${isUnhealthy ? "unhealthy" : ""}" data-food-preset="${item.id}">
          <span>+ ${item.name}</span>
          <span class="chip-score">${item.score}%</span>
        </button>
      `;
    }).join("");
  }

  if (activityPresetsEl) {
    activityPresetsEl.innerHTML = ACTIVITY_PRESETS.map((item) => {
      const isSedentary = item.category === "sedentari";
      return `
        <button type="button" class="chip ${isSedentary ? "unhealthy" : ""}" data-activity-preset="${item.id}">
          <span>+ ${item.name} (${item.defaultMin}m)</span>
        </button>
      `;
    }).join("");
  }
}

function renderWaterGlasses() {
  const container = document.getElementById("waterGlasses");
  const label = document.getElementById("waterCountLabel");
  if (!container || !label) return;

  const targetWater = getTargetWaterGlasses();
  label.textContent = `${state.waterGlasses} / ${targetWater} gelas (${(state.waterGlasses * 0.25).toFixed(2)} L)`;
  let html = "";
  const totalBtns = Math.max(10, targetWater);
  for (let i = 1; i <= totalBtns; i++) {
    const filled = i <= state.waterGlasses;
    html += `<button type="button" class="glass-btn ${filled ? "filled" : ""}" data-glass="${i}" title="${i} gelas">${i}</button>`;
  }
  container.innerHTML = html;
}

function renderLogs() {
  const foodList = document.getElementById("foodLogList");
  const actList = document.getElementById("activityLogList");

  if (foodList) {
    if (state.foods.length === 0) {
      foodList.innerHTML = `<div class="empty-state">Belum ada makanan tercatat. Pilih preset cepat di atas atau isi form makanan.</div>`;
    } else {
      foodList.innerHTML = state.foods.map((f, idx) => {
        const tagClass = f.score >= 75 ? "tag-good" : f.score >= 50 ? "tag-mid" : "tag-bad";
        const label = f.score >= 75 ? "Sehat" : f.score >= 50 ? "Sedang" : "Kurang Sehat";
        return `
          <div class="log-item">
            <div class="log-item-info">
              <span class="log-item-title">${escapeHtml(f.name)} (${f.portions} porsi)</span>
              <span class="log-item-meta">${escapeHtml(f.tag || "Asupan Harian")} • ±${Math.round(f.calories * f.portions)} kkal</span>
            </div>
            <div class="log-item-right">
              <span class="tag-pill ${tagClass}">${label}</span>
              <button type="button" class="btn-icon-remove" data-remove-food="${idx}" aria-label="Hapus makanan">✕</button>
            </div>
          </div>
        `;
      }).join("");
    }
  }

  if (actList) {
    if (state.activities.length === 0) {
      actList.innerHTML = `<div class="empty-state">Belum ada kegiatan tercatat. Pilih preset kegiatan atau tambahkan secara manual.</div>`;
    } else {
      actList.innerHTML = state.activities.map((a, idx) => {
        const isBad = a.category === "sedentari";
        const tagClass = isBad ? "tag-bad" : a.pointsPer30Min >= 30 ? "tag-good" : "tag-mid";
        const cals = Math.round((a.duration || 30) * (a.caloriesPerMin || 4));
        return `
          <div class="log-item">
            <div class="log-item-info">
              <span class="log-item-title">${escapeHtml(a.name)}</span>
              <span class="log-item-meta">${a.duration} menit • ${escapeHtml(a.tag || "Aktivitas")} • ±${cals} kkal</span>
            </div>
            <div class="log-item-right">
              <span class="tag-pill ${tagClass}">${isBad ? "Kurang Gerak" : "Aktif"}</span>
              <button type="button" class="btn-icon-remove" data-remove-activity="${idx}" aria-label="Hapus kegiatan">✕</button>
            </div>
          </div>
        `;
      }).join("");
    }
  }
}

function renderInputsUI() {
  renderWaterGlasses();
  renderLogs();

  const sleepInput = document.getElementById("sleepHoursInput");
  const sleepValLabel = document.getElementById("sleepHoursLabel");
  if (sleepInput) sleepInput.value = state.sleepHours;
  if (sleepValLabel) sleepValLabel.textContent = `${state.sleepHours} jam`;

  const stressSelect = document.getElementById("stressLevelSelect");
  if (stressSelect) stressSelect.value = state.stressLevel;

  const badHabitCheck = document.getElementById("badHabitCheck");
  if (badHabitCheck) badHabitCheck.checked = Boolean(state.badHabit);

  const weightInput = document.getElementById("weightInput");
  const heightInput = document.getElementById("heightInput");
  if (weightInput && document.activeElement !== weightInput) weightInput.value = state.weightKg;
  if (heightInput && document.activeElement !== heightInput) heightInput.value = state.heightCm;

  const draftChips = document.getElementById("draftSummaryChips");
  if (draftChips) {
    draftChips.innerHTML = `
      <span class="draft-chip">🥗 ${state.foods.length} makanan</span>
      <span class="draft-chip">🏃 ${state.activities.length} kegiatan</span>
      <span class="draft-chip">💧 ${state.waterGlasses} gelas air</span>
      <span class="draft-chip">😴 ${state.sleepHours} jam tidur</span>
      <span class="draft-chip">🧠 Stres: ${escapeHtml(state.stressLevel)}</span>
    `;
  }
  window.NadiMotion?.refresh();
}

/* ---------- Submit-Gated Results & Charts ---------- */
function renderResultsGate() {
  const lockedEl = document.getElementById("resultsLockedPlaceholder");
  const revealedEl = document.getElementById("resultsRevealed");
  const dirtyBanner = document.getElementById("dirtyBanner");
  const staleOverlay = document.getElementById("staleOverlay");

  const circle = document.getElementById("gaugeProgress");
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  if (circle) circle.style.strokeDasharray = `${circumference}`;

  if (!submittedData) {
    if (lockedEl) lockedEl.style.display = "block";
    if (revealedEl) revealedEl.style.display = "none";

    if (circle) {
      circle.style.strokeDashoffset = `${circumference}`;
      circle.style.stroke = "#94a3b8";
    }
    setText("totalScoreValue", "--%");
    setText("navScoreValue", "--%");
    setText("foodBarVal", "--");
    setText("activityBarVal", "--");
    setText("waterBarVal", "--");
    setText("sleepBarVal", "--");
    setBar("foodBarFill", 0, "#0d7a5f");
    setBar("activityBarFill", 0, "#0284c7");
    setBar("waterBarFill", 0, "#0ea5e9");
    setBar("sleepBarFill", 0, "#4f46e5");

    const badge = document.getElementById("scoreStatusBadge");
    if (badge) {
      badge.className = "score-status-badge badge-fair";
      badge.textContent = "Menunggu Submit";
    }
    setText("scoreSummaryText", "Isi makanan, kegiatan, air & tidur di bawah, lalu tekan tombol Submit untuk melihat hasil dan saran sesuai riwayat Anda.");
    return;
  }

  if (lockedEl) lockedEl.style.display = "none";
  if (revealedEl) {
    revealedEl.style.display = "grid";
    revealedEl.classList.toggle("is-stale", hasPendingChanges);
  }
  if (dirtyBanner) dirtyBanner.style.display = hasPendingChanges ? "flex" : "none";
  if (staleOverlay) staleOverlay.style.display = hasPendingChanges ? "grid" : "none";

  const { scores, snapshot, advice, submittedAt } = submittedData;

  if (circle) {
    circle.style.strokeDashoffset = `${circumference - (scores.totalPercentage / 100) * circumference}`;
    circle.style.stroke = scores.category.color;
  }
  setText("totalScoreValue", `${scores.totalPercentage}%`);
  setText("navScoreValue", hasPendingChanges ? "Ulang" : `${scores.totalPercentage}%`);
  setText("foodBarVal", `${scores.foodScore}%`);
  setText("activityBarVal", `${scores.activityScore}%`);
  setText("waterBarVal", `${scores.hydrationScore}%`);
  setText("sleepBarVal", `${scores.sleepScore}%`);
  setBar("foodBarFill", scores.foodScore, "#0d7a5f");
  setBar("activityBarFill", scores.activityScore, "#0284c7");
  setBar("waterBarFill", scores.hydrationScore, "#0ea5e9");
  setBar("sleepBarFill", scores.sleepScore, "#4f46e5");

  const statusBadge = document.getElementById("scoreStatusBadge");
  if (statusBadge) {
    statusBadge.className = `score-status-badge ${hasPendingChanges ? "badge-fair" : scores.category.badgeClass}`;
    statusBadge.textContent = hasPendingChanges ? "Ada Perubahan — Submit Ulang" : scores.category.label;
  }
  setText(
    "scoreSummaryText",
    hasPendingChanges
      ? "Anda mengubah data setelah submit terakhir. Klik Submit Ulang untuk melihat hasil & saran terbaru."
      : `Hasil disubmit pukul ${submittedAt}. Lihat grafik analisis & saran di bawah.`
  );

  setText("submittedTimestampText", `Dihitung untuk ${currentUser?.nama || "Anda"} pada ${submittedAt}`);
  const bigCircle = document.getElementById("bigGaugeProgress");
  const bigRadius = 62;
  const bigCirc = 2 * Math.PI * bigRadius;
  if (bigCircle) {
    bigCircle.style.strokeDasharray = `${bigCirc}`;
    bigCircle.style.strokeDashoffset = `${bigCirc - (scores.totalPercentage / 100) * bigCirc}`;
  }
  animateNumber("bigScoreValue", scores.totalPercentage, "%");
  setText("bigStatusBadge", scores.category.label);
  setText("bigHeadlineText", scores.category.headline);
  setText(
    "bigDescriptionText",
    scores.conditionAlerts?.length
      ? scores.conditionAlerts[0]
      : scores.totalPercentage >= 80
        ? "Luar biasa! Pola makan, gerak, cairan, dan tidur sangat sesuai dengan profil kesehatan Anda."
        : "Ikuti saran prioritas di bawah yang telah disesuaikan dengan riwayat kesehatan Anda."
  );

  setText("statCaloriesIn", `${scores.totalCaloriesIn} kkal`);
  setText("statCaloriesOut", `${scores.totalCaloriesOut} kkal`);
  setText("statActiveMin", `${scores.totalActiveMinutes} mnt`);

  setText("pillarFoodVal", `${scores.foodScore}%`);
  setText("pillarActVal", `${scores.activityScore}%`);
  setText("pillarWaterVal", `${scores.hydrationScore}%`);
  setText("pillarSleepVal", `${scores.sleepScore}%`);
  setBar("pillarFoodBar", scores.foodScore, "#0d7a5f");
  setBar("pillarActBar", scores.activityScore, "#0284c7");
  setBar("pillarWaterBar", scores.hydrationScore, "#0ea5e9");
  setBar("pillarSleepBar", scores.sleepScore, "#4f46e5");

  const imtBox = document.getElementById("imtResultBox");
  if (imtBox) {
    const w = parseFloat(snapshot.weightKg);
    const h = parseFloat(snapshot.heightCm);
    if (w >= 15 && h >= 50) {
      const hm = h / 100;
      const imt = (w / (hm * hm)).toFixed(1);
      let status = "Normal (Ideal)";
      if (imt < 18.5) status = "Berat Badan Kurang";
      else if (imt >= 23 && imt < 25) status = "Berlebih (Overweight Asia)";
      else if (imt >= 25) status = "Obesitas";
      imtBox.innerHTML = `⚖️ <strong>Hasil IMT Anda: ${imt} kg/m²</strong> — Kategori: <strong>${status}</strong> (Berat ${w} kg, Tinggi ${h} cm).`;
    } else {
      imtBox.innerHTML = `⚖️ <strong>IMT Belum Diisi:</strong> Anda bisa mengisi Berat &amp; Tinggi Badan di Langkah 4 untuk melihat kategori Indeks Massa Tubuh.`;
    }
  }

  renderRadarChart(scores);
  renderPillarBarChart(scores);
  renderTrendChart(scores);
  renderBreakdownTable(snapshot);

  const adviceList = document.getElementById("adviceList");
  if (adviceList) {
    adviceList.innerHTML = advice.map((item) => `
      <div class="advice-item ${item.priority}">
        <div class="advice-icon">${item.icon}</div>
        <div>
          <h4 class="advice-title">${escapeHtml(item.title)}</h4>
          <p class="advice-text">${escapeHtml(item.text)}</p>
        </div>
      </div>
    `).join("");
  }

  window.NadiMotion?.refresh();
}

function renderBreakdownTable(snapshot) {
  const tbody = document.getElementById("breakdownTableBody");
  if (!tbody) return;

  const rows = [];
  snapshot.foods.forEach((f) => {
    const cals = Math.round((Number(f.calories) || 200) * (Number(f.portions) || 1));
    const tagClass = f.score >= 75 ? "tag-good" : f.score >= 50 ? "tag-mid" : "tag-bad";
    const status = f.score >= 75 ? "Sehat" : f.score >= 50 ? "Cukup" : "Perlu Dibatasi";
    const fill = f.score >= 75 ? "#0d7a5f" : f.score >= 50 ? "#d97706" : "#e11d48";
    rows.push(`
      <tr>
        <td><span class="tag-pill tag-good">🥗 Makanan</span></td>
        <td><strong>${escapeHtml(f.name)}</strong><br><span class="log-item-meta">${escapeHtml(f.tag || "")}</span></td>
        <td>${f.portions} porsi</td>
        <td>+${cals} kkal</td>
        <td>
          <div class="table-mini-progress">
            <div class="table-mini-track"><div class="table-mini-fill" style="width:${f.score}%; background:${fill};"></div></div>
            <strong>${f.score}%</strong>
          </div>
        </td>
        <td><span class="tag-pill ${tagClass}">${status}</span></td>
      </tr>
    `);
  });

  snapshot.activities.forEach((a) => {
    const isSed = a.category === "sedentari";
    const cals = Math.round((a.duration || 30) * (a.caloriesPerMin || 4));
    const impactPct = isSed ? 20 : Math.min(100, Math.round(((a.duration || 30) / 30) * a.pointsPer30Min * 1.8));
    const tagClass = isSed ? "tag-bad" : a.pointsPer30Min >= 30 ? "tag-good" : "tag-mid";
    const status = isSed ? "Kurang Gerak" : "Aktif Sehat";
    const fill = isSed ? "#e11d48" : "#0284c7";
    rows.push(`
      <tr>
        <td><span class="tag-pill ${isSed ? "tag-bad" : "tag-mid"}">🏃 Kegiatan</span></td>
        <td><strong>${escapeHtml(a.name)}</strong><br><span class="log-item-meta">${escapeHtml(a.tag || "")}</span></td>
        <td>${a.duration} menit</td>
        <td>-${cals} kkal</td>
        <td>
          <div class="table-mini-progress">
            <div class="table-mini-track"><div class="table-mini-fill" style="width:${impactPct}%; background:${fill};"></div></div>
            <strong>${isSed ? "Sedentari" : "+" + impactPct + "%"}</strong>
          </div>
        </td>
        <td><span class="tag-pill ${tagClass}">${status}</span></td>
      </tr>
    `);
  });

  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:22px;">Belum ada rincian item makanan atau kegiatan.</td></tr>`;
  } else {
    tbody.innerHTML = rows.join("");
  }
}

/* ---------- Charts ---------- */
function renderRadarChart(scores) {
  const svg = document.getElementById("radarChartSvg");
  const tooltip = document.getElementById("radarTooltip");
  const wrap = document.getElementById("radarWrap");
  if (!svg) return;

  svg.setAttribute("viewBox", "0 0 420 330");
  const cx = 210;
  const cy = 168;
  const maxR = 88;
  const axes = [
    { label: "Makanan", val: scores.foodScore },
    { label: "Aktivitas", val: scores.activityScore },
    { label: "Hidrasi", val: scores.hydrationScore },
    { label: "Tidur", val: scores.sleepScore },
    { label: "Keseimbangan", val: scores.balanceScore }
  ];
  const n = axes.length;

  const getPoint = (idx, pct) => {
    const angle = (Math.PI * 2 * idx) / n - Math.PI / 2;
    const r = (pct / 100) * maxR;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  };

  let html = "";
  [25, 50, 75, 100].forEach((level) => {
    const pts = axes.map((_, i) => getPoint(i, level).join(",")).join(" ");
    html += `<polygon class="radar-ring" points="${pts}" />`;
  });

  axes.forEach((ax, i) => {
    const [xEnd, yEnd] = getPoint(i, 100);
    const [lx, ly] = getPoint(i, 114);
    const anchor = lx < cx - 12 ? "end" : lx > cx + 12 ? "start" : "middle";
    const baseY = i === 0 ? ly - 10 : ly;
    html += `<line class="radar-axis" x1="${cx}" y1="${cy}" x2="${xEnd}" y2="${yEnd}" />`;
    html += `
      <text class="radar-label" x="${lx}" y="${baseY}" text-anchor="${anchor}">
        <tspan x="${lx}" dy="0">${escapeHtml(ax.label)}</tspan>
        <tspan x="${lx}" dy="14" fill="#0d7a5f">${ax.val}%</tspan>
      </text>
    `;
  });

  const targetPts = axes.map((_, i) => getPoint(i, 100).join(",")).join(" ");
  html += `<polygon class="radar-target-poly" points="${targetPts}" />`;

  const dataPts = axes.map((ax, i) => getPoint(i, ax.val).join(",")).join(" ");
  html += `<polygon class="radar-data-poly" points="${dataPts}" />`;

  axes.forEach((ax, i) => {
    const [dx, dy] = getPoint(i, ax.val);
    html += `<circle class="radar-dot" cx="${dx}" cy="${dy}" r="5" data-radar-label="${escapeHtml(ax.label)}" data-radar-val="${ax.val}" />`;
  });

  svg.innerHTML = html;

  if (tooltip && wrap) {
    svg.querySelectorAll(".radar-dot").forEach((dot) => {
      dot.addEventListener("mouseenter", () => {
        const rect = dot.getBoundingClientRect();
        const wrapRect = wrap.getBoundingClientRect();
        tooltip.textContent = `${dot.dataset.radarLabel}: ${dot.dataset.radarVal}% (Target 100%)`;
        tooltip.style.left = `${rect.left - wrapRect.left + rect.width / 2}px`;
        tooltip.style.top = `${rect.top - wrapRect.top}px`;
        tooltip.style.opacity = "1";
      });
      dot.addEventListener("mouseleave", () => {
        tooltip.style.opacity = "0";
      });
    });
  }
}

function renderPillarBarChart(scores) {
  const container = document.getElementById("pillarBarChart");
  if (!container) return;

  const rows = [
    { label: "🥗 Nutrisi Makanan (40%)", val: scores.foodScore, grad: "linear-gradient(90deg, #0d7a5f, #10b981)" },
    { label: "🏃 Aktivitas Fisik (30%)", val: scores.activityScore, grad: "linear-gradient(90deg, #0284c7, #38bdf8)" },
    { label: "💧 Hidrasi Air Putih (15%)", val: scores.hydrationScore, grad: "linear-gradient(90deg, #0369a1, #22d3ee)" },
    { label: "😴 Tidur & Pemulihan (15%)", val: scores.sleepScore, grad: "linear-gradient(90deg, #4338ca, #818cf8)" },
    { label: "🌟 Skor Total Pola Hidup", val: scores.totalPercentage, grad: "linear-gradient(90deg, #0b5d49, #14b8a6)" }
  ];

  container.innerHTML = rows.map((r) => `
    <div class="bar-chart-row">
      <div class="bar-chart-head">
        <span>${r.label}</span>
        <strong>${r.val}%</strong>
      </div>
      <div class="bar-chart-track" title="${r.label}: ${r.val}% (Target ideal ≥ 80%)">
        <div class="bar-chart-fill" style="width: ${r.val}%; background: ${r.grad};"></div>
        <div class="bar-chart-target-mark" title="Ambang Sehat 80%"></div>
      </div>
    </div>
  `).join("");
}

function renderTrendChart(currentScores) {
  const svg = document.getElementById("trendChartSvg");
  const tooltip = document.getElementById("trendTooltip");
  const wrap = document.getElementById("trendWrap");
  if (!svg) return;

  const isMobile = window.innerWidth < 640;
  const maxHistory = isMobile ? 3 : 6;
  const history = loadHistory().slice(0, maxHistory).reverse();
  const points = history.map((h) => ({ label: h.dateLabel, val: h.total }));
  points.push({ label: "Submit Ini", val: currentScores.totalPercentage, isCurrent: true });

  if (points.length === 1) {
    points.unshift({ label: "Baseline", val: 50, isRef: true });
  }

  const w = isMobile ? 420 : 760;
  const h = 215;
  const padL = 44;
  const padR = 46;
  const padT = 22;
  const padB = 42;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);

  const getXY = (idx, val) => [
    padL + (idx / Math.max(1, points.length - 1)) * plotW,
    padT + ((100 - val) / 100) * plotH
  ];

  let html = `
    <defs>
      <linearGradient id="trendAreaGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0d7a5f" stop-opacity="0.32" />
        <stop offset="100%" stop-color="#0d7a5f" stop-opacity="0.02" />
      </linearGradient>
    </defs>
  `;

  [0, 50, 80, 100].forEach((lvl) => {
    const y = padT + ((100 - lvl) / 100) * plotH;
    const stroke = lvl === 80 ? "#86efac" : "#e5efe9";
    const dash = lvl === 80 ? "5 4" : "";
    html += `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="${stroke}" stroke-dasharray="${dash}" stroke-width="1" />`;
    html += `<text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="${isMobile ? 12 : 11}" fill="#6c827a">${lvl}%</text>`;
  });

  const coords = points.map((p, i) => getXY(i, p.val));
  const linePath = coords.map((pt, i) => `${i === 0 ? "M" : "L"} ${pt[0]} ${pt[1]}`).join(" ");
  const areaPath = `${linePath} L ${coords[coords.length - 1][0]} ${padT + plotH} L ${coords[0][0]} ${padT + plotH} Z`;

  html += `<path d="${areaPath}" fill="url(#trendAreaGrad)" />`;
  html += `<path d="${linePath}" fill="none" stroke="#0d7a5f" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />`;

  points.forEach((p, i) => {
    const [x, y] = coords[i];
    const fill = p.isCurrent ? "#0d7a5f" : p.isRef ? "#94a3b8" : "#0284c7";
    const shortLabel = isMobile && p.label.includes(",") ? p.label.split(",")[1]?.trim() || p.label : p.label;
    html += `<circle class="trend-dot" cx="${x}" cy="${y}" r="${p.isCurrent ? 6.5 : 5}" fill="${fill}" stroke="#fff" stroke-width="2.2" style="cursor:pointer" data-tlabel="${escapeHtml(p.label)}" data-tval="${p.val}" />`;
    html += `<text x="${x}" y="${h - 14}" text-anchor="middle" font-size="${isMobile ? 11.5 : 10.5}" font-weight="${p.isCurrent ? "700" : "500"}" fill="#435c53">${escapeHtml(shortLabel)}</text>`;
  });

  svg.innerHTML = html;

  if (tooltip && wrap) {
    svg.querySelectorAll(".trend-dot").forEach((dot) => {
      dot.addEventListener("mouseenter", () => {
        const rect = dot.getBoundingClientRect();
        const wrapRect = wrap.getBoundingClientRect();
        tooltip.textContent = `${dot.dataset.tlabel}: ${dot.dataset.tval}%`;
        tooltip.style.left = `${rect.left - wrapRect.left + rect.width / 2}px`;
        tooltip.style.top = `${rect.top - wrapRect.top}px`;
        tooltip.style.opacity = "1";
      });
      dot.addEventListener("mouseleave", () => {
        tooltip.style.opacity = "0";
      });
    });
  }
}

/* ---------- Per-User History Table ---------- */
function renderHistory() {
  const tbody = document.getElementById("historyTableBody");
  if (!tbody) return;
  const history = loadHistory();

  if (history.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:22px;">Belum ada riwayat tersimpan untuk akun ${escapeHtml(currentUser?.nama || "Anda")}. Setelah Submit, klik <strong>"Simpan ke Riwayat"</strong>.</td></tr>`;
    return;
  }

  tbody.innerHTML = history.slice(0, 10).map((item) => {
    const tagClass = item.total >= 80 ? "tag-good" : item.total >= 65 ? "tag-mid" : "tag-bad";
    const label = item.total >= 80 ? "Sangat Sehat" : item.total >= 65 ? "Cukup Sehat" : "Perlu Perbaikan";
    const fill = item.total >= 80 ? "#0d7a5f" : item.total >= 65 ? "#0284c7" : "#d97706";
    return `
      <tr>
        <td><strong>${escapeHtml(item.dateLabel)}</strong></td>
        <td>
          <div class="table-mini-progress">
            <div class="table-mini-track"><div class="table-mini-fill" style="width:${item.total}%; background:${fill};"></div></div>
            <strong>${item.total}%</strong>
          </div>
        </td>
        <td>${item.food}%</td>
        <td>${item.activity}%</td>
        <td>${item.water} gls • ${item.sleep} jam</td>
        <td><span class="tag-pill ${tagClass}">${label}</span></td>
      </tr>
    `;
  }).join("");

  window.NadiMotion?.refresh();
}

function animateNumber(id, target, suffix = "") {
  const el = document.getElementById(id);
  if (!el) return;
  const start = 0;
  const duration = 520;
  const t0 = performance.now();
  function tick(now) {
    const progress = Math.min(1, (now - t0) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = `${Math.round(start + (target - start) * eased)}${suffix}`;
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function setBar(id, pct, color) {
  const el = document.getElementById(id);
  if (el) {
    el.style.width = `${pct}%`;
    el.style.background = color;
  }
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/* ---------- Submit Handler ---------- */
function handleSubmitLifestyle() {
  if (state.foods.length === 0 && state.activities.length === 0) {
    showToast("Isi minimal 1 makanan atau 1 kegiatan terlebih dahulu sebelum Submit!");
    document.getElementById("kalkulator")?.scrollIntoView({ behavior: "smooth" });
    return;
  }

  const snapshot = structuredClone(state);
  const scores = calculateScores(snapshot);
  const advice = generateRecommendations(snapshot, scores);
  const submittedAt = new Date().toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit"
  });

  submittedData = { snapshot, scores, advice, submittedAt };
  hasPendingChanges = false;
  persistBucket();
  renderResultsGate();

  document.getElementById("hasil-analisis")?.scrollIntoView({ behavior: "smooth", block: "start" });
  showToast(`Submit berhasil! Skor pola hidup Anda: ${scores.totalPercentage}%`);
}

/* ---------- Edit Profile & Medical History Modal ---------- */
function initProfileModal() {
  const modal = document.getElementById("editProfileModal");
  const openBtn = document.getElementById("openEditProfileBtn");
  const closeBtn = document.getElementById("closeEditProfileBtn");
  const cancelBtn = document.getElementById("cancelEditProfileBtn");
  const form = document.getElementById("editProfileForm");
  if (!modal || !form) return;

  const condCheckboxes = Array.from(document.querySelectorAll('input[name="editCondition"]'));
  condCheckboxes.forEach((cb) => {
    cb.addEventListener("change", () => {
      const sehatCb = condCheckboxes.find((c) => c.value === "sehat");
      if (cb.value === "sehat" && cb.checked) {
        condCheckboxes.forEach((other) => { if (other.value !== "sehat") other.checked = false; });
      } else if (cb.value !== "sehat" && cb.checked && sehatCb) {
        sehatCb.checked = false;
      }
      if (!condCheckboxes.some((c) => c.checked) && sehatCb) {
        sehatCb.checked = true;
      }
    });
  });

  function openModal() {
    const p = currentUser?.profile || {};
    document.getElementById("editNama").value = currentUser?.nama || "";
    document.getElementById("editUsia").value = p.usia || 25;
    document.getElementById("editGender").value = p.jenisKelamin || "Laki-laki";
    document.getElementById("editBerat").value = p.beratKg || "";
    document.getElementById("editTinggi").value = p.tinggiCm || "";
    document.getElementById("editTujuan").value = p.tujuan || "kebugaran";
    document.getElementById("editCatatanSakit").value = p.catatanSakit || "";

    const activeConds = p.riwayatPenyakit || ["sehat"];
    condCheckboxes.forEach((cb) => {
      cb.checked = activeConds.includes(cb.value);
    });
    modal.classList.add("open");
  }

  function closeModal() {
    modal.classList.remove("open");
  }

  openBtn?.addEventListener("click", openModal);
  closeBtn?.addEventListener("click", closeModal);
  cancelBtn?.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const selected = condCheckboxes.filter((c) => c.checked).map((c) => c.value);
    const updated = window.NadiAuth?.updateCurrentProfile({
      nama: document.getElementById("editNama").value,
      profile: {
        usia: Number(document.getElementById("editUsia").value) || 25,
        jenisKelamin: document.getElementById("editGender").value,
        beratKg: Number(document.getElementById("editBerat").value) || "",
        tinggiCm: Number(document.getElementById("editTinggi").value) || "",
        tujuan: document.getElementById("editTujuan").value,
        riwayatPenyakit: selected.length ? selected : ["sehat"],
        catatanSakit: document.getElementById("editCatatanSakit").value.trim()
      }
    });
    if (updated) {
      currentUser = updated;
      state.weightKg = updated.profile.beratKg ? String(updated.profile.beratKg) : "";
      state.heightCm = updated.profile.tinggiCm ? String(updated.profile.tinggiCm) : "";
      renderUserProfileStrip();
      markDirty();
      closeModal();
      showToast("Profil & riwayat sakit diperbarui! Klik Submit untuk menghitung ulang.");
    }
  });
}

/* ---------- Event Wiring ---------- */
function initEvents() {
  const menuToggle = document.getElementById("menuToggle");
  const navLinks = document.getElementById("navLinks");
  menuToggle?.addEventListener("click", () => navLinks?.classList.toggle("open"));

  document.getElementById("logoutBtn")?.addEventListener("click", () => {
    window.NadiAuth?.logoutUser();
  });
  document.getElementById("mobileLogoutBtn")?.addEventListener("click", () => {
    window.NadiAuth?.logoutUser();
  });

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (submittedData) renderTrendChart(submittedData.scores);
    }, 150);
  });

  document.getElementById("foodPresets")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-food-preset]");
    if (!btn) return;
    const preset = FOOD_PRESETS.find((f) => f.id === btn.dataset.foodPreset);
    if (!preset) return;
    state.foods.unshift({ ...preset, portions: 1 });
    markDirty();
    showToast(`Ditambahkan: ${preset.name} (klik Submit untuk lihat hasil)`);
  });

  document.getElementById("foodForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("foodNameInput").value.trim();
    const category = document.getElementById("foodCategorySelect").value;
    const portions = Math.max(0.5, parseFloat(document.getElementById("foodPortionInput").value) || 1);
    if (!name) return;

    const catInfo = FOOD_CATEGORY_DEFAULTS[category] || { label: "Makanan", baseScore: 70 };
    const estCalories = category === "sayur-buah" ? 110 : category === "gula" ? 280 : category === "olahan" ? 420 : 280;

    state.foods.unshift({
      id: `custom-${Date.now()}`,
      name,
      category,
      score: catInfo.baseScore,
      calories: estCalories,
      tag: catInfo.label,
      portions
    });
    document.getElementById("foodNameInput").value = "";
    document.getElementById("foodPortionInput").value = "1";
    markDirty();
    showToast(`Makanan "${name}" ditambahkan`);
  });

  document.getElementById("activityPresets")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-activity-preset]");
    if (!btn) return;
    const preset = ACTIVITY_PRESETS.find((a) => a.id === btn.dataset.activityPreset);
    if (!preset) return;
    state.activities.unshift({ ...preset, duration: preset.defaultMin });
    markDirty();
    showToast(`Kegiatan ditambahkan: ${preset.name} (klik Submit untuk lihat hasil)`);
  });

  document.getElementById("activityForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("activityNameInput").value.trim();
    const category = document.getElementById("activityCategorySelect").value;
    const duration = Math.max(5, parseInt(document.getElementById("activityDurationInput").value, 10) || 30);
    if (!name) return;

    const catInfo = ACTIVITY_CATEGORY_DEFAULTS[category] || { label: "Aktivitas", pointsPer30Min: 25 };
    const calPerMin = category === "kardio" ? 7.5 : category === "kekuatan" ? 6 : category === "sedentari" ? 1.2 : 3.5;

    state.activities.unshift({
      id: `act-${Date.now()}`,
      name,
      category,
      duration,
      pointsPer30Min: catInfo.pointsPer30Min,
      caloriesPerMin: calPerMin,
      tag: catInfo.label
    });
    document.getElementById("activityNameInput").value = "";
    markDirty();
    showToast(`Kegiatan "${name}" ditambahkan`);
  });

  document.getElementById("foodLogList")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-remove-food]");
    if (!btn) return;
    state.foods.splice(Number(btn.dataset.removeFood), 1);
    markDirty();
  });

  document.getElementById("activityLogList")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-remove-activity]");
    if (!btn) return;
    state.activities.splice(Number(btn.dataset.removeActivity), 1);
    markDirty();
  });

  document.getElementById("waterGlasses")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-glass]");
    if (!btn) return;
    const num = Number(btn.dataset.glass);
    state.waterGlasses = state.waterGlasses === num ? num - 1 : num;
    markDirty();
  });

  document.getElementById("sleepHoursInput")?.addEventListener("input", (e) => {
    state.sleepHours = parseFloat(e.target.value);
    markDirty();
  });

  document.getElementById("stressLevelSelect")?.addEventListener("change", (e) => {
    state.stressLevel = e.target.value;
    markDirty();
  });

  document.getElementById("badHabitCheck")?.addEventListener("change", (e) => {
    state.badHabit = e.target.checked;
    markDirty();
  });

  document.getElementById("weightInput")?.addEventListener("input", (e) => {
    state.weightKg = e.target.value;
    markDirty();
  });

  document.getElementById("heightInput")?.addEventListener("input", (e) => {
    state.heightCm = e.target.value;
    markDirty();
  });

  document.getElementById("submitLifestyleBtn")?.addEventListener("click", handleSubmitLifestyle);
  document.getElementById("resubmitBannerBtn")?.addEventListener("click", handleSubmitLifestyle);
  document.getElementById("resubmitOverlayBtn")?.addEventListener("click", handleSubmitLifestyle);

  document.getElementById("loadSampleBtn")?.addEventListener("click", () => {
    state.foods = [
      { ...FOOD_PRESETS[0], portions: 1 },
      { ...FOOD_PRESETS[1], portions: 1 },
      { ...FOOD_PRESETS[7], portions: 1 },
      { ...FOOD_PRESETS[11], portions: 1 }
    ];
    state.activities = [
      { ...ACTIVITY_PRESETS[0], duration: 30 },
      { ...ACTIVITY_PRESETS[3], duration: 20 }
    ];
    state.waterGlasses = getTargetWaterGlasses();
    state.sleepHours = 7.5;
    state.stressLevel = "rendah";
    state.badHabit = false;
    markDirty();
    document.querySelector(".submit-panel")?.scrollIntoView({ behavior: "smooth", block: "center" });
    showToast("Contoh data harian terisi! Klik tombol Submit untuk melihat hasil & grafik.");
  });

  document.getElementById("resetDataBtn")?.addEventListener("click", () => {
    state = structuredClone(DEFAULT_STATE);
    submittedData = null;
    hasPendingChanges = false;
    persistBucket();
    renderInputsUI();
    renderResultsGate();
    showToast("Isian hari ini direset bersih.");
  });

  document.getElementById("saveHistoryBtn")?.addEventListener("click", () => {
    if (!submittedData) {
      showToast("Submit data pola hidup Anda terlebih dahulu!");
      return;
    }
    const { scores, snapshot } = submittedData;
    const now = new Date();
    const dateLabel = now.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit"
    });
    const history = loadHistory();
    history.unshift({
      dateLabel,
      total: scores.totalPercentage,
      food: scores.foodScore,
      activity: scores.activityScore,
      water: snapshot.waterGlasses,
      sleep: snapshot.sleepHours
    });
    saveHistory(history.slice(0, 20));
    renderHistory();
    renderTrendChart(scores);
    showToast(`Skor ${scores.totalPercentage}% disimpan ke riwayat pribadi Anda!`);
  });

  document.getElementById("clearHistoryBtn")?.addEventListener("click", () => {
    saveHistory([]);
    renderHistory();
    if (submittedData) renderTrendChart(submittedData.scores);
    showToast("Riwayat pribadi Anda dihapus.");
  });
}

document.addEventListener("DOMContentLoaded", () => {
  if (!currentUser) return;
  renderUserProfileStrip();
  renderPresets();
  initProfileModal();
  initEvents();
  renderInputsUI();
  renderResultsGate();
  renderHistory();
});
