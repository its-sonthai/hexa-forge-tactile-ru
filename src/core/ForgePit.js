import { PIT_LEFT, PIT_RIGHT, PIT_TOP, DANGER_Y, PIT_FLOOR, DANGER_LIMIT } from '../config/constants.js';

export class ForgePit {
  constructor() {
    this.blocks = [];
    this.nextId = 1;
    this.wave = 1;
    this.spawnQueue = [];
    this.spawnTimer = 0.4;
    this.dropSlowTimer = 0;
    this.dropFreezeTimer = 0;
    this.dangerTimer = 0;
    this.dangerTickAccum = 0;
    this.wavePending = false;
  }

  reset() {
    this.blocks = [];
    this.wave = 1;
    this.dropSlowTimer = 0;
    this.dropFreezeTimer = 0;
    this.dangerTimer = 0;
    this.dangerTickAccum = 0;
    this.setupWave(1);
    for (let i = 0; i < 3; i++) {
      if (this.spawnQueue.length > 0) {
        this.spawnBlock(this.spawnQueue.shift(), 115 + i * 110 + (Math.random() - 0.5) * 20, PIT_TOP + 22 + i * 18);
      }
    }
  }

  setupWave(waveNum) {
    this.wave = waveNum;
    this.spawnQueue = [];
    this.wavePending = false;
    const count = 8 + Math.floor(waveNum * 2.2);

    for (let i = 0; i < count; i++) {
      const r = Math.random();
      if (r < 0.11 && i > 1) this.spawnQueue.push('bomb');
      else if (waveNum >= 2 && r < 0.34) this.spawnQueue.push('heavy');
      else if (r < 0.68) this.spawnQueue.push('crate');
      else this.spawnQueue.push('crystal');
    }

    if (waveNum % 2 === 0) {
      this.spawnQueue.splice(Math.floor(this.spawnQueue.length * 0.65), 0, 'boss');
    }
    this.spawnTimer = 0.65;
  }

  spawnBlock(kind, forcedX = null, forcedY = null) {
    const w = this.wave;
    const hpScale = 1 + (w - 1) * 0.34;
    const defs = {
      crystal: { sides: 6, r: 17, hp: 18,  gold: 4,  xp: 10, color: '#38BDF8', dark: '#0B4A6F', core: '#E0F7FF', mass: 0.8 },
      crate:   { sides: 4, r: 21, hp: 32,  gold: 6,  xp: 14, color: '#A855F7', dark: '#4A1D7A', core: '#F3E8FF', mass: 1.1 },
      heavy:   { sides: 8, r: 26, hp: 62,  gold: 11, xp: 22, color: '#F97316', dark: '#7C2D12', core: '#FFEDD5', mass: 1.8 },
      bomb:    { sides: 6, r: 19, hp: 20,  gold: 8,  xp: 14, color: '#FF3B5C', dark: '#7F1D1D', core: '#FFF0C2', mass: 0.9, isBomb: true },
      boss:    { sides: 6, r: 34, hp: 165, gold: 28, xp: 48, color: '#EF4444', dark: '#660D1E', core: '#FEF08A', mass: 3.2, isBoss: true }
    };
    const d = defs[kind] || defs.crate;
    const maxHp = Math.max(10, Math.round(d.hp * hpScale));

    const margin = d.r + 12;
    const x = forcedX !== null
      ? Math.max(PIT_LEFT + margin, Math.min(PIT_RIGHT - margin, forcedX))
      : (PIT_LEFT + margin) + Math.random() * ((PIT_RIGHT - margin) - (PIT_LEFT + margin));

    this.blocks.push({
      id: this.nextId++,
      kind, sides: d.sides, r: d.r, mass: d.mass,
      x, y: forcedY !== null ? forcedY : PIT_TOP + 8,
      vx: (Math.random() - 0.5) * 26,
      vy: 35 + Math.min(60, (w - 1) * 6),
      angle: (Math.random() - 0.5) * 0.5,
      hp: maxHp, maxHp,
      gold: d.gold, xp: d.xp,
      color: d.color, dark: d.dark, core: d.core,
      isBomb: Boolean(d.isBomb), isBoss: Boolean(d.isBoss),
      age: 0, hitFlash: 0, brittleTimer: 0, burnTimer: 0, burnTick: 0
    });
  }

  getBlocksInColumn(laneX, beamHalfWidth = 14) {
    const hits = [];
    for (const b of this.blocks) {
      if (b.hp <= 0) continue;
      if (Math.abs(b.x - laneX) <= b.r + beamHalfWidth) hits.push(b);
    }
    hits.sort((a, b) => b.y - a.y);
    return hits;
  }

  getHighestBlock() {
    let best = null, minY = Infinity;
    for (const b of this.blocks) {
      if (b.hp > 0 && b.age > 0.35 && (b.y - b.r) < minY) {
        minY = b.y - b.r;
        best = b;
      }
    }
    return best || this.blocks[0] || null;
  }

  blastTopHalf() {
    const sorted = [...this.blocks].sort((a, b) => a.y - b.y);
    const removed = sorted.slice(0, Math.ceil(sorted.length * 0.55));
    const removeIds = new Set(removed.map(b => b.id));
    this.blocks = this.blocks.filter(b => !removeIds.has(b.id));
    this.dangerTimer = 0;
    return removed;
  }

  update(dt, onOverflow, onWaveClear, onDangerTick, onBurnTick) {
    if (this.dropSlowTimer > 0) this.dropSlowTimer = Math.max(0, this.dropSlowTimer - dt);
    if (this.dropFreezeTimer > 0) this.dropFreezeTimer = Math.max(0, this.dropFreezeTimer - dt);

    if (this.spawnQueue.length > 0 && this.dropFreezeTimer <= 0) {
      const rateMult = this.dropSlowTimer > 0 ? 0.5 : 1.0;
      this.spawnTimer -= dt * rateMult;
      if (this.spawnTimer <= 0 && this.blocks.length < 24) {
        this.spawnBlock(this.spawnQueue.shift());
        this.spawnTimer = Math.max(0.95, 2.35 - this.wave * 0.11);
      }
    }

    for (const b of [...this.blocks]) {
      b.age += dt;
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 6);
      if (b.brittleTimer > 0) b.brittleTimer = Math.max(0, b.brittleTimer - dt);
      if (b.burnTimer > 0) {
        b.burnTimer = Math.max(0, b.burnTimer - dt);
        b.burnTick -= dt;
        if (b.burnTick <= 0) {
          b.burnTick = 0.55;
          onBurnTick(b);
        }
      }
    }

    const substeps = 4;
    const sdt = dt / substeps;
    const gravity = 460 + Math.min(180, (this.wave - 1) * 18);

    for (let step = 0; step < substeps; step++) {
      for (const b of this.blocks) {
        b.vy += gravity * sdt;
        b.x += b.vx * sdt;
        b.y += b.vy * sdt;
        b.vx *= 0.992;

        if (b.x - b.r < PIT_LEFT) { b.x = PIT_LEFT + b.r; b.vx = Math.abs(b.vx) * 0.25; }
        else if (b.x + b.r > PIT_RIGHT) { b.x = PIT_RIGHT - b.r; b.vx = -Math.abs(b.vx) * 0.25; }

        if (b.y + b.r > PIT_FLOOR) {
          b.y = PIT_FLOOR - b.r;
          if (b.vy > 0) b.vy = -b.vy * 0.14;
          b.vx *= 0.86;
        }
      }

      const n = this.blocks.length;
      for (let i = 0; i < n; i++) {
        const a = this.blocks[i];
        for (let j = i + 1; j < n; j++) {
          const b = this.blocks[j];
          let dx = b.x - a.x, dy = b.y - a.y;
          let distSq = dx * dx + dy * dy;
          const minDist = a.r + b.r + 1.5;

          if (distSq < minDist * minDist) {
            let dist = Math.sqrt(distSq);
            if (dist < 0.001) { dx = (Math.random() - 0.5) * 0.2; dy = -1; dist = 1; }
            const nx = dx / dist, ny = dy / dist;
            const overlap = minDist - dist;

            const totalMass = a.mass + b.mass;
            a.x -= nx * overlap * (b.mass / totalMass);
            a.y -= ny * overlap * (b.mass / totalMass);
            b.x += nx * overlap * (a.mass / totalMass);
            b.y += ny * overlap * (a.mass / totalMass);

            const velAlongNormal = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
            if (velAlongNormal < 0) {
              const imp = -(1 + 0.12) * velAlongNormal / (1 / a.mass + 1 / b.mass);
              a.vx -= (imp / a.mass) * nx;
              a.vy -= (imp / a.mass) * ny;
              b.vx += (imp / b.mass) * nx;
              b.vy += (imp / b.mass) * ny;
              a.vx *= 0.94;
              b.vx *= 0.94;
            }
          }
        }
      }
    }

    let breaching = false;
    for (const b of this.blocks) {
      if (b.age > 1.25 && (b.y - b.r) < DANGER_Y && Math.abs(b.vy) < 95) {
        breaching = true;
        break;
      }
    }

    if (breaching) {
      this.dangerTimer += dt;
      this.dangerTickAccum += dt;
      if (this.dangerTickAccum >= 0.5) {
        this.dangerTickAccum = 0;
        onDangerTick();
      }
      if (this.dangerTimer >= DANGER_LIMIT) onOverflow();
    } else {
      this.dangerTimer = Math.max(0, this.dangerTimer - dt * 2.2);
      this.dangerTickAccum = 0;
    }

    if (this.spawnQueue.length === 0 && this.blocks.length === 0 && !this.wavePending) {
      this.wavePending = true;
      onWaveClear(this.wave);
    }
  }

  draw(ctx, time, targetedIds) {
    for (const b of this.blocks) {
      const isTargeted = targetedIds && targetedIds.has(b.id);
      const isBreaching = b.age > 1.25 && (b.y - b.r) < DANGER_Y;

      ctx.save();
      ctx.translate(b.x, b.y);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.arc(0, 3.5, b.r * 0.96, 0, Math.PI * 2);
      ctx.fill();

      if (isTargeted) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 240, 130, 0.95)';
        ctx.lineWidth = 2.6;
        ctx.shadowColor = '#FFD600';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(0, 0, b.r + 3.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.rotate(b.angle);
      ctx.beginPath();
      const rotOffset = b.sides === 4 ? Math.PI / 4 : -Math.PI / 2;
      const polyR = b.sides === 4 ? b.r * 1.12 : b.r * 1.03;
      for (let i = 0; i < b.sides; i++) {
        const a = (i / b.sides) * Math.PI * 2 + rotOffset;
        const px = Math.cos(a) * polyR, py = Math.sin(a) * polyR;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();

      const grad = ctx.createRadialGradient(-b.r * 0.25, -b.r * 0.25, 2, 0, 0, b.r * 1.1);
      if (b.hitFlash > 0) {
        grad.addColorStop(0, '#FFFFFF'); grad.addColorStop(1, '#FFD4C2');
      } else if (b.brittleTimer > 0) {
        grad.addColorStop(0, '#E0FFFF'); grad.addColorStop(0.55, '#00B8D4'); grad.addColorStop(1, '#083344');
      } else {
        grad.addColorStop(0, b.core); grad.addColorStop(0.45, b.color); grad.addColorStop(1, b.dark);
      }
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.lineWidth = isBreaching ? 2.8 : (b.isBoss ? 2.6 : 1.8);
      ctx.strokeStyle = isBreaching
        ? `rgba(255, 46, 84, ${0.65 + 0.35 * Math.sin(time * 18)})`
        : (b.isBomb ? '#FFD600' : 'rgba(255, 255, 255, 0.55)');
      ctx.stroke();

      ctx.fillStyle = 'rgba(11, 14, 23, 0.36)';
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (b.burnTimer > 0) {
        ctx.strokeStyle = 'rgba(255, 92, 40, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, b.r + 2 + Math.sin(time * 18) * 1.2, 0, Math.PI * 2);
        ctx.stroke();
      }

      const fontSize = b.isBoss ? 17 : (b.r >= 24 ? 14.5 : (b.r >= 20 ? 13 : 11.5));
      ctx.font = `900 ${fontSize}px "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(7, 9, 16, 0.9)';
      const label = b.isBomb ? `💣${Math.ceil(b.hp)}` : `${Math.ceil(b.hp)}`;
      ctx.strokeText(label, 0, 1);
      ctx.fillStyle = b.isBomb ? '#FFF2A6' : '#FFFFFF';
      ctx.fillText(label, 0, 1);

      ctx.restore();
    }
  }
}
