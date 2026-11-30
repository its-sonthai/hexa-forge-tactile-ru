import { LOGICAL_W, LOGICAL_H } from '../config/constants.js';

export class EffectsManager {
  constructor() {
    this.particles = [];
    this.rings = [];
    this.bolts = [];
    this.beams = [];
    this.floatingTexts = [];
    this.embers = [];
    this.screenShake = 0;

    for (let i = 0; i < 20; i++) {
      this.embers.push({
        x: Math.random() * LOGICAL_W,
        y: Math.random() * LOGICAL_H,
        r: 1 + Math.random() * 1.7,
        vy: -(10 + Math.random() * 18),
        vx: (Math.random() - 0.5) * 8,
        alpha: 0.14 + Math.random() * 0.3,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  addShake(amount) {
    this.screenShake = Math.min(14, Math.max(this.screenShake, amount));
  }

  spawnSparks(x, y, color, count = 10, speed = 140) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.85);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.2 + Math.random() * 3.4,
        color,
        life: 0.3 + Math.random() * 0.34,
        maxLife: 0.64,
        gravity: 160,
        type: 'spark'
      });
    }
  }

  spawnSteamCloud(x, y, count = 26) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 350,
        y: y + (Math.random() - 0.5) * 110,
        vx: (Math.random() - 0.5) * 40,
        vy: -(18 + Math.random() * 34),
        size: 16 + Math.random() * 24,
        color: Math.random() < 0.5 ? '#A5F3FC' : '#FFE4D6',
        life: 0.72 + Math.random() * 0.5,
        maxLife: 1.22,
        gravity: -18,
        type: 'cloud'
      });
    }
  }

  spawnRing(x, y, color, maxRadius = 60, lineWidth = 4) {
    this.rings.push({ x, y, color, r: 8, maxRadius, lineWidth, life: 0.36, maxLife: 0.36 });
  }

  spawnBeam(x1, y1, x2, y2, color, width = 6, duration = 0.22) {
    this.beams.push({ x1, y1, x2, y2, color, width, life: duration, maxLife: duration });
  }

  spawnLightningBolt(x1, y1, x2, y2, color = '#7DF9FF') {
    const segments = [];
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const jitter = (i === 0 || i === steps) ? 0 : 13;
      segments.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * jitter,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * jitter
      });
    }
    this.bolts.push({ segments, color, life: 0.26, maxLife: 0.26 });
  }

  spawnDamageText(x, y, text, color = '#FFFFFF', scale = 1.0) {
    this.floatingTexts.push({
      x: x + (Math.random() - 0.5) * 14,
      y,
      vy: -54 - Math.random() * 16,
      text, color, scale,
      life: 0.82, maxLife: 0.82
    });
  }

  update(dt, isOverheat) {
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 38);

    const mult = isOverheat ? 3.2 : 1;
    for (const e of this.embers) {
      e.phase += dt * 2.2;
      e.x += (e.vx + Math.sin(e.phase) * 7) * dt;
      e.y += e.vy * mult * dt;
      if (e.y < -8) { e.y = LOGICAL_H + 8; e.x = Math.random() * LOGICAL_W; }
      if (e.x < 0) e.x = LOGICAL_W;
      if (e.x > LOGICAL_W) e.x = 0;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gravity * dt; p.vx *= 0.96;
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) { this.rings.splice(i, 1); continue; }
      const prog = 1 - r.life / r.maxLife;
      r.r = 8 + (r.maxRadius - 8) * (1 - Math.pow(1 - prog, 3));
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life -= dt;
      if (this.bolts[i].life <= 0) this.bolts.splice(i, 1);
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) { this.floatingTexts.splice(i, 1); continue; }
      ft.y += ft.vy * dt; ft.vy *= 0.93;
    }
  }

  drawEmbers(ctx, isOverheat) {
    ctx.save();
    for (const e of this.embers) {
      ctx.globalAlpha = isOverheat ? Math.min(0.85, e.alpha * 2.1) : e.alpha;
      ctx.fillStyle = isOverheat ? '#FF7A2D' : '#FF5E3A';
      ctx.beginPath();
      ctx.arc(e.x, e.y, isOverheat ? e.r * 1.35 : e.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawForeground(ctx) {
    for (const b of this.beams) {
      const a = Math.max(0, b.life / b.maxLife);
      ctx.save();
      ctx.globalAlpha = a * 0.92;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.width * a;
      ctx.lineCap = 'round';
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1.5, b.width * a * 0.35);
      ctx.stroke();
      ctx.restore();
    }

    for (const r of this.rings) {
      const a = Math.max(0, r.life / r.maxLife);
      ctx.save();
      ctx.globalAlpha = a * 0.85;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth * a;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save();
      if (p.type === 'cloud') {
        ctx.globalAlpha = a * 0.36;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.2 - a * 0.35), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const b of this.bolts) {
      const a = Math.max(0, b.life / b.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 3.5;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 14;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      b.segments.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    for (const ft of this.floatingTexts) {
      const a = Math.min(1, (ft.life / ft.maxLife) * 1.6);
      const pop = ft.life > ft.maxLife * 0.8 ? 1.24 : 1.0;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `900 ${Math.round(14.5 * ft.scale * pop)}px "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(7, 9, 16, 0.92)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }
}
