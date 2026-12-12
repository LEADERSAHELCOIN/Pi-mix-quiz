const SUPABASE_URL = "https://ryugjeaqaaoamzftfzwf.supabase.co";
const SUPABASE_KEY = "sb_publishable_cgGl7By6ucJ9oyWIO0HjwA__EfR0j6L";

let sb = null;
try {
  if (window.supabase) sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
} catch (e) { console.log("Init Supabase:", e); }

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
  harvest_rate: 10
};
let isPiConnected = false;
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

async function syncPlayerToDB() {
  if (!isPiConnected || !sb) { saveGuestLocal(); return; }
  try {
    await sb.from("players").upsert({
      username: player.username,
      points: player.points,
      best_score: player.best_score,
      games_played: player.games_played,
      jokers: player.jokers,
      harvest_start: player.harvest_start,
      harvest_rate: player.harvest_rate,
      updated_at: new Date().toISOString()
    }, { onConflict: "username" });
  } catch (e) { console.error("Sync DB:", e); }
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
  msg.textContent = "Connexion à Pi en cours...";
  try {
    const auth = await Pi.authenticate(["username", "payments"], onIncompletePaymentFound);
    const uname = auth.user.username;
    isPiConnected = true;

    if (sb) {
      const { data } = await sb.from("players").select("*").eq("username", uname).maybeSingle();
      if (data) {
        player = { ...player, ...data };
      } else {
        player.username = uname;
        await syncPlayerToDB();
      }
    } else {
      player.username = uname;
    }

    msg.textContent = "✅ Connecté et synchronisé : @" + player.username;
    updateAllUI();
  } catch (e) {
    console.error(e);
    msg.textContent = "Connexion Pi impossible ici (utilisez le Pi Browser).";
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

function startGame() {
  const pool = selectedCat === "mix"
    ? QUESTIONS_BANK
    : QUESTIONS_BANK.filter(q => q.type === selectedCat);
  currentQuestions = [...pool].sort(() => Math.random() - 0.5).slice(0, 10);
  qIndex = 0; matchScore = 0; matchCorrect = 0; jokerUsedMatch = false;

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
    $("qMatchScore").textContent = matchScore;
    showFeedback(`✅ Bravo (+${pts} PiM) ! ${q.info}`);
  } else {
    btn.classList.add("wrong");
    btns[q.ans].classList.add("correct");
    showFeedback(`❌ Raté ! ${q.info}`);
  }
  $("nextBtn").classList.remove("hidden");
}

function onTimeout() {
  if (isAnswered) return;
  isAnswered = true;
  $("jokerBtn").disabled = true;
  const q = currentQuestions[qIndex];
  document.querySelectorAll(".answer-btn")[q.ans].classList.add("correct");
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
  updateAllUI();
  syncPlayerToDB();
});

$("nextBtn").addEventListener("click", () => {
  qIndex++;
  if (qIndex < currentQuestions.length) showQuestion();
  else finishGame();
});

async function finishGame() {
  clearInterval(timerInt);
  $("quizCard").classList.add("hidden");
  $("endCard").classList.remove("hidden");
  $("bottomNav").classList.remove("hidden");

  player.points += matchScore;
  player.games_played += 1;
  if (matchScore > player.best_score) player.best_score = matchScore;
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
  } else {
    const rem = maxMs - elapsedMs;
    const h = Math.floor(rem / 3600000);
    const m = Math.floor((rem % 3600000) / 60000);
    const s = Math.floor((rem % 60000) / 1000);
    timerEl.textContent = `Reste ${h}h ${String(m).padStart(2,"0")}m ${String(s).padStart(2,"0")}s`;
    if (claimable >= 1) {
      btn.textContent = `🎁 Récolter maintenant (+${claimable} PiM)`;
      btn.disabled = false;
    } else {
      btn.textContent = "⏳ Récolte en cours...";
      btn.disabled = true;
    }
  }
}

$("harvestBtn").addEventListener("click", async () => {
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
  if (!sb) { list.innerHTML = "<p class='note'>Base de données indisponible.</p>"; return; }
  list.innerHTML = "<p class='note'>Chargement du classement...</p>";
  try {
    const { data, error } = await sb.from("players")
      .select("username, points, best_score")
      .order("points", { ascending: false })
      .limit(20);
    if (error || !data || data.length === 0) {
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
  } catch {
    list.innerHTML = "<p class='note'>Erreur de chargement.</p>";
  }
}

function updateShopButtons() {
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

$("buyJ1").addEventListener("click", () => buyItem(100, () => { player.jokers += 1; }));
$("buyJ3").addEventListener("click", () => buyItem(250, () => { player.jokers += 3; }));
$("buyBoost").addEventListener("click", () => buyItem(400, () => { player.harvest_rate += 5; }));

// Paiement Test-Pi (Pack VIP)
$("buyVipPi").addEventListener("click", () => {
  if (!window.Pi || !isPiConnected) {
    alert("Connectez-vous d'abord avec votre compte Pi dans le Pi Browser !");
    return;
  }
  Pi.createPayment({
    amount: 0.01,
    memo: "Pack VIP PiMix Quiz (+5 Jokers & +10 PiM/h)",
    metadata: { item: "vip_pack", username: player.username }
  }, {
    onReadyForServerApproval: async (paymentId) => {
      const res = await fetch("/api/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentId })
      });
      if (!res.ok) alert("Erreur approbation serveur (vérifiez PI_API_KEY sur Vercel).");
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
        updateAllUI();
        await syncPlayerToDB();
        alert("👑 Paiement réussi ! +5 Jokers et +10 PiM/h ajoutés !");
      }
    },
    onCancel: () => alert("Paiement annulé."),
    onError: (err) => { console.error(err); alert("Erreur lors du paiement Pi."); }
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
