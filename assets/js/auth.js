/* ==========================================================================
   NadiSehat — Manajemen Akun Pribadi & Isolasi Data Per-Orang
   Setiap pengguna memiliki ruang data terpisah (tidak bisa melihat data orang lain).
   ========================================================================== */

(function () {
  const demo = new URLSearchParams(location.search).get("demo") === "1"
    && !location.pathname.endsWith("masuk.html");
  const storage = demo ? sessionStorage : localStorage;
  const USERS_KEY = "nadisehat_users_v2";
  const SESSION_KEY = demo ? "nadisehat_demo_session" : "nadisehat_active_user_id_v2";
  const DATA_PREFIX = "nadisehat_userdata_v2_";

  // Bersihkan kunci lama yang bersifat global agar tidak bocor antar pengguna
  const LEGACY_KEYS = [
    "nadisehat_state_v1",
    "nadisehat_submitted_v1",
    "nadisehat_history_v1",
    "nadisehat_latest_scores",
    "nadisehat_consult_chat_v1"
  ];
  if (!demo) LEGACY_KEYS.forEach((k) => {
    try { storage.removeItem(k); } catch {}
  });

  function simpleHash(str) {
    // Deterministic salted hash (bekerja di semua origin HTTP/HTTPS/localhost)
    const input = `ns_salt_2026::${str}`;
    let h1 = 0xdeadbeef ^ input.length;
    let h2 = 0x41c6ce57 ^ input.length;
    for (let i = 0; i < input.length; i++) {
      const ch = input.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
  }

  function loadUsersMap() {
    try {
      const raw = storage.getItem(USERS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveUsersMap(map) {
    storage.setItem(USERS_KEY, JSON.stringify(map));
  }

  function getActiveUserId() {
    return sessionStorage.getItem(SESSION_KEY) || null;
  }

  function getCurrentUser() {
    const uid = getActiveUserId();
    if (!uid) return null;
    const users = loadUsersMap();
    const found = Object.values(users).find((u) => u.userId === uid);
    return found || null;
  }

  function requireAuth() {
    const user = getCurrentUser();
    if (!user) {
      window.location.replace("masuk.html");
      return null;
    }
    return user;
  }

  function registerUser(payload) {
    const usernameClean = String(payload.username || "").trim().toLowerCase();
    const nama = String(payload.nama || "").trim();
    const password = String(payload.password || "");

    if (!nama || nama.length < 2) {
      return { ok: false, error: "Nama lengkap minimal 2 huruf." };
    }
    if (!usernameClean || usernameClean.length < 3 || /\s/.test(usernameClean)) {
      return { ok: false, error: "Username/Email minimal 3 karakter dan tanpa spasi." };
    }
    if (password.length < 4) {
      return { ok: false, error: "Password minimal 4 karakter." };
    }

    const users = loadUsersMap();
    if (users[usernameClean]) {
      return { ok: false, error: "Username/Email ini sudah terdaftar. Silakan masuk melalui tab Masuk Akun." };
    }

    const userId = `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const kondisi = Array.isArray(payload.riwayatPenyakit) && payload.riwayatPenyakit.length > 0
      ? payload.riwayatPenyakit
      : ["sehat"];

    const userRecord = {
      userId,
      username: usernameClean,
      nama,
      passwordHash: simpleHash(`${usernameClean}:${password}`),
      createdAt: new Date().toISOString(),
      profile: {
        usia: Number(payload.usia) || 25,
        jenisKelamin: payload.jenisKelamin || "Laki-laki",
        beratKg: Number(payload.beratKg) || "",
        tinggiCm: Number(payload.tinggiCm) || "",
        tujuan: payload.tujuan || "kebugaran",
        riwayatPenyakit: kondisi,
        catatanSakit: String(payload.catatanSakit || "").trim()
      }
    };

    users[usernameClean] = userRecord;
    saveUsersMap(users);

    // Inisialisasi bucket data pribadi kosong khusus untuk akun ini
    const initialBucket = {
      state: {
        foods: [],
        activities: [],
        waterGlasses: 4,
        sleepHours: 7,
        stressLevel: "rendah",
        badHabit: false,
        weightKg: userRecord.profile.beratKg ? String(userRecord.profile.beratKg) : "",
        heightCm: userRecord.profile.tinggiCm ? String(userRecord.profile.tinggiCm) : ""
      },
      submitted: null,
      history: [],
      consultChat: []
    };
    storage.setItem(`${DATA_PREFIX}${userId}`, JSON.stringify(initialBucket));

    // Set sesi aktif hanya di sessionStorage (per tab/sesi)
    sessionStorage.setItem(SESSION_KEY, userId);
    return { ok: true, user: userRecord };
  }

  function loginUser(username, password) {
    const usernameClean = String(username || "").trim().toLowerCase();
    const pass = String(password || "");
    if (!usernameClean || !pass) {
      return { ok: false, error: "Masukkan username/email dan password Anda." };
    }

    const users = loadUsersMap();
    const user = users[usernameClean];
    if (!user) {
      return { ok: false, error: "Akun tidak ditemukan. Periksa username atau silakan daftar akun baru." };
    }
    if (user.passwordHash !== simpleHash(`${usernameClean}:${pass}`)) {
      return { ok: false, error: "Password tidak sesuai. Silakan coba lagi." };
    }

    sessionStorage.setItem(SESSION_KEY, user.userId);
    return { ok: true, user };
  }

  function logoutUser() {
    sessionStorage.removeItem(SESSION_KEY);
    window.location.href = "masuk.html";
  }

  function updateCurrentProfile(profilePatch) {
    const uid = getActiveUserId();
    if (!uid) return null;
    const users = loadUsersMap();
    const entry = Object.entries(users).find(([, u]) => u.userId === uid);
    if (!entry) return null;

    const [uname, user] = entry;
    if (profilePatch.nama) user.nama = String(profilePatch.nama).trim();
    user.profile = {
      ...user.profile,
      ...profilePatch.profile
    };
    users[uname] = user;
    saveUsersMap(users);

    // Sinkronkan berat & tinggi ke state kalkulator user tersebut
    const bucket = getUserBucket();
    if (bucket && bucket.state) {
      bucket.state.weightKg = user.profile.beratKg ? String(user.profile.beratKg) : "";
      bucket.state.heightCm = user.profile.tinggiCm ? String(user.profile.tinggiCm) : "";
      saveUserBucket(bucket);
    }
    return user;
  }

  function getUserBucket() {
    const uid = getActiveUserId();
    if (!uid) return null;
    try {
      const raw = storage.getItem(`${DATA_PREFIX}${uid}`);
      return raw ? JSON.parse(raw) : { state: null, submitted: null, history: [], consultChat: [] };
    } catch {
      return { state: null, submitted: null, history: [], consultChat: [] };
    }
  }

  function saveUserBucket(bucket) {
    const uid = getActiveUserId();
    if (!uid) return;
    storage.setItem(`${DATA_PREFIX}${uid}`, JSON.stringify(bucket));
  }

  const CONDITION_META = {
    "sehat": { label: "Sehat Umum (Tidak Ada Riwayat Khusus)", short: "Sehat Umum", icon: "💚" },
    "maag": { label: "Maag / Asam Lambung (GERD)", short: "Maag / GERD", icon: "🔥" },
    "hipertensi": { label: "Hipertensi (Darah Tinggi)", short: "Hipertensi", icon: "❤️" },
    "diabetes": { label: "Diabetes / Gula Darah Tinggi", short: "Diabetes", icon: "🩸" },
    "kolesterol": { label: "Kolesterol Tinggi", short: "Kolesterol", icon: "🧈" },
    "asma": { label: "Asma / Gangguan Napas", short: "Asma", icon: "🌬️" },
    "sendi": { label: "Nyeri Sendi / Masalah Lutut", short: "Nyeri Sendi", icon: "🦴" },
    "anemia": { label: "Anemia / Tekanan Darah Rendah", short: "Anemia", icon: "⚡" },
    "insomnia": { label: "Insomnia / Gangguan Tidur", short: "Insomnia", icon: "😴" }
  };

  const GOAL_LABELS = {
    "kebugaran": "Menjaga Kebugaran & Imunitas",
    "turun-bb": "Menurunkan Berat Badan Sehat",
    "naik-bb": "Menambah Berat & Massa Otot",
    "pemulihan": "Mengontrol Kondisi / Pemulihan"
  };

  if (demo) {
    const id = "demo";
    if (!loadUsersMap()[id]) {
      saveUsersMap({
        demo: {
          userId: id, nama: "Ayu Demo", username: id, createdAt: new Date().toISOString(),
          profile: {
            usia: 25, jenisKelamin: "Perempuan", beratKg: 58, tinggiCm: 165,
            tujuan: "kebugaran", riwayatPenyakit: ["sehat"], catatanSakit: ""
          }
        }
      });
    }
    sessionStorage.setItem(SESSION_KEY, id);
    document.addEventListener("DOMContentLoaded", () => {
      document.querySelectorAll('a[href="index.html"], a[href="konsultasi.html"]').forEach(link => {
        link.search = "?demo=1";
      });
      const notice = document.createElement("div");
      notice.style.cssText = "background:#0c574d;color:white;text-align:center;padding:9px;font:14px system-ui";
      notice.innerHTML = 'Mode demo · Data contoh di tab ini &nbsp; <a style="color:white;text-decoration:underline" href="masuk.html">Masuk</a>';
      document.querySelector("header")?.after(notice);
    });
  }

  window.NadiAuth = {
    getCurrentUser,
    requireAuth,
    registerUser,
    loginUser,
    logoutUser,
    updateCurrentProfile,
    getUserBucket,
    saveUserBucket,
    CONDITION_META,
    GOAL_LABELS
  };
})();
