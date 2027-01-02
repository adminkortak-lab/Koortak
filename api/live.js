export default async function handler(req, res) {
  const rawKey = process.env.BIGBALLS_API_KEY || "";
  const bbs = rawKey.match(/bbs_[A-Za-z0-9_\-.]+/g) || [];
  const generic = rawKey.match(/[A-Za-z0-9][A-Za-z0-9_\-.]{11,}/g) || [];
  const candidates = [...new Set([...bbs, ...generic])].slice(0, 10);
  if (!candidates.length) {
    return res.status(500).json({ error: "BIGBALLS_API_KEY is not configured correctly" });
  }
  const url = "https://api.bigballsdata.com/v1/matches?sport=football&status=live&limit=20";
  try {
    let upstream = null;
    let data = {};
    outer: for (const key of candidates) {
      const headerSets = [
        { Authorization: "Bearer " + key, Accept: "application/json" },
        { "x-api-key": key, Accept: "application/json" },
        { Authorization: "Bearer " + key, "x-api-key": key, Accept: "application/json" },
      ];
      for (const headers of headerSets) {
        upstream = await fetch(url, { headers });
        data = await upstream.json().catch(() => ({}));
        if (upstream.ok) break outer;
      }
    }
    const rawMatches = Array.isArray(data)
      ? data
      : data.matches || data.data || data.results || [];
    const matches = rawMatches.map((m) => {
      const score = (m.scores && m.scores.value) || m.score || {};
      return {
        id: m.id,
        home: typeof m.home === "string" ? m.home : (m.home && m.home.name) || m.home_team || "",
        away: typeof m.away === "string" ? m.away : (m.away && m.away.name) || m.away_team || "",
        home_score: score.home !== undefined ? score.home : m.home_score,
        away_score: score.away !== undefined ? score.away : m.away_score,
        status: m.status,
        league: m.league,
        kickoff_utc: m.kickoff_utc,
      };
    });
    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=120");
    if (!upstream.ok) {
      return res.status(upstream.status).json({
        error: "Upstream request failed",
        upstreamStatus: upstream.status,
        matches: [],
        updatedAt: new Date().toISOString(),
      });
    }
    return res.status(200).json({ matches, updatedAt: new Date().toISOString() });
  } catch (error) {
    return res.status(502).json({
      error: "Failed to fetch live matches",
      detail: String((error && error.cause && error.cause.message) || (error && error.message) || error),
    });
  }
}
