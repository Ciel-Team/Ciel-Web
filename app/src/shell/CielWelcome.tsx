import { ArrowRight, AudioLines, Check, Sparkles } from '@/components/icons/UiIcons';
import { useCielAppearance } from '@/state/cielAppearance';
import { CielBackdrop } from './CielBackdrop';
import { LogoMark } from '@/components/icons/LogoMark';
import { CielCredit } from '@/components/CielCredit';

export function CielWelcome() {
  const live = useCielAppearance((s) => s.liveBackground);
  const setLive = useCielAppearance((s) => s.setLiveBackground);
  const complete = useCielAppearance((s) => s.completeWelcome);
  return (
    <main className="ciel-welcome">
      <CielBackdrop welcome />
      <div className="ciel-welcome-top">
        <LogoMark size={34} />
        <span>Ciel</span>
      </div>
      <section className="ciel-welcome-content" aria-labelledby="welcome-title">
        <div className="ciel-welcome-mark">
          <LogoMark size={80} />
        </div>
        <div className="ciel-welcome-kicker"><AudioLines size={15} /> YOUR MUSIC SPACE</div>
        <h1 id="welcome-title">Welcome to Ciel.</h1>
        <p>Your music, in one place. Discover, play and make the experience your own.</p>
        <div className="ciel-welcome-option">
          <span className="ciel-option-icon"><Sparkles size={20} /></span>
          <span className="ciel-option-copy"><strong>Live background</strong><small>Animate the background inside Ciel.</small></span>
          <button type="button" role="switch" aria-checked={live} aria-label="Live background"
            className="ciel-switch" onClick={() => setLive(!live)}><span>{live && <Check size={12} />}</span></button>
        </div>
        <button className="ciel-enter" type="button" onClick={complete}>Enter Ciel <ArrowRight size={19} /></button>
      </section>
      <div className="ciel-welcome-footer"><CielCredit /></div>
    </main>
  );
}
