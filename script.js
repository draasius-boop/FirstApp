/**
 * Nokia 3310–style Snake
 * Vanilla JS — logic, input, collisions, and rendering are kept separate.
 */

// ─── Constants ───────────────────────────────────────────────────────────────

const GRID_SIZE = 20;
const CELL_SIZE = 20;
const TICK_MS = 150;
const INITIAL_LENGTH = 3;

const COLORS = {
  lcd: "#9bbc0f",
  dark: "#0f380f",
  border: "#000000",
};

const DIRECTION = {
  UP: { x: 0, y: -1 },
  DOWN: { x: 0, y: 1 },
  LEFT: { x: -1, y: 0 },
  RIGHT: { x: 1, y: 0 },
};

// Opposite directions — used to block instant reversal
const OPPOSITE = {
  UP: "DOWN",
  DOWN: "UP",
  LEFT: "RIGHT",
  RIGHT: "LEFT",
};

// ─── DOM references ──────────────────────────────────────────────────────────

const canvas = document.getElementById("game-board");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");

// ─── Game state ──────────────────────────────────────────────────────────────

const state = {
  snake: [],
  direction: DIRECTION.RIGHT,
  nextDirection: DIRECTION.RIGHT,
  food: null,
  score: 0,
  running: false,
  gameOver: false,
  tickId: null,
};

// ─── Initialization ──────────────────────────────────────────────────────────

/** Place the snake in the centre of the grid, facing right. */
function createInitialSnake() {
  const mid = Math.floor(GRID_SIZE / 2);
  const snake = [];
  for (let i = INITIAL_LENGTH - 1; i >= 0; i--) {
    snake.push({ x: mid - i, y: mid });
  }
  return snake;
}

/** Reset all state and start a fresh game. */
function resetGame() {
  state.snake = createInitialSnake();
  state.direction = DIRECTION.RIGHT;
  state.nextDirection = DIRECTION.RIGHT;
  state.score = 0;
  state.running = true;
  state.gameOver = false;
  state.food = spawnFood();
  updateScoreDisplay();
  render();
  startGameLoop();
}

/** Stop the current tick loop (if any). */
function stopGameLoop() {
  if (state.tickId !== null) {
    clearInterval(state.tickId);
    state.tickId = null;
  }
}

/** Begin (or restart) the fixed-interval game loop. */
function startGameLoop() {
  stopGameLoop();
  state.tickId = setInterval(tick, TICK_MS);
}

// ─── Food ────────────────────────────────────────────────────────────────────

/** Return a random cell not occupied by the snake. */
function spawnFood() {
  const occupied = new Set(state.snake.map((seg) => `${seg.x},${seg.y}`));
  const empty = [];

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      if (!occupied.has(`${x},${y}`)) {
        empty.push({ x, y });
      }
    }
  }

  if (empty.length === 0) return null;
  return empty[Math.floor(Math.random() * empty.length)];
}

// ─── Input handling ──────────────────────────────────────────────────────────

/** Map keyboard events to direction changes or restart. */
function handleInput(event) {
  if (event.code === "Space") {
    event.preventDefault();
    if (state.gameOver) {
      resetGame();
    }
    return;
  }

  if (!state.running || state.gameOver) return;

  const keyMap = {
    ArrowUp: "UP",
    ArrowDown: "DOWN",
    ArrowLeft: "LEFT",
    ArrowRight: "RIGHT",
  };

  const dirName = keyMap[event.code];
  if (!dirName) return;

  event.preventDefault();

  const currentName = directionName(state.direction);
  if (OPPOSITE[dirName] !== currentName) {
    state.nextDirection = DIRECTION[dirName];
  }
}

/** Resolve a direction vector to its string name. */
function directionName(dir) {
  for (const [name, vec] of Object.entries(DIRECTION)) {
    if (vec.x === dir.x && vec.y === dir.y) return name;
  }
  return "";
}

document.addEventListener("keydown", handleInput);

// ─── Collision detection ─────────────────────────────────────────────────────

/** True if the head position is outside the grid bounds. */
function hitsWall(head) {
  return head.x < 0 || head.x >= GRID_SIZE || head.y < 0 || head.y >= GRID_SIZE;
}

/**
 * True if the head overlaps any body segment.
 * When not eating, the tail vacates on the same tick — exclude it from the check.
 */
function hitsSelf(head, willEat) {
  const body = willEat ? state.snake : state.snake.slice(1);
  return body.some((seg) => seg.x === head.x && seg.y === head.y);
}

// ─── Game logic ──────────────────────────────────────────────────────────────

/** Advance the game by one tick. */
function tick() {
  if (!state.running || state.gameOver) return;

  state.direction = state.nextDirection;

  const head = state.snake[state.snake.length - 1];
  const newHead = {
    x: head.x + state.direction.x,
    y: head.y + state.direction.y,
  };

  const ateFood =
    state.food !== null &&
    newHead.x === state.food.x &&
    newHead.y === state.food.y;

  if (hitsWall(newHead) || hitsSelf(newHead, ateFood)) {
    endGame();
    return;
  }

  state.snake.push(newHead);

  if (ateFood) {
    state.score += 1;
    updateScoreDisplay();
    state.food = spawnFood();
  } else {
    state.snake.shift();
  }

  render();
}

/** End the current run and show game-over overlay. */
function endGame() {
  state.running = false;
  state.gameOver = true;
  stopGameLoop();
  render();
}

/** Update the score label in the DOM. */
function updateScoreDisplay() {
  scoreEl.textContent = `SCORE: ${state.score}`;
}

// ─── Rendering ───────────────────────────────────────────────────────────────

/** Draw the full LCD screen: background, snake, food, and optional overlay. */
function render() {
  drawBackground();
  drawFood();
  drawSnake();

  if (state.gameOver) {
    drawGameOver();
  }
}

/** Fill the canvas with the LCD green background. */
function drawBackground() {
  ctx.fillStyle = COLORS.lcd;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

/** Draw each snake segment as a solid dark-green square. */
function drawSnake() {
  ctx.fillStyle = COLORS.dark;
  for (const seg of state.snake) {
    ctx.fillRect(seg.x * CELL_SIZE, seg.y * CELL_SIZE, CELL_SIZE, CELL_SIZE);
  }
}

/** Draw the food pellet. */
function drawFood() {
  if (!state.food) return;
  ctx.fillStyle = COLORS.dark;
  ctx.fillRect(
    state.food.x * CELL_SIZE,
    state.food.y * CELL_SIZE,
    CELL_SIZE,
    CELL_SIZE
  );
}

/** Simple centred "GAME OVER" message using the same pixel font style. */
function drawGameOver() {
  ctx.fillStyle = COLORS.dark;
  ctx.font = "bold 16px Courier New, Courier, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("GAME OVER", canvas.width / 2, canvas.height / 2 - 10);
  ctx.font = "12px Courier New, Courier, monospace";
  ctx.fillText("PRESS SPACE", canvas.width / 2, canvas.height / 2 + 14);
}

// ─── Boot ────────────────────────────────────────────────────────────────────

resetGame();
