import { useEffect } from 'react';
import { useRevalidator } from 'react-router';

/** Reloads the route's data every few seconds while `active`, e.g. while the API is still generating
 *  the Lista Inteligente: the screen then changes by itself when it is ready. */
export function useRevalidateWhile(active: boolean, everyMs = 4000) {
  const { revalidate } = useRevalidator();
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => void revalidate(), everyMs);
    return () => clearInterval(timer);
  }, [active, everyMs, revalidate]);
}
