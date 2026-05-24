// ─── FileStore ────────────────────────────────────────────────────────────────
// Jednoduchý file-based store pre lokálne dáta.
// Všetky dáta sú uložené v jednom súbore: data/store.json
// Súbor data/store.json je v .gitignore → nenahrá sa do repozitára.

const fs = require("fs");
const path = require("path");

const STORE_FILE = path.join(__dirname, "..", "data", "store.json");

// Vytvor adresár ak neexistuje
const DATA_DIR = path.join(__dirname, "..", "data");
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

/** @returns {{ games: object[], ratings: object[] }} */
function _emptyStore() {
  return { games: [], ratings: [] };
}

/**
 * Načíta celý store.
 * @returns {{ games: object[], ratings: object[] }}
 */
function read() {
  try {
    return JSON.parse(fs.readFileSync(STORE_FILE, "utf8"));
  } catch {
    return _emptyStore();
  }
}

/**
 * Zapíše celý store.
 * @param {{ games: object[], ratings: object[] }} data
 */
function write(data) {
  fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), "utf8");
}

module.exports = { read, write };
