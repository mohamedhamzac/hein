const {
  getPlayerCode,
  readJsonBody,
  sendJson,
  validatePlayerName
} = require("./_shared");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }

  try {
    const { player, code } = await readJsonBody(req);

    if (!validatePlayerName(player)) {
      return sendJson(res, 400, { error: "Invalid player" });
    }

    const expectedCode = getPlayerCode(player);
    if (!expectedCode) {
      return sendJson(res, 500, { error: "Player code is not configured" });
    }

    if ((code || "").trim() !== expectedCode) {
      return sendJson(res, 401, { error: "Code incorrect" });
    }

    return sendJson(res, 200, { ok: true });
  } catch (error) {
    return sendJson(res, 500, { error: error.message || "Player validation failed" });
  }
};
