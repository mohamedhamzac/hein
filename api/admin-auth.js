const {
  getAdminCode,
  readJsonBody,
  sendJson
} = require("./_shared");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }

  try {
    const { code } = await readJsonBody(req);
    const adminCode = getAdminCode();

    if (!adminCode) {
      return sendJson(res, 500, { error: "ADMIN_CODE is not configured" });
    }

    if ((code || "").trim() !== adminCode) {
      return sendJson(res, 401, { error: "Code incorrect" });
    }

    return sendJson(res, 200, { ok: true });
  } catch (error) {
    return sendJson(res, 500, { error: error.message || "Admin validation failed" });
  }
};
