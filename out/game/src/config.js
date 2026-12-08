// Soccer game configuration - all tuning in one place
// Logical field: 1280x720, renderer scales to window

export const FIELD = {
  width: 1280,
  height: 720,
  // Pitch dimensions (in logical coords)
  pitch: { x: 60, y: 40, w: 1160, h: 640 },
  // Goals
  goal: { width: 8, height: 160, depth: 40 },
  // Center circle
  centerCircle: { radius: 120 },
  // Penalty area
  penaltyArea: { width: 200, height: 320 },
  // Goal area
  goalArea: { width: 80, height: 180 },
};

export const STEP = 1 / 60; // 60 Hz fixed timestep

export const BALL = {
  radius: 10,
  mass: 0.45,
  restitution: 0.6,
  friction: 0.985,
  airFriction: 0.995,
  maxSpeed: 600,
};

export const PLAYER = {
  radius: 16,
  mass: 75,
  maxSpeed: 320,
  acceleration: 1800,
  turnSpeed: 12, // rad/s
  // Kicking
  passPower: 380,
  shootPower: 520,
  kickRange: 28,
  kickCooldown: 0.15,
  // Stamina
  maxStamina: 100,
  staminaDrain: 18, // per second when sprinting
  staminaRegen: 8,  // per second when not sprinting
  minStaminaForSprint: 15,
};

export const TEAM = {
  players: 11,
  formation: '4-4-2',
  colors: {
    home: { primary: '#1e3a8a', secondary: '#ffffff', skin: '#f5d0b5' }, // Blue
    away: { primary: '#dc2626', secondary: '#ffffff', skin: '#e8b4a0' }, // Red
  },
};

export const MATCH = {
  halfDuration: 4 * 60, // 4 minutes per half (240 seconds)
  halfTimeDuration: 15, // seconds
  extraTime: 0,
};

export const AI = {
  reactionDelay: 0.12,
  positionTolerance: 25,
  passThreshold: 120,
  shootThreshold: 220,
  pressureRange: 180,
  supportRange: 200,
};

export const PALETTE = {
  grass: '#1a5c2e',
  grassDark: '#144822',
  grassLight: '#227a3a',
  line: '#ffffff',
  lineFaded: '#cccccc',
  homeKit: '#1e3a8a',
  homeKitLight: '#3b82f6',
  awayKit: '#dc2626',
  awayKitLight: '#ef4444',
  ball: '#ffffff',
  ballPanel: '#1a1a1a',
  uiBg: 'rgba(10, 20, 10, 0.85)',
  uiText: '#f0f5f0',
  uiAccent: '#4ade80',
  staminaFull: '#22c55e',
  staminaMid: '#facc15',
  staminaLow: '#ef4444',
  crowd: '#2d4a2d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

// v2: tuned stamina regen for better pacing