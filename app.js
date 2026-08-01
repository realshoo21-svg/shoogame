const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const miniMapCanvas = document.getElementById('miniMap');
const miniCtx = miniMapCanvas.getContext('2d');

const ui = {
  missionTitle: document.getElementById('missionTitle'),
  missionDesc: document.getElementById('missionDesc'),
  missionProgress: document.getElementById('missionProgress'),
  healthValue: document.getElementById('healthValue'),
  healthFill: document.getElementById('healthFill'),
  nitroValue: document.getElementById('nitroValue'),
  nitroFill: document.getElementById('nitroFill'),
  speedValue: document.getElementById('speedValue'),
  scoreValue: document.getElementById('scoreValue')
};

const state = {
  width: 2400,
  height: 1800,
  cameraX: 0,
  cameraY: 0,
  time: 0,
  running: true,
  paused: false,
  missionIndex: 0,
  score: 0,
  vehicleModel: null,
  audioManifest: null,
  car: {
    x: 700,
    y: 700,
    angle: -0.6,
    speed: 0,
    maxSpeed: 8.3,
    accel: 0.10,
    turn: 0.05,
    health: 100,
    nitro: 100,
    boost: false,
    width: 48,
    height: 24
  },
  bullets: [],
  enemies: [],
  police: [],
  particles: [],
  checkpoints: [],
  keys: {},
  mouse: { x: 0, y: 0, down: false },
  shootCooldown: 0,
  audio: null,
  missionQueue: [
    {
      title: 'Harbor Sprint',
      desc: 'Reach the skyline checkpoint and avoid the police convoy.',
      type: 'race',
      progress: 0,
      target: 1
    },
    {
      title: 'Beach Sniper Sweep',
      desc: 'Eliminate three hostile targets along the coast road.',
      type: 'sniper',
      progress: 0,
      target: 3
    },
    {
      title: 'Mountain Pursuit',
      desc: 'Outrun the police and destroy the convoy escort.',
      type: 'chase',
      progress: 0,
      target: 4
    }
  ]
};

const keys = state.keys;

function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
function dist(x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1); }
function randomRange(min, max) { return Math.random() * (max - min) + min; }

function setupWorld() {
  state.checkpoints = [
    { x: 1800, y: 280, radius: 70 },
    { x: 420, y: 1480, radius: 70 },
    { x: 1640, y: 1320, radius: 70 }
  ];

  state.enemies = [
    { x: 1020, y: 320, alive: true, health: 40, radius: 20 },
    { x: 1380, y: 760, alive: true, health: 40, radius: 20 },
    { x: 720, y: 1320, alive: true, health: 40, radius: 20 }
  ];

  state.police = [
    { x: 860, y: 260, alive: true, health: 50, radius: 24, angle: 0, speed: 3.2 },
    { x: 930, y: 320, alive: true, health: 50, radius: 24, angle: 0, speed: 3.2 },
    { x: 1000, y: 380, alive: true, health: 50, radius: 24, angle: 0, speed: 3.2 }
  ];
}

async function loadAssets() {
  const [vehicles, characters, audio] = await Promise.all([
    fetch('./assets/models/vehicles.json').then((r) => r.json()),
    fetch('./assets/models/characters.json').then((r) => r.json()),
    fetch('./assets/audio/manifest.json').then((r) => r.json())
  ]);
  state.vehicleModel = vehicles.vehicles[0];
  state.characterModel = characters.hero;
  state.audioManifest = audio;
  document.querySelector('.brand-block img').src = state.vehicleModel.image;
}

function initAudio() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  state.audio = new AudioCtx();
}

function playTone(frequency, duration, type = 'square', volume = 0.04) {
  if (!state.audio) return;
  const osc = state.audio.createOscillator();
  const gain = state.audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, state.audio.currentTime);
  gain.gain.setValueAtTime(volume, state.audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, state.audio.currentTime + duration);
  osc.connect(gain);
  gain.connect(state.audio.destination);
  osc.start();
  osc.stop(state.audio.currentTime + duration);
}

function playSfx(name) {
  const cfg = state.audioManifest?.sfx?.find((entry) => entry.id === name);
  if (!cfg) return;
  const note = cfg.notes[0];
  const frequency = 440 * Math.pow(2, (note - 69) / 12);
  playTone(frequency, cfg.duration || 0.12, cfg.type || 'triangle', 0.04);
}

function updateUI() {
  const mission = state.missionQueue[state.missionIndex];
  ui.missionTitle.textContent = mission.title;
  ui.missionDesc.textContent = mission.desc;
  ui.missionProgress.style.width = `${mission.progress}%`;
  ui.healthValue.textContent = `${Math.round(state.car.health)}%`;
  ui.healthFill.style.width = `${state.car.health}%`;
  ui.nitroValue.textContent = `${Math.round(state.car.nitro)}%`;
  ui.nitroFill.style.width = `${state.car.nitro}%`;
  ui.speedValue.textContent = `${Math.round(Math.abs(state.car.speed * 24))} km/h`;
  ui.scoreValue.textContent = `${state.score}`;
}

function resetMission() {
  const mission = state.missionQueue[state.missionIndex];
  mission.progress = 0;
  state.enemies = [
    { x: 1020, y: 320, alive: true, health: 40, radius: 20 },
    { x: 1380, y: 760, alive: true, health: 40, radius: 20 },
    { x: 720, y: 1320, alive: true, health: 40, radius: 20 }
  ];
  state.police = [
    { x: 860, y: 260, alive: true, health: 50, radius: 24, angle: 0, speed: 3.2 },
    { x: 930, y: 320, alive: true, health: 50, radius: 24, angle: 0, speed: 3.2 },
    { x: 1000, y: 380, alive: true, health: 50, radius: 24, angle: 0, speed: 3.2 }
  ];
  state.car.x = 700;
  state.car.y = 700;
  state.car.speed = 0;
  state.car.health = 100;
  state.car.nitro = 100;
}

function completeMission() {
  state.score += 250;
  state.missionIndex = (state.missionIndex + 1) % state.missionQueue.length;
  resetMission();
  playSfx('complete');
}

function handleInput(dt) {
  const accel = keys['Shift'] ? state.car.accel * 1.5 : state.car.accel;
  if (keys['ArrowUp'] || keys['w'] || keys['W']) {
    state.car.speed = Math.min(state.car.maxSpeed, state.car.speed + accel * dt * 60);
    if (keys['Shift'] && state.car.nitro > 0) {
      state.car.nitro = Math.max(0, state.car.nitro - 0.6 * dt * 60);
      state.car.speed += 0.9;
      playSfx('boost');
    }
  } else if (state.car.speed > 0) {
    state.car.speed = Math.max(0, state.car.speed - accel * dt * 60 * 0.6);
  }

  if (keys['ArrowDown'] || keys['s'] || keys['S']) {
    state.car.speed = Math.max(-2.5, state.car.speed - accel * dt * 60 * 0.8);
  }

  if (keys['ArrowLeft'] || keys['a'] || keys['A']) {
    state.car.angle -= state.car.turn * dt * 60;
  }
  if (keys['ArrowRight'] || keys['d'] || keys['D']) {
    state.car.angle += state.car.turn * dt * 60;
  }

  state.car.x += Math.sin(state.car.angle) * state.car.speed * dt * 60;
  state.car.y -= Math.cos(state.car.angle) * state.car.speed * dt * 60;

  state.car.x = clamp(state.car.x, 70, state.width - 70);
  state.car.y = clamp(state.car.y, 70, state.height - 70);

  state.cameraX = state.car.x - canvas.width / 2.4;
  state.cameraY = state.car.y - canvas.height / 2.2;
  state.cameraX = clamp(state.cameraX, 0, state.width - canvas.width);
  state.cameraY = clamp(state.cameraY, 0, state.height - canvas.height);
}

function shoot() {
  if (state.shootCooldown > 0 || state.car.health <= 0) return;
  const targetX = state.mouse.x + state.cameraX;
  const targetY = state.mouse.y + state.cameraY;
  const dx = targetX - state.car.x;
  const dy = targetY - state.car.y;
  const distance = Math.hypot(dx, dy) || 1;
  state.bullets.push({
    x: state.car.x + Math.sin(state.car.angle) * 24,
    y: state.car.y - Math.cos(state.car.angle) * 24,
    vx: (dx / distance) * 20,
    vy: (dy / distance) * 20,
    life: 1.1
  });
  state.shootCooldown = 0.18;
  playSfx('shot');
}

function updateBullets(dt) {
  state.bullets.forEach((bullet) => {
    bullet.x += bullet.vx * dt * 60;
    bullet.y += bullet.vy * dt * 60;
    bullet.life -= dt;
  });
  state.bullets = state.bullets.filter((bullet) => bullet.life > 0);
}

function updateEnemies(dt) {
  const mission = state.missionQueue[state.missionIndex];
  state.enemies.forEach((enemy) => {
    if (!enemy.alive) return;
    enemy.x += Math.sin(state.time * 0.01 + enemy.x * 0.004) * 0.3 * dt * 60;
    enemy.y += Math.cos(state.time * 0.008 + enemy.y * 0.003) * 0.3 * dt * 60;
  });

  state.police.forEach((cop) => {
    if (!cop.alive) return;
    const dx = state.car.x - cop.x;
    const dy = state.car.y - cop.y;
    const distValue = Math.hypot(dx, dy) || 1;
    cop.x += (dx / distValue) * cop.speed * dt * 60;
    cop.y += (dy / distValue) * cop.speed * dt * 60;
    cop.angle = Math.atan2(dx, -dy);
  });

  state.bullets.forEach((bullet) => {
    state.enemies.forEach((enemy) => {
      if (!enemy.alive) return;
      if (dist(bullet.x, bullet.y, enemy.x, enemy.y) < enemy.radius + 6) {
        enemy.health -= 20;
        enemy.alive = enemy.health <= 0;
        bullet.life = 0;
        if (!enemy.alive) {
          state.score += 150;
          mission.progress = Math.min(mission.target, mission.progress + 1);
          spawnBurst(enemy.x, enemy.y, '#ff8b5b');
          if (mission.progress >= mission.target) {
            completeMission();
          }
        }
      }
    });
    state.police.forEach((cop) => {
      if (!cop.alive) return;
      if (dist(bullet.x, bullet.y, cop.x, cop.y) < cop.radius + 6) {
        cop.health -= 20;
        cop.alive = cop.health <= 0;
        bullet.life = 0;
        if (!cop.alive) {
          state.score += 100;
          spawnBurst(cop.x, cop.y, '#74f5ff');
        }
      }
    });
  });
}

function updateParticles(dt) {
  state.particles.forEach((particle) => {
    particle.x += particle.vx * dt * 60;
    particle.y += particle.vy * dt * 60;
    particle.life -= dt;
    particle.vy += 0.02;
  });
  state.particles = state.particles.filter((particle) => particle.life > 0);
}

function spawnBurst(x, y, color) {
  for (let i = 0; i < 16; i += 1) {
    state.particles.push({
      x,
      y,
      vx: randomRange(-4, 4),
      vy: randomRange(-4, 4),
      life: randomRange(0.5, 1.2),
      color
    });
  }
}

function updateCarDamage() {
  const mission = state.missionQueue[state.missionIndex];
  state.police.forEach((cop) => {
    if (cop.alive && dist(state.car.x, state.car.y, cop.x, cop.y) < 48) {
      state.car.health -= 0.5;
      spawnBurst(state.car.x, state.car.y, '#ff4466');
      playSfx('impact');
    }
  });

  if (mission.type === 'race') {
    const checkpoint = state.checkpoints[0];
    if (dist(state.car.x, state.car.y, checkpoint.x, checkpoint.y) < checkpoint.radius) {
      mission.progress = 100;
      completeMission();
    }
  }
}

function update(dt) {
  if (state.paused || state.car.health <= 0) return;
  state.time += dt;
  state.shootCooldown = Math.max(0, state.shootCooldown - dt);

  handleInput(dt);
  updateBullets(dt);
  updateEnemies(dt);
  updateParticles(dt);
  updateCarDamage(dt);
  state.car.health = clamp(state.car.health, 0, 100);
  state.car.nitro = clamp(state.car.nitro, 0, 100);
  updateUI();
}

function drawBackground() {
  const hour = (state.time / 13) % 24;
  const isNight = hour > 20 || hour < 5;
  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  if (isNight) {
    sky.addColorStop(0, '#04111e');
    sky.addColorStop(0.6, '#0b2745');
    sky.addColorStop(1, '#152d4e');
  } else {
    sky.addColorStop(0, '#74d7ff');
    sky.addColorStop(0.55, '#1184ff');
    sky.addColorStop(1, '#0d2444');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(-state.cameraX * 0.2, -state.cameraY * 0.2);
  if (isNight) {
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(1600, 260, 120, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#ffd97b';
    ctx.beginPath();
    ctx.arc(1500, 260, 140, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.save();
  ctx.translate(-state.cameraX, -state.cameraY);
  for (let i = 0; i < 18; i += 1) {
    const x = (i * 140) % state.width;
    const y = 1400 + Math.sin(i + state.time * 0.01) * 26;
    ctx.fillStyle = '#1a6e4a';
    ctx.fillRect(x, y, 90, 140);
  }

  ctx.fillStyle = '#2f4d4c';
  ctx.fillRect(0, 1200, state.width, 700);
  ctx.fillStyle = '#5ad0ff';
  ctx.beginPath();
  ctx.moveTo(0, 1200);
  ctx.lineTo(360, 1000);
  ctx.lineTo(660, 1180);
  ctx.lineTo(960, 960);
  ctx.lineTo(1320, 1180);
  ctx.lineTo(1740, 900);
  ctx.lineTo(2400, 1180);
  ctx.lineTo(2400, 1800);
  ctx.lineTo(0, 1800);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRoads() {
  ctx.save();
  ctx.translate(-state.cameraX, -state.cameraY);
  ctx.fillStyle = '#222';
  ctx.fillRect(300, 100, 1800, 300);
  ctx.fillRect(300, 1200, 1800, 360);
  ctx.fillRect(250, 100, 180, 1400);
  ctx.fillRect(2000, 100, 180, 1400);
  ctx.fillRect(500, 420, 1400, 120);
  ctx.fillRect(500, 1020, 1400, 120);
  ctx.fillStyle = '#f6f6f6';
  ctx.fillRect(300, 100, 1800, 40);
  ctx.fillRect(300, 360, 1800, 40);
  ctx.fillRect(300, 1200, 1800, 40);
  ctx.fillRect(300, 1520, 1800, 40);
  ctx.fillRect(250, 100, 40, 1400);
  ctx.fillRect(2400, 100, 40, 1400);
  ctx.fillRect(500, 420, 1400, 40);
  ctx.fillRect(500, 500, 1400, 40);
  ctx.fillRect(500, 1020, 1400, 40);
  ctx.fillRect(500, 1100, 1400, 40);
  ctx.fillStyle = '#ffaf1a';
  ctx.fillRect(1120, 100, 160, 300);
  ctx.fillRect(1120, 1200, 160, 360);

  ctx.fillStyle = '#4b2c26';
  ctx.fillRect(1300, 900, 260, 180);
  ctx.fillRect(1460, 280, 220, 140);
  ctx.fillRect(980, 1320, 220, 140);
  ctx.restore();
}

function drawBuildings() {
  ctx.save();
  ctx.translate(-state.cameraX, -state.cameraY);
  const buildingColors = ['#0d2d48', '#132641', '#15324f', '#274c6f'];
  for (let i = 0; i < 28; i += 1) {
    const x = (i * 140) % 2200 + 180;
    const y = 120 + ((i * 73) % 5) * 100;
    const w = 70 + (i % 4) * 14;
    const h = 110 + (i % 3) * 70;
    ctx.fillStyle = buildingColors[i % buildingColors.length];
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x + 10, y + 10, w - 20, 20);
  }
  ctx.restore();
}

function drawCheckpoints() {
  ctx.save();
  ctx.translate(-state.cameraX, -state.cameraY);
  state.checkpoints.forEach((checkpoint) => {
    ctx.beginPath();
    ctx.arc(checkpoint.x, checkpoint.y, checkpoint.radius, 0, Math.PI * 2);
    ctx.strokeStyle = '#74f5ff';
    ctx.lineWidth = 4;
    ctx.stroke();
  });
  ctx.restore();
}

function drawEnemies() {
  ctx.save();
  ctx.translate(-state.cameraX, -state.cameraY);
  state.enemies.forEach((enemy) => {
    if (!enemy.alive) return;
    ctx.fillStyle = '#f15f5f';
    ctx.beginPath();
    ctx.arc(enemy.x, enemy.y, enemy.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  state.police.forEach((cop) => {
    if (!cop.alive) return;
    ctx.save();
    ctx.translate(cop.x, cop.y);
    ctx.rotate(cop.angle || 0);
    ctx.fillStyle = '#1b8cff';
    ctx.fillRect(-24, -12, 48, 24);
    ctx.fillStyle = '#fff';
    ctx.fillRect(-16, -4, 32, 8);
    ctx.restore();
  });
  ctx.restore();
}

function drawCar() {
  ctx.save();
  ctx.translate(state.car.x - state.cameraX, state.car.y - state.cameraY);
  ctx.rotate(state.car.angle);
  ctx.fillStyle = '#00d0ff';
  ctx.fillRect(-24, -12, 48, 24);
  ctx.fillRect(-10, -18, 20, 12);
  ctx.fillStyle = '#fff';
  ctx.fillRect(-18, -6, 10, 3);
  ctx.fillRect(8, -6, 10, 3);
  ctx.strokeStyle = '#0e2340';
  ctx.strokeRect(-24, -12, 48, 24);
  ctx.restore();
}

function drawBullets() {
  ctx.save();
  ctx.translate(-state.cameraX, -state.cameraY);
  state.bullets.forEach((bullet) => {
    ctx.fillStyle = '#ffe46f';
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, 4, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function drawParticles() {
  ctx.save();
  ctx.translate(-state.cameraX, -state.cameraY);
  state.particles.forEach((particle) => {
    ctx.fillStyle = particle.color;
    ctx.globalAlpha = Math.max(0, particle.life);
    ctx.fillRect(particle.x, particle.y, 3, 3);
  });
  ctx.restore();
}

function drawCrosshair() {
  const screenX = state.mouse.x;
  const screenY = state.mouse.y;
  ctx.save();
  ctx.translate(screenX, screenY);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-18, 0);
  ctx.lineTo(-6, 0);
  ctx.moveTo(6, 0);
  ctx.lineTo(18, 0);
  ctx.moveTo(0, -18);
  ctx.lineTo(0, -6);
  ctx.moveTo(0, 6);
  ctx.lineTo(0, 18);
  ctx.stroke();
  ctx.restore();
}

function drawMiniMap() {
  miniCtx.clearRect(0, 0, 160, 160);
  miniCtx.fillStyle = '#07131f';
  miniCtx.fillRect(0, 0, 160, 160);
  miniCtx.strokeStyle = '#2ec6ff';
  miniCtx.strokeRect(8, 8, 144, 144);

  const scaleX = 144 / state.width;
  const scaleY = 144 / state.height;
  miniCtx.fillStyle = '#ffffff';
  miniCtx.fillRect(8 + state.car.x * scaleX - 2, 8 + state.car.y * scaleY - 2, 4, 4);
  miniCtx.fillStyle = '#ff8a1e';
  state.enemies.forEach((enemy) => {
    if (enemy.alive) miniCtx.fillRect(8 + enemy.x * scaleX - 1.5, 8 + enemy.y * scaleY - 1.5, 3, 3);
  });
  miniCtx.fillStyle = '#25d1ff';
  state.police.forEach((cop) => {
    if (cop.alive) miniCtx.fillRect(8 + cop.x * scaleX - 1.5, 8 + cop.y * scaleY - 1.5, 3, 3);
  });
}

function draw() {
  drawBackground();
  drawRoads();
  drawBuildings();
  drawCheckpoints();
  drawEnemies();
  drawBullets();
  drawParticles();
  drawCar();
  drawCrosshair();
  drawMiniMap();
}

function frame(now) {
  const dt = Math.min(0.033, (now - (frame.lastTime || now)) / 1000);
  frame.lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

function resizeCanvas() {
  const ratio = window.devicePixelRatio || 1;
  const width = Math.min(960, canvas.clientWidth || 960);
  const height = Math.round(width * 0.5625);
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js').catch(() => {});
    });
  }
}

function bindEvents() {
  window.addEventListener('keydown', (event) => {
    keys[event.key] = true;
    if (event.key === ' ') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    keys[event.key] = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    state.mouse.x = event.clientX - rect.left;
    state.mouse.y = event.clientY - rect.top;
  });
  canvas.addEventListener('pointerdown', (event) => {
    state.mouse.down = true;
    shoot();
  });
  canvas.addEventListener('pointerup', () => {
    state.mouse.down = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    state.mouse.x = event.clientX - rect.left;
    state.mouse.y = event.clientY - rect.top;
  });
  document.getElementById('startBtn').addEventListener('click', () => {
    state.paused = false;
    resetMission();
    playSfx('start');
  });
  document.getElementById('pauseBtn').addEventListener('click', () => {
    state.paused = !state.paused;
  });
}

(function init() {
  resizeCanvas();
  bindEvents();
  registerServiceWorker();
  setupWorld();
  initAudio();
  loadAssets().then(() => {
    updateUI();
    requestAnimationFrame(frame);
  });
})();
