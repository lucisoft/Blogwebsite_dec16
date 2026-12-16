import { useEffect, useRef } from 'react';
import { useSite } from '../site.jsx';

// name = key in the ad_slots table. cls = size class (lb, rect, tall, feed, inart).
// Shows nothing if the slot is switched off in the admin. Shows a dashed placeholder
// while developing, and a real AdSense unit once a publisher id and slot id are saved.
export default function AdSlot({ name, cls }) {
  const { slots, settings, consent } = useSite();
  const s = slots[name];
  const ref = useRef(null);
  const pid = settings.publisher_id;
  const live = !!(pid && s?.slot_id && consent !== 'n');

  useEffect(() => {
    if (!live || !ref.current || ref.current.dataset.done) return;
    ref.current.dataset.done = '1';
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch {}
  }, [live]);

  if (s && !s.enabled) return null;
  if (!live) return import.meta.env.DEV ? <div className={`ad ${cls}`}><span><strong>விளம்பர இடம்</strong>{name}</span></div> : null;
  const fluid = cls === 'feed' || cls === 'inart' || cls === 'lb';
  return (
    <div className={`ad ${cls}`}>
      <ins ref={ref} className="adsbygoogle ad-live" style={{ display: 'block', width: '100%' }}
        data-ad-client={`ca-${pid}`} data-ad-slot={s.slot_id}
        data-ad-format={fluid ? 'auto' : undefined} data-full-width-responsive={fluid ? 'true' : undefined} />
    </div>
  );
}
