'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#64b5f6', // J - pale blue
  '#ffb74d', // L - orange
  '#90a4ae', // Tuerca - gris metálico
];

const SKINS = ['retro', 'neon', 'pastel', 'pixel-art'];

const SKIN_PALETTES = {
  retro: ['#4dd0e1', '#ffd54f', '#ba68c8', '#81c784', '#e57373', '#64b5f6', '#ffb74d', '#90a4ae'],
  neon: ['#00e5ff', '#fff176', '#e040fb', '#69f0ae', '#ff1744', '#448aff', '#ff9100', '#b0bec5'],
  pastel: ['#a8dadc', '#ffe8a3', '#d8b4e2', '#b5e2b0', '#f4a6a6', '#a9c9f4', '#f7c99e', '#cfd8dc'],
  'pixel-art': ['#4dd0e1', '#ffd54f', '#ba68c8', '#81c784', '#e57373', '#64b5f6', '#ffb74d', '#90a4ae'],
};

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
  [[8,8,8],[8,0,8],[8,8,8]],                  // Tuerca (hueco central)
];

const LINE_SCORES = [0, 100, 300, 500, 800];

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const themeToggle = document.getElementById('theme-toggle');
const recordsListEl = document.getElementById('records-list');
const bestComboEl = document.getElementById('best-combo');
const maxLinesEl = document.getElementById('max-lines');
const resetRecordsBtn = document.getElementById('reset-records-btn');
const nameEntry = document.getElementById('name-entry');
const playerNameInput = document.getElementById('player-name-input');
const saveScoreBtn = document.getElementById('save-score-btn');
const overlayRecords = document.getElementById('overlay-records');
const overlayRecordsListEl = document.getElementById('overlay-records-list');

const pauseOverlay = document.getElementById('pause-overlay');
const menuMain = document.getElementById('menu-main');
const menuControls = document.getElementById('menu-controls');
const startLevelSelect = document.getElementById('start-level');
const btnResume = document.getElementById('btn-resume');
const btnRestartMenu = document.getElementById('btn-restart-menu');
const btnShowControls = document.getElementById('btn-show-controls');
const btnBack = document.getElementById('btn-back');
const skinSelect = document.getElementById('skin-select');

const THEME_KEY = 'tetris-theme';
const START_LEVEL_KEY = 'tetris-start-level';
let startLevel = 1;
const RECORDS_KEY = 'tetris-records';
const BEST_COMBO_KEY = 'tetris-best-combo';
const MAX_LINES_KEY = 'tetris-max-lines';
const MAX_RECORDS = 5;
const SKIN_KEY = 'tetris-skin';

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
let combo, maxCombo;
let gridLineColor = '#22222e';
let pendingRecord = null;
let skin = 'retro';

function loadRecords() {
  try {
    const raw = JSON.parse(localStorage.getItem(RECORDS_KEY));
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function saveRecords(records) {
  localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
}

function loadStat(key) {
  return Number(localStorage.getItem(key)) || 0;
}

function saveStat(key, value) {
  localStorage.setItem(key, String(value));
}

function qualifiesForTop(currentScore, records) {
  if (currentScore <= 0) return false;
  if (records.length < MAX_RECORDS) return true;
  return currentScore > records[records.length - 1].score;
}

function renderRecordsInto(listEl, records, highlightRecord) {
  listEl.innerHTML = '';
  if (!records.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Sin puntuaciones aún';
    listEl.appendChild(li);
    return;
  }
  records.forEach((rec, i) => {
    const li = document.createElement('li');
    if (highlightRecord && rec === highlightRecord) li.classList.add('highlight');
    const rank = document.createElement('span');
    rank.className = 'rec-rank';
    rank.textContent = `${i + 1}.`;
    const name = document.createElement('span');
    name.className = 'rec-name';
    name.textContent = rec.name;
    const scoreSpan = document.createElement('span');
    scoreSpan.className = 'rec-score';
    scoreSpan.textContent = rec.score.toLocaleString();
    li.append(rank, name, scoreSpan);
    listEl.appendChild(li);
  });
}

function renderStats() {
  bestComboEl.textContent = loadStat(BEST_COMBO_KEY);
  maxLinesEl.textContent = loadStat(MAX_LINES_KEY);
}

function renderSidePanelRecords() {
  renderRecordsInto(recordsListEl, loadRecords(), null);
  renderStats();
}

function updateGlobalStats() {
  const bestCombo = Math.max(loadStat(BEST_COMBO_KEY), maxCombo);
  const maxLines = Math.max(loadStat(MAX_LINES_KEY), lines);
  saveStat(BEST_COMBO_KEY, bestCombo);
  saveStat(MAX_LINES_KEY, maxLines);
}

function saveNewRecord(name) {
  const records = loadRecords();
  const record = {
    name: (name || 'Jugador').trim().slice(0, 12) || 'Jugador',
    score,
    lines,
    combo: maxCombo,
  };
  records.push(record);
  records.sort((a, b) => b.score - a.score);
  records.length = Math.min(records.length, MAX_RECORDS);
  saveRecords(records);
  renderSidePanelRecords();
  renderRecordsInto(overlayRecordsListEl, records, record);
  overlayRecords.classList.remove('hidden');
  nameEntry.classList.add('hidden');
  pendingRecord = null;
}

resetRecordsBtn.addEventListener('click', () => {
  if (!confirm('¿Resetear todos los records?')) return;
  saveRecords([]);
  saveStat(BEST_COMBO_KEY, 0);
  saveStat(MAX_LINES_KEY, 0);
  renderSidePanelRecords();
});

saveScoreBtn.addEventListener('click', () => {
  if (!pendingRecord) return;
  saveNewRecord(playerNameInput.value);
});

playerNameInput.addEventListener('keydown', e => {
  if (e.code === 'Enter' && pendingRecord) saveNewRecord(playerNameInput.value);
});

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  gridLineColor = getComputedStyle(document.documentElement).getPropertyValue('--grid-line').trim();
  themeToggle.checked = theme === 'light';
  if (current) draw();
}

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  applyTheme(saved === 'light' ? 'light' : 'dark');
}

themeToggle.addEventListener('change', () => {
  const theme = themeToggle.checked ? 'light' : 'dark';
  localStorage.setItem(THEME_KEY, theme);
  applyTheme(theme);
  themeToggle.blur();
});

function applySkin(newSkin) {
  skin = newSkin;
  document.documentElement.dataset.skin = skin;
  gridLineColor = getComputedStyle(document.documentElement).getPropertyValue('--grid-line').trim();
  skinSelect.value = skin;
  if (current) {
    draw();
    drawNext();
  }
}

function initSkin() {
  const saved = localStorage.getItem(SKIN_KEY);
  applySkin(SKINS.includes(saved) ? saved : 'retro');
}

skinSelect.addEventListener('change', () => {
  localStorage.setItem(SKIN_KEY, skinSelect.value);
  applySkin(skinSelect.value);
  skinSelect.blur();
});

function speedForLevel(lvl) {
  return Math.max(100, 1000 - (lvl - 1) * 90);
}

function initStartLevel() {
  const saved = parseInt(localStorage.getItem(START_LEVEL_KEY), 10);
  startLevel = Number.isInteger(saved) && saved >= 1 && saved <= 15 ? saved : 1;
  startLevelSelect.innerHTML = '';
  for (let i = 1; i <= 15; i++) {
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = i;
    startLevelSelect.appendChild(opt);
  }
  startLevelSelect.value = startLevel;
}

startLevelSelect.addEventListener('change', () => {
  startLevel = parseInt(startLevelSelect.value, 10) || 1;
  localStorage.setItem(START_LEVEL_KEY, startLevel);
});

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.floor(Math.random() * 8) + 1;
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      return;
    }
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = startLevel + Math.floor(lines / 10);
    dropInterval = speedForLevel(level);
    combo++;
    if (combo > maxCombo) maxCombo = combo;
    updateHUD();
  } else {
    combo = 0;
  }
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  merge();
  clearLines();
  spawn();
}

function spawn() {
  current = next;
  next = randomPiece();
  if (collide(current.shape, current.x, current.y)) {
    endGame();
    return;
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function roundRectPath(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

function drawBlockRetro(context, px, py, s, color) {
  context.fillStyle = color;
  context.fillRect(px, py, s, s);
  context.fillStyle = 'rgba(255,255,255,0.12)';
  context.fillRect(px, py, s, 4);
}

function drawBlockNeon(context, px, py, s, color) {
  context.shadowColor = color;
  context.shadowBlur = 12;
  context.fillStyle = color;
  context.fillRect(px, py, s, s);
  context.shadowBlur = 0;
  context.strokeStyle = color;
  context.lineWidth = 1;
  context.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
  context.fillStyle = 'rgba(255,255,255,0.18)';
  context.fillRect(px, py, s, 3);
}

function drawBlockPastel(context, px, py, s, color) {
  const r = 5;
  context.fillStyle = color;
  roundRectPath(context, px, py, s, s, r);
  context.fill();
  context.fillStyle = 'rgba(255,255,255,0.28)';
  roundRectPath(context, px, py, s, Math.max(3, s * 0.35), r);
  context.fill();
}

function drawBlockPixelArt(context, px, py, s, color) {
  context.fillStyle = color;
  context.fillRect(px, py, s, s);
  const cell = Math.max(3, Math.floor(s / 6));
  for (let ry = 0; ry < s; ry += cell) {
    for (let rx = 0; rx < s; rx += cell) {
      const dark = ((rx / cell + ry / cell) % 2) === 0;
      context.fillStyle = dark ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.14)';
      context.fillRect(px + rx, py + ry, cell, cell);
    }
  }
  context.strokeStyle = 'rgba(0,0,0,0.35)';
  context.lineWidth = 1;
  context.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  const color = SKIN_PALETTES[skin][colorIndex - 1];
  const px = x * size + 1;
  const py = y * size + 1;
  const s = size - 2;
  context.save();
  context.globalAlpha = alpha ?? 1;
  switch (skin) {
    case 'neon':
      drawBlockNeon(context, px, py, s, color);
      break;
    case 'pastel':
      drawBlockPastel(context, px, py, s, color);
      break;
    case 'pixel-art':
      drawBlockPixelArt(context, px, py, s, color);
      break;
    default:
      drawBlockRetro(context, px, py, s, color);
  }
  context.restore();
}

function drawGrid() {
  ctx.strokeStyle = gridLineColor;
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  overlay.classList.remove('hidden');

  updateGlobalStats();
  renderSidePanelRecords();

  const records = loadRecords();
  if (qualifiesForTop(score, records)) {
    pendingRecord = true;
    nameEntry.classList.remove('hidden');
    overlayRecords.classList.add('hidden');
    playerNameInput.value = '';
    playerNameInput.focus();
  } else {
    pendingRecord = null;
    nameEntry.classList.add('hidden');
    renderRecordsInto(overlayRecordsListEl, records, null);
    overlayRecords.classList.remove('hidden');
  }
}

function showMenuMain() {
  menuControls.classList.add('hidden');
  menuMain.classList.remove('hidden');
}

function pauseGame() {
  if (gameOver || paused) return;
  paused = true;
  cancelAnimationFrame(animId);
  showMenuMain();
  pauseOverlay.classList.remove('hidden');
  btnResume.focus();
}

function resumeGame() {
  if (!paused || gameOver) return;
  pauseOverlay.classList.add('hidden');
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  paused = false;
  dropAccum = 0;
  lastTime = performance.now();
  loop(lastTime);
}

function togglePause() {
  if (gameOver) return;
  if (paused) {
    // Si el menú está mostrando los controles, Escape/P vuelve al menú principal
    if (!menuControls.classList.contains('hidden')) {
      showMenuMain();
      return;
    }
    resumeGame();
  } else {
    pauseGame();
  }
}

btnResume.addEventListener('click', resumeGame);
btnRestartMenu.addEventListener('click', init);
btnShowControls.addEventListener('click', () => {
  menuMain.classList.add('hidden');
  menuControls.classList.remove('hidden');
});
btnBack.addEventListener('click', showMenuMain);

function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;
  dropAccum += dt;
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }
  draw();
  if (gameOver || paused) return;
  animId = requestAnimationFrame(loop);
}

function init() {
  board = createBoard();
  score = 0;
  lines = 0;
  combo = 0;
  maxCombo = 0;
  paused = false;
  gameOver = false;
  level = startLevel;
  dropInterval = speedForLevel(level);
  dropAccum = 0;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  nameEntry.classList.add('hidden');
  overlayRecords.classList.add('hidden');
  pendingRecord = null;
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

const GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Space', 'KeyX', 'KeyP'];

document.addEventListener('keydown', e => {
  if (GAME_KEYS.includes(e.code) && document.activeElement !== document.body) {
    document.activeElement.blur();
  }
  if (e.code === 'KeyP' || e.code === 'Escape') { e.preventDefault(); togglePause(); return; }
  if (paused || gameOver) return;
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) current.x--;
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) current.x++;
      break;
    case 'ArrowDown':
      e.preventDefault();
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      e.preventDefault();
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
  }
  updateHUD();
});

restartBtn.addEventListener('click', init);

initTheme();
initStartLevel();
renderSidePanelRecords();
initSkin();
init();
