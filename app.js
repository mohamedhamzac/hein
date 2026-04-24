const QUIZ_STORAGE_KEY = "hein-embrouille-quiz";
const WEBHOOK_STORAGE_KEY = "hein-embrouille-webhook";
const DEFAULT_WEBHOOK_URL = "https://discord.com/api/webhooks/1497334910288003206/1Y9NRQtM4kaLlo_xt9z4nvnMFIQDrNvCixXToCNIczJdYTKA87-u1L5EHiKqeZ-0JzaV";
const ADMIN_CODE = "Zouina";
const PLAYER_CODES = {
  Alexandre: "Zinc",
  Kylian: "Bronze"
};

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

const state = {
  activePlayer: null,
  pendingPlayer: null,
  questionIndex: 0,
  answers: [],
  adminUnlocked: false,
  lastWebhookFingerprint: null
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
  webhookInput: document.getElementById("webhookInput"),
  saveWebhookButton: document.getElementById("saveWebhookButton"),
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

function defaultData() {
  return {
    Alexandre: { completed: false, submittedAt: null, answers: [] },
    Kylian: { completed: false, submittedAt: null, answers: [] }
  };
}

function loadStoredData() {
  try {
    const raw = localStorage.getItem(QUIZ_STORAGE_KEY);
    if (!raw) {
      return defaultData();
    }

    const parsed = JSON.parse(raw);
    return {
      Alexandre: parsed.Alexandre || defaultData().Alexandre,
      Kylian: parsed.Kylian || defaultData().Kylian
    };
  } catch {
    return defaultData();
  }
}

function saveStoredData(data) {
  localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(data));
}

function getWebhookUrl() {
  return localStorage.getItem(WEBHOOK_STORAGE_KEY) || DEFAULT_WEBHOOK_URL;
}

function saveWebhookUrl() {
  const webhook = elements.webhookInput.value.trim() || DEFAULT_WEBHOOK_URL;
  localStorage.setItem(WEBHOOK_STORAGE_KEY, webhook);
  elements.webhookMessage.textContent = "Webhook sauvegardé.";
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

function validatePlayerCode() {
  if (!state.pendingPlayer) {
    return;
  }

  const code = elements.playerCodeInput.value.trim();
  if (code !== PLAYER_CODES[state.pendingPlayer]) {
    elements.playerCodeMessage.textContent = "Code incorrect.";
    return;
  }

  const player = state.pendingPlayer;
  state.pendingPlayer = null;
  startQuiz(player);
}

function startQuiz(player) {
  state.activePlayer = player;
  state.questionIndex = 0;
  state.answers = [];
  elements.quizTitle.textContent = `Questionnaire de ${player}`;
  elements.playerBadge.textContent = player;
  elements.answerInput.value = "";
  elements.quizMessage.textContent = "";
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

function saveCurrentAnswerAndContinue() {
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
    finishQuiz();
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

function finishQuiz() {
  const data = loadStoredData();
  data[state.activePlayer] = {
    completed: true,
    submittedAt: new Date().toISOString(),
    answers: state.answers
  };
  saveStoredData(data);
  state.activePlayer = null;
  state.answers = [];
  state.questionIndex = 0;
  renderAdminResults();
  openFinishModal();
}

function cancelQuiz() {
  state.activePlayer = null;
  state.answers = [];
  state.questionIndex = 0;
  elements.quizMessage.textContent = "";
  showScreen("homeScreen");
}

function resetPlayerAnswers(player) {
  const data = loadStoredData();
  data[player] = { completed: false, submittedAt: null, answers: [] };
  saveStoredData(data);
  state.lastWebhookFingerprint = null;
  renderAdminResults();
  renderStatusModal();
  elements.adminActionMessage.textContent = `Les réponses de ${player} ont été supprimées.`;
}

function unlockAdmin() {
  const code = elements.adminCodeInput.value.trim();
  if (code !== ADMIN_CODE) {
    elements.adminCodeMessage.textContent = "Code incorrect.";
    state.adminUnlocked = false;
    elements.adminContent.classList.add("hidden");
    return;
  }

  state.adminUnlocked = true;
  elements.adminCodeMessage.textContent = "Accès autorisé.";
  elements.adminGate.classList.add("hidden");
  elements.adminContent.classList.remove("hidden");
  renderAdminResults();
}

function openAdmin() {
  showScreen("adminScreen");
  elements.webhookInput.value = "";
  elements.adminActionMessage.textContent = "";

  if (state.adminUnlocked) {
    elements.adminGate.classList.add("hidden");
    elements.adminContent.classList.remove("hidden");
    renderAdminResults();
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
  const data = loadStoredData();
  const bothCompleted = data.Alexandre.completed && data.Kylian.completed;
  elements.resultsGrid.innerHTML = "";

  elements.resultsStatus.innerHTML = bothCompleted
    ? "<strong>Les deux participants ont répondu.</strong> Toutes les réponses sont visibles."
    : "<strong>En attente.</strong> Toutes les réponses apparaîtront ici quand les deux auront terminé.";

  ["Alexandre", "Kylian"].forEach((player) => {
    const card = elements.resultCardTemplate.content.firstElementChild.cloneNode(true);
    const title = card.querySelector("h3");
    const stateTag = card.querySelector(".result-state");
    const list = card.querySelector(".result-list");
    const playerData = data[player];

    title.textContent = player;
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

function getProgressData() {
  const stored = loadStoredData();

  return ["Alexandre", "Kylian"].map((player) => {
    if (stored[player].completed) {
      return { player, label: "Fini" };
    }

    if (state.activePlayer === player) {
      return { player, label: `Question ${state.questionIndex + 1} / ${questions.length}` };
    }

    return { player, label: "Pas commencé" };
  });
}

function renderStatusModal() {
  const progress = getProgressData();
  const finishedCount = progress.filter((item) => item.label === "Fini").length;
  elements.statusGrid.innerHTML = "";
  elements.statusSummary.innerHTML = finishedCount === 2
    ? "<strong>Les deux participants ont fini.</strong>"
    : "<strong>Suivi en cours.</strong>";

  progress.forEach((item) => {
    const card = elements.resultCardTemplate.content.firstElementChild.cloneNode(true);
    card.querySelector("h3").textContent = item.player;
    const stateTag = card.querySelector(".result-state");
    stateTag.textContent = item.label;
    stateTag.className = `result-state ${item.label === "Fini" ? "state-done" : "state-waiting"}`;
    const list = card.querySelector(".result-list");
    const text = document.createElement("p");
    text.textContent = item.label === "Fini"
      ? "Questionnaire terminé."
      : `État actuel : ${item.label}`;
    list.appendChild(text);
    elements.statusGrid.appendChild(card);
  });
}

function openStatusModal() {
  renderStatusModal();
  elements.statusModal.classList.remove("hidden");
}

function closeStatusModal() {
  elements.statusModal.classList.add("hidden");
}

const DISCORD_EMBED_DESCRIPTION_LIMIT = 4000;
const DISCORD_EMBEDS_PER_MESSAGE_LIMIT = 10;
const DISCORD_TOTAL_EMBED_CHARS_PER_MESSAGE_LIMIT = 6000;

function splitLongText(text, maxLength) {
  if (text.length <= maxLength) {
    return [text];
  }

  const parts = [];
  let remaining = text;

  while (remaining.length > maxLength) {
    let splitIndex = remaining.lastIndexOf("\n", maxLength);
    if (splitIndex <= 0) {
      splitIndex = maxLength;
    }

    parts.push(remaining.slice(0, splitIndex).trim());
    remaining = remaining.slice(splitIndex).trim();
  }

  if (remaining) {
    parts.push(remaining);
  }

  return parts;
}

function buildPlayerEmbeds(playerName, answers, color, timestamp) {
  const blocks = answers.length
    ? answers.map((item) => `${item.question}\n${item.answer}`)
    : ["[Sans réponse]"];

  const chunks = [];
  let currentChunk = "";

  blocks.forEach((block) => {
    if (block.length > DISCORD_EMBED_DESCRIPTION_LIMIT) {
      if (currentChunk) {
        chunks.push(currentChunk);
        currentChunk = "";
      }

      splitLongText(block, DISCORD_EMBED_DESCRIPTION_LIMIT).forEach((part) => {
        chunks.push(part);
      });
      return;
    }

    const nextChunk = currentChunk ? `${currentChunk}\n\n${block}` : block;
    if (nextChunk.length > DISCORD_EMBED_DESCRIPTION_LIMIT) {
      chunks.push(currentChunk);
      currentChunk = block;
      return;
    }

    currentChunk = nextChunk;
  });

  if (currentChunk) {
    chunks.push(currentChunk);
  }

  return chunks.map((chunk, index) => ({
    title: chunks.length > 1 ? `${playerName} (${index + 1}/${chunks.length})` : playerName,
    color,
    description: chunk,
    footer: {
      text: "Questionnaire privé"
    },
    timestamp
  }));
}

function getEmbedCharacterCount(embed) {
  return [embed.title, embed.description, embed.footer?.text]
    .filter(Boolean)
    .reduce((total, value) => total + value.length, 0);
}

function buildWebhookPayloads(data) {
  const timestamp = new Date().toISOString();
  const embeds = [
    ...buildPlayerEmbeds("Alexandre", data.Alexandre.answers, 12209408, timestamp),
    ...buildPlayerEmbeds("Kylian", data.Kylian.answers, 3447003, timestamp)
  ];
  const payloads = [];
  let currentEmbeds = [];
  let currentCharCount = 0;

  embeds.forEach((embed) => {
    const embedCharCount = getEmbedCharacterCount(embed);
    const wouldExceedEmbedCount = currentEmbeds.length >= DISCORD_EMBEDS_PER_MESSAGE_LIMIT;
    const wouldExceedCharLimit = currentCharCount + embedCharCount > DISCORD_TOTAL_EMBED_CHARS_PER_MESSAGE_LIMIT;

    if (currentEmbeds.length && (wouldExceedEmbedCount || wouldExceedCharLimit)) {
      payloads.push({ embeds: currentEmbeds });
      currentEmbeds = [];
      currentCharCount = 0;
    }

    currentEmbeds.push(embed);
    currentCharCount += embedCharCount;
  });

  if (currentEmbeds.length) {
    payloads.push({ embeds: currentEmbeds });
  }

  return payloads;
}


function getFinishedCount(data) {
  return [data.Alexandre, data.Kylian].filter((player) => player.completed).length;
}

async function sendAllResponsesNow() {
  const data = loadStoredData();
  const finishedCount = getFinishedCount(data);
  if (finishedCount !== 2) {
    elements.adminActionMessage.textContent = `Vous ne pouvez pas envoyer l'embed tant que les deux personnes n'ont pas finis | ${finishedCount}/2 ont fini`;
    return;
  }

  const webhookUrl = getWebhookUrl();
  const payloads = buildWebhookPayloads(data);

  try {
    for (const payload of payloads) {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorDetails = await response.text();
        throw new Error(`Webhook error ${response.status} ${errorDetails}`.trim());
      }
    }

    state.lastWebhookFingerprint = JSON.stringify(data);
    elements.adminActionMessage.textContent = `Toutes les réponses ont été envoyées en ${payloads.length} message(s).`;
    elements.webhookMessage.textContent = `Toutes les réponses ont été envoyées en ${payloads.length} message(s).`;
  } catch (error) {
    elements.adminActionMessage.textContent = `Impossible d'envoyer l'embed : ${error.message}`;
    elements.webhookMessage.textContent = `Impossible d'envoyer l'embed : ${error.message}`;
  }
}

function handleShortcut(event) {
  if (!event.ctrlKey) {
    return;
  }

  if (event.key === "9" || event.code === "Digit9") {
    event.preventDefault();
    return;
  }

  if (event.key === "0" || event.code === "Digit0") {
    event.preventDefault();
    return;
  }

  if (event.key === "8" || event.code === "Digit8") {
    event.preventDefault();
    openStatusModal();
    return;
  }

  if (event.key === "6" || event.code === "Digit6") {
    event.preventDefault();
    const data = loadStoredData();
    openAdmin();

    if (!state.adminUnlocked) {
      elements.adminCodeMessage.textContent = data.Alexandre.completed && data.Kylian.completed
        ? "Entre le code pour afficher toutes les réponses."
        : "Les deux participants n'ont pas encore fini.";
    }
  }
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
  elements.saveWebhookButton.addEventListener("click", saveWebhookUrl);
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

function init() {
  if (!localStorage.getItem(WEBHOOK_STORAGE_KEY)) {
    localStorage.setItem(WEBHOOK_STORAGE_KEY, DEFAULT_WEBHOOK_URL);
  }
  renderAdminResults();
  bindEvents();
}

init();
