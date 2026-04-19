# Snake

A browser-based Snake game with server-side save slots. Pause any game, start a new one, and resume the old one later — all game state is persisted in SQLite so it survives reloads and restarts.

## Features

- Classic Snake gameplay on a 20×20 grid
- Pause / resume
- Named save slots — save multiple games and switch between them
- State persisted in SQLite (not `localStorage`), so saves follow the database file

## Requirements

- Node.js 18+ (tested on 20.18)
- npm

## Install & run

```bash
npm install
npm start
```

Then open <http://localhost:8000>.

The server creates `snake.db` (plus `snake.db-shm` / `snake.db-wal` WAL sidecars) in the project directory on first run.

## How to play

| Action          | Keys                   |
| --------------- | ---------------------- |
| Move            | Arrow keys or `W A S D` |
| Pause / resume  | `Space`                |
| Start / resume  | `Enter`                |

You lose when the snake hits a wall or itself. Eat the red square to grow and score.

### Managing saves

- **New Game** — starts a fresh game immediately.
- **Pause** — stops the clock. The game stays loaded.
- **Save…** — prompts for a name and stores the current (paused) game in SQLite.
- **Saved Games** list — every save has **Load** and **Delete** buttons. Loading pulls the snake, food, score, and direction back into play; press Space or click Resume to continue.

Typical flow for juggling two games:

1. Start Game A → play → Pause → Save… (name it "A")
2. New Game → play Game B → Pause → Save… (name it "B")
3. Click **Load** next to "A" → press Space to resume

## API

The server exposes a tiny REST API used by the frontend:

| Method | Path              | Description              |
| ------ | ----------------- | ------------------------ |
| GET    | `/api/saves`      | List all saves           |
| POST   | `/api/saves`      | Create a save (`{name, state}`) |
| DELETE | `/api/saves/:id`  | Delete a save            |

## Database

One table in `snake.db`:

```sql
CREATE TABLE saves (
  id        TEXT PRIMARY KEY,
  name      TEXT NOT NULL,
  saved_at  TEXT NOT NULL,   -- ISO-8601 UTC
  state     TEXT NOT NULL    -- JSON: {snake, dir, food, score, gameOver}
);
```

`state` is stored as a JSON blob — the game state is opaque to the DB and only decoded by the client.

### Inspecting the database

```bash
sqlite3 snake.db
.schema saves
SELECT id, name, saved_at, json_extract(state, '$.score') AS score FROM saves;
```

GUI alternatives: [DB Browser for SQLite](https://sqlitebrowser.org/), [TablePlus](https://tableplus.com/), or the SQLite extensions for VS Code.

## Project layout

```
.
├── index.html       # UI shell
├── style.css        # styling
├── snake.js         # game loop + save/load client
├── server.js        # Express + better-sqlite3 API and static host
├── package.json
└── snake.db         # created on first run (gitignored)
```

## Configuration

- `PORT` — override the default port (`8000`):

  ```bash
  PORT=3000 npm start
  ```

## License

MIT
