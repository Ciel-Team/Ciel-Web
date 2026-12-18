import { Check } from '@/components/icons/UiIcons';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { isVisibleFocusable } from './focus';

export type MenuPlacement = 'above-start' | 'above-end' | 'below-start' | 'below-end';

interface MenuProps {
  /** The element the menu opens from. */
  anchor: HTMLElement;
  placement?: MenuPlacement;
  onClose: () => void;
  label: string;
  /** At least as wide as the anchor (a pop-up button's menu). */
  matchWidth?: boolean;
  /** Width constraints for the popover panel. */
  panelClassName?: string;
  children: ReactNode;
}

function originFor(placement: MenuPlacement): string {
  if (placement === 'above-start') return 'bottom left';
  if (placement === 'above-end') return 'bottom right';
  if (placement === 'below-start') return 'top left';
  return 'top right';
}

function menuRestTransform(placement: MenuPlacement): string {
  const offset = placement.startsWith('above') ? 5 : -5;
  return `translateY(${offset}px) scale(.94)`;
}

function cancelAnimation(animation: Animation | null) {
  if (!animation) return;
  // Canceling an in-flight Web Animation rejects its finished promise.
  void animation.finished.catch(() => {});
  animation.cancel();
}

function animateSelectedMenuAway(el: HTMLDivElement, placement: MenuPlacement) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || typeof el.animate !== 'function') return;
  // Keep the visual dismissal alive when an action immediately unmounts the menu.
  const current = getComputedStyle(el);
  const ghost = el.cloneNode(true) as HTMLDivElement;
  ghost.inert = true;
  ghost.setAttribute('aria-hidden', 'true');
  ghost.removeAttribute('role');
  ghost.removeAttribute('aria-label');
  ghost.removeAttribute('id');
  for (const node of ghost.querySelectorAll('[role], [id], [tabindex]')) {
    node.removeAttribute('role');
    node.removeAttribute('id');
    node.removeAttribute('tabindex');
  }
  for (const control of ghost.querySelectorAll('button, a')) {
    const visual = document.createElement('span');
    visual.className = control.className;
    visual.append(...control.childNodes);
    control.replaceWith(visual);
  }
  ghost.style.pointerEvents = 'none';
  ghost.style.transform = current.transform;
  ghost.style.opacity = current.opacity;
  document.body.appendChild(ghost);
  const exit = ghost.animate(
    [{ transform: current.transform, opacity: current.opacity }, { transform: menuRestTransform(placement), opacity: 0 }],
    { duration: 170, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' },
  );
  void exit.finished.then(() => ghost.remove(), () => ghost.remove());
}

/** Contextual glass menu animated from the corner nearest its trigger. */
export function Menu({
  anchor,
  placement = 'below-end',
  onClose,
  label,
  matchWidth,
  panelClassName = 'max-w-[300px] min-w-[185px]',
  children,
}: MenuProps) {
  const panel = useRef<HTMLDivElement>(null);
  const closingRef = useRef(false);
  const selectingRef = useRef(false);
  const animation = useRef<Animation | null>(null);
  const [closing, setClosing] = useState(false);

  // Align the menu corner with the trigger and keep the panel inside the viewport.
  const [position] = useState<React.CSSProperties>(() => {
    const rect = anchor.getBoundingClientRect();
    const pad = 8;
    const width = matchWidth ? { minWidth: rect.width } : {};
    if (placement === 'above-start') {
      const bottom = Math.max(pad, window.innerHeight - rect.bottom);
      return { left: Math.max(pad, rect.left), bottom, maxHeight: window.innerHeight - bottom - pad, ...width };
    }
    if (placement === 'above-end') {
      const bottom = Math.max(pad, window.innerHeight - rect.bottom);
      return { right: Math.max(pad, window.innerWidth - rect.right), bottom, maxHeight: window.innerHeight - bottom - pad, ...width };
    }
    const top = Math.max(pad, rect.top);
    if (placement === 'below-start') {
      return { left: Math.max(pad, rect.left), top, maxHeight: window.innerHeight - top - pad, ...width };
    }
    return { right: Math.max(pad, window.innerWidth - rect.right), top, maxHeight: window.innerHeight - top - pad, ...width };
  });

  const requestClose = useCallback(
    (refocus = false) => {
      if (closingRef.current) return;
      closingRef.current = true;
      setClosing(true);

      const el = panel.current;
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!el || reducedMotion || typeof el.animate !== 'function') {
        onClose();
        if (refocus) anchor.focus();
        return;
      }

      // Capture the current frame so a quick dismissal can reverse an opening smoothly.
      const current = getComputedStyle(el);
      const from = { transform: current.transform, opacity: current.opacity };
      cancelAnimation(animation.current);
      animation.current = el.animate(
        [from, { transform: menuRestTransform(placement), opacity: 0 }],
        { duration: 170, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' },
      );
      animation.current.onfinish = () => {
        onClose();
        if (refocus) anchor.focus();
      };
    },
    [anchor, onClose, placement],
  );

  useLayoutEffect(() => {
    const el = panel.current;
    if (!el) return;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && typeof el.animate === 'function') {
      animation.current = el.animate(
        [{ transform: menuRestTransform(placement), opacity: 0 }, { transform: 'translateY(0) scale(1)', opacity: 1 }],
        { duration: 270, easing: 'cubic-bezier(.22, 1, .36, 1)' },
      );
    }
    return () => {
      if (selectingRef.current && !closingRef.current) animateSelectedMenuAway(el, placement);
      cancelAnimation(animation.current);
      animation.current = null;
    };
  }, [placement]);

  useEffect(() => {
    const items = [...(panel.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])].filter(isVisibleFocusable);
    (items.find((item) => item.getAttribute('aria-checked') === 'true') ?? items[0])?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Tab' && !closingRef.current) {
        closingRef.current = true;
        onClose();
        anchor.focus();
      } else if (event.key === 'Escape') {
        event.stopPropagation();
        requestClose(true);
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const items = [...(panel.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])].filter(isVisibleFocusable);
        const index = items.indexOf(document.activeElement as HTMLElement);
        const next = event.key === 'ArrowDown' ? index + 1 : index - 1;
        items[(next + items.length) % items.length]?.focus();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!panel.current?.contains(event.target as Node)) requestClose();
    };
    const onScroll = (event: Event) => {
      if (!panel.current?.contains(event.target as Node)) requestClose();
    };
    const onResize = () => requestClose();
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [requestClose, anchor, onClose]);

  return createPortal(
    <>
      <div
        className={`fixed inset-0 z-[calc(var(--z-contextual-menus)-1)] ${closing ? 'pointer-events-none' : ''}`}
        onPointerDown={() => requestClose()}
        aria-hidden="true"
      />
      <div
        ref={panel}
        className={`fixed z-(--z-contextual-menus) overflow-y-auto rounded-[16px] border-[0.5px] border-vibrant-divider bg-(--menuMaterialBackground) p-[6px] shadow-[inset_0_0.5px_0_rgba(255,255,255,0.28),0_12px_40px_var(--glassMaterialShadowColor)] [backdrop-filter:saturate(2.2)_blur(32px)] [contain:layout_style] ${panelClassName} ${closing ? 'pointer-events-none' : ''}`}
        style={{ ...position, transformOrigin: originFor(placement) }}
        role="menu"
        aria-label={label}
        onClickCapture={(event) => {
          if (!(event.target as Element).closest('[role^="menuitem"]')) return;
          selectingRef.current = true;
          queueMicrotask(() => { selectingRef.current = false; });
        }}
      >
        <div>
          {children}
        </div>
      </div>
    </>,
    document.body,
  );
}

interface MenuItemProps {
  onSelect: () => void;
  icon?: ReactNode;
  /** Optional subtitle below the label (Android's IosMenuRow description). */
  description?: string | null;
  /** Shows a checkmark (a radio-style choice); null leaves the space empty. */
  checked?: boolean | null;
  destructive?: boolean;
  disabled?: boolean;
  /** Extra text at the trailing edge. */
  trailing?: ReactNode;
  children: ReactNode;
}

export function MenuItem({
  onSelect,
  icon,
  description,
  checked,
  destructive,
  disabled,
  trailing,
  children,
}: MenuItemProps) {
  return (
    <button
      className="flex min-h-9 w-full items-center gap-2.5 rounded-[9px] px-2.5 py-1.5 text-start type-body text-primary transition-colors duration-100 enabled:hover:bg-quinary focus-visible:bg-quinary disabled:text-tertiary data-destructive:text-destructive"
      role={checked === undefined ? 'menuitem' : 'menuitemradio'}
      aria-checked={checked === undefined ? undefined : !!checked}
      data-destructive={destructive || undefined}
      disabled={disabled}
      onClick={onSelect}
    >
      {checked !== undefined && <span className="inline-grid w-3.5 flex-none place-items-center text-key">{checked && <Check size={14} strokeWidth={2.6} />}</span>}
      {icon && <span className="inline-grid w-5 flex-none place-items-center text-secondary">{icon}</span>}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="break-words">{children}</span>
        {description && <span className="truncate text-[11px] leading-[14px] text-secondary">{description}</span>}
      </span>
      {trailing && <span className="flex-none text-secondary">{trailing}</span>}
    </button>
  );
}

/** Side-by-side quick action tiles across the top of a track menu (Android's IosMenuQuickActions). */
export function MenuQuickActions({ children }: { children: ReactNode }) {
  return <div className="grid auto-cols-fr grid-flow-col gap-1 px-0.5 py-0.5">{children}</div>;
}

/** One tile of MenuQuickActions: icon stacked over a short centered label. */
export function MenuQuickAction({
  icon,
  label,
  active = false,
  disabled = false,
  onSelect,
}: {
  icon: ReactNode;
  label: string;
  active?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onSelect}
      className="flex flex-col items-center justify-center gap-1 rounded-[10px] px-1.5 py-2 text-center transition-colors duration-100 enabled:hover:bg-quinary focus-visible:bg-quinary disabled:opacity-45"
    >
      <span className={active ? 'text-key' : 'text-primary'}>{icon}</span>
      <span className="max-w-full truncate text-[11px] leading-[14px] font-medium text-primary">{label}</span>
    </button>
  );
}

export function MenuSeparator() {
  return <div className="mx-2 my-[5px] border-t-[0.5px] border-t-vibrant-divider" role="separator" />;
}

/** A non-interactive heading inside a menu. */
export function MenuHeader({ children }: { children: ReactNode }) {
  return <div className="px-2 pt-1.5 pb-1 type-subhead-emphasized text-secondary">{children}</div>;
}
