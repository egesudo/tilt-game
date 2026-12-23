import { defineConfig } from 'vitest/config';

/** `npm run solve`: runs the solving bot (not part of `npm test`). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['solver/**/*.run.ts'],
    testTimeout: 60 * 60 * 1000,
    /** The per-level report (times, moves, suggested par) is the point of the run. */
    silent: false,
  },
});
