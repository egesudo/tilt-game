import { describe, expect, it } from 'vitest';
import { blendPose, CameraDirector, farPose, moveFor, type Pose } from '../src/game/engine/intro';

const PLAY: Pose = { pos: [0, 20, 19], target: [0, 0, 0] };
const dist = (p: Pose) => Math.hypot(p.pos[0] - p.target[0], p.pos[1] - p.target[1], p.pos[2] - p.target[2]);
const pitchDeg = (p: Pose) => (Math.asin((p.pos[1] - p.target[1]) / dist(p)) * 180) / Math.PI;

describe('camera intro and win pull-back', () => {
  it('level open plays a 1.5 s intro, a win a 1.2 s outro', () => {
    expect(moveFor('open', false, 100)).toEqual({ kind: 'intro', startMs: 100, durMs: 1500 });
    expect(moveFor('won', false, 100)).toEqual({ kind: 'outro', startMs: 100, durMs: 1200 });
  });

  it('restart and reduced effects play nothing', () => {
    expect(moveFor('restart', false, 0)).toBeNull();
    expect(moveFor('open', true, 0)).toBeNull();
    expect(moveFor('won', true, 0)).toBeNull();
  });

  it('the blend starts far, ends on the play pose and eases', () => {
    const far = farPose(PLAY);
    // Far: lower and further, so the horizon and the place show.
    expect(pitchDeg(far)).toBeLessThan(20);
    expect(dist(far)).toBeGreaterThan(dist(PLAY));
    expect(blendPose(far, PLAY, 0)).toEqual(far);
    expect(blendPose(far, PLAY, 1)).toEqual(PLAY);
    expect(blendPose(far, PLAY, 2)).toEqual(PLAY);
    // Eases: a tenth of the time covers well under a tenth of the way.
    const early = blendPose(far, PLAY, 0.1);
    expect(Math.abs(early.pos[1] - far.pos[1])).toBeLessThan(0.1 * Math.abs(PLAY.pos[1] - far.pos[1]));
  });

  it('an input during the intro ends it at once', () => {
    const cam = new CameraDirector();
    cam.start('open', false, 0);
    expect(cam.pose(PLAY, 300)).not.toEqual(PLAY);
    cam.input();
    expect(cam.pose(PLAY, 316)).toEqual(PLAY);
    expect(cam.active).toBe(false);
  });

  it('the intro hands over to the play pose; the outro holds far', () => {
    const cam = new CameraDirector();
    cam.start('open', false, 0);
    expect(cam.pose(PLAY, 1600)).toEqual(PLAY);
    cam.start('won', false, 2000);
    cam.input(); // an input does not cut the pull-back short
    expect(cam.pose(PLAY, 5000)).toEqual(farPose(PLAY));
    cam.start('restart', false, 6000);
    expect(cam.pose(PLAY, 6001)).toEqual(PLAY);
  });
});
