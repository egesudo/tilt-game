import { useEffect, useRef, useState } from 'preact/hooks';
import { parseHash, resolveRoute, routeHash, type Route, type ShellCtx } from './router';

/**
 * The current screen, kept in the address bar's hash so the browser and phone back buttons work.
 * At mount the history is seeded with every screen above `initial`, so back always climbs one
 * screen at a time instead of leaving the app.
 */
export function useRoute(initial: Route, seed: Route[], ctx: () => ShellCtx) {
  const [route, setRoute] = useState(initial);
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;

  useEffect(() => {
    const chain = [...seed, initial];
    history.replaceState(null, '', routeHash(chain[0]));
    for (const r of chain.slice(1)) history.pushState(null, '', routeHash(r));
    const onChange = () => {
      const parsed = parseHash(location.hash);
      const r = parsed ? resolveRoute(parsed, ctxRef.current()) : ({ name: 'menu' } as const);
      if (routeHash(r) !== location.hash) history.replaceState(null, '', routeHash(r));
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
    if (o.replace) history.replaceState(null, '', routeHash(r));
    else history.pushState(null, '', routeHash(r));
    setRoute(r);
  };
  const back = () => history.back();
  return { route, navigate, back };
}
