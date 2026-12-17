import { useEffect, useRef } from 'react';
import background from '@/assets/ciel-background.mp4';
import './cielWelcome.css';

/** The supplied looping video, shared by the welcome screen and app. */
export function CielBackdrop({ welcome = false }: { welcome?: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      if (motion.matches || document.hidden) video.pause();
      else void video.play().catch(() => {});
    };
    sync();
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      motion.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
      video.pause();
    };
  }, []);
  return (
    <div className={`ciel-backdrop ${welcome ? 'ciel-backdrop-welcome' : ''}`} aria-hidden="true">
      <video ref={videoRef} src={background} muted loop playsInline preload="auto" />
    </div>
  );
}
