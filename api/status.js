const {
  buildProgress,
  loadAllResponses,
  sendJson
} = require("./_shared");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }

  try {
    const rows = await loadAllResponses();
    return sendJson(res, 200, {
      progress: buildProgress(rows)
    });
  } catch (error) {
    return sendJson(res, 500, { error: error.message || "Unable to load progress" });
  }
};
