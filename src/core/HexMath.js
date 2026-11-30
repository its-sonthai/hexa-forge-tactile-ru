import { GRID_RADIUS, HEX_SIZE } from '../config/constants.js';

export const SQRT3 = Math.sqrt(3);
export const HEX_NEIGHBORS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];

export const HexMath = {
  key(q, r) {
    return `${q},${r}`;
  },

  axialToPixel(q, r, size = HEX_SIZE) {
    return {
      x: size * (SQRT3 * q + (SQRT3 / 2) * r),
      y: size * (1.5 * r)
    };
  },

  pixelToAxial(x, y, size = HEX_SIZE) {
    const q = ((SQRT3 / 3) * x - (1 / 3) * y) / size;
    const r = ((2 / 3) * y) / size;
    return this.axialRound(q, r);
  },

  axialRound(fq, fr) {
    const fs = -fq - fr;
    let rq = Math.round(fq), rr = Math.round(fr), rs = Math.round(fs);
    const qd = Math.abs(rq - fq), rd = Math.abs(rr - fr), sd = Math.abs(rs - fs);
    if (qd > rd && qd > sd) rq = -rr - rs;
    else if (rd > sd) rr = -rq - rs;
    return { q: rq, r: rr };
  },

  isInsideRadius(q, r, radius = GRID_RADIUS) {
    return Math.abs(q) <= radius && Math.abs(r) <= radius && Math.abs(q + r) <= radius;
  },

  generateBoardCoords(radius = GRID_RADIUS) {
    const coords = [];
    for (let r = -radius; r <= radius; r++) {
      const qMin = Math.max(-radius, -r - radius);
      const qMax = Math.min(radius, -r + radius);
      for (let q = qMin; q <= qMax; q++) {
        coords.push({ q, r, key: this.key(q, r) });
      }
    }
    return coords;
  },

  generateAllLines(radius = GRID_RADIUS) {
    const lines = [];
    for (let r = -radius; r <= radius; r++) {
      const l = [];
      for (let q = -radius; q <= radius; q++) if (this.isInsideRadius(q, r, radius)) l.push(this.key(q, r));
      lines.push({ axis: 'r', keys: l });
    }
    for (let q = -radius; q <= radius; q++) {
      const l = [];
      for (let r = -radius; r <= radius; r++) if (this.isInsideRadius(q, r, radius)) l.push(this.key(q, r));
      lines.push({ axis: 'q', keys: l });
    }
    for (let s = -radius; s <= radius; s++) {
      const l = [];
      for (let q = -radius; q <= radius; q++) {
        const r = -q - s;
        if (this.isInsideRadius(q, r, radius)) l.push(this.key(q, r));
      }
      lines.push({ axis: 's', keys: l });
    }
    return lines;
  },

  pieceCentroid(cells, size = HEX_SIZE) {
    let sx = 0, sy = 0;
    for (const [dq, dr] of cells) {
      const p = this.axialToPixel(dq, dr, size);
      sx += p.x;
      sy += p.y;
    }
    return { x: sx / cells.length, y: sy / cells.length };
  }
};
