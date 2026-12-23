import { useEffect, useRef, useState } from 'preact/hooks';
import { parseHash, resolveRoute, routeHash, type Route, type ShellCtx } from './router';

/** Marks history entries this app made, so a reload knows the way back is already there. */
const OURS = { tilt: true };

/**
 * The current screen, kept in the address bar's hash so the browser and phone back buttons work.
 * At mount the history is seeded with every screen above `initial`, so back always climbs one
 * screen at a time instead of leaving the app. A reload keeps the entries it already has.
 */
export function useRoute(initial: Route, seed: Route[], ctx: () => ShellCtx) {
  const [route, setRoute] = useState(initial);
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;

  useEffect(() => {
    if ((history.state as typeof OURS | null)?.tilt) {
      history.replaceState(OURS, '', routeHash(initial));
    } else {
      const chain = [...seed, initial];
      history.replaceState(OURS, '', routeHash(chain[0]));
      for (const r of chain.slice(1)) history.pushState(OURS, '', routeHash(r));
    }
    const onChange = () => {
      const parsed = parseHash(location.hash);
      const r = parsed ? resolveRoute(parsed, ctxRef.current()) : ({ name: 'menu' } as const);
      if (routeHash(r) !== location.hash) history.replaceState(OURS, '', routeHash(r));
      setRoute((cur) => (routeHash(cur) === routeHash(r) ? cur : r));
    };
    window.addEventListener('hashchange', onChange);
    window.addEventListener('popstate', onChange);
    return () => {
      window.removeEventListener('hashchange', onChange);
      window.removeEventListener('popstate', onChange);
    };
  }, []);

  const navigate = (r: Route, o: { replace?: boolean } = {}) => {
    if (o.replace) history.replaceState(OURS, '', routeHash(r));
    else history.pushState(OURS, '', routeHash(r));
    setRoute(r);
  };
  const back = () => history.back();
  return { route, navigate, back };
}
