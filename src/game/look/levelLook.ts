/**
 * Plan 8: every level's plain look. Worlds 1–3 sit on a light pastel of their own; the Parkur worlds
 * (and the lab) are always cream, and each Parkur level paints its path in its own colour.
 */
export interface Look {
  /** The backdrop, #rrggbb. */
  bg: string;
  /** The path's colour on a Parkur level; null where there is no path. */
  path: string | null;
}

/** The cream of tokens.css (--bg) and PALETTE.bg. */
export const CREAM = '#F4F1EA';
export const CREAM_LOOK: Look = { bg: CREAM, path: null };

/** Light pastels, evenly spread round the wheel; neighbours in the list sit far apart on it. */
export const BACKDROPS: readonly string[] = [
  '#F4DBD2', '#D2EBF4', '#E5F4D2', '#E1D2F4', '#D2F4E8',
  '#F4D2DE', '#D2D7F4', '#F4EFD2', '#F4D2F2', '#D2F4D4',
];

/** Parkur 4-1 … 5-10: one hue step (18°) per level, darker where a hue would fade into the cream. */
export const PATHS: readonly string[] = [
  '#33B6C1', '#5EA7D4', '#5E83D4', '#5E60D4', '#7F5ED4', '#A35ED4', '#C65ED4', '#D45EBE', '#D45E9B', '#D45E77',
  '#D4685E', '#D48B5E', '#CDA142', '#ADAB2E', '#90B530', '#6AB931', '#43BD32', '#32BD4C', '#32BD76', '#31B99C',
];

export function levelLook(levelId: string): Look {
  const m = /^w(\d)-(\d\d)$/.exec(levelId);
  if (!m) return CREAM_LOOK;
  const w = Number(m[1]) - 1;
  const i = Number(m[2]) - 1;
  if (w >= 3) return { bg: CREAM, path: PATHS[(w - 3) * 10 + i] ?? null };
  return { bg: BACKDROPS[(w * 3 + i) % BACKDROPS.length]!, path: null };
}

const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((k) => lin(parseInt(hex.slice(k, k + 2), 16) / 255));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};

/** WCAG contrast ratio of two #rrggbb colours. */
export function contrastRatio(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => p - q);
  return (y! + 0.05) / (x! + 0.05);
}
