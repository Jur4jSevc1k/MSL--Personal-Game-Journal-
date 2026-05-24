// ─── api.js ───────────────────────────────────────────────────────────────────
// Frontend HTTP klient — volá backend endpointy.
// Dáta (hry, hodnotenia) sú teraz na serveri, nie v localStorage.

const BASE = "http://localhost:3001/api";

// ── Steam (SteamKlient cez server) ───────────────────────────────────────────────

/**
 * Input URL Steam (Hra.steam_id / external_url)
 * Grid náhľadov (Array<Hra.cover_image>)
 */
export async function fetchLibrary(external_url) {
  const res = await fetch(
    `${BASE}/steam/library?url=${encodeURIComponent(external_url)}`,
    {
      credentials: "include",
    },
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Nepodarilo sa načítať knižnicu.");
  return data;
}

/**
 * Hra.achievementy_metadata[]
 */
export async function fetchAchievementy(steam_id) {
  const res = await fetch(`${BASE}/steam/achievements?appId=${steam_id}`, {
    credentials: "include",
  });
  const data = await res.json();
  if (!res.ok)
    throw new Error(data.error || "Nepodarilo sa načítať achievementy.");
  return data;
}

// ── GameDAO cez server ────────────────────────────────────────────────────────

/**
 * Hra.all() — načíta zoznam hier zo servera
 */
export async function fetchGames() {
  const res = await fetch(`${BASE}/games`, { credentials: "include" });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Nepodarilo sa načítať hry.");
  return data.games;
}

/**
 * Tlačidlo "Pridať" (Hra.is_added_to_db)
 */
export async function addGame(hraData) {
  const res = await fetch(`${BASE}/games`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(hraData),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

/**
 * Hodnotenie.status — zmena stavu hry
 */
export async function updateGameStatus(object_id, status) {
  const res = await fetch(`${BASE}/games/${object_id}/status`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

/**
 * Odstránenie hry (GameDAO → RatingDAO cascade)
 */
export async function removeGame(object_id) {
  const res = await fetch(`${BASE}/games/${object_id}`, {
    method: "DELETE",
    credentials: "include",
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

// ── RatingDAO cez server ──────────────────────────────────────────────────────

/**
 * Zoznam hodnotení + Overall score Avg(Hodnotenie.score) + Hodnotenie.latest()
 */
export async function fetchRatings(object_id) {
  const res = await fetch(`${BASE}/games/${object_id}/ratings`, {
    credentials: "include",
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data; // { ratings, overall_score, latest }
}

/**
 * DB.ratings.push() — uloženie hodnotenia
 */
export async function saveRating(object_id, hodnotenie) {
  const res = await fetch(`${BASE}/games/${object_id}/ratings`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(hodnotenie),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}
