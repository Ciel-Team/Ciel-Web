import { useCallback, useState } from 'react';
import { ArrowRight, AudioLines } from '@/components/icons/UiIcons';
import { useCielAppearance } from '@/state/cielAppearance';
import { RibbonGlow } from '@/components/RibbonGlow';
import { useYtAuth } from '@/extension/useYtAuth';
import { WelcomeConnect, WelcomeTaste } from './WelcomeSteps';
import { LogoMark } from '@/components/icons/LogoMark';
import { CielCredit } from '@/components/CielCredit';
import { useWelcomeArtistsEarly, WelcomeArtists } from './WelcomeArtists';

type Step = 'welcome' | 'connect' | 'taste' | 'artists';

/** Android's order: welcome, YouTube (skipped when signed in), Make Ciel yours, artists. */
export function CielWelcome() {
  const complete = useCielAppearance((s) => s.completeWelcome);
  const auth = useYtAuth();
  const [steps] = useState<Step[]>(() => ['welcome', ...(auth.state === 'ready' && auth.auth.active ? [] : ['connect' as const]), 'taste', 'artists']);
  const [step, setStep] = useState<Step>('welcome');
  const move = useCallback((by: number) => setStep((now) => steps[steps.indexOf(now) + by] ?? now), [steps]);
  const back = useCallback(() => move(-1), [move]);
  const next = useCallback(() => move(1), [move]);
  // The artist picker's grid is looked up while the welcome is read.
  useWelcomeArtistsEarly();
  return (
    <main className="ciel-welcome">
      <RibbonGlow className="absolute inset-0" />
      <div className="ciel-welcome-scrim" />
      <div className="ciel-welcome-top">
        <LogoMark size={34} />
        <span>Ciel</span>
      </div>
      {step === 'connect' && <WelcomeConnect onBack={back} onNext={next} />}
      {step === 'taste' && <WelcomeTaste onBack={back} onNext={next} />}
      {step === 'artists' && <WelcomeArtists onBack={back} onDone={complete} />}
      {step === 'welcome' && (
        <section className="ciel-welcome-content" aria-labelledby="welcome-title">
          <div className="ciel-welcome-mark">
            <LogoMark size={80} />
          </div>
          <div className="ciel-welcome-kicker"><AudioLines size={15} /> YOUR MUSIC SPACE</div>
          <h1 id="welcome-title">Welcome to Ciel.</h1>
          <p>Your music, in one place. Discover, play and make the experience your own.</p>
          <button className="ciel-enter" type="button" onClick={next}>Enter Ciel <ArrowRight size={19} /></button>
        </section>
      )}
      <div className="ciel-welcome-footer"><CielCredit /></div>
    </main>
  );
}
