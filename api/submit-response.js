const {
  buildProgress,
  loadAllResponses,
  readJsonBody,
  sendJson,
  sendSubmissionToDiscord,
  upsertResponse,
  validatePlayerName
} = require("./_shared");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }

  try {
    const { player, answers, submittedAt } = await readJsonBody(req);

    if (!validatePlayerName(player)) {
      return sendJson(res, 400, { error: "Invalid player" });
    }

    if (!Array.isArray(answers) || !answers.length) {
      return sendJson(res, 400, { error: "Missing answers" });
    }

    const saved = await upsertResponse(player, answers, submittedAt || new Date().toISOString());
    const discord = await sendSubmissionToDiscord(saved.player, saved.answers, saved.submittedAt);
    const rows = await loadAllResponses();

    return sendJson(res, 200, {
      ok: true,
      submission: saved,
      progress: buildProgress(rows),
      discord
    });
  } catch (error) {
    return sendJson(res, 500, { error: error.message || "Unable to submit questionnaire" });
  }
};
