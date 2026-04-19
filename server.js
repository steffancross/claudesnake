const path = require("path");
const express = require("express");
const Database = require("better-sqlite3");

const DB_PATH = path.join(__dirname, "snake.db");
const PORT = Number(process.env.PORT) || 8000;

const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.exec(`
  CREATE TABLE IF NOT EXISTS saves (
    id        TEXT PRIMARY KEY,
    name      TEXT NOT NULL,
    saved_at  TEXT NOT NULL,
    state     TEXT NOT NULL
  );
`);

const listStmt = db.prepare(
  `SELECT id, name, saved_at, state FROM saves ORDER BY saved_at ASC`,
);
const insertStmt = db.prepare(
  `INSERT INTO saves (id, name, saved_at, state) VALUES (?, ?, ?, ?)`,
);
const deleteStmt = db.prepare(`DELETE FROM saves WHERE id = ?`);

function rowToSave(row) {
  return {
    id: row.id,
    name: row.name,
    savedAt: row.saved_at,
    state: JSON.parse(row.state),
  };
}

const app = express();
app.use(express.json({ limit: "64kb" }));
app.use(express.static(__dirname));

app.get("/api/saves", (_req, res) => {
  res.json(listStmt.all().map(rowToSave));
});

app.post("/api/saves", (req, res) => {
  const { name, state } = req.body || {};
  if (typeof name !== "string" || !name.trim() || !state) {
    return res.status(400).json({ error: "name and state required" });
  }
  const save = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    name: name.trim(),
    savedAt: new Date().toISOString(),
    state,
  };
  insertStmt.run(save.id, save.name, save.savedAt, JSON.stringify(save.state));
  res.status(201).json(save);
});

app.delete("/api/saves/:id", (req, res) => {
  const info = deleteStmt.run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: "not found" });
  res.status(204).end();
});

app.listen(PORT, () => {
  console.log(`snake → http://localhost:${PORT}`);
});
