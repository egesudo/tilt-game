export type Vec2 = [number, number];

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

/** Player intent. x > 0 rolls balls right, y > 0 rolls them toward the top of the screen. */
export interface TiltInput {
  x: number;
  y: number;
  engaged: boolean;
  /** Touch: a move ends when the finger lifts (each touch is its own move). */
  instantRelease?: boolean;
}

/**
 * Tilt as an angle vector (radians) in level coordinates.
 * Magnitude = total tilt, direction = the way the board is lowered.
 */
export interface TiltVec {
  x: number;
  y: number;
}
