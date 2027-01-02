export default async function handler(req, res) {
  const rawKey = process.env.BIGBALLS_API_KEY || "";
  const found = rawKey.match(/[A-Za-z0-9][A-Za-z0-9_\-.]{11,}/g) || [];
  const candidates = [...new Set(found)].sort((a, b) => b.length - a.length).slice(0, 10);
  if (!candidates.length) {
    return res.status(500).json({ error: "BIGBALLS_API_KEY is not configured correctly" });
  }
  try {
    let upstream = null;
    let data = {};
    for (const key of candidates) {
      upstream = await fetch(
        "https://api.bigballsdata.com/v1/matches?sport=football&status=live&limit=20",
        { headers: { Authorization: "Bearer " + key, Accept: "application/json" } }
      );
      data = await upstream.json().catch(() => ({}));
      if (upstream.ok) break;
    }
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
