/** "TILT!" — a ball on a tilted board over the wordmark, exclamation mark in coral (spec 6.3). */
export function Logo({ size = 120 }: { size?: number }) {
  return (
    <div class="logo" role="img" aria-label="TILT!">
      <svg width={size} height={size * 0.62} viewBox="0 0 120 74" aria-hidden="true">
        <defs>
          <radialGradient id="logo-ball" cx="35%" cy="30%" r="70%">
            <stop offset="0" stop-color="#FFFFFF" />
            <stop offset="0.55" stop-color="#C9CED4" />
            <stop offset="1" stop-color="#8E96A0" />
          </radialGradient>
        </defs>
        <g transform="rotate(-12 60 46)">
          <rect x="10" y="40" width="100" height="16" rx="8" fill="var(--board-edge)" />
          <rect x="10" y="34" width="100" height="16" rx="8" fill="var(--board)" />
        </g>
        <circle cx="44" cy="27" r="13" fill="url(#logo-ball)" />
      </svg>
      <span class="logo-word" aria-hidden="true">TILT<span class="bang">!</span></span>
    </div>
  );
}
