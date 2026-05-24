import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { fetchLibrary, addGame } from "../utils/api";
import { useToast } from "../context/ToastContext";

export default function ImportPage() {
  // Input URL Steam (Hra.steam_id / external_url)
  const [external_url, setExternalUrl] = useState("");

  // Stav načítania (Hra.loading_state)
  const [loading_state, setLoadingState] = useState(false);

  // Grid náhľadov (Array<Hra.cover_image>)
  const [cover_image_grid, setCoverImageGrid] = useState(null);

  const [profile, setProfile] = useState(null);

  // Vyhľadávacie pole (Hra.title.filter())
  const [title_filter, setTitleFilter] = useState("");

  // Tlačidlo "Pridať" (Hra.is_added_to_db) – mapa steamAppId → bool
  const [is_added_to_db, setIsAddedToDb] = useState({});

  // Notifikačná lišta (System.last_action_msg)
  const last_action_msg = useToast();
  const navigate = useNavigate();

  // ── Handlers ──────────────────────────────────────────────────────────────

  async function handleImport(e) {
    e.preventDefault();
    if (!external_url.trim()) return;

    setLoadingState(true);
    setCoverImageGrid(null);

    try {
      const data = await fetchLibrary(external_url.trim());
      setCoverImageGrid(data.games);
      setProfile(data.profile);
      last_action_msg("Profil je verejný, načítavam knižnicu", "info");
    } catch (err) {
      last_action_msg(err.message, "error");
    } finally {
      setLoadingState(false);
    }
  }

  async function handleAdd(hra) {
    try {
      await addGame(hra);
      setIsAddedToDb((prev) => ({ ...prev, [hra.steamAppId]: true }));
      last_action_msg("Hra bola pridaná do zoznamu", "success");
    } catch (err) {
      last_action_msg("Hra už je v zozname", "info");
    }
  }

  // Hra.title.filter() – filtrovanie grid náhľadov podľa názvu
  const filtered_grid = cover_image_grid
    ? cover_image_grid.filter((g) =>
        g.title.toLowerCase().includes(title_filter.toLowerCase()),
      )
    : [];

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <main style={s.page}>
      {/* Hero */}
      <section style={s.hero}>
        <h1 style={s.heroTitle}>MY STEAM LIST</h1>
        <p style={s.heroSub}>
          Importuj svoju hernú knižnicu a veď si vlastný herný denník.
        </p>

        {/* Input URL Steam (Hra.steam_id / external_url) */}
        <form onSubmit={handleImport} style={s.form}>
          <input
            style={s.input}
            type="text"
            placeholder="Steam URL alebo SteamID64  (napr. https://steamcommunity.com/id/...)"
            value={external_url}
            onChange={(e) => setExternalUrl(e.target.value)}
          />
          {/* Stav načítania (Hra.loading_state) */}
          <button style={s.btn} type="submit" disabled={loading_state}>
            {loading_state ? "Načítavam…" : "Importovať"}
          </button>
        </form>
      </section>

      {/* Profil */}
      {profile && (
        <div style={s.profileBar}>
          <img src={profile.avatar} alt={profile.name} style={s.avatar} />
          <div>
            <p style={s.profileName}>{profile.name}</p>
            <p style={s.profileSub}>
              {cover_image_grid.length} hier • klikni na hru a pridaj ju do
              zoznamu
            </p>
          </div>
          <button
            style={{ ...s.btn, marginLeft: "auto" }}
            onClick={() => navigate("/library")}
          >
            Prejsť do knižnice →
          </button>
        </div>
      )}

      {/* Grid náhľadov + vyhľadávanie */}
      {cover_image_grid && (
        <>
          {/* Vyhľadávacie pole (Hra.title.filter()) */}
          <div style={s.searchRow}>
            <input
              style={{ ...s.input, maxWidth: "360px" }}
              placeholder="Vyhľadať hru…"
              value={title_filter}
              onChange={(e) => setTitleFilter(e.target.value)}
            />
            <span style={s.count}>{filtered_grid.length} hier</span>
          </div>

          {filtered_grid.length === 0 && (
            <p style={s.empty}>Žiadne výsledky.</p>
          )}

          {/* Grid náhľadov (Array<Hra.cover_image>) */}
          <div style={s.grid}>
            {filtered_grid.map((hra) => {
              const added = is_added_to_db[hra.steamAppId];
              return (
                // Karta Hry (Hra.object_id)
                <div key={hra.steamAppId} style={s.card}>
                  {/* Náhľadový obrázok (Hra.image / cover_image) */}
                  <img
                    src={hra.coverImage}
                    alt={hra.title}
                    style={s.cover}
                    onError={(e) => {
                      if (e.target.src.includes("library_600x900")) {
                        e.target.src = hra.headerImage;
                      } else {
                        e.target.onerror = null;
                        e.target.style.display = "none";
                      }
                    }}
                  />
                  <div style={s.cardBody}>
                    {/* Titulok hry (Hra.title) */}
                    <p style={s.cardTitle}>{hra.title}</p>
                    {hra.playtimeForever > 0 && (
                      <p style={s.cardSub}>
                        {Math.round(hra.playtimeForever / 60)} hod.
                      </p>
                    )}
                    {/* Tlačidlo "Pridať" (Hra.is_added_to_db) */}
                    <button
                      style={{ ...s.cardBtn, ...(added ? s.cardBtnAdded : {}) }}
                      onClick={() => handleAdd(hra)}
                      disabled={added}
                    >
                      {added ? "✓ Pridané" : "+ Pridať"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </main>
  );
}

const s = {
  page: {
    padding: "2rem",
    maxWidth: "1400px",
    margin: "0 auto",
    animation: "fadeIn 0.3s ease",
  },
  hero: {
    textAlign: "center",
    paddingBottom: "2.5rem",
    borderBottom: "1px solid var(--border)",
    marginBottom: "2rem",
  },
  heroTitle: {
    fontFamily: "var(--font-display)",
    fontSize: "clamp(3rem, 8vw, 7rem)",
    letterSpacing: "0.1em",
    color: "var(--accent)",
    lineHeight: 1,
  },
  heroSub: {
    color: "var(--text2)",
    marginTop: "0.75rem",
    marginBottom: "2rem",
    fontSize: "1rem",
  },
  form: {
    display: "flex",
    gap: "0.75rem",
    maxWidth: "680px",
    margin: "0 auto",
  },
  input: {
    flex: 1,
    padding: "0.7rem 1rem",
    background: "var(--bg3)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    color: "var(--text)",
    fontSize: "0.9rem",
    outline: "none",
    transition: "border-color 0.15s",
  },
  btn: {
    padding: "0.7rem 1.5rem",
    background: "var(--accent)",
    color: "#000",
    border: "none",
    borderRadius: "var(--radius)",
    fontWeight: 700,
    fontSize: "0.875rem",
    letterSpacing: "0.05em",
    whiteSpace: "nowrap",
    transition: "opacity 0.15s",
  },
  profileBar: {
    display: "flex",
    alignItems: "center",
    gap: "1rem",
    background: "var(--bg3)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    padding: "1rem 1.25rem",
    marginBottom: "1.5rem",
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: "50%",
    border: "2px solid var(--accent)",
  },
  profileName: { fontWeight: 600, fontSize: "1rem" },
  profileSub: { color: "var(--text2)", fontSize: "0.8rem" },
  searchRow: {
    display: "flex",
    alignItems: "center",
    gap: "1rem",
    marginBottom: "1.25rem",
  },
  count: { color: "var(--text3)", fontSize: "0.8rem" },
  empty: { color: "var(--text2)", textAlign: "center", padding: "3rem 0" },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
    gap: "1rem",
  },
  card: {
    background: "var(--bg3)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    overflow: "hidden",
    transition: "border-color 0.15s, transform 0.15s",
    display: "flex",
    flexDirection: "column",
  },
  cover: {
    width: "100%",
    aspectRatio: "2/3",
    objectFit: "cover",
    display: "block",
    background: "var(--bg4)",
  },
  cardBody: {
    padding: "0.75rem",
    display: "flex",
    flexDirection: "column",
    gap: "0.4rem",
    flex: 1,
  },
  cardTitle: { fontSize: "0.8rem", fontWeight: 600, lineHeight: 1.3 },
  cardSub: { fontSize: "0.7rem", color: "var(--text2)" },
  cardBtn: {
    marginTop: "auto",
    padding: "0.4rem",
    border: "1px solid var(--border)",
    borderRadius: "4px",
    background: "transparent",
    color: "var(--accent)",
    fontSize: "0.75rem",
    fontWeight: 600,
    transition: "background 0.15s",
  },
  cardBtnAdded: {
    color: "var(--green)",
    borderColor: "var(--green)",
    opacity: 0.7,
  },
};
