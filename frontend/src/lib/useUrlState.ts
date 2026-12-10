import { useCallback, useEffect } from 'react';
import { useLocation, useSearchParams } from 'react-router';

/**
 * The last query string written, until the router renders it. React Router applies a
 * navigation in a transition, so a second change made before that render (a tab click, then
 * typing) would otherwise start from the old query string and undo the first.
 */
let pending: { pathname: string; search: string } | null = null;

/**
 * Search, sort and filter live in the query string (plan 2.5.5), updated with `replace`
 * so typing doesn't add history entries.
 */
export function useUrlState() {
  const [params, setParams] = useSearchParams();
  const location = useLocation();

  useEffect(() => {
    if (pending && pending.pathname === location.pathname && pending.search === location.search)
      pending = null;
    if (pending && pending.pathname !== location.pathname) pending = null;
  }, [location.pathname, location.search]);

  const set = useCallback(
    (changes: Record<string, string | null>) => {
      const base =
        pending && pending.pathname === location.pathname ? pending.search : location.search;
      const next = new URLSearchParams(base);
      for (const [key, value] of Object.entries(changes)) {
        if (value === null || value === '') next.delete(key);
        else next.set(key, value);
      }
      const text = next.toString();
      pending = { pathname: location.pathname, search: text ? `?${text}` : '' };
      setParams(next, { replace: true });
    },
    [location.pathname, location.search, setParams],
  );

  return { params, set };
}
