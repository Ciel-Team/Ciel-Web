import { useEffect, useState } from 'react';
import { useUi } from '@/state/ui';
import background from '@/assets/background.mp4';

export function MotionBackground() {
  const enabled = useUi((s) => s.motionBackground);
  const [visible, setVisible] = useState(() => !document.hidden);
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotion = () => setReduced(media.matches);
    const onVisibility = () => setVisible(!document.hidden);
    media.addEventListener('change', onMotion);
    document.addEventListener('visibilitychange', onVisibility);
    onMotion();
    onVisibility();
    return () => {
      media.removeEventListener('change', onMotion);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    if (!enabled) setFailed(false);
  }, [enabled]);

  if (!enabled || reduced || !visible || failed) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-[#02040a]">
      <video
        src={background}
        autoPlay muted loop playsInline preload="auto"
        onError={() => setFailed(true)}
        className="h-full w-full scale-[1.05] object-cover object-center blur-[8px] saturate-[1.1]"
      />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,rgba(3,8,22,0.56)_0%,rgba(2,4,12,0.76)_78%)]" />
    </div>
  );
}
