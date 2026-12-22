/** Every tunable number in the game lives here (spec 5.3). */
export const CONFIG = {
  // Physics
  physicsDt: 1 / 120,
  maxStepsPerFrame: 8,
  gravity: 9.81,
  ballRadius: 0.3,
  ballDensity: 8.84, // mass ≈ 1.0 for r = 0.3
  ballFriction: 0.5,
  ballRestitution: 0.25,
  ballAngularDamping: 0.15,
  ballLinearDamping: 0.05,
  wallRestitution: 0.35,
  rubberRestitution: 0.85,
  metalFriction: 0.15,
  lidGap: 0.3,
  wallThickness: 0.5,

  // Tilt
  maxTiltSpeedDeg: 200,
  defaultMaxTiltDeg: 45,
  hardMaxTiltDeg: 90,
  visualTiltFactor: 0.35,

  // Holes
  captureSpeed: 2.4,
  holePullRadiusFactor: 1.3,
  holePullForce: 2.0,
  sinkMs: 300,

  // Obstacles
  bumperKickSpeed: 6,
  bumperCooldownMs: 120,
  bumperContactSlop: 0.03,
  bumperHeight: 0.5,
  bumperFlashMs: 180,
  terrainCellsPerUnit: 4,
  /** Height at which terrain shading reaches its lightest/darkest colour. */
  terrainShadeHeight: 0.6,
  spinnerHeight: 0.5,
  zones: {
    ice: { friction: 0.02, linearDamping: 0, angularDamping: 0.02 },
    sand: { linearDamping: 2.5, angularDamping: 2.5 },
    rubber: { restitution: 0.85 },
  },
  boosterAccel: 14,
  spinnerWidth: 0.3,
  /** Board walls reach this far below the floor so a pit next to a wall can never open a gap. */
  wallFootY: -2,
  /** Deepest the floor may go (one full pit); walls reach well below it. */
  minFloorY: -1.5,

  // Input
  gyroGain: 2.0,
  gyroDeadzoneDeg: 1.5,
  gyroAlpha: 0.25,
  joystickRadiusPx: 90,
  keyboardRampSec: 0.25,

  // Moves
  moveThresholdDeg: 3,
  moveReleaseMs: 250,

  // HUD
  hudHz: 10,
} as const;
