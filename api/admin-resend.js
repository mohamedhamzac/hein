const {
  buildProgress,
  getAdminCode,
  loadAllResponses,
  readJsonBody,
  sendJson,
  sendSubmissionToDiscord
} = require("./_shared");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }

  try {
    const { code } = await readJsonBody(req);
    if ((code || "").trim() !== getAdminCode()) {
      return sendJson(res, 401, { error: "Code incorrect" });
    }

    const rows = await loadAllResponses();
    const completedRows = rows.filter((row) => row.completed);
    let messagesSent = 0;

    for (const row of completedRows) {
      const discord = await sendSubmissionToDiscord(row.player, row.answers, row.submittedAt);
      messagesSent += discord.messagesSent || 0;
    }

    return sendJson(res, 200, {
      ok: true,
      responses: rows,
      progress: buildProgress(rows),
      messagesSent
    });
  } catch (error) {
    return sendJson(res, 500, { error: error.message || "Unable to resend responses" });
  }
};
