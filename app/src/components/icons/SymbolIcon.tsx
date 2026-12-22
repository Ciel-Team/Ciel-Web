import { motionPreference } from '@/lib/motion';
import { useEffect, useId, useRef, useState, type ReactNode, type SVGProps } from 'react';
import { sfSymbols } from './sfSymbols';
import { BOUNCE_DURATION, symbolBounceFrames } from './symbolBounce';

export type SymbolName = keyof typeof sfSymbols;
export type SymbolIconProps = Omit<SVGProps<SVGSVGElement>, 'children' | 'name'> & {
  size?: number;
  pulse?: number;
};

// Match the Android player's still symbols. Other symbols bounce on entering
// the viewport, on activation, and when their state changes.
const still = new Set<SymbolName>([
  'PlayFill', 'PauseFill', 'ForwardEndFill', 'BackwardEndFill',
  'Ellipsis', 'ChevronRight', 'ChevronDown', 'ChevronLeft', 'ArrowLeft',
]);

const visibleCallbacks = new WeakMap<Element, () => void>();
let observer: IntersectionObserver | undefined;
function observeVisible(element: Element, callback: () => void) {
  if (typeof IntersectionObserver === 'undefined') return () => {};
  observer ??= new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
        visibleCallbacks.get(entry.target)?.();
      }
    }
  }, { threshold: 0.5 });
  visibleCallbacks.set(element, callback);
  observer.observe(element);
  return () => {
    observer?.unobserve(element);
    visibleCallbacks.delete(element);
  };
}

function motionAllowed() {
  return typeof matchMedia !== 'function' || !motionPreference.matches;
}

export function SymbolIcon({ name, size = 24, pulse, ...props }: SymbolIconProps & { name: SymbolName }) {
  const ref = useRef<SVGSVGElement>(null);
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [revision, setRevision] = useState(0);
  const previousPulse = useRef(pulse);
  const animated = !still.has(name);
  useEffect(() => {
    const element = ref.current;
    if (!element || !animated) return;
    const bounce = () => {
      if (motionAllowed()) setRevision((n) => n + 1);
    };
    const stopObserving = observeVisible(element, bounce);
    const control = element.closest('button, a, [role="menuitem"], [role="button"]');
    control?.addEventListener('click', bounce);
    return () => {
      stopObserving();
      control?.removeEventListener('click', bounce);
    };
  }, [animated, name]);
  useEffect(() => {
    if (pulse !== previousPulse.current && animated && motionAllowed()) setRevision((n) => n + 1);
    previousPulse.current = pulse;
  }, [pulse, animated]);

  const symbol = sfSymbols[name];
  useEffect(() => {
    const element = ref.current;
    if (!element || !animated || revision === 0 || !motionAllowed()) return;
    const groups = Math.max(...symbol.layers.map((layer) => layer.group)) + 1;
    const animations = Array.from(element.querySelectorAll<SVGGElement>('[data-bounce-group]'))
      .filter((layer) => typeof layer.animate === 'function')
      .map((layer) => {
        const animation = layer.animate(
          symbolBounceFrames(Number(layer.dataset.bounceGroup), groups, symbol.em),
          { duration: BOUNCE_DURATION },
        );
        // Canceling a replay rejects the finished promise.
        void animation.finished?.catch(() => {});
        return animation;
      });
    return () => animations.forEach((animation) => animation.cancel());
  }, [animated, revision, symbol]);

  const [left, top, width, height] = symbol.viewBox.split(' ').map(Number) as [number, number, number, number];
  // Android gives the symbol 80% of the available square.
  const side = Math.max(width, height) / 0.8;
  const box = `${left + (width - side) / 2} ${top + (height - side) / 2} ${side} ${side}`;
  const maskBox = { x: left - symbol.em, y: top - symbol.em, width: width + 2 * symbol.em, height: height + 2 * symbol.em };
  const masks: ReactNode[] = [];
  let drawing: ReactNode = null;
  for (const [index, layer] of symbol.layers.entries()) {
    const shape = <g data-bounce-group={layer.group}><path d={layer.d}
      stroke={'stroke' in symbol ? 'currentColor' : undefined}
      strokeWidth={'stroke' in symbol ? symbol.stroke : undefined} strokeLinejoin="round" /></g>;
    if (layer.erase) {
      const maskId = `symbol-${id}-${index}`;
      masks.push(<mask key={maskId} id={maskId} maskUnits="userSpaceOnUse" {...maskBox}>
        <rect {...maskBox} fill="white" /><g fill="black" stroke="none">{shape}</g>
      </mask>);
      drawing = <g mask={`url(#${maskId})`}>{drawing}</g>;
    } else {
      drawing = <>{drawing}{shape}</>;
    }
  }
  return (
    <svg ref={ref} width={size} height={size}
      viewBox={box}
      fill="currentColor" overflow="visible" aria-hidden="true" {...props}>
      <defs>{masks}</defs>{drawing}
    </svg>
  );
}

export function symbolIcon(name: SymbolName, defaultSize = 24) {
  return function NamedSymbolIcon({ size = defaultSize, ...props }: SymbolIconProps) {
    return <SymbolIcon name={name} size={size} {...props} />;
  };
}
