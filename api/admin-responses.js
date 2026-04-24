const {
  buildProgress,
  getAdminCode,
  loadAllResponses,
  readJsonBody,
  sendJson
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
    return sendJson(res, 200, {
      responses: rows,
      progress: buildProgress(rows)
    });
  } catch (error) {
    return sendJson(res, 500, { error: error.message || "Unable to load responses" });
  }
};
