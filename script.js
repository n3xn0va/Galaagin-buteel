

const game = new Chess();

const boardEl = document.getElementById("board");

let selected = null;
let legalTargets = [];
let humanColor = "w";
let botLevel = 5;
let mode = "bot";
let flipped = false;
let busy = false;
let lastMove = null;

const icons = {
  wp:"♙", wn:"♘", wb:"♗", wr:"♖", wq:"♕", wk:"♔",
  bp:"♟", bn:"♞", bb:"♝", br:"♜", bq:"♛", bk:"♚"
};

const names = [
  "Beginner","Easy","Easy+","Casual","Intermediate",
  "Advanced","Hard","Expert","Master","Grandmaster"
];

// BOT LEVELS
const levels = document.getElementById("levels");
levels.innerHTML = "";

for (let i = 1; i <= 10; i++) {
  const btn = document.createElement("button");
  btn.textContent = i;

  if (i === 5) btn.classList.add("active");

  btn.onclick = () => {
    botLevel = i;

    document.querySelectorAll(".level button")
      .forEach(b => b.classList.remove("active"));

    btn.classList.add("active");

    document.getElementById("bot-level").textContent =
      "Level " + i;

    document.getElementById("level-name").textContent =
      "Level " + i + " - " + names[i - 1];
  };

  levels.appendChild(btn);
}

// DRAW BOARD
function renderBoard() {
  boardEl.innerHTML = "";

  const position = game.board();

  for (let i = 0; i < 64; i++) {
    let r = Math.floor(i / 8);
    let c = i % 8;

    if (flipped) {
      r = 7 - r;
      c = 7 - c;
    }

    const name = String.fromCharCode(97 + c) + (8 - r);
    const square = document.createElement("div");

    square.className =
      "square " + ((r + c) % 2 === 0 ? "light" : "dark");

    if (selected === name) square.classList.add("selected");

    if (legalTargets.includes(name)) square.classList.add("target");

    if (lastMove &&
        (lastMove.from === name || lastMove.to === name)) {
      square.classList.add("last-move");
    }

    const piece = position[r][c];

    if (piece) {
      square.textContent = icons[piece.color + piece.type];
      square.style.color =
        piece.color === "w" ? "#fff" : "#161c25";
    }

    square.onclick = () => clickSquare(name);
    boardEl.appendChild(square);
  }

  updateHistory();
  updateStatus();
  updateAnalysis();
}

// CLICK SQUARE
function clickSquare(square) {
  if (busy || game.game_over()) return;

  if (mode === "bot" && game.turn() !== humanColor) return;

  if (selected && legalTargets.includes(square)) {
    makeMove(selected, square);
    return;
  }

  const piece = game.get(square);

  if (piece && piece.color === game.turn()) {
    selected = square;

    legalTargets = game.moves({
      square,
      verbose: true
    }).map(m => m.to);
  } else {
    selected = null;
    legalTargets = [];
  }

  renderBoard();
}

// MAKE MOVE
function makeMove(from, to) {
  if (busy || game.game_over()) return;

  const move = game.move({
    from,
    to,
    promotion: "q"
  });

  if (!move) return;

  lastMove = move;
  selected = null;
  legalTargets = [];

  renderBoard();

  if ((mode === "bot" || mode === "puzzle") &&
      !game.game_over()) {
    busy = true;

    if (mode === "puzzle") {
      document.getElementById("puzzle-text").textContent =
        "🤖 Bot is thinking...";
    }

    setTimeout(botMove, 400);
  }
}

// EVALUATION
function evaluate(g) {
  if (g.in_checkmate()) {
    return g.turn() === "w" ? -100000 : 100000;
  }

  if (g.in_draw()) return 0;

  const values = {
    p:100, n:320, b:330, r:500, q:900, k:20000
  };

  let score = 0;
  const position = g.board();

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = position[r][c];
      if (!p) continue;

      let value = values[p.type];

      if (p.type !== "k") {
        value += (
          3.5 -
          (Math.abs(3.5-r) + Math.abs(3.5-c))/2
        ) * 5;
      }

      score += p.color === "w" ? value : -value;
    }
  }

  return score;
}

// MINIMAX
function minimax(g, depth, alpha, beta) {
  if (depth === 0 || g.game_over()) {
    return evaluate(g);
  }

  const moves = g.moves({ verbose: true });

  if (g.turn() === "w") {
    let best = -Infinity;

    for (const move of moves) {
      const copy = new Chess(g.fen());
      copy.move(move);

      best = Math.max(
        best,
        minimax(copy, depth - 1, alpha, beta)
      );

      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }

    return best;
  } else {
    let best = Infinity;

    for (const move of moves) {
      const copy = new Chess(g.fen());
      copy.move(move);

      best = Math.min(
        best,
        minimax(copy, depth - 1, alpha, beta)
      );

      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }

    return best;
  }
}

// BOT MOVE
function botMove() {
  if (game.game_over()) {
    busy = false;
    renderBoard();
    return;
  }

  const moves = game.moves({ verbose: true });

  if (!moves.length) {
    busy = false;
    renderBoard();
    return;
  }

  let bestMove = null;

  if (botLevel <= 2 && Math.random() < 0.65) {
    bestMove = moves[Math.floor(Math.random() * moves.length)];
  } else {
    const depth =
      botLevel <= 3 ? 1 :
      botLevel <= 5 ? 2 :
      botLevel <= 8 ? 3 : 4;

    let bestScore =
      game.turn() === "w" ? -Infinity : Infinity;

    for (const move of moves) {
      const copy = new Chess(game.fen());
      copy.move(move);

      const score = minimax(
        copy, depth - 1, -Infinity, Infinity
      );

      const adjusted = score +
        (Math.random() - 0.5) * (11 - botLevel) * 3;

      if (game.turn() === "w") {
        if (adjusted > bestScore) {
          bestScore = adjusted;
          bestMove = move;
        }
      } else {
        if (adjusted < bestScore) {
          bestScore = adjusted;
          bestMove = move;
        }
      }
    }
  }

  if (bestMove) {
    lastMove = game.move({
      from: bestMove.from,
      to: bestMove.to,
      promotion: "q"
    });
  }

  busy = false;
  renderBoard();

  if (mode === "puzzle") {
    document.getElementById("puzzle-text").textContent =
      "Your turn! Find the next move.";
  }
}

// HISTORY
function updateHistory() {
  const history = game.history();
  const el = document.getElementById("history");

  if (!history.length) {
    el.textContent = "No moves yet";
    return;
  }

  let html = "";

  for (let i = 0; i < history.length; i += 2) {
    html += `<div>${Math.floor(i/2)+1}. ${
      history[i]
    } &nbsp; ${history[i+1] || ""}</div>`;
  }

  el.innerHTML = html;
}

// STATUS
function updateStatus() {
  const el = document.getElementById("status");

  if (game.in_checkmate()) {
    el.textContent =
      mode === "bot"
        ? (game.turn() === humanColor ? "YOU LOST!" : "YOU WON!")
        : "CHECKMATE!";
  } else if (game.in_draw()) {
    el.textContent = "DRAW GAME";
  } else if (game.in_check()) {
    el.textContent = "CHECK!";
  } else {
    el.textContent = busy ? "BOT THINKING..." : "PLAYING";
  }
}

// ANALYSIS
function updateAnalysis() {
  const score = evaluate(game);
  const normalized = Math.max(-1000, Math.min(1000, score));

  document.getElementById("eval-bar").style.width =
    (50 + normalized / 40) + "%";

  document.getElementById("analysis").textContent =
    "Evaluation: " + (score > 0 ? "+" : "") +
    (score / 100).toFixed(1) + " pawns";
}

// MODE
function setMode(newMode, btn) {
  mode = newMode;

  document.querySelectorAll(".mode")
    .forEach(b => b.classList.remove("active"));

  btn.classList.add("active");

  if (mode === "puzzle") {
    loadPuzzle();
  } else {
    newGame();
  }
}

// NEW GAME
function newGame() {
  game.reset();

  selected = null;
  legalTargets = [];
  lastMove = null;
  busy = false;

  humanColor = document.getElementById("color").value;
  flipped = humanColor === "b";

  document.getElementById("player-color").textContent =
    humanColor === "w" ? "White" : "Black";

  document.getElementById("puzzle-text").textContent =
    "Find the best move!";

  renderBoard();

  if (mode === "bot" && humanColor === "b") {
    busy = true;
    setTimeout(botMove, 400);
  }
}

// UNDO
function undoMove() {
  if (busy || mode === "puzzle") return;

  game.undo();

  if (mode === "bot" && game.history().length > 0) {
    game.undo();
  }

  selected = null;
  legalTargets = [];
  lastMove = null;

  renderBoard();
}

// FLIP
function flipBoard() {
  flipped = !flipped;
  renderBoard();
}

// PUZZLE
function loadPuzzle() {
  mode = "puzzle";

  const success = game.load(
    "4k3/8/8/8/8/8/3Q4/4K3 w - - 0 1"
  );

  if (!success) {
    alert("Puzzle could not load");
    return;
  }

  selected = null;
  legalTargets = [];
  lastMove = null;
  busy = false;
  humanColor = "w";
  flipped = false;

  document.getElementById("puzzle-text").textContent =
    "🧩 Find a move that checks the black king!";

  renderBoard();
}

// START
renderBoard();
