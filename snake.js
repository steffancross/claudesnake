(() => {
  const GRID = 20;
  const CELL = 20;
  const TICK_MS = 110;
  let savesCache = [];

  const canvas = document.getElementById("board");
  const ctx = canvas.getContext("2d");
  const scoreEl = document.getElementById("score");
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const saveBtn = document.getElementById("saveBtn");
  const saveListEl = document.getElementById("saveList");

  /** @type {{snake: {x:number,y:number}[], dir: {x:number,y:number}, food: {x:number,y:number}, score: number, gameOver: boolean} | null} */
  let state = null;
  let pendingDir = null;
  let running = false;
  let timer = null;

  function randEmptyCell(snake) {
    const taken = new Set(snake.map((s) => s.x + "," + s.y));
    const free = [];
    for (let x = 0; x < GRID; x++) {
      for (let y = 0; y < GRID; y++) {
        if (!taken.has(x + "," + y)) free.push({ x, y });
      }
    }
    return free[Math.floor(Math.random() * free.length)];
  }

  function newState() {
    const snake = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ];
    return {
      snake,
      dir: { x: 1, y: 0 },
      food: randEmptyCell(snake),
      score: 0,
      gameOver: false,
    };
  }

  function step() {
    if (!state || state.gameOver) return;
    if (pendingDir) {
      const opposite =
        pendingDir.x === -state.dir.x && pendingDir.y === -state.dir.y;
      if (!opposite) state.dir = pendingDir;
      pendingDir = null;
    }
    const head = state.snake[0];
    const next = { x: head.x + state.dir.x, y: head.y + state.dir.y };
    if (next.x < 0 || next.x >= GRID || next.y < 0 || next.y >= GRID) {
      return endGame();
    }
    const ate = next.x === state.food.x && next.y === state.food.y;
    const body = ate ? state.snake : state.snake.slice(0, -1);
    if (body.some((s) => s.x === next.x && s.y === next.y)) {
      return endGame();
    }
    state.snake = [next, ...body];
    if (ate) {
      state.score += 1;
      state.food = randEmptyCell(state.snake);
    }
    draw();
    updateHud();
  }

  function endGame() {
    state.gameOver = true;
    running = false;
    clearInterval(timer);
    timer = null;
    draw();
    updateHud();
    updateButtons();
  }

  function draw() {
    ctx.fillStyle = "#171a21";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (!state) return;
    ctx.fillStyle = "#f87171";
    ctx.fillRect(
      state.food.x * CELL + 2,
      state.food.y * CELL + 2,
      CELL - 4,
      CELL - 4,
    );
    state.snake.forEach((s, i) => {
      ctx.fillStyle = i === 0 ? "#6ee7b7" : "#34d399";
      ctx.fillRect(s.x * CELL + 1, s.y * CELL + 1, CELL - 2, CELL - 2);
    });
    if (state.gameOver) {
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 24px ui-sans-serif, system-ui";
      ctx.textAlign = "center";
      ctx.fillText("Game Over", canvas.width / 2, canvas.height / 2);
    }
  }

  function updateHud() {
    scoreEl.textContent = state ? String(state.score) : "0";
    if (!state) statusEl.textContent = "Ready";
    else if (state.gameOver) statusEl.textContent = "Game Over";
    else statusEl.textContent = running ? "Playing" : "Paused";
  }

  function updateButtons() {
    pauseBtn.disabled = !state || state.gameOver;
    pauseBtn.textContent = running ? "Pause" : "Resume";
    saveBtn.disabled = !state || state.gameOver;
  }

  function start() {
    if (!state || state.gameOver) return;
    if (timer) clearInterval(timer);
    timer = setInterval(step, TICK_MS);
    running = true;
    updateHud();
    updateButtons();
  }

  function pause() {
    if (timer) clearInterval(timer);
    timer = null;
    running = false;
    updateHud();
    updateButtons();
  }

  function togglePause() {
    if (!state || state.gameOver) return;
    if (running) pause();
    else start();
  }

  function newGame() {
    state = newState();
    pendingDir = null;
    draw();
    updateHud();
    updateButtons();
    start();
  }

  // --- Save / load (SQLite via /api/saves) ---
  function cloneState(s) {
    return JSON.parse(JSON.stringify(s));
  }

  async function fetchSaves() {
    const res = await fetch("/api/saves");
    if (!res.ok) throw new Error("failed to fetch saves");
    savesCache = await res.json();
    return savesCache;
  }

  async function saveCurrent() {
    if (!state || state.gameOver) return;
    const wasRunning = running;
    pause();
    const name = prompt("Name this save:", `Game ${savesCache.length + 1}`);
    if (!name) {
      if (wasRunning) start();
      return;
    }
    const res = await fetch("/api/saves", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, state: cloneState(state) }),
    });
    if (!res.ok) {
      alert("Save failed");
      if (wasRunning) start();
      return;
    }
    await renderSaves();
  }

  async function loadSave(id) {
    const save = savesCache.find((s) => s.id === id);
    if (!save) return;
    pause();
    state = cloneState(save.state);
    pendingDir = null;
    draw();
    updateHud();
    updateButtons();
  }

  async function deleteSave(id) {
    const res = await fetch(`/api/saves/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok && res.status !== 404) {
      alert("Delete failed");
      return;
    }
    await renderSaves();
  }

  async function renderSaves() {
    let saves;
    try {
      saves = await fetchSaves();
    } catch {
      saveListEl.innerHTML =
        '<li class="empty">Could not load saves.</li>';
      return;
    }
    saveListEl.innerHTML = "";
    if (saves.length === 0) {
      const li = document.createElement("li");
      li.className = "empty";
      li.textContent = "No saved games yet.";
      saveListEl.appendChild(li);
      return;
    }
    saves
      .slice()
      .reverse()
      .forEach((save) => {
        const li = document.createElement("li");
        const name = document.createElement("span");
        name.className = "name";
        name.textContent = save.name;
        const meta = document.createElement("span");
        meta.className = "meta";
        const d = new Date(save.savedAt);
        meta.textContent = `score ${save.state.score} · ${d.toLocaleString()}`;
        const loadB = document.createElement("button");
        loadB.textContent = "Load";
        loadB.addEventListener("click", () => loadSave(save.id));
        const delB = document.createElement("button");
        delB.textContent = "Delete";
        delB.className = "del";
        delB.addEventListener("click", () => {
          if (confirm(`Delete "${save.name}"?`)) deleteSave(save.id);
        });
        li.append(name, meta, loadB, delB);
        saveListEl.appendChild(li);
      });
  }

  // --- Input ---
  const dirMap = {
    ArrowUp: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 },
    ArrowLeft: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
    w: { x: 0, y: -1 },
    s: { x: 0, y: 1 },
    a: { x: -1, y: 0 },
    d: { x: 1, y: 0 },
  };

  window.addEventListener("keydown", (e) => {
    if (e.key === " ") {
      e.preventDefault();
      togglePause();
      return;
    }
    if (e.key === "Enter") {
      if (!state || state.gameOver) newGame();
      else if (!running) start();
      return;
    }
    const d = dirMap[e.key];
    if (d) {
      e.preventDefault();
      pendingDir = d;
    }
  });

  newBtn.addEventListener("click", newGame);
  pauseBtn.addEventListener("click", togglePause);
  saveBtn.addEventListener("click", saveCurrent);

  // Initial paint
  draw();
  updateHud();
  updateButtons();
  renderSaves();
})();
