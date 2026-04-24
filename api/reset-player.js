const {
  buildProgress,
  getAdminCode,
  loadAllResponses,
  readJsonBody,
  resetPlayer,
  sendJson,
  validatePlayerName
} = require("./_shared");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }

  try {
    const { code, player } = await readJsonBody(req);
    if ((code || "").trim() !== getAdminCode()) {
      return sendJson(res, 401, { error: "Code incorrect" });
    }

    if (!validatePlayerName(player)) {
      return sendJson(res, 400, { error: "Invalid player" });
    }

    await resetPlayer(player);
    const rows = await loadAllResponses();

    return sendJson(res, 200, {
      ok: true,
      responses: rows,
      progress: buildProgress(rows)
    });
  } catch (error) {
    return sendJson(res, 500, { error: error.message || "Unable to reset player" });
  }
};
