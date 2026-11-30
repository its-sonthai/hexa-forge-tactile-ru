import { GRID_CX, GRID_CY, GRID_RADIUS, HEX_SIZE } from '../config/constants.js';
import { HexMath, HEX_NEIGHBORS } from './HexMath.js';

export class HexGrid {
  constructor() {
    this.coords = HexMath.generateBoardCoords(GRID_RADIUS);
    this.lines = HexMath.generateAllLines(GRID_RADIUS);
    this.cells = new Map();
    this.reset();
  }

  reset() {
    this.cells.clear();
    for (const c of this.coords) {
      const p = HexMath.axialToPixel(c.q, c.r, HEX_SIZE);
      this.cells.set(c.key, {
        q: c.q, r: c.r, key: c.key,
        px: GRID_CX + p.x,
        py: GRID_CY + p.y,
        element: null,
        placeAnim: 0,
        clearFlash: 0
      });
    }
  }

  hasAnyEmptyCell() {
    for (const cell of this.cells.values()) {
      if (cell.element === null) return true;
    }
    return false;
  }

  canPlace(piece, anchorQ, anchorR) {
    for (const [dq, dr] of piece.cells) {
      const cell = this.cells.get(HexMath.key(anchorQ + dq, anchorR + dr));
      if (!cell || cell.element !== null) return false;
    }
    return true;
  }

  canPlaceAnywhere(piece) {
    if (!piece) return false;
    for (const cell of this.cells.values()) {
      if (this.canPlace(piece, cell.q, cell.r)) return true;
    }
    return false;
  }

  findSnapAnchor(piece, visualCenterX, visualCenterY) {
    const centroid = HexMath.pieceCentroid(piece.cells, HEX_SIZE);
    const approx = HexMath.pixelToAxial(visualCenterX - centroid.x - GRID_CX, visualCenterY - centroid.y - GRID_CY, HEX_SIZE);
    const candidates = [[0, 0], ...HEX_NEIGHBORS];
    let best = null;
    let bestDist = HEX_SIZE * 1.18;

    for (const [dq, dr] of candidates) {
      const q = approx.q + dq, r = approx.r + dr;
      if (!this.canPlace(piece, q, r)) continue;
      const p = HexMath.axialToPixel(q, r, HEX_SIZE);
      const tx = GRID_CX + p.x + centroid.x;
      const ty = GRID_CY + p.y + centroid.y;
      const dist = Math.hypot(tx - visualCenterX, ty - visualCenterY);
      if (dist < bestDist) {
        bestDist = dist;
        best = { q, r };
      }
    }
    return best;
  }

  previewClears(piece, anchorQ, anchorR) {
    const virtualFilled = new Map();
    const targetCells = [];
    for (const [dq, dr] of piece.cells) {
      const k = HexMath.key(anchorQ + dq, anchorR + dr);
      virtualFilled.set(k, piece.element);
      targetCells.push(this.cells.get(k));
    }

    const clearedKeys = new Set();
    const elementsInClear = new Set();
    let lineCount = 0;

    for (const line of this.lines) {
      let full = true;
      for (const k of line.keys) {
        if (this.cells.get(k).element === null && !virtualFilled.has(k)) {
          full = false;
          break;
        }
      }
      if (full) {
        lineCount++;
        for (const k of line.keys) {
          clearedKeys.add(k);
          const el = virtualFilled.has(k) ? virtualFilled.get(k) : this.cells.get(k).element;
          if (el) elementsInClear.add(el);
        }
      }
    }

    const countedNeighbors = new Set();
    for (const [dq, dr] of piece.cells) {
      const cq = anchorQ + dq, cr = anchorR + dr;
      for (const [nq, nr] of HEX_NEIGHBORS) {
        const nk = HexMath.key(cq + nq, cr + nr);
        if (virtualFilled.has(nk)) continue;
        const nb = this.cells.get(nk);
        if (nb && nb.element === piece.element) countedNeighbors.add(nk);
      }
    }

    return { lineCount, clearedKeys, elementsInClear, targetCells, sameElementLinks: countedNeighbors.size };
  }

  placePiece(piece, anchorQ, anchorR) {
    const placed = [];
    for (const [dq, dr] of piece.cells) {
      const cell = this.cells.get(HexMath.key(anchorQ + dq, anchorR + dr));
      cell.element = piece.element;
      cell.placeAnim = 1.0;
      placed.push(cell);
    }
    return placed;
  }

  resolveClears() {
    const clearedMap = new Map();
    let lineCount = 0;
    for (const line of this.lines) {
      let full = true;
      for (const k of line.keys) {
        if (this.cells.get(k).element === null) { full = false; break; }
      }
      if (full) {
        lineCount++;
        for (const k of line.keys) {
          if (!clearedMap.has(k)) {
            const cell = this.cells.get(k);
            clearedMap.set(k, { cell, element: cell.element });
          }
        }
      }
    }
    const clearedList = Array.from(clearedMap.values());
    for (const item of clearedList) {
      item.cell.element = null;
      item.cell.clearFlash = 1.0;
    }
    return { lineCount, clearedList };
  }

  clearHalfBoard() {
    const occupied = [];
    for (const cell of this.cells.values()) if (cell.element !== null) occupied.push(cell);
    for (let i = occupied.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [occupied[i], occupied[j]] = [occupied[j], occupied[i]];
    }
    const n = Math.ceil(occupied.length * 0.52);
    const removed = [];
    for (let i = 0; i < n; i++) {
      const c = occupied[i];
      removed.push({ px: c.px, py: c.py, element: c.element });
      c.element = null;
      c.clearFlash = 1.0;
    }
    return removed;
  }

  update(dt) {
    for (const cell of this.cells.values()) {
      if (cell.placeAnim > 0) cell.placeAnim = Math.max(0, cell.placeAnim - dt * 5.2);
      if (cell.clearFlash > 0) cell.clearFlash = Math.max(0, cell.clearFlash - dt * 3.0);
    }
  }
}
