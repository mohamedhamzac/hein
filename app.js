const questions = [
  "Quelle est la situation actuelle entre vous en quelques phrases ?",
  "Quel a été le dernier événement qui a relancé l'embrouille ?",
  "Depuis combien de temps cette tension dure vraiment ?",
  "Sur quoi tu penses qu'il y a le plus gros malentendu aujourd'hui ?",
  "Est-ce que vous vous parlez encore ? Justifier ?",
  "Quel moment précis a fait basculer les choses entre vous ?",
  "De ton côté, qu'est-ce qui t'a le plus blessé ou énervé ?",
  "Qu'est-ce que l'autre ne comprend pas du tout selon toi ?",
  "Selon toi, l'autre personne veut arranger les choses ou pas ?",
  "Est-ce qu'il y a eu des messages, des captures ou des paroles qui ont aggravé la situation ?",
  "Est-ce que tu penses que l'autre a parlé de cette embrouille à d'autres personnes ?",
  "Quelle vérité tu n'as jamais dite clairement à l'autre jusqu'à aujourd'hui ?",
  "Est-ce qu'il y a quelque chose que tu regrettes sincèrement dans cette histoire ?",
  "Si l'autre disait sa version, sur quoi est-ce qu'il mentirait ou exagérerait selon toi ?",
  "Qu'est-ce que tu lui reproches au fond, au-delà de l'embrouille visible ?",
  "Est-ce que cette histoire t'a déjà donné envie de couper définitivement les ponts ?",
  "Quel secret, détail ou fait important Mohamed devrait absolument savoir pour comprendre ?",
  "Si vous vous retrouviez face à face maintenant, qu'est-ce qui partirait en premier : discussion, froid, clash ou excuses, ou autres... ?",
  "Qu'est-ce qu'il faudrait concrètement pour que la situation s'apaise vraiment ?",
  "Si tu pouvais envoyer un seul message totalement honnête à l'autre maintenant, tu dirais quoi ?"
];

const PLAYERS = ["Alexandre", "Kylian"];
const POLL_INTERVAL_MS = 5000;

const state = {
  activePlayer: null,
  pendingPlayer: null,
  questionIndex: 0,
  answers: [],
  adminUnlocked: false,
  adminCode: "",
  progress: createEmptyProgress(),
  responses: createEmptyResponses(),
  pollingTimer: null
};

const elements = {
  homeScreen: document.getElementById("homeScreen"),
  quizScreen: document.getElementById("quizScreen"),
  adminScreen: document.getElementById("adminScreen"),
  playerCodeScreen: document.getElementById("playerCodeScreen"),
  quizTitle: document.getElementById("quizTitle"),
  questionCounter: document.getElementById("questionCounter"),
  playerBadge: document.getElementById("playerBadge"),
  progressFill: document.getElementById("progressFill"),
  questionText: document.getElementById("questionText"),
  answerInput: document.getElementById("answerInput"),
  nextButton: document.getElementById("nextButton"),
  cancelQuizButton: document.getElementById("cancelQuizButton"),
  quizMessage: document.getElementById("quizMessage"),
  closeAdminButton: document.getElementById("closeAdminButton"),
  adminGate: document.getElementById("adminGate"),
  adminContent: document.getElementById("adminContent"),
  adminCodeInput: document.getElementById("adminCodeInput"),
  unlockButton: document.getElementById("unlockButton"),
  adminCodeMessage: document.getElementById("adminCodeMessage"),
  webhookMessage: document.getElementById("webhookMessage"),
  resultsStatus: document.getElementById("resultsStatus"),
  resultsGrid: document.getElementById("resultsGrid"),
  resultCardTemplate: document.getElementById("resultCardTemplate"),
  playerCodeTitle: document.getElementById("playerCodeTitle"),
  playerCodeHint: document.getElementById("playerCodeHint"),
  playerCodeInput: document.getElementById("playerCodeInput"),
  playerCodeMessage: document.getElementById("playerCodeMessage"),
  validatePlayerCodeButton: document.getElementById("validatePlayerCodeButton"),
  closePlayerCodeButton: document.getElementById("closePlayerCodeButton"),
  statusModal: document.getElementById("statusModal"),
  closeStatusButton: document.getElementById("closeStatusButton"),
  statusSummary: document.getElementById("statusSummary"),
  statusGrid: document.getElementById("statusGrid"),
  finishModal: document.getElementById("finishModal"),
  closeFinishButton: document.getElementById("closeFinishButton"),
  sendAllButton: document.getElementById("sendAllButton"),
  resetAlexandreButton: document.getElementById("resetAlexandreButton"),
  resetKylianButton: document.getElementById("resetKylianButton"),
  adminActionMessage: document.getElementById("adminActionMessage")
};

function createEmptyProgress() {
  return PLAYERS.map((player) => ({
    player,
    completed: false,
    submittedAt: null
  }));
}

function createEmptyResponses() {
  return PLAYERS.map((player) => ({
    player,
    completed: false,
    submittedAt: null,
    answers: []
  }));
}

async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    method: options.method || "GET",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    },
    body: options.body
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Request failed");
  }

  return data;
}

function showScreen(screenName) {
  elements.homeScreen.classList.add("hidden");
  elements.quizScreen.classList.add("hidden");
  elements.adminScreen.classList.add("hidden");
  elements.playerCodeScreen.classList.add("hidden");
  elements[screenName].classList.remove("hidden");
}

function openPlayerCodeScreen(player) {
  state.pendingPlayer = player;
  showScreen("playerCodeScreen");
  elements.playerCodeTitle.textContent = `Accès ${player}`;
  elements.playerCodeHint.textContent = `Entre le code de ${player} pour ouvrir son questionnaire.`;
  elements.playerCodeInput.value = "";
  elements.playerCodeMessage.textContent = "";
  elements.playerCodeInput.focus();
}

async function validatePlayerCode() {
  if (!state.pendingPlayer) {
    return;
  }

  const code = elements.playerCodeInput.value.trim();
  elements.validatePlayerCodeButton.disabled = true;
  elements.playerCodeMessage.textContent = "Vérification en cours...";

  try {
    await apiRequest("/api/player-access", {
      method: "POST",
      body: JSON.stringify({
        player: state.pendingPlayer,
        code
      })
    });

    const player = state.pendingPlayer;
    state.pendingPlayer = null;
    startQuiz(player);
  } catch (error) {
    elements.playerCodeMessage.textContent = error.message;
  } finally {
    elements.validatePlayerCodeButton.disabled = false;
  }
}

function startQuiz(player) {
  state.activePlayer = player;
  state.questionIndex = 0;
  state.answers = [];
  elements.quizTitle.textContent = `Questionnaire de ${player}`;
  elements.playerBadge.textContent = player;
  elements.answerInput.value = "";
  elements.quizMessage.textContent = "";
  elements.nextButton.disabled = false;
  showScreen("quizScreen");
  renderQuestion();
}

function renderQuestion() {
  const currentQuestion = questions[state.questionIndex];
  const questionNumber = state.questionIndex + 1;
  elements.questionCounter.textContent = `Question ${questionNumber} / ${questions.length}`;
  elements.questionText.textContent = currentQuestion;
  elements.progressFill.style.width = `${(state.questionIndex / questions.length) * 100}%`;
  elements.answerInput.focus();
  elements.nextButton.textContent = questionNumber === questions.length ? "Envoyer" : "Suivant";
}

async function saveCurrentAnswerAndContinue() {
  const answer = elements.answerInput.value.trim();
  if (!answer) {
    elements.quizMessage.textContent = "Cette réponse est obligatoire.";
    elements.answerInput.focus();
    return;
  }

  elements.quizMessage.textContent = "";
  state.answers[state.questionIndex] = {
    question: questions[state.questionIndex],
    answer
  };

  if (state.questionIndex === questions.length - 1) {
    await finishQuiz();
    return;
  }

  state.questionIndex += 1;
  elements.answerInput.value = "";
  renderQuestion();
}

function openFinishModal() {
  elements.finishModal.classList.remove("hidden");
}

function closeFinishModal() {
  elements.finishModal.classList.add("hidden");
  showScreen("homeScreen");
}

async function finishQuiz() {
  const player = state.activePlayer;
  const submittedAt = new Date().toISOString();
  const answers = [...state.answers];

  elements.nextButton.disabled = true;
  elements.quizMessage.textContent = "Envoi en cours...";

  try {
    const result = await apiRequest("/api/submit-response", {
      method: "POST",
      body: JSON.stringify({
        player,
        answers,
        submittedAt
      })
    });

    state.progress = result.progress || createEmptyProgress();
    if (state.adminUnlocked) {
      await refreshAdminData(true);
    }

    state.activePlayer = null;
    state.answers = [];
    state.questionIndex = 0;
    elements.answerInput.value = "";
    elements.quizMessage.textContent = "";

    const discordMessage = result.discord && result.discord.skipped
      ? "Réponses sauvegardées dans Supabase. Discord n'est pas configuré."
      : `Réponses envoyées sur Discord (${result.discord.messagesSent} message(s)).`;
    elements.webhookMessage.textContent = discordMessage;
    openFinishModal();
  } catch (error) {
    elements.quizMessage.textContent = `Impossible d'envoyer les réponses : ${error.message}`;
    elements.nextButton.disabled = false;
  }
}

function cancelQuiz() {
  state.activePlayer = null;
  state.answers = [];
  state.questionIndex = 0;
  elements.quizMessage.textContent = "";
  showScreen("homeScreen");
}

async function unlockAdmin() {
  const code = elements.adminCodeInput.value.trim();
  elements.unlockButton.disabled = true;
  elements.adminCodeMessage.textContent = "Vérification en cours...";

  try {
    await apiRequest("/api/admin-auth", {
      method: "POST",
      body: JSON.stringify({ code })
    });

    state.adminUnlocked = true;
    state.adminCode = code;
    elements.adminCodeMessage.textContent = "Accès autorisé.";
    elements.adminGate.classList.add("hidden");
    elements.adminContent.classList.remove("hidden");
    await refreshAdminData();
  } catch (error) {
    state.adminUnlocked = false;
    state.adminCode = "";
    elements.adminCodeMessage.textContent = error.message;
    elements.adminContent.classList.add("hidden");
  } finally {
    elements.unlockButton.disabled = false;
  }
}

function openAdmin() {
  showScreen("adminScreen");
  elements.adminActionMessage.textContent = "";

  if (state.adminUnlocked) {
    elements.adminGate.classList.add("hidden");
    elements.adminContent.classList.remove("hidden");
    refreshAdminData(true);
    return;
  }

  elements.adminGate.classList.remove("hidden");
  elements.adminContent.classList.add("hidden");
  elements.adminCodeInput.value = "";
  elements.adminCodeMessage.textContent = "";
  elements.adminCodeInput.focus();
}

function formatDate(dateString) {
  if (!dateString) {
    return "Pas encore envoyé";
  }

  return new Date(dateString).toLocaleString("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

function renderAdminResults() {
  const bothCompleted = state.responses.every((item) => item.completed);
  elements.resultsGrid.innerHTML = "";

  elements.resultsStatus.innerHTML = bothCompleted
    ? "<strong>Les deux participants ont répondu.</strong> Toutes les réponses partagées sont visibles ici."
    : "<strong>En attente.</strong> Les réponses de Supabase apparaissent ici au fur et à mesure.";

  state.responses.forEach((playerData) => {
    const card = elements.resultCardTemplate.content.firstElementChild.cloneNode(true);
    const title = card.querySelector("h3");
    const stateTag = card.querySelector(".result-state");
    const list = card.querySelector(".result-list");

    title.textContent = playerData.player;
    stateTag.textContent = playerData.completed
      ? `Terminé le ${formatDate(playerData.submittedAt)}`
      : "Pas encore terminé";
    stateTag.className = `result-state ${playerData.completed ? "state-done" : "state-waiting"}`;

    if (!playerData.completed) {
      const waiting = document.createElement("p");
      waiting.textContent = "Aucune réponse disponible pour le moment.";
      list.appendChild(waiting);
    } else {
      playerData.answers.forEach((item, index) => {
        const block = document.createElement("div");
        block.className = "answer-block";

        const titleNode = document.createElement("strong");
        titleNode.textContent = `${index + 1}. ${item.question}`;

        const answerNode = document.createElement("p");
        answerNode.textContent = item.answer;

        block.appendChild(titleNode);
        block.appendChild(answerNode);
        list.appendChild(block);
      });
    }

    elements.resultsGrid.appendChild(card);
  });
}

function renderStatusModal() {
  elements.statusGrid.innerHTML = "";
  const finishedCount = state.progress.filter((item) => item.completed).length;
  elements.statusSummary.innerHTML = finishedCount === PLAYERS.length
    ? "<strong>Les deux participants ont fini.</strong>"
    : "<strong>Suivi en cours.</strong>";

  state.progress.forEach((item) => {
    const card = elements.resultCardTemplate.content.firstElementChild.cloneNode(true);
    card.querySelector("h3").textContent = item.player;
    const stateTag = card.querySelector(".result-state");
    stateTag.textContent = item.completed ? "Fini" : "En attente";
    stateTag.className = `result-state ${item.completed ? "state-done" : "state-waiting"}`;
    const list = card.querySelector(".result-list");
    const text = document.createElement("p");
    text.textContent = item.completed
      ? `Questionnaire terminé le ${formatDate(item.submittedAt)}.`
      : "Le participant n'a pas encore terminé.";
    list.appendChild(text);
    elements.statusGrid.appendChild(card);
  });
}

async function refreshProgress(silent = false) {
  try {
    const result = await apiRequest("/api/status");
    state.progress = result.progress || createEmptyProgress();
    if (!elements.statusModal.classList.contains("hidden")) {
      renderStatusModal();
    }
  } catch (error) {
    if (!silent) {
      elements.webhookMessage.textContent = `Impossible de récupérer l'avancement : ${error.message}`;
    }
  }
}

async function refreshAdminData(silent = false) {
  await refreshProgress(true);

  if (!state.adminUnlocked || !state.adminCode) {
    state.responses = createEmptyResponses();
    return;
  }

  try {
    const result = await apiRequest("/api/admin-responses", {
      method: "POST",
      body: JSON.stringify({ code: state.adminCode })
    });

    state.responses = result.responses || createEmptyResponses();
    state.progress = result.progress || state.progress;
    renderAdminResults();
    if (!elements.statusModal.classList.contains("hidden")) {
      renderStatusModal();
    }
  } catch (error) {
    if (!silent) {
      elements.adminActionMessage.textContent = `Impossible de charger les réponses : ${error.message}`;
    }
  }
}

async function openStatusModal() {
  await refreshProgress();
  renderStatusModal();
  elements.statusModal.classList.remove("hidden");
}

function closeStatusModal() {
  elements.statusModal.classList.add("hidden");
}

async function sendAllResponsesNow() {
  if (!state.adminUnlocked || !state.adminCode) {
    elements.adminActionMessage.textContent = "Débloque d'abord l'espace admin.";
    return;
  }

  elements.sendAllButton.disabled = true;

  try {
    const result = await apiRequest("/api/admin-resend", {
      method: "POST",
      body: JSON.stringify({ code: state.adminCode })
    });

    elements.adminActionMessage.textContent = `Toutes les réponses ont été renvoyées sur Discord (${result.messagesSent} message(s)).`;
    elements.webhookMessage.textContent = elements.adminActionMessage.textContent;
    state.responses = result.responses || state.responses;
    state.progress = result.progress || state.progress;
    renderAdminResults();
  } catch (error) {
    elements.adminActionMessage.textContent = `Impossible d'envoyer sur Discord : ${error.message}`;
  } finally {
    elements.sendAllButton.disabled = false;
  }
}

async function resetPlayerAnswers(player) {
  if (!state.adminUnlocked || !state.adminCode) {
    elements.adminActionMessage.textContent = "Débloque d'abord l'espace admin.";
    return;
  }

  try {
    const result = await apiRequest("/api/reset-player", {
      method: "POST",
      body: JSON.stringify({
        code: state.adminCode,
        player
      })
    });

    state.responses = result.responses || createEmptyResponses();
    state.progress = result.progress || createEmptyProgress();
    renderAdminResults();
    if (!elements.statusModal.classList.contains("hidden")) {
      renderStatusModal();
    }
    elements.adminActionMessage.textContent = `Les réponses de ${player} ont été réinitialisées.`;
  } catch (error) {
    elements.adminActionMessage.textContent = `Impossible de réinitialiser ${player} : ${error.message}`;
  }
}

function handleShortcut(event) {
  if (!event.ctrlKey) {
    return;
  }

  if (event.key === "8" || event.code === "Digit8") {
    event.preventDefault();
    openStatusModal();
    return;
  }

  if (event.key === "6" || event.code === "Digit6") {
    event.preventDefault();
    openAdmin();
  }
}

function startPolling() {
  stopPolling();
  state.pollingTimer = window.setInterval(() => {
    if (document.hidden) {
      return;
    }

    refreshProgress(true);
    if (state.adminUnlocked) {
      refreshAdminData(true);
    }
  }, POLL_INTERVAL_MS);
}

function stopPolling() {
  if (!state.pollingTimer) {
    return;
  }

  window.clearInterval(state.pollingTimer);
  state.pollingTimer = null;
}

function bindEvents() {
  document.querySelectorAll(".player-card").forEach((button) => {
    button.addEventListener("click", () => openPlayerCodeScreen(button.dataset.player));
  });

  elements.validatePlayerCodeButton.addEventListener("click", validatePlayerCode);
  elements.closePlayerCodeButton.addEventListener("click", () => {
    state.pendingPlayer = null;
    showScreen("homeScreen");
  });
  elements.closeStatusButton.addEventListener("click", closeStatusModal);
  elements.statusModal.addEventListener("click", (event) => {
    if (event.target === elements.statusModal) {
      closeStatusModal();
    }
  });
  elements.closeFinishButton.addEventListener("click", closeFinishModal);
  elements.finishModal.addEventListener("click", (event) => {
    if (event.target === elements.finishModal) {
      closeFinishModal();
    }
  });

  elements.nextButton.addEventListener("click", saveCurrentAnswerAndContinue);
  elements.cancelQuizButton.addEventListener("click", cancelQuiz);
  elements.unlockButton.addEventListener("click", unlockAdmin);
  elements.closeAdminButton.addEventListener("click", () => showScreen("homeScreen"));
  elements.sendAllButton.addEventListener("click", sendAllResponsesNow);
  elements.resetAlexandreButton.addEventListener("click", () => resetPlayerAnswers("Alexandre"));
  elements.resetKylianButton.addEventListener("click", () => resetPlayerAnswers("Kylian"));

  elements.adminCodeInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      unlockAdmin();
    }
  });

  elements.playerCodeInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      validatePlayerCode();
    }
  });

  document.addEventListener("keydown", handleShortcut);
}

async function init() {
  bindEvents();
  await refreshProgress(true);
  startPolling();
}

init();
