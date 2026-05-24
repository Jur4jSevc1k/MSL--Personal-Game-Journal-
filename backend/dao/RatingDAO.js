// RatingDAO
// Prístupová vrstva pre entitu Hodnotenie.
// Komunikuje s GameDAO: save() overuje existenciu Hra.object_id.

const FileStore = require("../store/FileStore");

//Public API

/**
 * Zoznam hodnotení pre danú hru (Hra.object_id).
 * @param {string} object_id  – Hra.object_id
 * @returns {object[]}
 */
function getForGame(object_id) {
  const store = FileStore.read();
  return store.ratings.filter((r) => r.gameId === object_id);
}

/**
 * DB.ratings.push()
 * Uloží nové hodnotenie. Pred uložením overí že Hra.object_id existuje
 * — komunikácia RatingDAO → GameDAO.
 *
 * @param {object} hodnotenie
 *   gameId         – Hra.object_id
 *   metrics        – { grafika, pribeh, hratelnost }  Hodnotenie.metrics[]
 *   status         – Hodnotenie.status (runType)
 *   poznamka       – Hodnotenie.poznamka
 *   dosiahnute_ach – Hodnotenie.dosiahnute_ach[]
 * @returns {{ ok: boolean, rating?: object, error?: string }}
 */
function save(hodnotenie) {
  // Komunikácia RatingDAO → GameDAO: overenie Hra.object_id
  const GameDAO = require("./GameDAO");
  const hra = GameDAO.findById(hodnotenie.gameId);
  if (!hra) {
    return { ok: false, error: "Hra nenájdená v tvojom zozname." };
  }

  const store = FileStore.read();

  const newHodnotenie = {
    id: `r_${Date.now()}`,
    gameId: hodnotenie.gameId,
    grafika: hodnotenie.metrics.grafika,
    pribeh: hodnotenie.metrics.pribeh,
    hratelnost: hodnotenie.metrics.hratelnost,
    runType: hodnotenie.status,
    poznamka: hodnotenie.poznamka ?? "",
    dosiahnute_ach: hodnotenie.dosiahnute_ach ?? [],
    createdAt: new Date().toISOString(),
  };

  store.ratings.push(newHodnotenie);
  FileStore.write(store);
  return { ok: true, rating: newHodnotenie };
}

/**
 * Hodnotenie.latest()
 * Vráti najnovšie hodnotenie pre danú hru.
 * @param {string} object_id
 * @returns {object|null}
 */
function getLatest(object_id) {
  const ratings = getForGame(object_id);
  if (!ratings.length) return null;
  return [...ratings].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  )[0];
}

/**
 * Avg(Hodnotenie.score) — Overall score
 * Čistá výpočtová funkcia.
 * @param {object[]} ratings
 * @returns {number|null}
 */
function calcOverallScore(ratings) {
  if (!ratings.length) return null;
  const scores = ratings.map((r) => (r.grafika + r.pribeh + r.hratelnost) / 3);
  return (
    Math.round((scores.reduce((sum, v) => sum + v, 0) / scores.length) * 10) /
    10
  );
}

/**
 * Odstráni všetky hodnotenia patriace danej hre.
 * Volané z GameDAO.remove() — komunikácia GameDAO → RatingDAO.
 * @param {string} object_id  – Hra.object_id
 */
function removeForGame(object_id) {
  const store = FileStore.read();
  store.ratings = store.ratings.filter((r) => r.gameId !== object_id);
  FileStore.write(store);
}

module.exports = {
  getForGame,
  save,
  getLatest,
  calcOverallScore,
  removeForGame,
};
