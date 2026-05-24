require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { query, body, validationResult } = require("express-validator");

const GameDAO = require("./dao/GameDAO");
const RatingDAO = require("./dao/RatingDAO");
const SteamKlient = require("./SteamKlient");

const app = express();
const PORT = process.env.PORT || 3001;

//Middleware

app.use(cors({ origin: "http://localhost:5173", credentials: true }));
app.use(express.json());

// Helper: validácia express-validator
function validate(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({ error: errors.array()[0].msg });
    return false;
  }
  return true;
}

// Steam routes (SteamKlient)

/**
 * GET /api/steam/library?url=<external_url>
 * Input URL Steam (Hra.steam_id / external_url)
 * Stav načítania (Hra.loading_state) — riešený na frontende
 */
app.get(
  "/api/steam/library",
  [query("url").notEmpty().withMessage("URL alebo SteamID je povinný")],
  async (req, res) => {
    if (!validate(req, res)) return;

    const apiKey = process.env.STEAM_API_KEY;
    if (!apiKey)
      return res
        .status(500)
        .json({ error: "Steam API kľúč nie je nastavený." });

    try {
      // SteamKlient: načítanie Grid náhľadov (Array<Hra.cover_image>)
      const data = await SteamKlient.fetchLibrary(req.query.url, apiKey);
      return res.json(data);
    } catch (err) {
      return res.status(err.status || 502).json({ error: err.message });
    }
  },
);

/**
 * GET /api/steam/achievements?appId=<steam_id>
 * Hra.achievementy_metadata[]
 */
app.get(
  "/api/steam/achievements",
  [query("appId").isInt({ min: 1 }).withMessage("Neplatné appId")],
  async (req, res) => {
    if (!validate(req, res)) return;

    const apiKey = process.env.STEAM_API_KEY;
    try {
      const data = await SteamKlient.fetchAchievementy(req.query.appId, apiKey);
      return res.json(data);
    } catch {
      return res
        .status(502)
        .json({ error: "Nepodarilo sa načítať achievementy." });
    }
  },
);

// Game routes (GameDAO)

/**
 * GET /api/games
 * Zoznam hier (Hra.all())
 */
app.get("/api/games", (req, res) => {
  const games = GameDAO.getAll();
  return res.json({ games });
});
/**
 * POST /api/games
 * Tlačidlo "Pridať" (Hra.is_added_to_db)
 * Body: { steamAppId, title, headerImage, coverImage, playtimeForever }
 */
app.post(
  "/api/games",
  [
    body("steamAppId").notEmpty(),
    body("title").notEmpty().withMessage("Chýba Hra.title"),
  ],
  (req, res) => {
    if (!validate(req, res)) return;
    try {
    } catch (err) {
      console.error("GameDAO.save error:", err);
      return res.status(500).json({ error: err.message });
    }
    // GameDAO.save → Hra.is_added_to_db
    const is_added_to_db = GameDAO.save(req.body);
    if (!is_added_to_db) {
      return res.status(409).json({ error: "Hra už je v zozname." });
    }
    return res.status(201).json({ ok: true });
  },
);

/**
 * PATCH /api/games/:object_id/status
 * Hodnotenie.status — zmena stavu hry
 * Body: { status }
 */
app.patch(
  "/api/games/:object_id/status",
  [body("status").notEmpty().withMessage("Chýba Hodnotenie.status")],
  (req, res) => {
    if (!validate(req, res)) return;

    const ok = GameDAO.updateStatus(req.params.object_id, req.body.status);
    if (!ok) return res.status(404).json({ error: "Hra nenájdená." });
    return res.json({ ok: true });
  },
);

/**
 * DELETE /api/games/:object_id
 * Odstránenie hry + cascade zmazanie hodnotení (GameDAO → RatingDAO)
 */
app.delete("/api/games/:object_id", (req, res) => {
  // GameDAO.remove interne volá RatingDAO.removeForGame — komunikácia medzi DAO
  GameDAO.remove(req.params.object_id);
  return res.json({ ok: true });
});

// Rating routes (RatingDAO)

/**
 * GET /api/games/:object_id/ratings
 * Zoznam hodnotení pre hru + Overall score Avg(Hodnotenie.score)
 */
app.get("/api/games/:object_id/ratings", (req, res) => {
  const ratings = RatingDAO.getForGame(req.params.object_id);

  // Overall score Avg(Hodnotenie.score)
  const overall_score = RatingDAO.calcOverallScore(ratings);

  // Hodnotenie.latest()
  const latest = RatingDAO.getLatest(req.params.object_id);

  return res.json({ ratings, overall_score, latest });
});

/**
 * POST /api/games/:object_id/ratings
 * DB.ratings.push() — uloženie nového hodnotenia
 * RatingDAO.save interne volá GameDAO.findById — komunikácia medzi DAO
 *
 * Body:
 *   metrics        – { grafika, pribeh, hratelnost }  Hodnotenie.metrics[]
 *   status         – Hodnotenie.status
 *   poznamka       – Hodnotenie.poznamka
 *   dosiahnute_ach – Hodnotenie.dosiahnute_ach[]
 */
app.post(
  "/api/games/:object_id/ratings",
  [
    body("metrics.grafika")
      .isInt({ min: 1, max: 10 })
      .withMessage("Neplatná grafika"),
    body("metrics.pribeh")
      .isInt({ min: 1, max: 10 })
      .withMessage("Neplatný príbeh"),
    body("metrics.hratelnost")
      .isInt({ min: 1, max: 10 })
      .withMessage("Neplatná hrateľnosť"),
  ],
  (req, res) => {
    if (!validate(req, res)) return;

    // RatingDAO.save → komunikácia RatingDAO → GameDAO
    const result = RatingDAO.save({
      gameId: req.params.object_id,
      metrics: req.body.metrics,
      status: req.body.status,
      poznamka: req.body.poznamka,
      dosiahnute_ach: req.body.dosiahnute_ach,
    });

    if (!result.ok) return res.status(404).json({ error: result.error });
    return res.status(201).json({ ok: true, rating: result.rating });
  },
);

// Health

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message });
});
app.listen(PORT, () => {
  console.log(`MSL backend running on http://localhost:${PORT}`);
});
