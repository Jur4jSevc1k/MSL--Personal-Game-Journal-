// SteamKlient
// Prístupová vrstva pre Steam API.
// Obaluje axios volania — routes nikdy nevolajú axios priamo.

const axios = require("axios");

// Helpers

function extractSteamId(input) {
  if (!input) return null;
  const trimmed = input.trim();

  // Raw 64-bit SteamID
  if (/^\d{17}$/.test(trimmed)) return trimmed;

  // Vanity URL: steamcommunity.com/id/VANITYNAME
  const vanityMatch = trimmed.match(/steamcommunity\.com\/id\/([^/?#]+)/i);
  if (vanityMatch) return { type: "vanity", value: vanityMatch[1] };

  // Profiles URL: steamcommunity.com/profiles/STEAMID64
  const profileMatch = trimmed.match(
    /steamcommunity\.com\/profiles\/(\d{17})/i,
  );
  if (profileMatch) return profileMatch[1];

  // Krátky vanity string
  if (/^[a-zA-Z0-9_-]{2,32}$/.test(trimmed))
    return { type: "vanity", value: trimmed };

  return null;
}

async function resolveSteamId(input, apiKey) {
  const parsed = extractSteamId(input);
  if (!parsed) return null;
  if (typeof parsed === "string") return parsed;

  if (parsed.type === "vanity") {
    try {
      const res = await axios.get(
        "https://api.steampowered.com/ISteamUser/ResolveVanityURL/v1/",
        { params: { key: apiKey, vanityurl: parsed.value }, timeout: 8000 },
      );
      if (res.data?.response?.success === 1) return res.data.response.steamid;
    } catch {
      return null;
    }
  }
  return null;
}

// Public API
/**
 * Načíta Steam knižnicu podľa Input URL (Hra.steam_id / external_url).
 *
 * Vráti:
 *   profile  – Steam profil
 *   games[]  – Array<Hra> :
 *     steamAppId      → Hra.steam_id
 *     title           → Hra.title
 *     headerImage     → Hra.image
 *     coverImage      → Hra.cover_image (grid náhľadov)
 *     playtimeForever
 *
 * @param {string} external_url
 * @param {string} apiKey
 * @returns {Promise<{ profile: object, games: object[] }>}
 * @throws {Error}
 */
async function fetchLibrary(external_url, apiKey) {
  // Resolve Hra.steam_id z external_url
  const steamId = await resolveSteamId(external_url, apiKey);
  if (!steamId)
    throw Object.assign(new Error("Neplatný odkaz alebo SteamID."), {
      status: 400,
    });

  // Overenie profilu
  const summaryRes = await axios.get(
    "https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/",
    { params: { key: apiKey, steamids: steamId }, timeout: 8000 },
  );
  const players = summaryRes.data?.response?.players;
  if (!players?.length)
    throw Object.assign(new Error("Profil nebol nájdený."), { status: 404 });

  const playerSummary = players[0];
  if (playerSummary.communityvisibilitystate !== 3)
    throw Object.assign(new Error("Profil je súkromný."), { status: 403 });

  // Načítanie knižnice
  const gamesRes = await axios.get(
    "https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/",
    {
      params: {
        key: apiKey,
        steamid: steamId,
        include_appinfo: true,
        include_played_free_games: true,
      },
      timeout: 12000,
    },
  );

  const raw = gamesRes.data?.response?.games || [];

  // Mapovanie na Hra entitu
  const games = raw.map((g) => ({
    steamAppId: g.appid, // Hra.steam_id
    title: g.name, // Hra.title
    playtimeForever: g.playtime_forever,
    coverImage: `https://cdn.cloudflare.steamstatic.com/steam/apps/${g.appid}/library_600x900.jpg`, // Hra.cover_image
    headerImage: `https://cdn.cloudflare.steamstatic.com/steam/apps/${g.appid}/header.jpg`, // Hra.image
  }));

  return {
    games,
    profile: {
      steamId,
      name: playerSummary.personaname,
      avatar: playerSummary.avatarfull,
    },
  };
}

/**
 * Načíta Hra.achievementy_metadata[] pre danú hru.
 * @param {number} steam_id  – Hra.steam_id (appId)
 * @param {string} apiKey
 * @returns {Promise<{ achievements: object[] }>}
 */
async function fetchAchievementy(steam_id, apiKey) {
  const res = await axios.get(
    "https://api.steampowered.com/ISteamUserStats/GetSchemaForGame/v2/",
    { params: { key: apiKey, appid: steam_id }, timeout: 8000 },
  );

  const achievements = res.data?.game?.availableGameStats?.achievements || [];
  return {
    achievements: achievements.map((a) => ({
      apiName: a.name,
      displayName: a.displayName,
      description: a.description || "",
      icon: a.icon,
    })),
  };
}

module.exports = { fetchLibrary, fetchAchievementy };
