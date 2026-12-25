import { describe, expect, it } from 'vitest';
import { ambienceSpec, shouldChirp } from '../src/game/audio/ambience';
import { FeelDirector, type FeelOut } from '../src/game/feel/director';
import { defaultSettings } from '../src/game/store/settings';

describe('place ambience', () => {
  it('each place has its own ambience', () => {
    const sky = ambienceSpec('sky');
    const mountain = ambienceSpec('mountain');
    const space = ambienceSpec('space');
    // Sky: wind only. Mountain: a softer breeze and distant birds. Space: a deep hum.
    expect(sky.noise).not.toBeNull();
    expect(sky.drone).toBeNull();
    expect(sky.birdsPerSec).toBe(0);
    expect(mountain.birdsPerSec).toBeGreaterThan(0);
    expect(mountain.noise!.gain).toBeLessThan(sky.noise!.gain);
    expect(space.drone).not.toBeNull();
    expect(Math.max(...space.drone!.freqs)).toBeLessThan(120);
    expect(space.birdsPerSec).toBe(0);
  });

  it('ambience follows the music rule', () => {
    const calls: string[] = [];
    const out: FeelOut = {
      unlock: () => {}, suspend: () => {}, resume: () => {}, setVolumes: () => {}, play: () => {}, roll: () => {},
      setMusic: (on) => calls.push(`music:${on}`), setAmbience: (id) => calls.push(`amb:${id}`), ambienceCue: () => {}, state: 'running',
    };
    const d = new FeelDirector(out, { shake: () => {}, burst: () => {} }, () => {});
    d.setSettings({ ...defaultSettings('tr'), musicVolume: 0 });
    d.setPlace('space');
    d.unlock();
    // The place is handed over, but with the music slider at 0 the bus that carries ambience stays off.
    expect(calls).toContain('amb:space');
    expect(calls).not.toContain('music:true');
    d.setSettings({ ...defaultSettings('tr'), musicVolume: 0.4 });
    expect(calls).toContain('music:true');
    d.visibility(true);
    expect(calls[calls.length - 1]).toBe('music:false');
  });

  it('the plain backdrop plays no ambience', () => {
    const calls: string[] = [];
    const out: FeelOut = {
      unlock: () => {}, suspend: () => {}, resume: () => {}, setVolumes: () => {}, play: () => {}, roll: () => {},
      setMusic: () => {}, setAmbience: (id) => calls.push(`amb:${id}`), ambienceCue: () => {}, state: 'running',
    };
    const d = new FeelDirector(out, { shake: () => {}, burst: () => {} }, () => {});
    d.setPlace('sky');
    d.setPlace('plain');
    expect(calls).toEqual(['amb:sky', 'amb:null']);
  });

  it('life cues play only while music may', () => {
    const cues: string[] = [];
    const out: FeelOut = {
      unlock: () => {}, suspend: () => {}, resume: () => {}, setVolumes: () => {}, play: () => {}, roll: () => {},
      setMusic: () => {}, setAmbience: () => {}, ambienceCue: (k) => cues.push(k), state: 'running',
    };
    const d = new FeelDirector(out, { shake: () => {}, burst: () => {} }, () => {});
    d.setSettings({ ...defaultSettings('tr'), musicVolume: 0 });
    d.unlock();
    d.ambienceCue('eagle');
    expect(cues).toEqual([]);
    d.setSettings({ ...defaultSettings('tr'), musicVolume: 0.4 });
    d.ambienceCue('eagle');
    d.ambienceCue('rock');
    expect(cues).toEqual(['eagle']);
    d.visibility(true);
    d.ambienceCue('birds');
    expect(cues).toEqual(['eagle']);
  });

  it('birds stay quiet while the sound is suspended', () => {
    // A call or Siri suspends audio with the tab still visible; chirps queued then would all play at once on resume.
    expect(shouldChirp('running', 0, 0.15)).toBe(true);
    expect(shouldChirp('suspended', 0, 0.15)).toBe(false);
    expect(shouldChirp('interrupted', 0, 0.15)).toBe(false);
    expect(shouldChirp('running', 0.99, 0.15)).toBe(false);
  });
});
