import type { LevelData } from '../game/level/schema';
import type { LoadOptions } from '../game/replay/autopilot';
import type { SimEvent } from '../game/sim/simulation';
import type { Keyframes, Solutions } from '../levels/solutions';

export interface DemoItem {
  level: LevelData;
  keys: Keyframes;
}

/** What the demo needs from Game. */
export interface DemoHost {
  loadLevel(level: LevelData, opts: LoadOptions): void;
  on(cb: (e: SimEvent) => void): () => void;
  timeMs(): number;
}

/** The levels that have a solution, in level order. */
export function demoItems(levels: LevelData[], sol: Solutions): DemoItem[] {
  return levels.flatMap((level) => (sol[level.id] ? [{ level, keys: sol[level.id].keys }] : []));
}

/**
 * Plays the items one after another behind the menu, looping. A win rests `pauseMs`; a failure,
 * an autoRestart (a ball fell off the board) or a run past `maxMs` (the script drifted on this
 * device) skips on at once. `still` shows the
 * first board without playing. The returned stop() cancels everything, including a load that is
 * still waiting for `items`.
 */
export function runDemo(
  host: DemoHost,
  items: Promise<DemoItem[]>,
  opts: { still: boolean; pauseMs: number; maxMs: number },
): () => void {
  let stopped = false;
  let index = 0;
  let list: DemoItem[] = [];
  let pending: ReturnType<typeof setTimeout> | 0 = 0;
  let watchdog: ReturnType<typeof setInterval> | 0 = 0;
  let off: (() => void) | null = null;

  const play = () => {
    clearTimeout(pending);
    pending = 0;
    const item = list[index % list.length];
    host.loadLevel(item.level, { autopilot: item.keys, still: opts.still, menu: true });
  };
  const next = () => {
    index = (index + 1) % list.length;
    play();
  };

  void items.then((got) => {
    if (stopped || got.length === 0) return;
    list = got;
    play();
    if (opts.still) return;
    off = host.on((e) => {
      if (e.type === 'levelWon' && !pending) pending = setTimeout(next, opts.pauseMs);
      // A ball off the board restarts the level: in the demo that means the script drifted, so move on.
      else if (e.type === 'levelFailed' || e.type === 'autoRestart') next();
    });
    watchdog = setInterval(() => {
      if (!pending && host.timeMs() > opts.maxMs) next();
    }, 500);
  }, () => {});

  return () => {
    stopped = true;
    clearTimeout(pending);
    clearInterval(watchdog);
    off?.();
    off = null;
  };
}
