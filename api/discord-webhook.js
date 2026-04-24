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

function buildPayloads(player, answers, submittedAt) {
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

async function postToDiscord(webhookUrl, payload) {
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

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) {
    return res.status(500).json({ error: "DISCORD_WEBHOOK_URL is not configured" });
  }

  const { player, answers, submittedAt } = req.body || {};

  if (!player || !Array.isArray(answers)) {
    return res.status(400).json({ error: "Invalid payload" });
  }

  try {
    const payloads = buildPayloads(player, answers, submittedAt);

    for (const payload of payloads) {
      await postToDiscord(webhookUrl, payload);
    }

    return res.status(200).json({ ok: true, messagesSent: payloads.length });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Discord delivery failed" });
  }
};
