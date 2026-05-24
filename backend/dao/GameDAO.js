// GameDAO
// Prístupová vrstva pre entitu Hra.
// Komunikuje s RatingDAO: remove() volá RatingDAO.removeForGame().

const FileStore = require("../store/FileStore");

//Public API

/**
 * Hra.all()
 * Vráti celý zoznam hier.
 * @returns {object[]}
 */
function getAll() {
  return FileStore.read().games;
}

/**
 * Selected(Hra.id)
 * Nájde hru podľa Hra.object_id.
 * @param {string} object_id
 * @returns {object|null}
 */
function findById(object_id) {
  const store = FileStore.read();
  return store.games.find((g) => g.id === object_id) ?? null;
}

/**
 * Tlačidlo "Pridať" → Hra.is_added_to_db
 * Uloží hru do store. Vráti false ak už existuje (podľa Hra.steam_id).
 *
 * @param {object} hraData  – dáta zo Steam API
 *   steamAppId     – Hra.steam_id
 *   title          – Hra.title
 *   headerImage    – Hra.image
 *   coverImage     – Hra.cover_image
 *   playtimeForever
 * @returns {boolean} is_added_to_db
 */
function save(hraData) {
  const store = FileStore.read();

  // Hra.is_added_to_db — kontrola duplicity podľa Hra.steam_id
  const is_added_to_db = store.games.some(
    (g) => String(g.steamAppId) === String(hraData.steamAppId),
  );
  if (is_added_to_db) return false;

  const newGame = {
    id: `g_${hraData.steamAppId}`,
    steamAppId: hraData.steamAppId,
    title: hraData.title,
    headerImage: hraData.headerImage,
    coverImage: hraData.coverImage,
    status: "Nehrané",
    playtimeForever: hraData.playtimeForever,
    addedAt: new Date().toISOString(),
  };

  store.games.push(newGame);
  FileStore.write(store);
  return true;
}

/**
 * Hodnotenie.status
 * Aktualizuje stav hry (Nehrané / Hrá sa / Dohrané / Odložené).
 * @param {string} object_id
 * @param {string} status
 * @returns {boolean}
 */
function updateStatus(object_id, status) {
  const store = FileStore.read();
  const idx = store.games.findIndex((g) => g.id === object_id);
  if (idx === -1) return false;
  store.games[idx].status = status;
  FileStore.write(store);
  return true;
}

/**
 * Odstráni hru a všetky jej hodnotenia.
 * Komunikácia GameDAO → RatingDAO: kaskádové zmazanie hodnotení.
 * @param {string} object_id
 */
function remove(object_id) {
  const store = FileStore.read();
  store.games = store.games.filter((g) => g.id !== object_id);
  FileStore.write(store);

  const RatingDAO = require("./RatingDAO");
  RatingDAO.removeForGame(object_id);
}

module.exports = { getAll, findById, save, updateStatus, remove };
