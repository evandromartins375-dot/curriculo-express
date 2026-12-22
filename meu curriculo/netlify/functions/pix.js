const https = require("https");

function mpRequest(method, path, token, bodyObj) {
  return new Promise((resolve, reject) => {
    const bodyStr = bodyObj ? JSON.stringify(bodyObj) : null;
    const options = {
      hostname: "api" + ".mercadopago" + ".com",
      path: path,
      method: method,
      headers: {
        "Authorization": "Bearer " + token,
        "Content-Type": "application/json",
        "X-Idempotency-Key": Date.now().toString()
      }
    };
    if (bodyStr) options.headers["Content-Length"] = Buffer.byteLength(bodyStr);
    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => data += chunk);
      res.on("end", () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(new Error(data)); }
      });
    });
    req.on("error", reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}
exports.handler = async (event) => {
  const token = process.env.MP_ACCESS_TOKEN;
  const headers = { "Content-Type": "application/json" };
  if (!token) return { statusCode: 200, headers, body: JSON.stringify({ error: "Token MP_ACCESS_TOKEN nao encontrado no Netlify" }) };

  try {
    if (event.httpMethod === "POST") {
      const data = await mpRequest("POST", "/v1/payments", token, {
        transaction_amount: 2.90,
        description: "Curriculo Profissional PDF",
        payment_method_id: "pix",
        payer: { email: "cliente@curriculoexpress.com.br" }
      });
      if (!data.point_of_interaction) {
        return { statusCode: 200, headers, body: JSON.stringify({ error: data.message || JSON.stringify(data) }) };
      }
      return { statusCode: 200, headers, body: JSON.stringify({ id: data.id, qr_code: data.point_of_interaction.transaction_data.qr_code, qr_code_base64: data.point_of_interaction.transaction_data.qr_code_base64 }) };
    }
    if (event.httpMethod === "GET") {
      const id = event.queryStringParameters.id;
      const data = await mpRequest("GET", "/v1/payments/" + id, token, null);
      return { statusCode: 200, headers, body: JSON.stringify({ status: data.status }) };
    }
  } catch (err) {
    return { statusCode: 200, headers, body: JSON.stringify({ error: err.message }) };
  }
};
