export const LOGICAL_W = 450;
export const LOGICAL_H = 800;

// Top 36% Forge Pit (Physics Stacking Arena)
export const PIT_LEFT = 22;
export const PIT_RIGHT = 428;
export const PIT_TOP = 56;
export const DANGER_Y = 98;
export const PIT_FLOOR = 278;
export const DANGER_LIMIT = 3.0;

// Middle 45% Hex Grid (Radius 3 = 37 cells)
export const GRID_TOP = 282;
export const GRID_BOTTOM = 648;
export const GRID_CX = 225;
export const GRID_CY = 468;
export const GRID_RADIUS = 3;
export const HEX_SIZE = 29.8;

// Bottom 19% Piece Tray
export const TRAY_TOP = 650;
export const TRAY_CY = 727;
export const TRAY_SLOTS_X = [82, 225, 368];
export const TRAY_SCALE = 0.56;

export const ELEMENTS = {
  fire: {
    id: 'fire', name: 'Lửa', icon: '🔥',
    color: '#FF4D2D', light: '#FFA58A', core: '#FFF1C9', dark: '#8C1B08', edge: '#5E1004',
    glow: 'rgba(255, 77, 45, 0.72)',
    shotDmg: 12, clearDmg: 22
  },
  ice: {
    id: 'ice', name: 'Băng', icon: '❄️',
    color: '#00E5FF', light: '#8FF4FF', core: '#EBFFFF', dark: '#005A6E', edge: '#003542',
    glow: 'rgba(0, 229, 255, 0.72)',
    shotDmg: 10, clearDmg: 19
  },
  lightning: {
    id: 'lightning', name: 'Sét', icon: '⚡',
    color: '#FFD600', light: '#FFF08A', core: '#FFFFE6', dark: '#806400', edge: '#4D3B00',
    glow: 'rgba(255, 214, 0, 0.75)',
    shotDmg: 11, clearDmg: 20
  },
  metal: {
    id: 'metal', name: 'Kim Loại', icon: '⚙️',
    color: '#C0C8D8', light: '#E8EEFA', core: '#FFFFFF', dark: '#57627A', edge: '#30384A',
    glow: 'rgba(192, 200, 216, 0.65)',
    shotDmg: 15, clearDmg: 26
  }
};

export const ELEMENT_KEYS = ['fire', 'ice', 'lightning', 'metal'];

export const PIECE_SHAPES = [
  { id: 'single',    size: 1, weight: 1.25, cells: [[0, 0]] },
  { id: 'duo_h',     size: 2, weight: 1.55, cells: [[0, 0], [1, 0]] },
  { id: 'duo_d1',    size: 2, weight: 1.55, cells: [[0, 0], [0, 1]] },
  { id: 'duo_d2',    size: 2, weight: 1.55, cells: [[0, 0], [-1, 1]] },
  { id: 'tri_h',     size: 3, weight: 1.35, cells: [[-1, 0], [0, 0], [1, 0]] },
  { id: 'tri_d1',    size: 3, weight: 1.35, cells: [[0, -1], [0, 0], [0, 1]] },
  { id: 'tri_d2',    size: 3, weight: 1.35, cells: [[1, -1], [0, 0], [-1, 1]] },
  { id: 'tri_c1',    size: 3, weight: 1.25, cells: [[0, 0], [1, 0], [0, 1]] },
  { id: 'tri_c2',    size: 3, weight: 1.25, cells: [[0, 0], [1, -1], [1, 0]] },
  { id: 'tri_v1',    size: 3, weight: 1.10, cells: [[0, 0], [1, 0], [1, -1]] },
  { id: 'tri_v2',    size: 3, weight: 1.10, cells: [[0, 0], [0, 1], [-1, 1]] },
  { id: 'quad_dia1', size: 4, weight: 0.90, cells: [[0, 0], [1, 0], [0, 1], [-1, 1]] },
  { id: 'quad_dia2', size: 4, weight: 0.90, cells: [[0, 0], [1, 0], [1, -1], [0, 1]] },
  { id: 'quad_h',    size: 4, weight: 0.85, cells: [[-1, 0], [0, 0], [1, 0], [2, 0]] },
  { id: 'quad_d1',   size: 4, weight: 0.85, cells: [[0, -1], [0, 0], [0, 1], [0, 2]] },
  { id: 'quad_d2',   size: 4, weight: 0.85, cells: [[1, -1], [0, 0], [-1, 1], [-2, 2]] },
  { id: 'quad_y',    size: 4, weight: 0.65, cells: [[0, 0], [1, 0], [-1, 1], [0, -1]] }
];
