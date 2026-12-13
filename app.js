const SUPABASE_URL = "https://ryugjeaqaaoamzftfzwf.supabase.co";
const SUPABASE_KEY = "sb_publishable_cgGl7By6ucJ9oyWIO0HjwA__EfR0j6L";
const MAX_DAILY_FREE = 5;

try {
  if (window.Pi) Pi.init({ version: "2.0" });
} catch (e) { console.log("Init Pi:", e); }

let player = {
  username: "Invité",
  points: 50,
  best_score: 0,
  games_played: 0,
  jokers: 2,
  harvest_start: null,
  harvest_rate: 10,
  daily_plays: 0,
  last_play_date: null,
  extra_plays: 0
};
let isPiConnected = false;
let isConnecting = false;
let selectedCat = "mix";
let currentQuestions = [];
let qIndex = 0;
let matchScore = 0;
let matchCorrect = 0;
let timeLeft = 15;
let timerInt = null;
let isAnswered = false;
let jokerUsedMatch = false;

const $ = (id) => document.getElementById(id);

function getTodayStr() {
  return new Date().toISOString().slice(0, 10);
}

function normalizeDailyPlays() {
  const today = getTodayStr();
  if (player.last_play_date !== today) {
    player.daily_plays = 0;
    player.last_play_date = today;
  }
}

function getAvailablePlays() {
  normalizeDailyPlays();
  const freeLeft = Math.max(0, MAX_DAILY_FREE - (player.daily_plays || 0));
  const bonus = player.extra_plays || 0;
  return { freeLeft, bonus, total: freeLeft + bonus };
}

function loadGuestLocal() {
  try {
    const saved = localStorage.getItem("pimix_v2_guest");
    if (saved) player = { ...player, ...JSON.parse(saved) };
  } catch {}
}

function saveGuestLocal() {
  try {
    if (!isPiConnected) localStorage.setItem("pimix_v2_guest", JSON.stringify(player));
  } catch {}
}

function saveActiveMatch(nextIdx) {
  try {
    localStorage.setItem("pimix_active_match", JSON.stringify({
      username: player.username,
      questions: currentQuestions,
      qIndex: nextIdx,
      matchScore,
      matchCorrect,
      jokerUsedMatch
    }));
  } catch {}
}

function clearActiveMatch() {
  try { localStorage.removeItem("pimix_active_match"); } catch {}
}

function restoreActiveMatch() {
  try {
    const raw = localStorage.getItem("pimix_active_match");
    if (!raw) return;
    const m = JSON.parse(raw);
    if (!m || m.username !== player.username || !Array.isArray(m.questions)) return;
    if (m.qIndex >= m.questions.length) {
      clearActiveMatch();
      return;
    }
    currentQuestions = m.questions;
    qIndex = m.qIndex;
    matchScore = m.matchScore || 0;
    matchCorrect = m.matchCorrect || 0;
    jokerUsedMatch = !!m.jokerUsedMatch;

    $("bottomNav").classList.add("hidden");
    $("homeCard").classList.add("hidden");
    $("endCard").classList.add("hidden");
    $("quizCard").classList.remove("hidden");
    showQuestion();
  } catch {}
}

function getSeenQuestions() {
  try { return JSON.parse(localStorage.getItem("pimix_seen_qs") || "[]"); } catch { return []; }
}

function markQuestionsSeen(qs) {
  try {
    const seen = new Set(getSeenQuestions());
    qs.forEach(q => seen.add(q.q));
    const arr = Array.from(seen).slice(-40);
    localStorage.setItem("pimix_seen_qs", JSON.stringify(arr));
  } catch {}
}

async function dbGetPlayer(uname) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/players?username=eq.${encodeURIComponent(uname)}&select=*`, {
    headers: { "apikey": SUPABASE_KEY }
  });
  if (!r.ok) throw new Error(`Lecture DB (${r.status}): ${await r.text()}`);
  const rows = await r.json();
  return rows[0] || null;
}

async function dbUpsertPlayer() {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/players?on_conflict=username`, {
    method: "POST",
    headers: {
      "apikey": SUPABASE_KEY,
      "Content-Type": "application/json",
      "Prefer": "resolution=merge-duplicates,return=representation"
    },
    body: JSON.stringify({
      username: player.username,
      points: player.points,
      best_score: player.best_score,
      games_played: player.games_played,
      jokers: player.jokers,
      harvest_start: player.harvest_start,
      harvest_rate: player.harvest_rate,
      daily_plays: player.daily_plays || 0,
      last_play_date: player.last_play_date || getTodayStr(),
      extra_plays: player.extra_plays || 0,
      updated_at: new Date().toISOString()
    })
  });
  if (!r.ok) throw new Error(`Sauvegarde DB (${r.status}): ${await r.text()}`);
}

async function syncPlayerToDB() {
  if (!isPiConnected) { saveGuestLocal(); return; }
  try {
    await dbUpsertPlayer();
  } catch (e) {
    console.error(e);
    $("piStatusMsg").textContent = "⚠️ " + e.message;
  }
}

async function onIncompletePaymentFound(payment) {
  if (payment && payment.identifier && payment.transaction && payment.transaction.txid) {
    await fetch("/api/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentId: payment.identifier, txid: payment.transaction.txid })
    }).catch(() => {});
  }
}

async function connectPi() {
  const msg = $("piStatusMsg");
  if (!window.Pi) {
    msg.textContent = "Ouvrez l'application dans le Pi Browser pour connecter votre compte Pi.";
    return;
  }
  isConnecting = true;
  msg.textContent = "Connexion à Pi en cours...";
  try {
    const auth = await Pi.authenticate(["username", "payments"], onIncompletePaymentFound);
    const uname = auth.user.username;
    isPiConnected = true;
    player.username = uname;

    const existing = await dbGetPlayer(uname);
    if (existing) {
      player = { ...player, ...existing };
    }
    normalizeDailyPlays();
    await dbUpsertPlayer();

    msg.textContent = "✅ Connecté et synchronisé : @" + player.username;
    updateAllUI();
    restoreActiveMatch();
  } catch (e) {
    console.error(e);
    msg.textContent = "⚠️ Erreur : " + (e.message || "Connexion impossible ici.");
    updateAllUI();
  } finally {
    isConnecting = false;
  }
}

function getRank(pts) {
  if (pts >= 2000) return "👑 Légende PiMix";
  if (pts >= 800) return "🔥 Maître Pi";
  if (pts >= 300) return "⚡ Challenger";
  return "🌱 Pionnier Débutant";
}

function updateAllUI() {
  $("userBadge").textContent = isPiConnected ? "@" + player.username : "Invité";
  $("uiPoints").textContent = player.points;
  $("uiBest").textContent = player.best_score;
  $("uiJokers").textContent = player.jokers;
  $("profName").textContent = isPiConnected ? "@" + player.username : "Mode Invité";
  $("profRank").textContent = getRank(player.points);
  $("profGames").textContent = player.games_played;
  $("profRate").textContent = player.harvest_rate + " PiM/h";
  $("harvestRateBadge").textContent = `Vitesse : ${player.harvest_rate} PiM / heure`;

  const p = getAvailablePlays();
  if (p.total > 0) {
    $("playsLeftBadge").textContent = `🎮 Parties dispo : ${p.freeLeft}/${MAX_DAILY_FREE} gratuites` +
      (p.bonus > 0 ? ` (+${p.bonus} bonus)` : "");
  } else {
    $("playsLeftBadge").textContent = "⏳ Limite du jour atteinte (0/5). Achetez +5 parties dans Profil ou revenez demain !";
  }

  if (isPiConnected) {
    $("piLoginBtn").classList.add("hidden");
    $("profLoginBtn").classList.add("hidden");
  }
  updateShopButtons();
  updateHarvestUI();
}

function switchTab(tabId) {
  document.querySelectorAll(".tab-view").forEach(el => el.classList.add("hidden"));
  document.querySelectorAll(".nav-item").forEach(el => el.classList.remove("active"));
  $(tabId).classList.remove("hidden");
  const nav = document.querySelector(`.nav-item[data-tab="${tabId}"]`);
  if (nav) nav.classList.add("active");
  if (tabId === "tab-rank") loadLeaderboard();
}

document.querySelectorAll(".nav-item").forEach(btn => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

document.querySelectorAll(".cat-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".cat-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    selectedCat = btn.dataset.cat;
  });
});

async function startGame() {
  if (isConnecting) {
    alert("Connexion à votre compte Pi en cours, patientez 1 seconde...");
    return;
  }
  const p = getAvailablePlays();
  if (p.total <= 0) {
    alert("⏳ Vous avez utilisé vos 5 parties gratuites du jour !\n\nAllez dans 👤 Profil pour acheter +5 parties avec vos PiM (ou le Pack VIP Test-Pi), ou revenez demain !");
    return;
  }

  if (p.freeLeft > 0) {
    player.daily_plays = (player.daily_plays || 0) + 1;
  } else {
    player.extra_plays = Math.max(0, (player.extra_plays || 0) - 1);
  }

  const pool = selectedCat === "mix"
    ? QUESTIONS_BANK
    : QUESTIONS_BANK.filter(q => q.type === selectedCat);
  const seen = new Set(getSeenQuestions());
  const unseen = pool.filter(q => !seen.has(q.q)).sort(() => Math.random() - 0.5);
  const already = pool.filter(q => seen.has(q.q)).sort(() => Math.random() - 0.5);
  currentQuestions = [...unseen, ...already].slice(0, 10);
  markQuestionsSeen(currentQuestions);

  qIndex = 0; matchScore = 0; matchCorrect = 0; jokerUsedMatch = false;
  saveActiveMatch(0);
  updateAllUI();
  syncPlayerToDB();

  $("bottomNav").classList.add("hidden");
  $("homeCard").classList.add("hidden");
  $("endCard").classList.add("hidden");
  $("quizCard").classList.remove("hidden");
  showQuestion();
}

function showQuestion() {
  clearInterval(timerInt);
  isAnswered = false;
  timeLeft = 15;

  const q = currentQuestions[qIndex];
  $("qCounter").textContent = `Question ${qIndex + 1} / ${currentQuestions.length}`;
  $("qMatchScore").textContent = matchScore;
  $("qProgress").style.width = `${(qIndex / currentQuestions.length) * 100}%`;
  $("qCat").textContent = q.cat;
  $("qText").textContent = q.q;
  $("feedbackBox").classList.add("hidden");
  $("nextBtn").classList.add("hidden");

  const box = $("answersBox");
  box.innerHTML = "";
  q.opts.forEach((opt, i) => {
    const b = document.createElement("button");
    b.className = "answer-btn";
    b.textContent = opt;
    b.onclick = () => checkAnswer(i, b);
    box.appendChild(b);
  });

  const jBtn = $("jokerBtn");
  jBtn.disabled = jokerUsedMatch || player.jokers <= 0;
  jBtn.textContent = `🎯 Joker 50/50 (${player.jokers})`;

  updateTimer();
  timerInt = setInterval(() => {
    timeLeft--;
    updateTimer();
    if (timeLeft <= 0) { clearInterval(timerInt); onTimeout(); }
  }, 1000);
}

function updateTimer() {
  const t = $("timerBox");
  t.textContent = timeLeft + "s";
  t.classList.toggle("danger", timeLeft <= 5);
}

function checkAnswer(idx, btn) {
  if (isAnswered) return;
  isAnswered = true;
  clearInterval(timerInt);
  $("jokerBtn").disabled = true;

  const q = currentQuestions[qIndex];
  const btns = document.querySelectorAll(".answer-btn");
  if (idx === q.ans) {
    btn.classList.add("correct");
    const pts = 10 + timeLeft;
    matchScore += pts;
    matchCorrect++;
    player.points += pts;
    if (matchScore > player.best_score) player.best_score = matchScore;
    $("qMatchScore").textContent = matchScore;
    showFeedback(`✅ Bravo (+${pts} PiM ajoutés) ! ${q.info}`);
  } else {
    btn.classList.add("wrong");
    btns[q.ans].classList.add("correct");
    showFeedback(`❌ Raté ! ${q.info}`);
  }

  saveActiveMatch(qIndex + 1);
  updateAllUI();
  syncPlayerToDB();
  $("nextBtn").classList.remove("hidden");
}

function onTimeout() {
  if (isAnswered) return;
  isAnswered = true;
  $("jokerBtn").disabled = true;
  const q = currentQuestions[qIndex];
  document.querySelectorAll(".answer-btn")[q.ans].classList.add("correct");
  saveActiveMatch(qIndex + 1);
  showFeedback(`⏱️ Temps écoulé ! ${q.info}`);
  $("nextBtn").classList.remove("hidden");
}

function showFeedback(txt) {
  const f = $("feedbackBox");
  f.textContent = txt;
  f.classList.remove("hidden");
}

$("jokerBtn").addEventListener("click", () => {
  if (jokerUsedMatch || isAnswered || player.jokers <= 0) return;
  jokerUsedMatch = true;
  player.jokers--;
  $("jokerBtn").disabled = true;
  $("jokerBtn").textContent = "🎯 Utilisé";

  const q = currentQuestions[qIndex];
  const btns = Array.from(document.querySelectorAll(".answer-btn"));
  btns.filter((_, i) => i !== q.ans).sort(() => Math.random() - 0.5).slice(0, 2)
    .forEach(b => b.classList.add("disabled-opt"));
  saveActiveMatch(qIndex);
  updateAllUI();
  syncPlayerToDB();
});

$("nextBtn").addEventListener("click", () => {
  qIndex++;
  if (qIndex < currentQuestions.length) {
    saveActiveMatch(qIndex);
    showQuestion();
  } else {
    finishGame();
  }
});

async function finishGame() {
  clearInterval(timerInt);
  clearActiveMatch();
  $("quizCard").classList.add("hidden");
  $("endCard").classList.remove("hidden");
  $("bottomNav").classList.remove("hidden");

  player.games_played += 1;
  const bonusRate = matchCorrect >= 3 && player.harvest_rate < 60 ? 2 : 0;
  player.harvest_rate += bonusRate;

  $("endScore").textContent = `+${matchScore} PiM`;
  $("endSummary").textContent = `${matchCorrect} / ${currentQuestions.length} bonnes réponses.` +
    (bonusRate ? ` ⚡ Votre vitesse de récolte augmente (+2 PiM/h) !` : "");

  updateAllUI();
  await syncPlayerToDB();
}

function updateHarvestUI() {
  const ring = $("harvestRing");
  const amtEl = $("harvestAmt");
  const timerEl = $("harvestTimer");
  const btn = $("harvestBtn");

  if (!player.harvest_start) {
    ring.classList.remove("active");
    amtEl.textContent = "0.00 PiM";
    timerEl.textContent = "Session prête (24h)";
    btn.textContent = "⚡ Démarrer la récolte 24h";
    btn.disabled = false;
    return;
  }

  ring.classList.add("active");
  const now = Date.now();
  const start = new Date(player.harvest_start).getTime();
  const elapsedMs = Math.max(0, now - start);
  const maxMs = 24 * 3600 * 1000;
  const cappedMs = Math.min(elapsedMs, maxMs);
  const generated = (cappedMs / 3600000) * player.harvest_rate;
  const claimable = Math.floor(generated);

  amtEl.textContent = `+${generated.toFixed(2)} PiM`;

  if (elapsedMs >= maxMs) {
    timerEl.textContent = "Coffre 24h plein !";
    btn.textContent = `🎁 Récolter +${claimable} PiM`;
    btn.disabled = false;
  } else if (claimable >= 1) {
    const rem = maxMs - elapsedMs;
    const h = Math.floor(rem / 3600000);
    const m = Math.floor((rem % 3600000) / 60000);
    const s = Math.floor((rem % 60000) / 1000);
    timerEl.textContent = `Reste ${h}h ${String(m).padStart(2,"0")}m ${String(s).padStart(2,"0")}s`;
    btn.textContent = `🎁 Récolter maintenant (+${claimable} PiM)`;
    btn.disabled = false;
  } else {
    const secsToOne = Math.max(1, Math.ceil((1 - generated) / (player.harvest_rate / 3600)));
    const nm = Math.floor(secsToOne / 60);
    const ns = secsToOne % 60;
    timerEl.textContent = `Prochain +1 PiM dans ${nm}m ${String(ns).padStart(2,"0")}s`;
    btn.textContent = "⏳ Récolte active (continue même app fermée)";
    btn.disabled = true;
  }
}

$("harvestBtn").addEventListener("click", async () => {
  if (isConnecting) {
    alert("Connexion en cours, patientez 1 seconde...");
    return;
  }
  if (!player.harvest_start) {
    player.harvest_start = new Date().toISOString();
    updateAllUI();
    await syncPlayerToDB();
    return;
  }
  const elapsed = Math.min(24, Math.max(0, (Date.now() - new Date(player.harvest_start).getTime()) / 3600000));
  const earned = Math.floor(elapsed * player.harvest_rate);
  if (earned >= 1) {
    player.points += earned;
    player.harvest_start = null;
    updateAllUI();
    await syncPlayerToDB();
    alert(`🎉 +${earned} PiM ajoutés à votre compte !`);
  }
});

setInterval(() => {
  if (player.harvest_start) updateHarvestUI();
}, 1000);

function esc(str) {
  return String(str).replace(/[&<>"']/g, m => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[m]));
}

async function loadLeaderboard() {
  const list = $("leaderboardList");
  list.innerHTML = "<p class='note'>Chargement du classement...</p>";
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/players?select=username,points,best_score&order=points.desc&limit=20`, {
      headers: { "apikey": SUPABASE_KEY }
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const data = await r.json();
    if (!data || data.length === 0) {
      list.innerHTML = "<p class='note'>Aucun joueur classé pour le moment.</p>";
      return;
    }
    list.innerHTML = data.map((u, i) => {
      const med = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `#${i + 1}`;
      return `<div class="list-item">
        <div class="list-left"><span class="rank-num">${med}</span><strong>@${esc(u.username)}</strong></div>
        <span style="color:var(--gold); font-weight:800;">${u.points} PiM</span>
      </div>`;
    }).join("");
  } catch (e) {
    list.innerHTML = `<p class='note'>Erreur classement : ${esc(e.message)}</p>`;
  }
}

function updateShopButtons() {
  $("buyPlays").disabled = player.points < 150;
  $("buyJ1").disabled = player.points < 100;
  $("buyJ3").disabled = player.points < 250;
  $("buyBoost").disabled = player.points < 400 || player.harvest_rate >= 100;
}

async function buyItem(cost, action) {
  if (player.points < cost) return;
  player.points -= cost;
  action();
  updateAllUI();
  await syncPlayerToDB();
}

$("buyPlays").addEventListener("click", () => buyItem(150, () => { player.extra_plays = (player.extra_plays || 0) + 5; }));
$("buyJ1").addEventListener("click", () => buyItem(100, () => { player.jokers += 1; }));
$("buyJ3").addEventListener("click", () => buyItem(250, () => { player.jokers += 3; }));
$("buyBoost").addEventListener("click", () => buyItem(400, () => { player.harvest_rate += 5; }));

$("buyVipPi").addEventListener("click", () => {
  if (!window.Pi || !isPiConnected) {
    alert("Connectez-vous d'abord avec votre compte Pi dans le Pi Browser !");
    return;
  }
  Pi.createPayment({
    amount: 0.01,
    memo: "Pack VIP PiMix Quiz (+5 Jokers, +10 PiM/h & +10 Parties)",
    metadata: { item: "vip_pack", username: player.username }
  }, {
    onReadyForServerApproval: async (paymentId) => {
      const res = await fetch("/api/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentId })
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        alert("Erreur serveur (" + res.status + ") : " + (d.error || d.message || JSON.stringify(d)));
      }
    },
    onReadyForServerCompletion: async (paymentId, txid) => {
      const res = await fetch("/api/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentId, txid })
      });
      if (res.ok) {
        player.jokers += 5;
        player.harvest_rate += 10;
        player.extra_plays = (player.extra_plays || 0) + 10;
        updateAllUI();
        await syncPlayerToDB();
        alert("👑 Paiement réussi ! +5 Jokers, +10 PiM/h et +10 Parties ajoutés !");
      } else {
        const d = await res.json().catch(() => ({}));
        alert("Erreur finalisation (" + res.status + ") : " + (d.error || d.message || JSON.stringify(d)));
      }
    },
    onCancel: () => alert("Paiement annulé."),
    onError: (err) => { console.error(err); alert("Erreur Pi : " + (err && err.message ? err.message : err)); }
  });
});

$("startBtn").addEventListener("click", startGame);
$("replayBtn").addEventListener("click", startGame);
$("backHomeBtn").addEventListener("click", () => {
  $("endCard").classList.add("hidden");
  $("homeCard").classList.remove("hidden");
});
$("piLoginBtn").addEventListener("click", connectPi);
$("profLoginBtn").addEventListener("click", connectPi);
$("refreshRankBtn").addEventListener("click", loadLeaderboard);

loadGuestLocal();
updateAllUI();
if (window.Pi && (/PiBrowser/i.test(navigator.userAgent) || location.hostname.includes("pinet.com"))) {
  connectPi();
} else {
  restoreActiveMatch();
    }
