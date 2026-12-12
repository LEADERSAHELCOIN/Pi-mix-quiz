module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!process.env.PI_API_KEY) {
    return res.status(500).json({ error: "PI_API_KEY absente sur Vercel (ajoutez-la puis faites Redeploy)" });
  }
  const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
  const { paymentId } = body;
  if (!paymentId) return res.status(400).json({ error: "paymentId manquant" });

  const r = await fetch(`https://api.minepi.com/v2/payments/${paymentId}/approve`, {
    method: "POST",
    headers: {
      "Authorization": `Key ${process.env.PI_API_KEY}`,
      "Content-Type": "application/json"
    }
  });
  const data = await r.json().catch(() => ({}));
  return res.status(r.status).json(data);
};
