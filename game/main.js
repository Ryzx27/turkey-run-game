// main.js — Turkey Run: the game loop, states (title / playing / caught /
// escaped), input (keyboard + mouse), spawning, collisions, HUD and screens.

import { Turkey, GROUND_Y, TURKEY_X } from './turkey.js';
import { Farmer } from './farmer.js';
import { STAGES, stageFor, makeObstacle, makeCorn, drawObstacle, drawCorn } from './levels.js';
import { SoundBank } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const W = 960;
const H = 540;
const ESCAPE_DISTANCE = 1500;
const BEST_KEY = 'turkey-run-best';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const turkey = new Turkey();
const farmer = new Farmer();
const sounds = new SoundBank();

let state = 'title'; // 'title' | 'playing' | 'paused' | 'caught' | 'escaped'
let distance = 0;
let score = 0;
let cornCount = 0;
let lives = 3;
let speed = 300;
let scrollX = 0;
let spawnTimer = 1.1;
let obstacles = [];
let corns = [];
let particles = [];
let shake = 0;
let flash = 0;
let stageBanner = '';
let stageBannerTime = 0;
let best = 0;
try { best = Number(window.localStorage.getItem(BEST_KEY) || 0) || 0; } catch (e) { best = 0; }
let message = '';
let messageTime = 0;
let time = 0;
let gobbleTimer = 4;
let frozen = false; // screenshot staging: hold a composed scene still
let buttons = []; // {x,y,w,h,label,action} for mouse clicks on screens

function setStatus(text) {
  statusEl.textContent = text;
}

function resetRun() {
  turkey.reset();
  farmer.reset();
  distance = 0;
  score = 0;
  cornCount = 0;
  lives = 3;
  speed = STAGES[0].speed;
  scrollX = 0;
  spawnTimer = 1.0;
  obstacles = [];
  corns = [];
  particles = [];
  shake = 0;
  flash = 0;
  stageBanner = STAGES[0].name;
  stageBannerTime = 2.4;
  message = '';
  messageTime = 0;
  gobbleTimer = 3;
  // A few starter corns so the first seconds teach collecting.
  corns.push(makeCorn(420, GROUND_Y - 60), makeCorn(480, GROUND_Y - 60), makeCorn(540, GROUND_Y - 60));
}

function startGame() {
  sounds.ensure();
  sounds.click();
  resetRun();
  state = 'playing';
  setStatus('Running! Jump the fences, dodge the knives, and escape to the forest.');
}

function endRun(escaped) {
  state = escaped ? 'escaped' : 'caught';
  const d = Math.floor(distance);
  if (d > best) {
    best = d;
    try { window.localStorage.setItem(BEST_KEY, String(best)); } catch (e) { /* private mode */ }
  }
  if (escaped) sounds.win();
  else sounds.caught();
  setStatus(escaped
    ? `Escaped! You ran ${d} metres and reached the forest. Score ${score}.`
    : `Caught by Farmer Bram after ${d} metres. Score ${score}. Press R to run again.`);
}

function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 320,
      vy: -Math.random() * 260 - 40,
      life: 0.7 + Math.random() * 0.4,
      color,
      size: 3 + Math.random() * 5,
    });
  }
}

function spawnPattern(stage) {
  const roll = Math.random();
  const kind = stage.kinds[Math.floor(Math.random() * stage.kinds.length)];
  const x = W + 60;
  if (kind === 'knife') {
    // A knife drops onto a spot ahead of the turkey: telegraphed, then falls.
    const kx = W + 120 + Math.random() * 120;
    obstacles.push(makeObstacle('knife', kx));
    return;
  }
  obstacles.push(makeObstacle(kind, x));
  if (kind === 'bush' && roll < 0.7) {
    corns.push(makeCorn(x + 90, GROUND_Y - 60));
  } else if (roll < 0.55) {
    // A little arc of corn to jump for.
    const cy = GROUND_Y - 60;
    corns.push(makeCorn(x + 70, cy), makeCorn(x + 110, cy - 26), makeCorn(x + 150, cy));
  } else if (roll < 0.75) {
    corns.push(makeCorn(x + 80, GROUND_Y - 60));
  }
}

function update(dt) {
  time += dt;
  if (frozen) {
    updateParticles(dt);
    return;
  }
  if (state !== 'playing') {
    updateParticles(dt);
    return;
  }
  const stage = stageFor(distance);
  speed = stage.speed + (turkey.dashing ? 220 : 0);
  distance += (speed * dt) / 10; // ~30 m per second at base speed
  score += Math.floor(speed * dt * 0.12);
  scrollX += speed * dt;
  gobbleTimer -= dt;
  if (gobbleTimer <= 0) {
    gobbleTimer = 5 + Math.random() * 4;
    sounds.gobble();
  }
  if (stageBannerTime > 0) stageBannerTime -= dt;
  if (messageTime > 0) messageTime -= dt;
  if (shake > 0) shake = Math.max(0, shake - dt * 30);
  if (flash > 0) flash = Math.max(0, flash - dt * 2);

  // Stage changes get a banner.
  const prevStage = stageFor(Math.max(0, distance - (speed * dt) / 10));
  if (stage !== prevStage && stage.name !== 'The Forest') {
    stageBanner = stage.name;
    stageBannerTime = 2.4;
    message = stage.hint;
    messageTime = 3.5;
    sounds.alarm();
  }

  turkey.update(dt, speed);

  const nearObstacle = obstacles.some((o) => o.x > TURKEY_X - 40 && o.x < TURKEY_X + 260);
  farmer.update(dt, speed, turkey.hiding, nearObstacle);
  if (farmer.caught) {
    endRun(false);
    return;
  }
  if (distance >= ESCAPE_DISTANCE) {
    burst(TURKEY_X, GROUND_Y - 60, '#ffd23e', 40);
    endRun(true);
    return;
  }

  // Spawning
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnPattern(stage);
    const [lo, hi] = stage.spawnEvery;
    spawnTimer = lo + Math.random() * (hi - lo);
  }

  // Move + collide obstacles
  for (const o of obstacles) {
    o.x -= speed * dt;
    if (o.kind === 'knife') {
      if (!o.falling && o.x < W * 0.75 && o.x > TURKEY_X - 30) {
        o.falling = true;
        o.fallY = GROUND_Y - 170;
      }
      if (o.falling) {
        o.fallY += 900 * dt;
        if (o.fallY >= GROUND_Y - 8) {
          o.fallY = GROUND_Y - 8;
          o.stuck = true;
          o.stuckTime = (o.stuckTime ?? 0) + dt;
          // A knife stuck in the dirt is harmless and soon vanishes.
          if (o.stuckTime > 1.0) o.remove = true;
        }
      }
    }
    if (!o.passed && o.x < TURKEY_X) {
      o.passed = true;
      if (!o.shelter && !o.hit) score += 25;
    }
    if (o.hit || o.passed && o.x < -120) continue;
    if (turkey.invulnerable > 0) continue;
    const tb = turkey.bounds();
    let hit = false;
    if (o.kind === 'knife') {
      const ky = o.falling ? o.fallY : GROUND_Y - 170;
      // Only a falling knife hurts; one stuck in the dirt is harmless.
      hit = !o.stuck && Math.abs(o.x - (tb.x + tb.w / 2)) < 26 && ky + 24 > tb.y && ky - 34 < tb.y + tb.h;
    } else if (o.shelter) {
      // Bushes never hurt; hiding inside one is the point.
      hit = false;
    } else {
      hit = tb.x + tb.w > o.x - o.w / 2 && tb.x < o.x + o.w / 2
        && tb.y + tb.h > GROUND_Y - o.h && tb.y < GROUND_Y;
    }
    if (hit) {
      o.hit = true;
      stumble(o);
    }
  }
  obstacles = obstacles.filter((o) => o.x > -160 && !o.remove);

  // Corn
  for (const c of corns) {
    c.x -= speed * dt;
    if (c.taken) continue;
    const tb = turkey.bounds();
    if (Math.abs(c.x - (tb.x + tb.w / 2)) < 34 && Math.abs(c.y - (tb.y + tb.h / 2)) < 44) {
      c.taken = true;
      cornCount += 1;
      score += 50;
      farmer.slipAway(14);
      sounds.corn();
      burst(c.x, c.y, '#ffd23e', 8);
    }
  }
  corns = corns.filter((c) => c.x > -40 && !c.taken);

  // Hiding check: the turkey only stays hidden while overlapping a bush.
  if (turkey.hiding) {
    const inBush = obstacles.some((o) => o.shelter && Math.abs(o.x - TURKEY_X) < 46);
    if (!inBush) turkey.stopHide();
  }

  updateParticles(dt);
}

function stumble(o) {
  lives -= 1;
  shake = 10;
  flash = 0.6;
  farmer.lunge(35);
  sounds.thud();
  burst(TURKEY_X, GROUND_Y - 40, '#ff6b4a', 16);
  turkey.invulnerable = 1.4;
  if (lives <= 0) {
    endRun(false);
  } else {
    message = o.kind === 'knife' ? 'Ouch! A carving knife!' : o.kind === 'oven' ? 'Too hot! The oven!' : 'Tripped! Farmer Bram is closing in!';
    messageTime = 2;
    setStatus(message);
  }
}

function updateParticles(dt) {
  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 700 * dt;
    p.life -= dt;
  }
  particles = particles.filter((p) => p.life > 0);
}

// ---------- Drawing ----------

function drawBackground(stage) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, stage.sky[0]);
  grad.addColorStop(0.75, stage.sky[1]);
  grad.addColorStop(0.75, stage.grass);
  grad.addColorStop(1, stage.ground);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Sun
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(830, 80, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 243, 196, 0.35)';
  ctx.beginPath();
  ctx.arc(830, 80, 52, 0, Math.PI * 2);
  ctx.fill();
  // Drifting clouds
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let i = 0; i < 3; i++) {
    const cx = ((i * 360 - scrollX * 0.15) % 1100 + 1100) % 1100 - 80;
    const cy = 60 + i * 46;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34, cy + 6, 36, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant barn / farmhouse silhouette
  const bx = ((300 - scrollX * 0.3) % 1400 + 1400) % 1400 - 200;
  ctx.fillStyle = '#a03d2a';
  ctx.fillRect(bx, 300, 120, 90);
  ctx.fillStyle = '#7a2a1a';
  ctx.beginPath();
  ctx.moveTo(bx - 10, 302);
  ctx.lineTo(bx + 60, 250);
  ctx.lineTo(bx + 130, 302);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f6d493';
  ctx.fillRect(bx + 48, 330, 24, 60);
  // Fence posts scrolling past
  ctx.fillStyle = '#8a5a2b';
  for (let x = -((scrollX * 1) % 120); x < W; x += 120) {
    ctx.fillRect(x, GROUND_Y - 34, 8, 34);
  }
  ctx.fillRect(0, GROUND_Y - 30, W, 4);
  // Ground texture
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  for (let x = -((scrollX) % 90); x < W; x += 90) {
    ctx.beginPath();
    ctx.ellipse(x, GROUND_Y + 46, 26, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Autumn leaves drifting
  ctx.fillStyle = '#d2691e';
  for (let i = 0; i < 6; i++) {
    const lx = ((i * 173 - scrollX * 0.6 + time * 30) % 1000 + 1000) % 1000 - 20;
    const ly = 120 + ((i * 67) % 260) + Math.sin(time * 2 + i) * 10;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(time + i);
    ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();
  }
}

function drawHUD() {
  ctx.save();
  ctx.textAlign = 'left';
  // Score panel
  ctx.fillStyle = 'rgba(42, 26, 14, 0.72)';
  ctx.beginPath();
  ctx.roundRect(14, 12, 300, 74, 10);
  ctx.fill();
  ctx.fillStyle = '#f6d493';
  ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
  ctx.fillText(`SCORE ${score}`, 26, 40);
  ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
  ctx.fillText(`DISTANCE ${Math.floor(distance)} m / ${ESCAPE_DISTANCE} m`, 26, 64);
  ctx.fillText(`CORN ${cornCount}   BEST ${best} m`, 26, 80 - 2);
  // Lives (hearts)
  for (let i = 0; i < 3; i++) {
    const hx = 330 + i * 30;
    const hy = 34;
    ctx.fillStyle = i < lives ? '#e63946' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(hx, hy, 9, 0, Math.PI * 2);
    ctx.arc(hx + 14, hy, 9, 0, Math.PI * 2);
    ctx.moveTo(hx - 7, hy + 4);
    ctx.lineTo(hx + 7, hy + 18);
    ctx.lineTo(hx + 21, hy + 4);
    ctx.closePath();
    ctx.fill();
  }
  // Stage + danger meter
  const stage = stageFor(distance);
  ctx.fillStyle = 'rgba(42, 26, 14, 0.72)';
  ctx.beginPath();
  ctx.roundRect(W - 264, 12, 250, 74, 10);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(stage.name.toUpperCase(), W - 26, 40);
  ctx.fillStyle = '#f6d493';
  ctx.font = '15px "Trebuchet MS", sans-serif';
  ctx.fillText('FARMER DISTANCE', W - 26, 62);
  ctx.fillStyle = '#3a2412';
  ctx.fillRect(W - 240, 70, 200, 8);
  ctx.fillStyle = farmer.gap < 70 ? '#e63946' : '#7fae4c';
  ctx.fillRect(W - 240, 70, Math.max(4, (farmer.gap / 260) * 200), 8);
  // Progress bar to the forest
  ctx.fillStyle = 'rgba(42, 26, 14, 0.72)';
  ctx.beginPath();
  ctx.roundRect(14, H - 26, W - 28, 12, 6);
  ctx.fill();
  ctx.fillStyle = '#7fae4c';
  ctx.beginPath();
  ctx.roundRect(14, H - 26, Math.max(8, ((W - 28) * distance) / ESCAPE_DISTANCE), 12, 6);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🌲 FOREST — FREEDOM', W - 90, H - 30);
  ctx.restore();
}

function drawButton(x, y, w, h, label, primary) {
  ctx.save();
  ctx.fillStyle = primary ? '#e63946' : 'rgba(42, 26, 14, 0.85)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = '#f6d493';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
  return { x, y, w, h, label };
}

function drawTitle() {
  drawBackground(STAGES[0]);
  ctx.save();
  ctx.fillStyle = 'rgba(42, 26, 14, 0.45)';
  ctx.fillRect(0, 0, W, H);
  // Big turkey mascot
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffdf2e';
  ctx.strokeStyle = '#7a1f1a';
  ctx.lineWidth = 8;
  ctx.font = 'bold 72px "Trebuchet MS", sans-serif';
  ctx.strokeText('TURKEY RUN', 480, 130);
  ctx.fillText('TURKEY RUN', 480, 130);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
  ctx.fillText('Escape becoming Thanksgiving dinner!', 480, 172);
  ctx.font = '18px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#f6d493';
  ctx.fillText('Farmer Bram is after you. Jump the fences, dodge the oven', 480, 210);
  ctx.fillText('and the carving knives — hide in the bushes, grab the corn,', 480, 234);
  ctx.fillText('and make it 1,500 m to the forest.', 480, 258);
  buttons = [];
  buttons.push(drawButton(330, 300, 300, 56, '▶  START THE ESCAPE', true));
  buttons.push(drawButton(360, 372, 240, 44, 'HOW TO PLAY', false));
  ctx.fillStyle = '#f6d493';
  ctx.font = '15px "Trebuchet MS", sans-serif';
  ctx.fillText('Space / ↑ / click — jump · ↓ — hide in a bush · Shift — dash', 480, 440);
  ctx.fillText(`Best escape so far: ${best} m`, 480, 466);
  ctx.restore();
  // Turkey standing on the title ground
  turkey.draw(ctx, time);
}

function drawHowTo() {
  drawBackground(STAGES[0]);
  ctx.save();
  ctx.fillStyle = 'rgba(42, 26, 14, 0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffdf2e';
  ctx.font = 'bold 40px "Trebuchet MS", sans-serif';
  ctx.fillText('HOW TO PLAY', 480, 90);
  ctx.fillStyle = '#fff';
  ctx.font = '19px "Trebuchet MS", sans-serif';
  const lines = [
    'You are Gobbles the turkey. Thanksgiving is coming — run!',
    '',
    'JUMP — Space, ↑, W or click / tap: over fences, bales, crates and ovens.',
    'HIDE — hold ↓ or S inside a bush: Farmer Bram loses your trail and searches.',
    'DASH — Shift: a burst of speed that also slips away from the farmer.',
    'CORN — grab it for +50 points and a little more distance from the farmer.',
    'KNIVES — a red ! means a carving knife is about to drop. Keep moving!',
    'OVENS — the kitchen is the hardest stretch. One touch costs a heart.',
    'You have 3 hearts. Every stumble lets Farmer Bram lunge closer —',
    'if he reaches you, dinner is served. Reach 1,500 m to escape!',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 480, 140 + i * 30));
  buttons = [];
  buttons.push(drawButton(360, 452, 240, 48, '← BACK', true));
  ctx.restore();
}

function drawEnd(escaped) {
  drawBackground(escaped ? STAGES[3] : stageFor(distance));
  ctx.save();
  ctx.fillStyle = escaped ? 'rgba(30, 90, 40, 0.55)' : 'rgba(42, 26, 14, 0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  if (escaped) {
    ctx.fillStyle = '#7CFC98';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 7;
    ctx.font = 'bold 64px "Trebuchet MS", sans-serif';
    ctx.strokeText('YOU ESCAPED!', 480, 130);
    ctx.fillText('YOU ESCAPED!', 480, 130);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
    ctx.fillText('Gobbles made it to the forest — no Thanksgiving dinner this year!', 480, 178);
  } else {
    ctx.fillStyle = '#ff6b4a';
    ctx.strokeStyle = '#7a1f1a';
    ctx.lineWidth = 7;
    ctx.font = 'bold 64px "Trebuchet MS", sans-serif';
    ctx.strokeText('CAUGHT!', 480, 130);
    ctx.fillText('CAUGHT!', 480, 130);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
    ctx.fillText('Farmer Bram got you… but the next turkey can run faster.', 480, 178);
  }
  ctx.fillStyle = '#f6d493';
  ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
  ctx.fillText(`Distance  ${Math.floor(distance)} m      Score  ${score}      Corn  ${cornCount}`, 480, 232);
  ctx.font = '20px "Trebuchet MS", sans-serif';
  ctx.fillText(`Best escape: ${best} m`, 480, 268);
  if (Math.floor(distance) >= best && Math.floor(distance) > 0) {
    ctx.fillStyle = '#ffdf2e';
    ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
    ctx.fillText('★ NEW BEST DISTANCE! ★', 480, 302);
  }
  buttons = [];
  buttons.push(drawButton(330, 330, 300, 56, '↻  RUN AGAIN  (R)', true));
  buttons.push(drawButton(360, 402, 240, 44, 'TITLE SCREEN', false));
  ctx.restore();
}

function drawPaused() {
  drawBackground(stageFor(distance));
  drawWorld();
  ctx.save();
  ctx.fillStyle = 'rgba(42, 26, 14, 0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 56px "Trebuchet MS", sans-serif';
  ctx.fillText('PAUSED', 480, 240);
  ctx.font = '20px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#f6d493';
  ctx.fillText('Press P or click to keep running.', 480, 286);
  ctx.restore();
}

function drawWorld() {
  const stage = stageFor(distance);
  for (const o of obstacles) drawObstacle(ctx, o, GROUND_Y, time);
  for (const c of corns) if (!c.taken) drawCorn(ctx, c, time);
  farmer.draw(ctx, GROUND_Y, time);
  turkey.draw(ctx, time);
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  void stage;
}

function render() {
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  if (state === 'title') {
    drawTitle();
  } else if (state === 'howto') {
    drawHowTo();
  } else if (state === 'paused') {
    drawPaused();
  } else if (state === 'caught' || state === 'escaped') {
    drawEnd(state === 'escaped');
  } else {
    drawBackground(stageFor(distance));
    drawWorld();
    drawHUD();
    if (stageBannerTime > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, stageBannerTime);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffdf2e';
      ctx.strokeStyle = '#7a1f1a';
      ctx.lineWidth = 6;
      ctx.font = 'bold 44px "Trebuchet MS", sans-serif';
      ctx.strokeText(stageBanner, 480, 180);
      ctx.fillText(stageBanner, 480, 180);
      ctx.restore();
    }
    if (messageTime > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
      ctx.fillText(message, 480, 220);
      ctx.restore();
    }
    if (flash > 0) {
      ctx.fillStyle = `rgba(230, 57, 70, ${flash * 0.35})`;
      ctx.fillRect(0, 0, W, H);
    }
  }
  ctx.restore();
}

// ---------- Input ----------

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (W / rect.width),
    y: (e.clientY - rect.top) * (H / rect.height),
  };
}

function clickButtonAt(x, y) {
  for (const b of buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.label;
  }
  return null;
}

function handleAction() {
  sounds.ensure();
  if (state === 'title') { startGame(); return; }
  if (state === 'howto') { state = 'title'; return; }
  if (state === 'paused') { state = 'playing'; return; }
  if (state === 'caught' || state === 'escaped') { startGame(); return; }
  if (state === 'playing' && turkey.jump()) sounds.jump();
}

canvas.addEventListener('pointerdown', (e) => {
  sounds.ensure();
  const p = canvasPos(e);
  const label = clickButtonAt(p.x, p.y);
  if (label) {
    sounds.click();
    if (label.includes('START')) startGame();
    else if (label.includes('HOW TO PLAY')) state = 'howto';
    else if (label.includes('BACK')) state = 'title';
    else if (label.includes('RUN AGAIN')) startGame();
    else if (label.includes('TITLE')) state = 'title';
    return;
  }
  handleAction();
});

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key;
  if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W') {
    e.preventDefault();
    handleAction();
  } else if (k === 'ArrowDown' || k === 's' || k === 'S') {
    e.preventDefault();
    if (state === 'playing') turkey.startHide();
  } else if (k === 'Shift') {
    if (state === 'playing' && turkey.dash()) sounds.dash();
  } else if (k === 'Enter') {
    handleAction();
  } else if (k === 'r' || k === 'R') {
    if (state === 'caught' || state === 'escaped') startGame();
  } else if (k === 'p' || k === 'P' || k === 'Escape') {
    if (state === 'playing') state = 'paused';
    else if (state === 'paused') state = 'playing';
  } else if (k === 'm' || k === 'M') {
    sounds.ensure();
    const muted = sounds.toggleMute();
    message = muted ? 'Sound off (M to turn back on)' : 'Sound on';
    messageTime = 2;
  }
});

window.addEventListener('keyup', (e) => {
  if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') turkey.stopHide();
});

// ---------- Screenshot staging ----------
// ?shot=play drops straight into a busy mid-run; ?shot=end shows the caught
// screen; ?shot=escaped shows the win screen. Default is the title screen.
function stageShot() {
  if (shot === 'play') {
    resetRun();
    state = 'playing';
    frozen = true;
    distance = 640;
    score = 1840;
    cornCount = 7;
    lives = 3;
    farmer.gap = 130;
    farmer.state = 'chase';
    farmer.suspicion = 1;
    turkey.y = GROUND_Y - 85;
    turkey.vy = 0;
    turkey.grounded = false;
    obstacles = [
      makeObstacle('bush', 400),
      makeObstacle('fence', 560),
      makeObstacle('bale', 780),
    ];
    const knife = makeObstacle('knife', 660);
    obstacles.push(knife);
    corns.push(makeCorn(500, GROUND_Y - 90), makeCorn(620, GROUND_Y - 120), makeCorn(880, GROUND_Y - 60));
    stageBanner = 'The Barn';
    stageBannerTime = 99;
    message = '';
  } else if (shot === 'end') {
    resetRun();
    state = 'caught';
    distance = 812;
    score = 2310;
    cornCount = 11;
    lives = 0;
    best = Math.max(best, 812);
  } else if (shot === 'escaped') {
    resetRun();
    state = 'escaped';
    distance = 1500;
    score = 4860;
    cornCount = 23;
    lives = 2;
    best = Math.max(best, 1500);
  }
}

// Tiny read-only hook so automated checks can confirm the game actually plays.
window.TURKEY_RUN_DEBUG = {
  get state() { return state; },
  get distance() { return distance; },
  get score() { return score; },
  get lives() { return lives; },
};

stageShot();
setStatus('Turkey Run: help Gobbles the turkey escape Farmer Bram and reach the forest.');

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
