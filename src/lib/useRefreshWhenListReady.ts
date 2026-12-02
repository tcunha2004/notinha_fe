import { useEffect } from 'react';
import { useFetcher, useRevalidator } from 'react-router';
import type { SmartList } from '../types';

/** While the API is still generating the Lista Inteligente (`active`), asks for the list alone every few
 *  seconds, and reloads the screen's data once when it is ready: the screen then changes by itself.
 *  Only the list is polled: a plain revalidation would also reload every purchase and the session each time. */
export function useRefreshWhenListReady(active: boolean, everyMs = 4000) {
  const { load, data } = useFetcher<SmartList>();
  const { revalidate } = useRevalidator();
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => void load('/smart-list'), everyMs);
    return () => clearInterval(timer);
  }, [active, everyMs, load]);
  useEffect(() => {
    if (active && data && (!data.refreshing || data.offline)) void revalidate();
  }, [active, data, revalidate]);
}
