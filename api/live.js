export default async function handler(req, res) {
  const rawKey = process.env.BIGBALLS_API_KEY || "";
  const tokens = rawKey.match(/[A-Za-z0-9][A-Za-z0-9_\-.]{15,}/g) || [];
  const key = tokens.sort((a, b) => b.length - a.length)[0] || "";
  if (!key) {
    return res.status(500).json({ error: "BIGBALLS_API_KEY is not configured correctly" });
  }
  try {
    const upstream = await fetch(
      "https://api.bigballsdata.com/v1/matches?sport=football&status=live&limit=20",
      { headers: { Authorization: "Bearer " + key, Accept: "application/json" } }
    );
    const data = await upstream.json().catch(() => ({}));
    const matches = Array.isArray(data)
      ? data
      : data.matches || data.data || data.results || [];
    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=120");
    if (!upstream.ok) {
      return res.status(upstream.status).json({
        error: "Upstream request failed",
        upstreamStatus: upstream.status,
        matches: [],
        updatedAt: new Date().toISOString(),
      });
    }
    return res.status(200).json({
      matches,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    return res.status(502).json({
      error: "Failed to fetch live matches",
      detail: String((error && error.cause && error.cause.message) || (error && error.message) || error),
    });
  }
}
