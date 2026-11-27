// levels.js — the three stages of the escape (farmyard → barn → kitchen) and
// everything the turkey must dodge or collect: fences, hay bales, the oven,
// falling carving knives, hiding bushes and corn.

export const STAGES = [
  {
    name: 'The Farmyard',
    until: 500,
    sky: ['#f6c453', '#f9a03f'],
    ground: '#8a5a2b',
    grass: '#7fae4c',
    speed: 300,
    spawnEvery: [0.95, 1.5],
    kinds: ['fence', 'bale', 'bush', 'knife'],
    hint: 'Jump the fences! Grab corn to slip away from Farmer Bram.',
  },
  {
    name: 'The Barn',
    until: 1000,
    sky: ['#e8893a', '#d96a2b'],
    ground: '#6e4520',
    grass: '#5d8a3c',
    speed: 350,
    spawnEvery: [0.8, 1.3],
    kinds: ['crate', 'bale', 'bush', 'knife', 'fence'],
    hint: 'Crates ahead! The farmer is getting faster — hide in the bushes.',
  },
  {
    name: 'The Kitchen',
    until: 1500,
    sky: ['#c96a3a', '#a84a2e'],
    ground: '#5d3a1a',
    grass: '#4a6e30',
    speed: 400,
    spawnEvery: [0.7, 1.15],
    kinds: ['oven', 'knife', 'crate', 'bush'],
    hint: 'The kitchen! Dodge the oven and the falling carving knives!',
  },
  {
    name: 'The Forest',
    until: Infinity,
    sky: ['#7fae4c', '#4a7a3a'],
    ground: '#5d4426',
    grass: '#3f7a34',
    speed: 430,
    spawnEvery: [0.8, 1.3],
    kinds: ['bush', 'fence', 'knife'],
    hint: 'Almost free — the forest gate is just ahead!',
  },
];

export function stageFor(distance) {
  return STAGES.find((s) => distance < s.until) ?? STAGES[STAGES.length - 1];
}

export function makeObstacle(kind, x) {
  const base = { kind, x, passed: false, hit: false, w: 40, h: 60 };
  switch (kind) {
    case 'fence': return { ...base, w: 46, h: 52 };
    case 'bale': return { ...base, w: 56, h: 52 };
    case 'crate': return { ...base, w: 52, h: 56 };
    case 'oven': return { ...base, w: 84, h: 96 };
    case 'knife': return { ...base, w: 26, h: 70, falling: false, fallY: -80, warned: false };
    case 'bush': return { ...base, w: 70, h: 54, shelter: true };
    default: return base;
  }
}

export function makeCorn(x, y) {
  return { x, y, taken: false, phase: Math.random() * Math.PI * 2 };
}

export function drawObstacle(ctx, o, groundY, t) {
  const x = o.x;
  const top = groundY - o.h;
  switch (o.kind) {
    case 'fence': {
      ctx.fillStyle = '#a8763e';
      ctx.fillRect(x - 23, top + 6, 6, o.h - 6);
      ctx.fillRect(x + 17, top + 6, 6, o.h - 6);
      ctx.fillStyle = '#c89a5b';
      ctx.fillRect(x - 26, top + 8, 52, 7);
      ctx.fillRect(x - 26, top + 26, 52, 7);
      ctx.fillStyle = '#8a5a2b';
      ctx.beginPath();
      ctx.moveTo(x - 26, top + 8);
      ctx.lineTo(x - 18, top - 4);
      ctx.lineTo(x - 10, top + 8);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'bale': {
      ctx.fillStyle = '#d9a441';
      ctx.beginPath();
      ctx.arc(x, groundY - 26, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b07f2a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, groundY - 26, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, groundY - 26, 9, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'crate': {
      ctx.fillStyle = '#9a6b33';
      ctx.fillRect(x - 26, top, 52, o.h);
      ctx.strokeStyle = '#6e4520';
      ctx.lineWidth = 3;
      ctx.strokeRect(x - 26, top, 52, o.h);
      ctx.beginPath();
      ctx.moveTo(x - 26, top);
      ctx.lineTo(x + 26, groundY);
      ctx.moveTo(x + 26, top);
      ctx.lineTo(x - 26, groundY);
      ctx.stroke();
      break;
    }
    case 'oven': {
      // The dreaded oven: glowing door, chimney, and a warning glow.
      ctx.fillStyle = '#3a3a42';
      ctx.fillRect(x - 42, top, 84, o.h);
      ctx.fillStyle = '#55555f';
      ctx.fillRect(x - 42, top, 84, 12);
      ctx.fillStyle = '#ff7b2e';
      ctx.beginPath();
      ctx.roundRect(x - 28, top + 26, 56, 44, 6);
      ctx.fill();
      const flicker = 0.7 + Math.sin(t * 9 + x) * 0.3;
      ctx.fillStyle = `rgba(255, 190, 60, ${flicker})`;
      ctx.beginPath();
      ctx.roundRect(x - 20, top + 34, 40, 28, 4);
      ctx.fill();
      ctx.fillStyle = '#c0c0c8';
      ctx.fillRect(x - 30, top + 78, 60, 6);
      ctx.fillStyle = '#2e2e36';
      ctx.fillRect(x - 8, top - 22, 16, 24);
      ctx.fillStyle = '#ffdf2e';
      ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('OVEN', x, top - 28);
      break;
    }
    case 'knife': {
      if (!o.falling) {
        // Warning marker while it hangs above.
        ctx.fillStyle = 'rgba(214, 46, 46, 0.9)';
        ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', x, groundY - 150 + Math.sin(t * 8) * 4);
        ctx.strokeStyle = 'rgba(120, 120, 130, 0.7)';
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(x, groundY - 140);
        ctx.lineTo(x, groundY - 80);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      const ky = o.falling ? o.fallY : groundY - 170;
      ctx.save();
      ctx.translate(x, ky);
      ctx.fillStyle = '#dfe3e8';
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(9, -10);
      ctx.lineTo(9, 8);
      ctx.lineTo(-9, 8);
      ctx.lineTo(-9, -10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5d3413';
      ctx.fillRect(-6, 8, 12, 16);
      ctx.restore();
      break;
    }
    case 'bush': {
      ctx.fillStyle = '#3f7a34';
      ctx.beginPath();
      ctx.arc(x - 18, groundY - 22, 20, 0, Math.PI * 2);
      ctx.arc(x + 4, groundY - 32, 24, 0, Math.PI * 2);
      ctx.arc(x + 22, groundY - 20, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5da244';
      ctx.beginPath();
      ctx.arc(x - 10, groundY - 34, 10, 0, Math.PI * 2);
      ctx.arc(x + 12, groundY - 30, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f6d493';
      ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HIDE ↓', x, groundY - 58);
      break;
    }
    default:
      break;
  }
}

export function drawCorn(ctx, c, t) {
  const bob = Math.sin(t * 4 + c.phase) * 4;
  ctx.save();
  ctx.translate(c.x, c.y + bob);
  ctx.rotate(Math.sin(t * 3 + c.phase) * 0.2);
  ctx.fillStyle = '#7fae4c';
  ctx.beginPath();
  ctx.ellipse(0, -14, 5, 9, -0.4, 0, Math.PI * 2);
  ctx.ellipse(0, -14, 5, 9, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.ellipse(0, 0, 9, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8a91c';
  ctx.fillRect(-6, -8, 12, 2);
  ctx.fillRect(-6, -1, 12, 2);
  ctx.fillRect(-6, 6, 12, 2);
  ctx.restore();
}
