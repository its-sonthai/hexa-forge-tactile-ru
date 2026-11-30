import {
  LOGICAL_W, LOGICAL_H,
  PIT_LEFT, PIT_RIGHT, PIT_TOP, DANGER_Y, PIT_FLOOR, DANGER_LIMIT,
  GRID_TOP, GRID_BOTTOM, GRID_CX, GRID_CY, HEX_SIZE,
  TRAY_TOP, TRAY_CY, TRAY_SLOTS_X, TRAY_SCALE,
  ELEMENTS, ELEMENT_KEYS, PIECE_SHAPES
} from '../config/constants.js';
import { PERK_POOL } from '../config/perks.js';
import { AudioEngine } from '../services/AudioEngine.js';
import { MobileBridge } from '../services/MobileBridge.js';
import { HexMath, SQRT3 } from '../core/HexMath.js';
import { HexGrid } from '../core/HexGrid.js';
import { EffectsManager } from '../core/EffectsManager.js';
import { ForgePit } from '../core/ForgePit.js';

export class HexaCrusherGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.shell = document.getElementById('game-shell');

    this.audio = new AudioEngine();
    this.mobile = new MobileBridge();
    this.grid = new HexGrid();
    this.effects = new EffectsManager();
    this.pit = new ForgePit();

    this.bestScore = Number(localStorage.getItem('hexaforge_v2_best') || 0);

    this.dom = {
      wave: document.getElementById('hud-wave'),
      score: document.getElementById('hud-score'),
      gold: document.getElementById('hud-gold'),
      level: document.getElementById('hud-level'),
      xpText: document.getElementById('hud-xp-text'),
      xpFill: document.getElementById('xp-fill'),
      heatWrap: document.getElementById('heat-wrap'),
      heatLabel: document.getElementById('heat-label'),
      heatText: document.getElementById('hud-heat-text'),
      heatFill: document.getElementById('heat-fill'),
      elMemory: document.getElementById('element-memory-pill'),
      perkBadges: document.getElementById('perk-badges'),
      banners: document.getElementById('banner-container'),
      perkModal: document.getElementById('perk-modal'),
      perkKicker: document.getElementById('perk-kicker'),
      perkRow: document.getElementById('perk-cards-row'),
      skillsModal: document.getElementById('skills-modal'),
      skillsList: document.getElementById('skills-list'),
      btnCloseSkills: document.getElementById('btn-close-skills'),
      goModal: document.getElementById('gameover-modal'),
      goReason: document.getElementById('go-reason'),
      goWave: document.getElementById('go-wave'),
      goBest: document.getElementById('go-best'),
      goGold: document.getElementById('go-gold'),
      btnRevive: document.getElementById('btn-revive'),
      btnRestart: document.getElementById('btn-restart'),
      btnMute: document.getElementById('btn-mute'),
      btnInfo: document.getElementById('btn-info'),
      infoModal: document.getElementById('info-modal'),
      btnCloseInfo: document.getElementById('btn-close-info')
    };

    this.mobile.init({
      onBackButton: () => this.handleMobileBackButton(),
      onAppPause: () => {
        if (this.drag && this.drag.active) this.drag.active = false;
      }
    });

    this.setupCanvasScaling();
    this.bindEvents();
    this.resetRun();

    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  handleMobileBackButton() {
    if (this.state === 'info') {
      this.dom.infoModal.classList.remove('open');
      this.state = 'playing';
    } else if (this.state === 'skills') {
      this.dom.skillsModal.classList.remove('open');
      this.state = 'playing';
    }
  }

  setupCanvasScaling() {
    const resize = () => {
      const rect = this.shell.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      this.canvas.width = Math.round(rect.width * dpr);
      this.canvas.height = Math.round(rect.height * dpr);
      this.scaleX = this.canvas.width / LOGICAL_W;
      this.scaleY = this.canvas.height / LOGICAL_H;
    };
    resize();
    window.addEventListener('resize', resize);
  }

  resetRun() {
    this.state = 'playing';
    this.time = 0;

    this.score = 0;
    this.gold = 0;
    this.level = 1;
    this.xp = 0;
    this.xpToNext = 65;
    this.revivesLeft = 1;
    this.placedCount = 0;

    this.heat = 0;
    this.timeSinceClear = 0;
    this.comboCount = 0;
    this.overheatTimer = 0;
    this.overheatBurnTick = 0;

    this.recentElement = null;
    this.recentElementTimer = 0;

    this.mods = {
      fireMult: 1.0,
      iceMult: 1.0,
      lightningMult: 1.0,
      metalMult: 1.0,
      reactionMult: 1.0,
      fireSplashRadius: 48,
      brittleBonus: 0.20,
      lightningJumps: 1,
      metalPierce: 1,
      bonusTopShots: 0,
      singleWeightBonus: 0,
      clearFreezeDrop: 0,
      heatGainMult: 1.0,
      overheatDuration: 8.0,
      chainBonus: 0,
      topLaserDmg: 0
    };
    this.pickedPerks = [];
    this.pendingPerkKickers = [];

    this.bolts = [];

    this.drag = {
      active: false,
      slotIndex: -1,
      piece: null,
      pointerId: null,
      pointerType: 'mouse',
      x: 0, y: 0,
      targetX: 0, targetY: 0,
      scale: TRAY_SCALE,
      snapAnchor: null,
      preview: null,
      lastSnapKey: ''
    };

    this.grid.reset();
    this.pit.reset();
    this.effects.particles.length = 0;
    this.effects.rings.length = 0;
    this.effects.bolts.length = 0;
    this.effects.beams.length = 0;
    this.effects.floatingTexts.length = 0;

    this.tray = [null, null, null];
    this.refillTray(true);

    this.dom.perkModal.classList.remove('open');
    this.dom.skillsModal.classList.remove('open');
    this.dom.goModal.classList.remove('open');
    this.dom.infoModal.classList.remove('open');
    this.renderPerkBadges();
    this.updateHUD();
  }

  /* ---------------- SMART PIECE GENERATOR (Solvability Guarantee) ---------------- */
  pickRandomElement() {
    const elRoll = Math.random();
    if (elRoll < 0.28) return 'fire';
    if (elRoll < 0.56) return 'ice';
    if (elRoll < 0.84) return 'lightning';
    return 'metal';
  }

  generatePiece(ensureSmall = false) {
    const candidates = ensureSmall ? PIECE_SHAPES.filter(p => p.size <= 3) : PIECE_SHAPES;
    let total = 0;
    const weights = candidates.map(p => {
      let w = p.weight;
      if (p.size === 1) w += this.mods.singleWeightBonus;
      total += w;
      return w;
    });
    let roll = Math.random() * total;
    let chosen = candidates[0];
    for (let i = 0; i < candidates.length; i++) {
      roll -= weights[i];
      if (roll <= 0) { chosen = candidates[i]; break; }
    }
    return {
      shapeId: chosen.id,
      size: chosen.size,
      cells: chosen.cells,
      element: this.pickRandomElement(),
      spawnAnim: 1.0
    };
  }

  refillTray(isInitial = false) {
    for (let i = 0; i < 3; i++) this.tray[i] = this.generatePiece(isInitial && i === 0);

    // Smart Solvability Guarantee: if the grid has ANY free cell, ensure at least 1 piece in tray fits!
    if (this.grid.hasAnyEmptyCell() && !this.tray.some(p => this.grid.canPlaceAnywhere(p))) {
      const fittable = PIECE_SHAPES.filter(shape => this.grid.canPlaceAnywhere({ cells: shape.cells }));
      if (fittable.length > 0) {
        const picked = fittable[Math.floor(Math.random() * fittable.length)];
        this.tray[0] = {
          shapeId: picked.id,
          size: picked.size,
          cells: picked.cells,
          element: this.pickRandomElement(),
          spawnAnim: 1.0
        };
      }
    }

    if (this.tray[0].element === this.tray[1].element && this.tray[1].element === this.tray[2].element) {
      const others = ELEMENT_KEYS.filter(k => k !== this.tray[0].element);
      this.tray[2].element = others[Math.floor(Math.random() * others.length)];
    }
  }

  checkBoardDeadlock() {
    const rem = this.tray.filter(Boolean);
    if (rem.length === 0) return false;
    for (const p of rem) if (this.grid.canPlaceAnywhere(p)) return false;
    return true;
  }

  /* ---------------- INPUT & POINTERS ---------------- */
  clientToLogical(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * LOGICAL_W,
      y: ((clientY - rect.top) / rect.height) * LOGICAL_H
    };
  }

  bindEvents() {
    this.canvas.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      if (this.state !== 'playing' || this.drag.active) return;
      const pt = this.clientToLogical(e.clientX, e.clientY);
      if (pt.y >= TRAY_TOP - 14) {
        let bestSlot = -1, bestDist = 74;
        for (let i = 0; i < 3; i++) {
          if (!this.tray[i]) continue;
          const d = Math.hypot(pt.x - TRAY_SLOTS_X[i], pt.y - TRAY_CY);
          if (d < bestDist) { bestDist = d; bestSlot = i; }
        }
        if (bestSlot !== -1) {
          this.canvas.setPointerCapture(e.pointerId);
          this.canvas.classList.add('dragging');
          const liftY = e.pointerType === 'touch' ? 72 : 16;
          this.drag.active = true;
          this.drag.slotIndex = bestSlot;
          this.drag.piece = this.tray[bestSlot];
          this.drag.pointerId = e.pointerId;
          this.drag.pointerType = e.pointerType;
          this.drag.x = TRAY_SLOTS_X[bestSlot];
          this.drag.y = TRAY_CY;
          this.drag.targetX = pt.x;
          this.drag.targetY = pt.y - liftY;
          this.drag.scale = TRAY_SCALE;
          this.drag.snapAnchor = null;
          this.drag.preview = null;
          this.drag.lastSnapKey = '';
          this.audio.playPickup();
          this.mobile.hapticLight();
        }
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.drag.active || e.pointerId !== this.drag.pointerId) return;
      const pt = this.clientToLogical(e.clientX, e.clientY);
      const liftY = this.drag.pointerType === 'touch' ? 72 : 16;
      this.drag.targetX = pt.x;
      this.drag.targetY = pt.y - liftY;
    });

    const release = (e) => {
      if (!this.drag.active || e.pointerId !== this.drag.pointerId) return;
      this.canvas.classList.remove('dragging');
      if (this.canvas.hasPointerCapture(e.pointerId)) this.canvas.releasePointerCapture(e.pointerId);

      const { piece, slotIndex, snapAnchor, preview } = this.drag;
      this.drag.active = false;
      this.drag.piece = null;
      this.drag.snapAnchor = null;
      this.drag.preview = null;

      if (snapAnchor && this.grid.canPlace(piece, snapAnchor.q, snapAnchor.r)) {
        this.commitPlacement(piece, slotIndex, snapAnchor.q, snapAnchor.r, preview ? preview.sameElementLinks : 0);
      }
    };

    this.canvas.addEventListener('pointerup', release);
    this.canvas.addEventListener('pointercancel', release);

    this.dom.btnMute.addEventListener('click', () => {
      this.audio.unlock();
      const m = this.audio.toggleMute();
      this.dom.btnMute.textContent = m ? '🔇' : '🔊';
    });
    this.dom.btnInfo.addEventListener('click', () => {
      this.audio.unlock();
      if (this.state === 'playing') { this.state = 'info'; this.dom.infoModal.classList.add('open'); }
    });
    this.dom.btnCloseInfo.addEventListener('click', () => {
      this.dom.infoModal.classList.remove('open');
      if (this.state === 'info') this.state = 'playing';
    });
    this.dom.perkBadges.addEventListener('click', () => {
      this.audio.unlock();
      if (this.state === 'playing') this.openSkillsModal();
    });
    this.dom.btnCloseSkills.addEventListener('click', () => {
      this.dom.skillsModal.classList.remove('open');
      if (this.state === 'skills') this.state = 'playing';
    });
    this.dom.btnRestart.addEventListener('click', () => { this.audio.unlock(); this.resetRun(); });
    this.dom.btnRevive.addEventListener('click', () => { this.audio.unlock(); this.executeRevive(); });
  }

  /* ---------------- COMBAT & REACTIONS ---------------- */
  getElementModMult(element) {
    if (element === 'fire') return this.mods.fireMult;
    if (element === 'ice') return this.mods.iceMult;
    if (element === 'lightning') return this.mods.lightningMult;
    return this.mods.metalMult;
  }

  fireColumnBolt(startX, startY, element, damage, isSuper = false, delay = 0) {
    const isOverheat = this.overheatTimer > 0;
    const finalDmg = Math.round(damage * (isOverheat ? 2.0 : 1.0));
    const pierce = element === 'metal' ? (1 + this.mods.metalPierce) : (isSuper ? 2 : 1);

    this.bolts.push({
      x: startX, y: startY, startY,
      vy: isSuper ? -1180 : -980,
      element, dmg: finalDmg,
      pierceLeft: pierce,
      hitIds: new Set(),
      isSuper, isOverheat, delay
    });
  }

  commitPlacement(piece, slotIndex, q, r, sameElementLinks) {
    this.placedCount++;
    this.tray[slotIndex] = null;
    const placed = this.grid.placePiece(piece, q, r);
    this.audio.playPlaceAndFire(piece.element);
    this.mobile.hapticPlace();

    const el = ELEMENTS[piece.element];
    const synergyMult = 1 + Math.min(1.0, sameElementLinks * 0.25);

    if (this.overheatTimer <= 0) {
      this.heat = Math.min(100, this.heat + placed.length * 3 * this.mods.heatGainMult);
      if (this.heat >= 100) this.activateOverheat();
    }

    placed.forEach((cell, idx) => {
      this.effects.spawnSparks(cell.px, cell.py, el.light, 5, 95);
      const dmg = el.shotDmg * this.getElementModMult(piece.element) * synergyMult;
      this.fireColumnBolt(cell.px, cell.py, piece.element, dmg, false, idx * 0.035);
    });

    if (sameElementLinks > 0) {
      this.effects.spawnDamageText(placed[0].px, placed[0].py - 18, `LIÊN KẾT +${Math.round((synergyMult - 1) * 100)}%`, el.light, 0.85);
    }

    for (let b = 0; b < this.mods.bonusTopShots; b++) {
      const top = this.pit.getHighestBlock();
      if (top) {
        this.fireColumnBolt(top.x, PIT_FLOOR + 8, piece.element, el.shotDmg * this.getElementModMult(piece.element) * 1.15, false, 0.06 + b * 0.05);
      }
    }

    this.score += piece.size * 6;
    this.gainXP(piece.size * 2);

    const { lineCount, clearedList } = this.grid.resolveClears();
    if (lineCount > 0) this.handleLineClear(lineCount, clearedList);

    if (this.tray.every(p => p === null)) this.refillTray(false);
    this.updateHUD();

    if (this.state === 'playing' && this.checkBoardDeadlock()) {
      this.triggerGameOver('BÀN CỜ HẾT CHỖ ĐẶT MẢNH');
    }
  }

  handleLineClear(lineCount, clearedList) {
    this.timeSinceClear = 0;
    this.comboCount = Math.min(8, this.comboCount + 1);
    this.audio.playClear(this.comboCount, lineCount);
    this.mobile.hapticHeavy();
    this.effects.addShake(Math.min(11, 4 + lineCount * 2.6));

    const isOverheat = this.overheatTimer > 0;
    const lineMult = 1 + (lineCount - 1) * 0.35;

    const counts = { fire: 0, ice: 0, lightning: 0, metal: 0 };
    for (const item of clearedList) counts[item.element]++;

    this.score += Math.round(clearedList.length * 18 * lineCount * (isOverheat ? 2 : 1));
    this.gainXP(lineCount * 12 + clearedList.length * 2);

    if (this.mods.clearFreezeDrop > 0) {
      this.pit.dropFreezeTimer = Math.max(this.pit.dropFreezeTimer, this.mods.clearFreezeDrop);
    }

    if (this.mods.topLaserDmg > 0) {
      const top = this.pit.getHighestBlock();
      const sweepY = top ? top.y : DANGER_Y + 26;
      this.effects.spawnBeam(PIT_LEFT, sweepY, PIT_RIGHT, sweepY, '#FF3B5C', 10, 0.32);
      const sweepDmg = Math.round(this.mods.topLaserDmg * (isOverheat ? 2 : 1));
      for (const blk of [...this.pit.blocks]) {
        if (Math.abs(blk.y - sweepY) <= blk.r + 22) this.damageBlock(blk, sweepDmg, '#FF6B8B', true);
      }
    }

    if (!isOverheat) {
      const metalBonus = counts.metal * 5;
      const heatAdd = (24 * lineCount + (this.comboCount > 1 ? 10 : 0) + metalBonus) * this.mods.heatGainMult;
      this.heat = Math.min(100, this.heat + heatAdd);
      if (this.heat >= 100) this.activateOverheat();
    }

    clearedList.forEach((item, idx) => {
      const el = ELEMENTS[item.element];
      this.effects.spawnSparks(item.cell.px, item.cell.py, el.color, 9, 145);
      this.effects.spawnRing(item.cell.px, item.cell.py, el.light, 34, 2.5);
      const dmg = el.clearDmg * this.getElementModMult(item.element) * lineMult;
      this.fireColumnBolt(item.cell.px, item.cell.py, item.element, dmg, true, idx * 0.025);
    });

    const reactiveInClear = ['fire', 'ice', 'lightning'].filter(k => counts[k] > 0);
    const rxSet = new Set(reactiveInClear);
    if (this.recentElement && this.recentElementTimer > 0 && reactiveInClear.length > 0) {
      rxSet.add(this.recentElement);
    }

    const reactions = [];
    if (rxSet.has('fire') && rxSet.has('ice')) reactions.push('steam');
    if (rxSet.has('fire') && rxSet.has('lightning')) reactions.push('overload');
    if (rxSet.has('ice') && rxSet.has('lightning')) reactions.push('superconduct');

    if (reactions.length > 0) {
      for (const rx of reactions) this.triggerForgeReaction(rx, (isOverheat ? 2 : 1) * lineMult);
      this.recentElement = null;
      this.recentElementTimer = 0;
    } else if (reactiveInClear.length === 1) {
      this.recentElement = reactiveInClear[0];
      this.recentElementTimer = 3.0;
    }

    if (lineCount >= 2) this.showBanner(`⚡ COMBO ×${lineCount} HÀNG!`, '#FFD600');
  }

  triggerForgeReaction(type, dmgMult) {
    const rxMult = dmgMult * this.mods.reactionMult;
    this.audio.playReaction(type);
    this.mobile.hapticHeavy();
    this.effects.addShake(10);
    this.score += 130;

    if (type === 'steam') {
      this.showBanner('💨 BÃO HƠI NƯỚC — LÀM CHẬM RƠI 50%!', '#5EEAD4');
      this.effects.spawnSteamCloud(LOGICAL_W / 2, 180, 28);
      this.pit.dropSlowTimer = Math.max(this.pit.dropSlowTimer, 4.0);
      const dmg = Math.round(32 * rxMult);
      for (const b of [...this.pit.blocks]) {
        b.brittleTimer = Math.max(b.brittleTimer, 4.0);
        b.vy -= 65;
        this.damageBlock(b, dmg, '#7DF9FF', true);
      }
    } else if (type === 'overload') {
      this.showBanner('💥 QUÁ TẢI NỔ — 2.5× PHÁ ĐỈNH HỐ!', '#FF6B2D');
      const target = this.pit.getHighestBlock();
      const bx = target ? target.x : LOGICAL_W / 2;
      const by = target ? target.y : 165;
      this.effects.spawnRing(bx, by, '#FF4D2D', 105, 6);
      this.effects.spawnRing(bx, by, '#FFD600', 68, 4);
      this.effects.spawnSparks(bx, by, '#FF7A2D', 28, 230);

      if (target) {
        const blastDmg = Math.round(52 * 2.5 * rxMult);
        for (const b of [...this.pit.blocks]) {
          const dist = Math.hypot(b.x - bx, b.y - by);
          if (b.id === target.id) this.damageBlock(b, blastDmg, '#FFD600', true, 1.35);
          else if (dist < 102) this.damageBlock(b, Math.round(blastDmg * 0.55), '#FF884D', true, 1.05);
        }
      }
    } else if (type === 'superconduct') {
      const maxTargets = 4 + this.mods.chainBonus;
      this.showBanner(`⚡ SIÊU DẪN — SÉT XUYÊN ${maxTargets} KHỐI!`, '#A5F3FC');
      const sorted = [...this.pit.blocks].sort((a, b) => a.y - b.y);
      const chosen = sorted.slice(0, maxTargets);
      const dmg = Math.round(48 * rxMult);

      let px = LOGICAL_W / 2, py = PIT_FLOOR;
      if (chosen.length === 0) {
        this.effects.spawnLightningBolt(px, py, LOGICAL_W * 0.35, 140, '#67E8F9');
        this.effects.spawnLightningBolt(px, py, LOGICAL_W * 0.65, 130, '#FFD600');
      }
      for (const b of chosen) {
        this.effects.spawnLightningBolt(px, py, b.x, b.y, '#67E8F9');
        this.effects.spawnLightningBolt(px, py, b.x, b.y, '#FFD600');
        this.effects.spawnSparks(b.x, b.y, '#00E5FF', 10, 150);
        b.brittleTimer = Math.max(b.brittleTimer, 3.0);
        this.damageBlock(b, dmg, '#67E8F9', true, 1.15);
        px = b.x; py = b.y;
      }
    }
  }

  activateOverheat() {
    this.overheatTimer = this.mods.overheatDuration;
    this.overheatBurnTick = 0.28;
    this.audio.playOverheat();
    this.mobile.hapticHeavy();
    this.effects.addShake(10);
    this.showBanner('🔥 OVERHEAT! ×2 SÁT THƯƠNG & LÒ LỬA ĐỐT HỐ!', '#FF4D2D');
    this.effects.spawnRing(GRID_CX, GRID_CY, '#FF4D2D', 220, 6);
  }

  damageBlock(block, rawAmount, color = '#FFFFFF', isCrit = false, textScale = 1.0) {
    if (!block || block.hp <= 0) return;
    const brittleMult = block.brittleTimer > 0 ? (1 + this.mods.brittleBonus) : 1.0;
    const dmg = Math.max(1, Math.round(rawAmount * brittleMult));
    block.hp -= dmg;
    block.hitFlash = 1.0;

    this.effects.spawnDamageText(
      block.x, block.y - block.r * 0.5,
      isCrit ? `${dmg}!` : `${dmg}`,
      color, isCrit ? Math.max(1.12, textScale) : textScale
    );

    if (block.hp <= 0) {
      const idx = this.pit.blocks.indexOf(block);
      if (idx !== -1) this.pit.blocks.splice(idx, 1);

      this.audio.playBlockHit(true);
      this.gold += block.gold;
      this.score += block.gold * 14;
      this.effects.spawnSparks(block.x, block.y, block.color, block.isBoss ? 30 : 14, 180);
      this.effects.spawnRing(block.x, block.y, block.core, block.r * 2.2, 3);
      this.gainXP(block.xp);

      if (block.isBomb) {
        this.effects.addShake(8);
        this.mobile.hapticHeavy();
        this.effects.spawnRing(block.x, block.y, '#FF4D2D', 92, 5);
        this.effects.spawnSparks(block.x, block.y, '#FFD600', 22, 210);
        const bombDmg = Math.round((38 + this.pit.wave * 8) * (this.overheatTimer > 0 ? 2 : 1));
        for (const other of [...this.pit.blocks]) {
          if (Math.hypot(other.x - block.x, other.y - block.y) < 92) {
            this.damageBlock(other, bombDmg, '#FFD600', true, 1.15);
          }
        }
      }
      this.updateHUD();
    } else {
      this.audio.playBlockHit(false);
    }
  }

  gainXP(amount) {
    this.xp += amount;
    if (this.xp >= this.xpToNext && this.state === 'playing') {
      this.xp -= this.xpToNext;
      this.level++;
      this.xpToNext = Math.round(this.xpToNext * 1.32 + 22);
      this.openPerkModal(`THĂNG CẤP LV.${this.level}`);
    }
  }

  /* ---------------- PERKS, ACTIVE SKILLS LOADOUT & GAME OVER ---------------- */
  openPerkModal(kickerText) {
    if (this.state === 'perk') { this.pendingPerkKickers.push(kickerText); return; }
    if (this.state !== 'playing') return;
    this.state = 'perk';
    this.drag.active = false;
    this.audio.playPerkOpen();

    this.dom.perkKicker.textContent = kickerText;
    this.dom.perkRow.innerHTML = '';

    const choices = [...PERK_POOL].sort(() => Math.random() - 0.5).slice(0, 3);
    choices.forEach((perk) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'perk-card';
      card.style.setProperty('--card-accent', perk.accent);
      card.innerHTML = `
        <div class="perk-rarity">${perk.rarity}</div>
        <div class="perk-icon-ring">${perk.icon}</div>
        <div class="perk-name">${perk.name}</div>
        <div class="perk-desc">${perk.desc}</div>
        <div class="perk-pick-cta">Chọn</div>
      `;
      card.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.playClear(3, 1);
        this.mobile.hapticPlace();
        perk.apply(this);
        this.pickedPerks.push(perk);
        this.renderPerkBadges();
        this.dom.perkModal.classList.remove('open');
        this.state = 'playing';
        this.updateHUD();
        if (this.pendingPerkKickers.length > 0) this.openPerkModal(this.pendingPerkKickers.shift());
      });
      this.dom.perkRow.appendChild(card);
    });

    this.dom.perkModal.classList.add('open');
  }

  openSkillsModal() {
    this.state = 'skills';
    this.dom.skillsList.innerHTML = '';
    if (this.pickedPerks.length === 0) {
      this.dom.skillsList.innerHTML = '<div class="skills-empty">Chưa có kỹ năng nào. Hãy phá khối lên Level hoặc qua mỗi 2 Wave để chọn Kỹ Năng!</div>';
    } else {
      const grouped = new Map();
      for (const p of this.pickedPerks) {
        const prev = grouped.get(p.id);
        if (prev) prev.count++;
        else grouped.set(p.id, { perk: p, count: 1 });
      }
      for (const { perk, count } of grouped.values()) {
        const row = document.createElement('div');
        row.className = 'skill-row';
        row.style.borderLeftColor = perk.accent;
        row.innerHTML = `
          <div class="skill-row-icon">${perk.icon}</div>
          <div class="skill-row-body">
            <div class="skill-row-title">${perk.name} <span class="skill-lv">Lv.${count}</span></div>
            <div class="skill-row-desc">${perk.desc}</div>
          </div>
        `;
        this.dom.skillsList.appendChild(row);
      }
    }
    this.dom.skillsModal.classList.add('open');
  }

  renderPerkBadges() {
    const counts = new Map();
    for (const p of this.pickedPerks) counts.set(p.icon, (counts.get(p.icon) || 0) + 1);
    this.dom.perkBadges.innerHTML = '';
    if (counts.size === 0) {
      const empty = document.createElement('span');
      empty.className = 'perk-mini-badge dim';
      empty.textContent = '✨ Kỹ năng (0)';
      this.dom.perkBadges.appendChild(empty);
      return;
    }
    for (const [icon, cnt] of counts.entries()) {
      const s = document.createElement('span');
      s.className = 'perk-mini-badge';
      s.textContent = cnt > 1 ? `${icon}×${cnt}` : icon;
      this.dom.perkBadges.appendChild(s);
    }
  }

  triggerGameOver(reason) {
    if (this.state === 'gameover') return;
    this.state = 'gameover';
    this.drag.active = false;
    this.audio.playGameOver();
    this.mobile.hapticWarning();

    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      localStorage.setItem('hexaforge_v2_best', String(this.bestScore));
    }

    this.dom.goReason.textContent = reason;
    this.dom.goWave.textContent = this.pit.wave;
    this.dom.goBest.textContent = this.bestScore.toLocaleString('vi-VN');
    this.dom.goGold.textContent = this.gold.toLocaleString('vi-VN');

    if (this.revivesLeft > 0) {
      this.dom.btnRevive.disabled = false;
      this.dom.btnRevive.textContent = '🔥 Hồi Sinh (Xóa 50% lưới & Thổi bay nửa đống khối)';
    } else {
      this.dom.btnRevive.disabled = true;
      this.dom.btnRevive.textContent = 'Đã sử dụng Hồi Sinh trong lượt này';
    }
    this.dom.goModal.classList.add('open');
  }

  executeRevive() {
    if (this.revivesLeft <= 0) return;
    this.revivesLeft--;
    this.dom.goModal.classList.remove('open');
    this.state = 'playing';

    const removedHexes = this.grid.clearHalfBoard();
    for (const item of removedHexes) this.effects.spawnSparks(item.px, item.py, ELEMENTS[item.element].color, 7, 140);

    const blastedBlocks = this.pit.blastTopHalf();
    for (const b of blastedBlocks) {
      this.effects.spawnSparks(b.x, b.y, b.color, 12, 180);
      this.effects.spawnRing(b.x, b.y, '#FFD600', b.r * 2, 3);
    }
    this.pit.dropFreezeTimer = Math.max(this.pit.dropFreezeTimer, 3.0);

    if (this.checkBoardDeadlock()) {
      this.tray[0] = { shapeId: 'single', size: 1, cells: [[0, 0]], element: 'fire', spawnAnim: 1.0 };
    }

    this.audio.playOverheat();
    this.mobile.hapticHeavy();
    this.effects.addShake(10);
    this.showBanner('🔥 HỒI SINH LÒ RÈN!', '#FFD600');
    this.updateHUD();
  }

  showBanner(text, color) {
    const div = document.createElement('div');
    div.className = 'callout-banner';
    div.style.color = color;
    div.textContent = text;
    this.dom.banners.appendChild(div);
    setTimeout(() => div.remove(), 1650);
  }

  updateHUD() {
    this.dom.wave.textContent = this.pit.wave;
    this.dom.score.textContent = this.score.toLocaleString('vi-VN');
    this.dom.gold.textContent = this.gold.toLocaleString('vi-VN');
    this.dom.level.textContent = this.level;
    this.dom.xpText.textContent = `${Math.floor(this.xp)}/${this.xpToNext}`;
    this.dom.xpFill.style.width = `${Math.min(100, (this.xp / this.xpToNext) * 100)}%`;

    if (this.overheatTimer > 0) {
      this.dom.heatWrap.classList.add('overheat');
      this.dom.heatLabel.textContent = '🔥 OVERHEAT ×2';
      this.dom.heatText.textContent = `${this.overheatTimer.toFixed(1)}s`;
      this.dom.heatFill.style.width = `${(this.overheatTimer / this.mods.overheatDuration) * 100}%`;
    } else {
      this.dom.heatWrap.classList.remove('overheat');
      this.dom.heatLabel.textContent = 'NHIỆT LÒ RÈN';
      this.dom.heatText.textContent = `${Math.round(this.heat)}%`;
      this.dom.heatFill.style.width = `${this.heat}%`;
    }

    if (this.recentElement && this.recentElementTimer > 0) {
      const el = ELEMENTS[this.recentElement];
      this.dom.elMemory.classList.add('active');
      this.dom.elMemory.style.borderColor = el.color;
      this.dom.elMemory.style.color = el.light;
      this.dom.elMemory.textContent = `${el.icon} Chờ phản ứng (${this.recentElementTimer.toFixed(1)}s)`;
    } else {
      this.dom.elMemory.classList.remove('active');
    }
  }

  /* ---------------- UPDATE LOOP ---------------- */
  update(dt) {
    this.time += dt;
    if (this.state !== 'playing') {
      this.effects.update(dt, this.overheatTimer > 0);
      return;
    }

    for (const p of this.tray) if (p && p.spawnAnim > 0) p.spawnAnim = Math.max(0, p.spawnAnim - dt * 5);

    if (this.drag.active && this.drag.piece) {
      const lerp = Math.min(1, dt * 28);
      this.drag.x += (this.drag.targetX - this.drag.x) * lerp;
      this.drag.y += (this.drag.targetY - this.drag.y) * lerp;
      this.drag.scale += (1.0 - this.drag.scale) * Math.min(1, dt * 20);

      const snap = this.grid.findSnapAnchor(this.drag.piece, this.drag.x, this.drag.y);
      this.drag.snapAnchor = snap;
      if (snap) {
        const sk = `${snap.q},${snap.r}`;
        if (sk !== this.drag.lastSnapKey) {
          this.drag.lastSnapKey = sk;
          this.audio.playSnapTick();
          this.mobile.hapticSnap();
        }
        this.drag.preview = this.grid.previewClears(this.drag.piece, snap.q, snap.r);
      } else {
        this.drag.lastSnapKey = '';
        this.drag.preview = null;
      }
    }

    if (this.recentElementTimer > 0) {
      this.recentElementTimer = Math.max(0, this.recentElementTimer - dt);
      if (this.recentElementTimer === 0) this.recentElement = null;
    }

    if (this.overheatTimer > 0) {
      this.overheatTimer = Math.max(0, this.overheatTimer - dt);
      this.overheatBurnTick -= dt;
      if (this.overheatBurnTick <= 0) {
        this.overheatBurnTick = 0.58;
        const burnDmg = Math.round(11 * this.mods.fireMult);
        for (const b of [...this.pit.blocks]) {
          b.burnTimer = 0.9;
          this.effects.spawnSparks(b.x, b.y, '#FF5E2B', 3, 70);
          this.damageBlock(b, burnDmg, '#FF8C42', false, 0.85);
        }
      }
      if (this.overheatTimer === 0) this.heat = 0;
    } else {
      this.timeSinceClear += dt;
      if (this.timeSinceClear > 6.0 && this.heat > 0) this.heat = Math.max(0, this.heat - dt * 3.8);
      if (this.timeSinceClear > 6.5) this.comboCount = 0;
    }

    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const bolt = this.bolts[i];
      if (bolt.delay > 0) { bolt.delay -= dt; continue; }

      const prevY = bolt.y;
      bolt.y += bolt.vy * dt;
      const el = ELEMENTS[bolt.element];

      for (const b of [...this.pit.blocks]) {
        if (b.hp <= 0 || bolt.hitIds.has(b.id)) continue;
        const hitHalfW = b.r + (bolt.isSuper ? 10 : 7);
        if (Math.abs(bolt.x - b.x) <= hitHalfW && bolt.y <= b.y + b.r && prevY >= b.y - b.r) {
          bolt.hitIds.add(b.id);
          bolt.pierceLeft--;

          this.effects.spawnBeam(bolt.x, PIT_FLOOR, bolt.x, b.y, el.color, bolt.isSuper ? 7 : 4, 0.14);
          this.effects.spawnSparks(bolt.x, b.y + b.r * 0.4, el.color, bolt.isSuper ? 10 : 6, 130);
          b.vy = Math.min(b.vy, bolt.element === 'metal' ? -135 : -75);

          if (bolt.element === 'fire') {
            b.burnTimer = Math.max(b.burnTimer, 2.2);
            b.burnTick = 0.5;
            for (const nb of [...this.pit.blocks]) {
              if (nb.id !== b.id && Math.hypot(nb.x - b.x, nb.y - b.y) <= b.r + nb.r + this.mods.fireSplashRadius) {
                this.damageBlock(nb, Math.round(bolt.dmg * 0.45), '#FFA58A', false, 0.85);
              }
            }
          } else if (bolt.element === 'ice') {
            b.brittleTimer = Math.max(b.brittleTimer, 3.5);
            this.pit.dropSlowTimer = Math.max(this.pit.dropSlowTimer, 1.2);
          } else if (bolt.element === 'lightning') {
            const nearby = this.pit.blocks
              .filter(nb => nb.id !== b.id && nb.hp > 0 && Math.hypot(nb.x - b.x, nb.y - b.y) < 115)
              .sort((u, v) => Math.hypot(u.x - b.x, u.y - b.y) - Math.hypot(v.x - b.x, v.y - b.y))
              .slice(0, this.mods.lightningJumps);
            let lx = b.x, ly = b.y;
            for (const nb of nearby) {
              this.effects.spawnLightningBolt(lx, ly, nb.x, nb.y, '#FFD600');
              this.damageBlock(nb, Math.round(bolt.dmg * 0.65), '#FFF08A', false, 0.9);
              lx = nb.x; ly = nb.y;
            }
          }

          this.damageBlock(b, bolt.dmg, bolt.isOverheat ? '#FFD600' : el.light, bolt.isSuper || bolt.isOverheat);
          if (bolt.pierceLeft <= 0) { this.bolts.splice(i, 1); break; }
        }
      }

      if (this.bolts[i] === bolt && bolt.y < PIT_TOP - 10) {
        this.effects.spawnSparks(bolt.x, PIT_TOP + 6, el.light, 4, 80);
        this.bolts.splice(i, 1);
      }
    }

    this.pit.update(
      dt,
      () => this.triggerGameOver('HỐ LÒ RÈN BỊ TRÀN ĐẦY!'),
      (clearedWave) => {
        const nextWave = clearedWave + 1;
        this.gold += 18 + clearedWave * 6;
        this.showBanner(`⚔️ WAVE ${nextWave} — ĐỢT KHỐI MỚI!`, '#FFD600');
        this.pit.setupWave(nextWave);
        if (clearedWave % 2 === 0 && (this.state === 'playing' || this.state === 'perk')) {
          this.openPerkModal(`HOÀN THÀNH WAVE ${clearedWave}`);
        }
      },
      () => { this.audio.playDangerTick(); this.mobile.hapticWarning(); },
      (burningBlock) => {
        const burnDmg = Math.max(3, Math.round(5 * this.mods.fireMult));
        this.damageBlock(burningBlock, burnDmg, '#FF8C42', false, 0.78);
      }
    );

    this.grid.update(dt);
    this.effects.update(dt, this.overheatTimer > 0);
    this.updateHUD();
  }

  /* ---------------- RENDERING ---------------- */
  drawHexPath(ctx, cx, cy, r, flatTop = false) {
    ctx.beginPath();
    const offset = flatTop ? 0 : -30;
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 180) * (60 * i + offset);
      const px = cx + r * Math.cos(a), py = cy + r * Math.sin(a);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  drawElementRune(ctx, cx, cy, r, element) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = Math.max(1.3, r * 0.085);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const s = r * 0.34;
    if (element === 'fire') {
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.15);
      ctx.quadraticCurveTo(s * 0.95, 0, 0, s * 0.95);
      ctx.quadraticCurveTo(-s * 0.95, 0, 0, -s * 1.15);
      ctx.fill();
    } else if (element === 'ice') {
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * -s, Math.sin(a) * -s);
        ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s);
        ctx.stroke();
      }
    } else if (element === 'lightning') {
      ctx.beginPath();
      ctx.moveTo(s * 0.25, -s * 1.05);
      ctx.lineTo(-s * 0.45, 0.05 * s);
      ctx.lineTo(s * 0.12, 0.05 * s);
      ctx.lineTo(-s * 0.28, s * 1.05);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.85);
      ctx.lineTo(s * 0.85, 0);
      ctx.lineTo(0, s * 0.85);
      ctx.lineTo(-s * 0.85, 0);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  drawBevelHex(ctx, cx, cy, size, element, opts = {}) {
    const el = ELEMENTS[element];
    const r = size - 2.1;
    const depth = opts.lifted ? 6.5 : 3.6;
    const alpha = opts.alpha !== undefined ? opts.alpha : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    if (opts.lifted) {
      ctx.shadowColor = el.glow; ctx.shadowBlur = 22; ctx.shadowOffsetY = 10;
    } else if (!opts.ghost) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
    }
    if (!opts.ghost) {
      this.drawHexPath(ctx, cx, cy + depth, r);
      ctx.fillStyle = el.edge;
      ctx.fill();
    }
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;

    this.drawHexPath(ctx, cx, cy, r);
    const grad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    grad.addColorStop(0, el.light);
    grad.addColorStop(0.45, el.color);
    grad.addColorStop(1, el.dark);
    ctx.fillStyle = grad;
    ctx.fill();

    this.drawHexPath(ctx, cx, cy - 0.5, r * 0.72);
    const inner = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.25, 1, cx, cy, r * 0.75);
    inner.addColorStop(0, el.core);
    inner.addColorStop(0.35, el.color);
    inner.addColorStop(1, el.dark);
    ctx.fillStyle = inner;
    ctx.fill();

    this.drawHexPath(ctx, cx, cy, r - 0.6);
    ctx.strokeStyle = opts.highlight ? '#FFFFFF' : 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = opts.highlight ? 2.4 : 1.1;
    ctx.stroke();

    if (!opts.ghost) this.drawElementRune(ctx, cx, cy - 0.5, r, element);
    ctx.restore();
  }

  drawForgePit(ctx, targetingColumns, targetedBlockIds) {
    const bg = ctx.createLinearGradient(0, PIT_TOP, 0, PIT_FLOOR);
    bg.addColorStop(0, '#090C15');
    bg.addColorStop(0.75, '#111728');
    bg.addColorStop(1, this.overheatTimer > 0 ? '#2C1414' : '#181E33');
    ctx.fillStyle = bg;
    ctx.fillRect(PIT_LEFT, PIT_TOP, PIT_RIGHT - PIT_LEFT, PIT_FLOOR - PIT_TOP);

    if (this.pit.dropFreezeTimer > 0) {
      ctx.fillStyle = 'rgba(0, 229, 255, 0.08)';
      ctx.fillRect(PIT_LEFT, PIT_TOP, PIT_RIGHT - PIT_LEFT, PIT_FLOOR - PIT_TOP);
    }

    if (targetingColumns.length > 0) {
      ctx.save();
      for (const col of targetingColumns) {
        const el = ELEMENTS[col.element];
        const lg = ctx.createLinearGradient(0, PIT_FLOOR, 0, col.stopY);
        lg.addColorStop(0, el.glow);
        lg.addColorStop(1, 'rgba(255, 255, 255, 0.06)');
        ctx.fillStyle = lg;
        ctx.fillRect(col.x - 10, col.stopY, 20, PIT_FLOOR - col.stopY);

        ctx.strokeStyle = el.light;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(col.x, col.cellY);
        ctx.lineTo(col.x, col.stopY);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    ctx.save();
    const dangerRatio = Math.min(1, this.pit.dangerTimer / DANGER_LIMIT);
    const dangerPulse = dangerRatio > 0 ? (0.55 + 0.45 * Math.sin(this.time * 16)) : 0.38;

    if (dangerRatio > 0) {
      ctx.fillStyle = `rgba(255, 46, 84, ${0.14 + dangerRatio * 0.22})`;
      ctx.fillRect(PIT_LEFT, PIT_TOP, PIT_RIGHT - PIT_LEFT, DANGER_Y - PIT_TOP);
    }

    ctx.strokeStyle = dangerRatio > 0
      ? `rgba(255, 46, 84, ${0.7 + dangerPulse * 0.3})`
      : 'rgba(255, 77, 94, 0.42)';
    ctx.lineWidth = dangerRatio > 0 ? 2.6 : 1.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(PIT_LEFT, DANGER_Y);
    ctx.lineTo(PIT_RIGHT, DANGER_Y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = '900 9.5px "Segoe UI", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    if (dangerRatio > 0) {
      const left = Math.max(0, DANGER_LIMIT - this.pit.dangerTimer).toFixed(1);
      ctx.fillStyle = '#FF3B5C';
      ctx.fillText(`⚠ TRÀN HỐ SAU ${left}s!`, PIT_RIGHT - 6, DANGER_Y - 3);
    } else if (this.pit.dropFreezeTimer > 0) {
      ctx.fillStyle = '#38BDF8';
      ctx.fillText(`🧊 ĐÓNG BĂNG (${this.pit.dropFreezeTimer.toFixed(1)}s)`, PIT_RIGHT - 6, DANGER_Y - 3);
    } else {
      ctx.fillStyle = 'rgba(255, 110, 130, 0.65)';
      ctx.fillText('DANGER LINE', PIT_RIGHT - 6, DANGER_Y - 3);
    }
    ctx.restore();

    this.pit.draw(ctx, this.time, targetedBlockIds);

    ctx.save();
    ctx.strokeStyle = this.overheatTimer > 0 ? '#FF6A2D' : 'rgba(192, 200, 216, 0.26)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(PIT_LEFT, PIT_TOP);
    ctx.lineTo(PIT_LEFT, PIT_FLOOR);
    ctx.lineTo(PIT_RIGHT, PIT_FLOOR);
    ctx.lineTo(PIT_RIGHT, PIT_TOP);
    ctx.stroke();

    for (let q = -3; q <= 3; q++) {
      const vx = GRID_CX + q * HEX_SIZE * SQRT3;
      ctx.fillStyle = this.overheatTimer > 0 ? 'rgba(255, 110, 45, 0.65)' : 'rgba(192, 200, 216, 0.22)';
      ctx.fillRect(vx - 11, PIT_FLOOR - 2, 22, 4);
    }
    ctx.restore();
  }

  drawHexBoard(ctx) {
    const isOverheat = this.overheatTimer > 0;

    ctx.save();
    this.drawHexPath(ctx, GRID_CX, GRID_CY, HEX_SIZE * 6.45, true);
    const boardBg = ctx.createRadialGradient(GRID_CX, GRID_CY, 25, GRID_CX, GRID_CY, HEX_SIZE * 6.5);
    if (isOverheat) {
      boardBg.addColorStop(0, 'rgba(56, 18, 12, 0.92)');
      boardBg.addColorStop(1, 'rgba(22, 11, 16, 0.92)');
    } else {
      boardBg.addColorStop(0, 'rgba(20, 27, 45, 0.9)');
      boardBg.addColorStop(1, 'rgba(12, 16, 28, 0.9)');
    }
    ctx.fillStyle = boardBg;
    ctx.fill();

    if (isOverheat) {
      const pulse = 0.65 + 0.35 * Math.sin(this.time * 14);
      ctx.strokeStyle = `rgba(255, ${Math.round(95 + pulse * 120)}, 35, 0.96)`;
      ctx.lineWidth = 4.5 + pulse * 2.4;
      ctx.shadowColor = '#FF4D2D';
      ctx.shadowBlur = 26;
      ctx.stroke();
      if (Math.random() < 0.32) {
        const ang = Math.random() * Math.PI * 2;
        const pr = HEX_SIZE * 6.0;
        this.effects.spawnSparks(GRID_CX + Math.cos(ang) * pr, GRID_CY + Math.sin(ang) * pr * 0.88, Math.random() < 0.5 ? '#FF4D2D' : '#FFD600', 1, 55);
      }
    } else {
      ctx.strokeStyle = 'rgba(192, 200, 216, 0.16)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();

    const preview = this.drag.active ? this.drag.preview : null;
    const clearingKeys = preview && preview.lineCount > 0 ? preview.clearedKeys : null;
    const pulseGlow = 0.55 + 0.45 * Math.sin(this.time * 13);

    for (const cell of this.grid.cells.values()) {
      ctx.save();
      this.drawHexPath(ctx, cell.px, cell.py, HEX_SIZE - 2.2);
      ctx.fillStyle = '#141A2B';
      ctx.fill();
      ctx.strokeStyle = 'rgba(192, 200, 216, 0.11)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      this.drawHexPath(ctx, cell.px, cell.py + 1.1, HEX_SIZE - 4.4);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      if (cell.element) {
        const popScale = cell.placeAnim > 0 ? 1 + Math.sin(cell.placeAnim * Math.PI) * 0.14 : 1;
        this.drawBevelHex(ctx, cell.px, cell.py, HEX_SIZE * popScale, cell.element, {
          highlight: Boolean(clearingKeys && clearingKeys.has(cell.key))
        });
      }
      if (cell.clearFlash > 0) {
        ctx.save();
        ctx.globalAlpha = cell.clearFlash * 0.75;
        this.drawHexPath(ctx, cell.px, cell.py, HEX_SIZE - 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.restore();
      }
    }

    if (this.drag.active && this.drag.snapAnchor && this.drag.piece) {
      const { q, r } = this.drag.snapAnchor;
      const piece = this.drag.piece;
      for (const [dq, dr] of piece.cells) {
        const cell = this.grid.cells.get(HexMath.key(q + dq, r + dr));
        if (cell) {
          this.drawBevelHex(ctx, cell.px, cell.py, HEX_SIZE, piece.element, {
            ghost: true, alpha: 0.48, highlight: Boolean(clearingKeys)
          });
        }
      }
    }

    if (clearingKeys) {
      ctx.save();
      for (const k of clearingKeys) {
        const cell = this.grid.cells.get(k);
        if (!cell) continue;
        this.drawHexPath(ctx, cell.px, cell.py, HEX_SIZE - 1.4);
        ctx.strokeStyle = `rgba(255, 240, 140, ${0.55 + pulseGlow * 0.45})`;
        ctx.lineWidth = 2.8;
        ctx.shadowColor = '#FFD600';
        ctx.shadowBlur = 14;
        ctx.stroke();
      }

      if (preview.elementsInClear.size >= 2 || (this.recentElement && this.recentElementTimer > 0)) {
        const els = new Set(preview.elementsInClear);
        if (this.recentElement && this.recentElementTimer > 0) els.add(this.recentElement);
        let rxHits = 0, rxLabel = '';
        if (els.has('fire') && els.has('ice')) { rxLabel = '💨 BÃO HƠI NƯỚC!'; rxHits++; }
        if (els.has('fire') && els.has('lightning')) { rxLabel = '💥 QUÁ TẢI NỔ!'; rxHits++; }
        if (els.has('ice') && els.has('lightning')) { rxLabel = '⚡ SIÊU DẪN!'; rxHits++; }
        if (rxHits >= 2) rxLabel = '🌟 ĐẠI PHẢN ỨNG NGUYÊN TỐ!';
        if (rxLabel) {
          ctx.shadowBlur = 0;
          ctx.font = '900 11px "Segoe UI", sans-serif';
          const tw = ctx.measureText(rxLabel).width + 20;
          ctx.fillStyle = 'rgba(11, 14, 23, 0.92)';
          ctx.beginPath();
          ctx.roundRect(GRID_CX - tw / 2, GRID_TOP + 3, tw, 22, 11);
          ctx.fill();
          ctx.strokeStyle = '#FFD600';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = '#FFD600';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(rxLabel, GRID_CX, GRID_TOP + 14.5);
        }
      }
      ctx.restore();
    }

    if (this.placedCount === 0 && !this.drag.active) {
      const bob = Math.sin(this.time * 4.5) * 4;
      ctx.save();
      ctx.font = '700 11.5px "Segoe UI", sans-serif';
      ctx.fillStyle = 'rgba(238, 245, 255, 0.9)';
      ctx.textAlign = 'center';
      ctx.fillText('▲ Kéo mảnh vào cột bất kỳ để bắn thẳng lên phá khối! ▲', GRID_CX, GRID_BOTTOM - 8 + bob);
      ctx.restore();
    }
  }

  drawPieceTray(ctx) {
    const grad = ctx.createLinearGradient(0, TRAY_TOP, 0, LOGICAL_H);
    grad.addColorStop(0, 'rgba(18, 24, 39, 0.96)');
    grad.addColorStop(1, '#090C14');
    ctx.fillStyle = grad;
    ctx.fillRect(0, TRAY_TOP, LOGICAL_W, LOGICAL_H - TRAY_TOP);

    ctx.strokeStyle = 'rgba(192, 200, 216, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(16, TRAY_TOP);
    ctx.lineTo(LOGICAL_W - 16, TRAY_TOP);
    ctx.stroke();

    for (let i = 0; i < 3; i++) {
      const sx = TRAY_SLOTS_X[i], sy = TRAY_CY;
      ctx.save();
      ctx.fillStyle = 'rgba(11, 14, 23, 0.65)';
      ctx.strokeStyle = 'rgba(192, 200, 216, 0.1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(sx - 60, sy - 52, 120, 104, 14);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      const piece = this.tray[i];
      if (!piece) continue;
      if (this.drag.active && this.drag.slotIndex === i) continue;

      const canFit = this.grid.canPlaceAnywhere(piece);
      const pop = piece.spawnAnim > 0 ? (1 - piece.spawnAnim * 0.45) : 1;
      const size = HEX_SIZE * TRAY_SCALE * pop;
      const centroid = HexMath.pieceCentroid(piece.cells, size);

      for (const [dq, dr] of piece.cells) {
        const p = HexMath.axialToPixel(dq, dr, size);
        this.drawBevelHex(ctx, sx + p.x - centroid.x, sy + p.y - centroid.y, size, piece.element, {
          alpha: canFit ? 1.0 : 0.34
        });
      }
    }
  }

  drawBolts(ctx) {
    for (const bolt of this.bolts) {
      if (bolt.delay > 0) continue;
      const el = ELEMENTS[bolt.element];
      ctx.save();
      ctx.shadowColor = el.color;
      ctx.shadowBlur = 16;

      const tailLen = bolt.isSuper ? 38 : 24;
      const lg = ctx.createLinearGradient(0, bolt.y, 0, bolt.y + tailLen);
      lg.addColorStop(0, el.core);
      lg.addColorStop(0.4, el.color);
      lg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.strokeStyle = lg;
      ctx.lineWidth = bolt.isSuper ? 7.5 : 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bolt.x, bolt.y);
      ctx.lineTo(bolt.x, bolt.y + tailLen);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(bolt.x, bolt.y, bolt.isSuper ? 5.2 : 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawDraggedPiece(ctx) {
    if (!this.drag.active || !this.drag.piece) return;
    const piece = this.drag.piece;
    const size = HEX_SIZE * this.drag.scale;
    const centroid = HexMath.pieceCentroid(piece.cells, size);
    for (const [dq, dr] of piece.cells) {
      const p = HexMath.axialToPixel(dq, dr, size);
      this.drawBevelHex(ctx, this.drag.x + p.x - centroid.x, this.drag.y + p.y - centroid.y, size, piece.element, { lifted: true });
    }
  }

  render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.scaleX, this.scaleY);

    if (this.effects.screenShake > 0.1) {
      const s = this.effects.screenShake;
      ctx.translate((Math.random() - 0.5) * s * 1.4, (Math.random() - 0.5) * s * 1.4);
    }

    ctx.fillStyle = '#0B0E17';
    ctx.fillRect(-16, -16, LOGICAL_W + 32, LOGICAL_H + 32);
    this.effects.drawEmbers(ctx, this.overheatTimer > 0);

    const targetingColumns = [];
    const targetedBlockIds = new Set();
    if (this.drag.active && this.drag.preview && this.drag.piece) {
      for (const cell of this.drag.preview.targetCells) {
        const hits = this.pit.getBlocksInColumn(cell.px, 11);
        const firstHit = hits[0] || null;
        if (firstHit) targetedBlockIds.add(firstHit.id);
        targetingColumns.push({
          x: cell.px, cellY: cell.py,
          stopY: firstHit ? firstHit.y : PIT_TOP + 6,
          element: this.drag.piece.element
        });
      }
    }

    this.drawForgePit(ctx, targetingColumns, targetedBlockIds);
    this.drawHexBoard(ctx);
    this.drawPieceTray(ctx);
    this.drawBolts(ctx);
    this.effects.drawForeground(ctx);
    this.drawDraggedPiece(ctx);

    ctx.restore();
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.update(dt);
    this.render();
    requestAnimationFrame((t) => this.loop(t));
  }
}
