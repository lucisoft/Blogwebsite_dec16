import { useEffect, useRef, useState } from 'react';
import { admin } from '../api.js';

const EVENTS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'];
const WARN_SECONDS = 60;

/**
 * Logs the admin out after `minutes` without any mouse, keyboard or touch activity.
 * - warns for the last 60 seconds ("stay logged in?")
 * - sends a heartbeat to the server every 4 minutes while the person is active, so the
 *   server-side idle clock (which is the one that really counts) stays in step
 */
export function useIdle(minutes, onTimeout) {
  const last = useRef(Date.now());
  const [left, setLeft] = useState(null); // seconds left while the warning is showing

  useEffect(() => {
    const mark = () => { if (left === null) last.current = Date.now(); };
    EVENTS.forEach((e) => window.addEventListener(e, mark, { passive: true }));

    const tick = setInterval(() => {
      const idleS = (Date.now() - last.current) / 1000;
      const remain = minutes * 60 - idleS;
      if (remain <= 0) { onTimeout(); return; }
      setLeft(remain <= WARN_SECONDS ? Math.ceil(remain) : null);
    }, 1000);

    const beat = setInterval(() => {
      if (Date.now() - last.current < 4 * 60_000) admin.me().catch(() => {});
    }, 4 * 60_000);

    return () => { EVENTS.forEach((e) => window.removeEventListener(e, mark)); clearInterval(tick); clearInterval(beat); };
  }, [minutes, onTimeout, left]);

  const stay = () => { last.current = Date.now(); setLeft(null); admin.me().catch(() => {}); };
  return { left, stay };
}
