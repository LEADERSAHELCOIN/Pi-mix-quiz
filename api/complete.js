module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
  const { paymentId, txid } = body;
  if (!paymentId || !txid) return res.status(400).json({ error: "Paramètres manquants" });

  const r = await fetch(`https://api.minepi.com/v2/payments/${paymentId}/complete`, {
    method: "POST",
    headers: {
      "Authorization": `Key ${process.env.PI_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ txid })
  });
  const data = await r.json().catch(() => ({}));
  return res.status(r.status).json(data);
};
