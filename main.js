"use strict";

/**
 * Casse-briques (Breakout) en Canvas
 * - Souris ou flèches gauche/droite
 * - Pause: Espace
 * - 3 vies, niveaux (augmente la difficulté)
 */

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const ui = {
  score: document.getElementById("score"),
  lives: document.getElementById("lives"),
  level: document.getElementById("level"),
  btnStart: document.getElementById("btnStart"),
  btnPause: document.getElementById("btnPause"),
  btnRestart: document.getElementById("btnRestart"),
  overlay: document.getElementById("overlay"),
  overlayTitle: document.getElementById("overlayTitle"),
  overlayText: document.getElementById("overlayText"),
  btnOverlayStart: document.getElementById("btnOverlayStart"),
};

const GAME = {
  running: false,
  paused: false,
  score: 0,
  lives: 3,
  level: 1,
  lastTime: 0,
};

const WORLD = {
  w: canvas.width,
  h: canvas.height,
  wallPadding: 16,
  topHUD: 0,
};

const paddle = {
  w: 140,
  h: 14,
  x: (WORLD.w - 140) / 2,
  y: WORLD.h - 34,
  speed: 760, // px/s (clavier)
  vx: 0,
};

const ball = {
  r: 8,
  x: WORLD.w / 2,
  y: paddle.y - 20,
  vx: 220,
  vy: -260,
  stuckToPaddle: true,
};

const bricks = {
  rows: 6,
  cols: 12,
  gap: 8,
  top: 70,
  left: 30,
  w: 0,
  h: 22,
  list: [],
};

const input = {
  left: false,
  right: false,
  mouseX: null,
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function resetBall(stick = true) {
  ball.stuckToPaddle = stick;
  ball.x = paddle.x + paddle.w / 2;
  ball.y = paddle.y - ball.r - 2;

  // vitesse dépend du niveau
  const base = 260 + (GAME.level - 1) * 30;
  const angle = (Math.random() * 0.9 + 0.1) * Math.PI; // 0.1π..1.0π
  ball.vx = Math.cos(angle) * base;
  ball.vy = -Math.abs(Math.sin(angle) * base);
}

function resetPaddle() {
  paddle.w = clamp(140 - (GAME.level - 1) * 8, 96, 140);
  paddle.x = (WORLD.w - paddle.w) / 2;
  paddle.vx = 0;
}

function buildBricks() {
  bricks.list = [];

  // largeur calculée selon cols + gaps
  const availableW = WORLD.w - bricks.left * 2;
  const totalGaps = (bricks.cols - 1) * bricks.gap;
  bricks.w = Math.floor((availableW - totalGaps) / bricks.cols);

  for (let r = 0; r < bricks.rows; r++) {
    for (let c = 0; c < bricks.cols; c++) {
      const x = bricks.left + c * (bricks.w + bricks.gap);
      const y = bricks.top + r * (bricks.h + bricks.gap);

      const hp = 1 + Math.floor((GAME.level - 1) / 2); // plus de HP avec les niveaux
      bricks.list.push({
        x,
        y,
        w: bricks.w,
        h: bricks.h,
        alive: true,
        hp,
        maxHp: hp,
      });
    }
  }
}

function remainingBricks() {
  return bricks.list.filter(b => b.alive).length;
}

function setOverlay(visible, title = "", text = "", buttonText = "Démarrer") {
  if (!visible) {
    ui.overlay.classList.add("hidden");
    return;
  }
  ui.overlayTitle.textContent = title;
  ui.overlayText.textContent = text;
  ui.btnOverlayStart.textContent = buttonText;
  ui.overlay.classList.remove("hidden");
}

function updateHUD() {
  ui.score.textContent = String(GAME.score);
  ui.lives.textContent = String(GAME.lives);
  ui.level.textContent = String(GAME.level);
}

function startGame() {
  if (GAME.running) return;
  GAME.running = true;
  GAME.paused = false;
  ui.btnPause.disabled = false;
  ui.btnPause.textContent = "Pause";
  setOverlay(false);
  requestAnimationFrame(loop);
}

function togglePause() {
  if (!GAME.running) return;
  GAME.paused = !GAME.paused;
  ui.btnPause.textContent = GAME.paused ? "Reprendre" : "Pause";

  if (GAME.paused) {
    setOverlay(true, "Pause", "Appuie sur Espace ou clique sur Reprendre.", "Reprendre");
  } else {
    setOverlay(false);
    // reprendre la boucle sans saut de temps
    GAME.lastTime = performance.now();
    requestAnimationFrame(loop);
  }
}

function restartGame() {
  GAME.running = false;
  GAME.paused = false;
  GAME.score = 0;
  GAME.lives = 3;
  GAME.level = 1;
  GAME.lastTime = 0;

  resetPaddle();
  buildBricks();
  resetBall(true);
  updateHUD();

  ui.btnPause.disabled = true;
  ui.btnPause.textContent = "Pause";

  setOverlay(true, "Casse-briques", "Clique sur “Démarrer” pour lancer la partie.", "Démarrer");
}

function nextLevel() {
  GAME.level += 1;
  resetPaddle();
  buildBricks();
  resetBall(true);
  updateHUD();

  setOverlay(true, `Niveau ${GAME.level}`, "Nouveau niveau ! Clique sur Démarrer pour continuer.", "Continuer");
  GAME.running = false;
  ui.btnPause.disabled = true;
  ui.btnPause.textContent = "Pause";
}

function gameOver() {
  GAME.running = false;
  ui.btnPause.disabled = true;

  setOverlay(
    true,
    "Partie terminée",
    `Score final : ${GAME.score}. Clique sur Recommencer pour rejouer.`,
    "OK"
  );
}

function win() {
  GAME.running = false;
  ui.btnPause.disabled = true;

  setOverlay(
    true,
    "Bravo !",
    `Tu as terminé le niveau ${GAME.level}. Score : ${GAME.score}.`,
    "Continuer"
  );
}

function rectCircleCollide(rx, ry, rw, rh, cx, cy, cr) {
  const closestX = clamp(cx, rx, rx + rw);
  const closestY = clamp(cy, ry, ry + rh);
  const dx = cx - closestX;
  const dy = cy - closestY;
  return (dx * dx + dy * dy) <= cr * cr;
}

function reflectBallOnPaddle() {
  // rebond basé sur la position d'impact
  const hitPos = (ball.x - paddle.x) / paddle.w; // 0..1
  const centered = (hitPos - 0.5) * 2; // -1..1

  const speed = Math.hypot(ball.vx, ball.vy);
  const maxAngle = (75 * Math.PI) / 180; // 75°
  const angle = centered * maxAngle;

  ball.vx = Math.sin(angle) * speed;
  ball.vy = -Math.cos(angle) * speed;

  // petit boost
  const boost = 1.02;
  ball.vx *= boost;
  ball.vy *= boost;
}

function update(dt) {
  // Paddle au clavier
  paddle.vx = 0;
  if (input.left) paddle.vx -= paddle.speed;
  if (input.right) paddle.vx += paddle.speed;

  // Souris: on suit la souris si dispo
  if (input.mouseX !== null) {
    const target = input.mouseX - paddle.w / 2;
    paddle.x = clamp(target, WORLD.wallPadding, WORLD.w - WORLD.wallPadding - paddle.w);
  } else {
    paddle.x += paddle.vx * dt;
    paddle.x = clamp(paddle.x, WORLD.wallPadding, WORLD.w - WORLD.wallPadding - paddle.w);
  }

  // Balle collée à la raquette avant lancement
  if (ball.stuckToPaddle) {
    ball.x = paddle.x + paddle.w / 2;
    ball.y = paddle.y - ball.r - 2;
    return;
  }

  // Mouvement balle
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Murs
  const left = WORLD.wallPadding + ball.r;
  const right = WORLD.w - WORLD.wallPadding - ball.r;
  const top = WORLD.wallPadding + ball.r;

  if (ball.x < left) {
    ball.x = left;
    ball.vx *= -1;
  } else if (ball.x > right) {
    ball.x = right;
    ball.vx *= -1;
  }

  if (ball.y < top) {
    ball.y = top;
    ball.vy *= -1;
  }

  // Perte de balle (bas)
  if (ball.y > WORLD.h + 60) {
    GAME.lives -= 1;
    updateHUD();

    if (GAME.lives <= 0) {
      gameOver();
      return;
    }

    resetBall(true);
    setOverlay(true, "Perdu une vie", "Clique sur Continuer pour relancer.", "Continuer");
    GAME.running = false;
    ui.btnPause.disabled = true;
    return;
  }

  // Collision paddle
  if (rectCircleCollide(paddle.x, paddle.y, paddle.w, paddle.h, ball.x, ball.y, ball.r) && ball.vy > 0) {
    ball.y = paddle.y - ball.r - 1;
    reflectBallOnPaddle();
  }

  // Collisions briques
  for (const b of bricks.list) {
    if (!b.alive) continue;
    if (!rectCircleCollide(b.x, b.y, b.w, b.h, ball.x, ball.y, ball.r)) continue;

    // Détermine côté de collision approximativement
    const prevX = ball.x - ball.vx * dt;
    const prevY = ball.y - ball.vy * dt;

    const collidedFromLeft = prevX <= b.x - ball.r;
    const collidedFromRight = prevX >= b.x + b.w + ball.r;
    const collidedFromTop = prevY <= b.y - ball.r;
    const collidedFromBottom = prevY >= b.y + b.h + ball.r;

    if (collidedFromLeft || collidedFromRight) ball.vx *= -1;
    else if (collidedFromTop || collidedFromBottom) ball.vy *= -1;
    else ball.vy *= -1;

    // dégâts brique
    b.hp -= 1;
    GAME.score += 10;
    if (b.hp <= 0) {
      b.alive = false;
      GAME.score += 15;
    }
    updateHUD();

    // une seule collision par frame (évite double rebond)
    break;
  }

  // Niveau terminé ?
  if (remainingBricks() === 0) {
    // si tu veux enchaîner automatiquement :
    win();
  }
}

function drawBackground() {
  ctx.clearRect(0, 0, WORLD.w, WORLD.h);

  // cadre
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(255,255,255,0.10)";
  ctx.strokeRect(WORLD.wallPadding, WORLD.wallPadding, WORLD.w - 2 * WORLD.wallPadding, WORLD.h - 2 * WORLD.wallPadding);

  // texte discret
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  ctx.font = "600 44px system-ui, Segoe UI, Arial";
  ctx.fillText("CASSE-BRIQUES", 28, 60);
}

function drawPaddle() {
  ctx.fillStyle = "rgba(108,123,255,0.95)";
  roundRect(ctx, paddle.x, paddle.y, paddle.w, paddle.h, 8);
  ctx.fill();
}

function drawBall() {
  ctx.beginPath();
  ctx.fillStyle = "rgba(79,227,166,0.95)";
  ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
  ctx.fill();
}

function drawBricks() {
  for (const b of bricks.list) {
    if (!b.alive) continue;

    const ratio = b.hp / b.maxHp; // 1..0
    // couleur selon HP (simple, sans palette)
    ctx.fillStyle = `rgba(255, 255, 255, ${0.18 + 0.55 * ratio})`;
    roundRect(ctx, b.x, b.y, b.w, b.h, 6);
    ctx.fill();

    ctx.strokeStyle = "rgba(255,255,255,0.10)";
    ctx.stroke();
  }
}

function drawHelpIfStuck() {
  if (!ball.stuckToPaddle) return;
  ctx.fillStyle = "rgba(255,255,255,0.70)";
  ctx.font = "500 16px system-ui, Segoe UI, Arial";
  ctx.fillText("Clique ou appuie sur Entrée pour lancer la balle.", WORLD.wallPadding + 14, WORLD.h - 18);
}

function roundRect(ctx2, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx2.beginPath();
  ctx2.moveTo(x + rr, y);
  ctx2.arcTo(x + w, y, x + w, y + h, rr);
  ctx2.arcTo(x + w, y + h, x, y + h, rr);
  ctx2.arcTo(x, y + h, x, y, rr);
  ctx2.arcTo(x, y, x + w, y, rr);
  ctx2.closePath();
}

function render() {
  drawBackground();
  drawBricks();
  drawPaddle();
  drawBall();
  drawHelpIfStuck();
}

function loop(t) {
  if (!GAME.running || GAME.paused) return;

  if (!GAME.lastTime) GAME.lastTime = t;
  const dt = Math.min(0.02, (t - GAME.lastTime) / 1000); // clamp dt
  GAME.lastTime = t;

  update(dt);
  render();

  if (GAME.running && !GAME.paused) requestAnimationFrame(loop);
}

/* -------------------- INPUT -------------------- */

window.addEventListener("mousemove", (e) => {
  const rect = canvas.getBoundingClientRect();
  const scaleX = WORLD.w / rect.width;
  input.mouseX = (e.clientX - rect.left) * scaleX;
});

window.addEventListener("mouseleave", () => {
  // si la souris sort, on repasse au clavier
  input.mouseX = null;
});

window.addEventListener("keydown", (e) => {
  if (e.code === "ArrowLeft") input.left = true;
  if (e.code === "ArrowRight") input.right = true;

  if (e.code === "Space") {
    e.preventDefault();
    togglePause();
  }

  if (e.code === "Enter") {
    // lancer la balle si collée
    if (ball.stuckToPaddle && GAME.running && !GAME.paused) ball.stuckToPaddle = false;
    // si overlay visible, c'est souvent "continuer"
    if (!ui.overlay.classList.contains("hidden")) ui.btnOverlayStart.click();
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code === "ArrowLeft") input.left = false;
  if (e.code === "ArrowRight") input.right = false;
});

canvas.addEventListener("click", () => {
  if (ball.stuckToPaddle && GAME.running && !GAME.paused) ball.stuckToPaddle = false;
});

/* -------------------- UI -------------------- */

ui.btnStart.addEventListener("click", () => {
  // si on est sur overlay "niveau" ou "vie perdue", ça lance aussi
  if (!GAME.running) {
    GAME.running = true;
    GAME.paused = false;
    ui.btnPause.disabled = false;
    ui.btnPause.textContent = "Pause";
    setOverlay(false);

    // si balle collée, on attend un clic/entrée
    GAME.lastTime = performance.now();
    requestAnimationFrame(loop);
  }
});

ui.btnPause.addEventListener("click", () => togglePause());

ui.btnRestart.addEventListener("click", () => restartGame());

ui.btnOverlayStart.addEventListener("click", () => {
  // cas: pause
  if (GAME.paused) {
    togglePause();
    return;
  }

  // cas: fin de niveau
  if (remainingBricks() === 0 && GAME.lives > 0) {
    nextLevel();
    return;
  }

  // cas: game over => restart
  if (GAME.lives <= 0) {
    restartGame();
    return;
  }

  // cas: continuer après vie perdue / écran d'accueil / niveau
  GAME.running = true;
  GAME.paused = false;
  ui.btnPause.disabled = false;
  ui.btnPause.textContent = "Pause";
  setOverlay(false);
  GAME.lastTime = performance.now();
  requestAnimationFrame(loop);
});

/* -------------------- INIT -------------------- */

restartGame();
buildBricks();
resetBall(true);
updateHUD();
render();