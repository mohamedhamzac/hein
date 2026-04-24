const PLAYERS = ["Alexandre", "Kylian"];
const TABLE_NAME = "questionnaire_responses";
const DISCORD_EMBED_DESCRIPTION_LIMIT = 4000;
const DISCORD_EMBEDS_PER_MESSAGE_LIMIT = 10;
const DISCORD_TOTAL_EMBED_CHARS_PER_MESSAGE_LIMIT = 6000;

function getPlayerCode(player) {
  if (player === "Alexandre") {
    return process.env.PLAYER_CODE_ALEXANDRE;
  }

  if (player === "Kylian") {
    return process.env.PLAYER_CODE_KYLIAN;
  }

  return null;
}

function getAdminCode() {
  return process.env.ADMIN_CODE;
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") {
    return req.body;
  }

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error("Supabase is not configured");
  }

  return { url, serviceRoleKey };
}

async function supabaseRequest(path, options = {}) {
  const { url, serviceRoleKey } = getSupabaseConfig();
  const requestUrl = new URL(`${url}/rest/v1/${path}`);
  const headers = {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    ...options.headers
  };

  const response = await fetch(requestUrl, {
    method: options.method || "GET",
    headers,
    body: options.body
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const errorMessage = data && data.message ? data.message : `Supabase request failed with ${response.status}`;
    throw new Error(errorMessage);
  }

  return data;
}

function normalizeAnswers(answers) {
  if (!Array.isArray(answers)) {
    return [];
  }

  return answers
    .filter((item) => item && typeof item.question === "string" && typeof item.answer === "string")
    .map((item) => ({
      question: item.question.trim(),
      answer: item.answer.trim()
    }));
}

function normalizeRow(row) {
  return {
    player: row.player,
    completed: Boolean(row.completed),
    submittedAt: row.submitted_at || null,
    answers: normalizeAnswers(row.answers)
  };
}

function createEmptyPlayer(player) {
  return {
    player,
    completed: false,
    submittedAt: null,
    answers: []
  };
}

async function loadAllResponses() {
  const rows = await supabaseRequest(`${TABLE_NAME}?select=player,completed,submitted_at,answers`);
  const mapped = new Map(rows.map((row) => [row.player, normalizeRow(row)]));

  return PLAYERS.map((player) => mapped.get(player) || createEmptyPlayer(player));
}

async function upsertResponse(player, answers, submittedAt) {
  const payload = [{
    player,
    completed: true,
    submitted_at: submittedAt,
    answers: normalizeAnswers(answers),
    updated_at: new Date().toISOString()
  }];

  const rows = await supabaseRequest(TABLE_NAME, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=representation"
    },
    body: JSON.stringify(payload)
  });

  return rows[0] ? normalizeRow(rows[0]) : createEmptyPlayer(player);
}

async function resetPlayer(player) {
  const payload = [{
    player,
    completed: false,
    submitted_at: null,
    answers: [],
    updated_at: new Date().toISOString()
  }];

  const rows = await supabaseRequest(TABLE_NAME, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=representation"
    },
    body: JSON.stringify(payload)
  });

  return rows[0] ? normalizeRow(rows[0]) : createEmptyPlayer(player);
}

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

function buildPlayerEmbeds(playerName, answers, timestamp) {
  const blocks = answers.length
    ? answers.map((item, index) => `${index + 1}. ${item.question}\n${item.answer}`)
    : ["[Sans reponse]"];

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
    color: playerName === "Alexandre" ? 12209408 : 3447003,
    description: chunk,
    footer: {
      text: "Questionnaire prive"
    },
    timestamp
  }));
}

function getEmbedCharacterCount(embed) {
  return [embed.title, embed.description, embed.footer && embed.footer.text]
    .filter(Boolean)
    .reduce((total, value) => total + value.length, 0);
}

function buildDiscordPayloads(player, answers, submittedAt) {
  const embeds = buildPlayerEmbeds(player, answers, submittedAt || new Date().toISOString());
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

async function sendSubmissionToDiscord(player, answers, submittedAt) {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) {
    return { skipped: true, messagesSent: 0 };
  }

  const payloads = buildDiscordPayloads(player, answers, submittedAt);

  for (const payload of payloads) {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Discord webhook error ${response.status}: ${errorText}`.trim());
    }
  }

  return { skipped: false, messagesSent: payloads.length };
}

function validatePlayerName(player) {
  return PLAYERS.includes(player);
}

function buildProgress(rows) {
  return PLAYERS.map((player) => {
    const current = rows.find((row) => row.player === player) || createEmptyPlayer(player);
    return {
      player,
      completed: current.completed,
      submittedAt: current.submittedAt
    };
  });
}

function sendJson(res, statusCode, payload) {
  res.status(statusCode).json(payload);
}

module.exports = {
  PLAYERS,
  buildProgress,
  getAdminCode,
  getPlayerCode,
  loadAllResponses,
  readJsonBody,
  resetPlayer,
  sendJson,
  sendSubmissionToDiscord,
  upsertResponse,
  validatePlayerName
};
