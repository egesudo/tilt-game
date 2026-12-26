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

  // Parkur: a floating path (board.floor = 'path'). A ball this far below the path top has fallen.
  path: { thickness: 0.6, fallDepth: 1.5, minWidth: 1.0 },

  // Tilt
  maxTiltSpeedDeg: 200,
  defaultMaxTiltDeg: 45,
  hardMaxTiltDeg: 90,
  visualTiltFactor: 0.5,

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

  // Ghosts (spec 2026-12-23-ghost)
  /**
   * Sound and feel. Speeds are units/s, measured with solver/feel.run.ts on 2026-12-23 over every solved level
   * (solution + 10 random runs each): wall p95 8.16, landing p95 1.88, rolling p90 6.03.
   */
  audio: {
    /** A wall hit this fast is full strength (wall p95). */
    hitFullSpeed: 8.2,
    /** Below this a wall hit is silent (0.055 × full, the listening page's 0.6 / 11). */
    hitMinSpeed: 0.45,
    /** A landing this fast is full strength (landing p95). */
    landFullSpeed: 1.9,
    /** Landings need a firmer drop: 0.25 × full. */
    landMinSpeed: 0.47,
    /** Rolling this fast is full level (rolling p90). */
    rollFullSpeed: 6,
    /** A wall hit at least this strong shakes the camera. */
    shakeAt: 0.55,
    /** Most sounds playing at once. */
    voices: 24,
    /** Most rolling balls heard at once. */
    rollVoices: 3,
    /** The win tune waits for the goal sound. */
    winDelayS: 0.45,
    /** The record run follows the win tune. */
    recordDelayS: 0.7,
  },
  /** Goal particle ring and camera shake (off with reduced effects). */
  fx: {
    burstCount: 14,
    burstMs: 600,
    /** Ring speed, units/s. */
    burstSpeed: 2.2,
    shakeMs: 150,
    /** Largest camera offset, world units (the board is about 10 wide). */
    shakeMax: 0.03,
  },
  /** Hit and rolling observation (sound): read-only, never changes the physics. */
  feel: {
    /** A contact normal with |y| above this is floor (up) or ceiling (down). */
    verticalNormal: 0.7,
    /** Approach speed (units/s) below which a new contact is no hit. */
    minSpeed: 0.15,
    /** The same ball and surface cannot hit again within this. */
    cooldownMs: 50,
    /** Contact distance at or below which a manifold point counts as touching. */
    touchDist: 0.01,
  },
  ui: {
    /** How long "New place: …!" stays on screen after a win opens a place. */
    /** Menu demo: rest after a win before the next level. */
    demoPauseMs: 1500,
    /** Menu demo: a level still running after this (the script drifted on this device) is skipped. */
    demoMaxMs: 30_000,
  },
  // Race against a rival (Plan 7b; spec 2026-12-25 §5)
  race: {
    /** Rival target finish = star time × pace. */
    pace: { easy: 1.7, medium: 1.3, hard: 1.0 },
    /** Each solution key moves by up to this much (ms). */
    jitterMs: { easy: 200, medium: 140, hard: 80 },
    /** Chance per key change of a short hesitation (zero tilt held). */
    hesitateChance: { easy: 0.35, medium: 0.2, hard: 0.08 },
    /** Uniform range of one hesitation (ms). */
    hesitateMs: [250, 700] as [number, number],
    /** Chance that an attempt is a mistake (a trap or a fall shown on the tape); ×moverFactor on levels with movers or spinners. */
    mistakeChance: { easy: 0.35, medium: 0.2, hard: 0.08 },
    moverFactor: 1.5,
    maxMistakes: 3,
    /** A mistake is a failing copy at this many times the difficulty's error size. */
    mistakeScale: 2.5,
    /** Variants tried per error size when looking for a winning (or, for a mistake, a failing) attempt. */
    searchTries: 4,
    /** The ghost is hidden this long between a mistake and the next attempt. */
    restartGapMs: 700,
    /** A run longer than target × this is regenerated. */
    capFactor: 2,
    maxRuns: 6,
    /** An error-free run ends within ±this share of the target. */
    cleanBand: 0.15,
    /** Fallback: the "thinking" wait is rounded up to these steps. */
    waitStepMs: 100,
    /** One attempt longer than this counts as a mistake. */
    maxAttemptMs: 40_000,
    countdownStepMs: 1000,
    /** "Rakip hazırlanıyor" shows when the rival takes longer than this. */
    prepareHintMs: 300,
    rivalColor: 0xff8a00,
    rivalOpacity: 0.5,
  },

  ghost: {
    opacity: 0.35,
    /** Silver ball of the personal-best ghost (--ghost token). */
    record: 0x7fa8ff,
    /** Silver ball of the solution ghost. */
    solution: 0xb89cff,
    /** Length of the solution ghost's fading trail. */
    trailMs: 600,
    /** Failures on one level before "Nasıl yapılır?" appears. */
    failThreshold: 5,
  },

  // Diorama look (spec 2026-12-22-diorama-look)
  look: {
    /** Camera angle from vertical. */
    pitchDeg: 46,
    /** World units covered by one texture tile. */
    tileUnits: 2,
    /** How deep holes look (visual only; capture is decided by rules/capture.ts). */
    holeDepth: 0.6,
    /** Height between the felt's contour lines on hills and pits. */
    contourStep: 0.15,
    /** Smallest contour line width, in height units (lines are at least ~1 px on screen). */
    contourWidth: 0.004,
    /** Largest corner radius of rounded boxes. */
    bevel: 0.12,
    tiers: {
      high: { shadowMapSize: 2048, shadowRadius: 6, physical: true, textureSize: 512, maxDpr: 3 },
      low: { shadowMapSize: 1024, shadowRadius: 2, physical: false, textureSize: 256, maxDpr: 1.5 },
    },
    /** Draw order on the floor: zones lowest, then pads, grooves, rings, holes (spec §8). */
    layer: { zone: 2, pad: 10, groove: 11, ring: 12, hole: 13, ghost: 20 },
    /** Auto-downgrade: below minFps for windowMs in a row → one step down; gaps longer than maxGapMs reset. */
    governor: { minFps: 50, windowMs: 2000, maxGapMs: 1000 },
    light: {
      exposure: 0.9,
      envIntensity: 0.45,
      hemiSky: 0xfff8ee,
      hemiGround: 0x9fb9a7,
      hemiIntensity: 0.55,
      sunColor: 0xffeed6,
      sunIntensity: 2.6,
      sunPos: [-9, 10, 5],
      shadowBias: -0.0004,
      shadowNormalBias: 0.02,
    },
  },
} as const;
