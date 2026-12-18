import { useEffect, useRef, useState, type SVGProps } from 'react';
import { sfSymbols } from './sfSymbols';
import './symbolMotion.css';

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
  return typeof matchMedia !== 'function' || !matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function SymbolIcon({ name, size = 24, pulse, ...props }: SymbolIconProps & { name: SymbolName }) {
  const ref = useRef<SVGSVGElement>(null);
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
  const [, , width, height] = symbol.viewBox.split(' ').map(Number) as [number, number, number, number];
  // The Android symbols leave room around the glyph for the bounce.
  const pad = Math.max(width, height) * 0.1;
  return (
    <svg ref={ref} width={size} height={size}
      viewBox={`${-pad} ${-pad} ${width + 2 * pad} ${height + 2 * pad}`}
      fill="currentColor" aria-hidden="true" {...props}>
      {symbol.paths.map((path, index) => (
        <g key={`${name}-${revision}-${index}`}
          className={animated && revision > 0 ? 'symbol-bounce-layer' : undefined}
          style={{ animationDelay: `${index * 90}ms` }}>
          <path d={path} stroke="currentColor" strokeWidth=".65" strokeLinejoin="round" />
        </g>
      ))}
    </svg>
  );
}

export function symbolIcon(name: SymbolName, defaultSize = 24) {
  return function NamedSymbolIcon({ size = defaultSize, ...props }: SymbolIconProps) {
    return <SymbolIcon name={name} size={size} {...props} />;
  };
}
