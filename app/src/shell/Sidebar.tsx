import { CircleArrowDown, PanelLeftClose, PanelLeftOpen } from '@/components/icons/UiIcons';
import { useEffect, useRef, type CSSProperties, type MouseEvent } from 'react';
import { containTabFocus } from '@/components/focus';
import { Puzzle as MdOutlineExtension } from '@/components/icons/UiIcons';
import { useLocation } from 'react-router';
import { PrefetchLink, PrefetchNavLink } from '@/components/PrefetchLink';
import { LogoMark } from '@/components/icons/LogoMark';
import { RadioIcon } from '@/components/icons/MenuIcons';
import { HomeIcon, ExploreIcon, SearchIcon, LibraryIcon, type NavIconProps } from '@/components/icons/NavIcons';
import { config } from '@/config';
import { desktop } from '@/desktop';
import { useExtensionUpdate } from '@/extension/useExtensionUpdate';
import { useUi } from '@/state/ui';
import { AccountButton } from './AccountButton';
import { openUpdateDialog, useSoftwareUpdate } from './softwareUpdate';
import {
  getLastSearchHref,
  scrollPageToTop,
} from './navigationMemory';

interface NavItem {
  to: string;
  label: string;
  Icon: (props: NavIconProps) => React.ReactNode;
}

const PRIMARY: NavItem[] = [
  { to: '/search', label: 'Search', Icon: SearchIcon },
  { to: '/home', label: 'Home', Icon: HomeIcon },
  { to: '/explore', label: 'Explore', Icon: ExploreIcon },
  { to: '/radio', label: 'Radio', Icon: RadioIcon },
  { to: '/library', label: 'Library', Icon: LibraryIcon },
];

// A sidebar row; NavLink sets aria-current on the page's own row.
const item =
  'ciel-nav-item group flex h-10 items-center gap-3 mb-0.5 px-2.5 py-1 rounded-[11px] type-body-reduced text-primary transition-[background-color] duration-150 hover:bg-quinary aria-[current=page]:bg-[color-mix(in_srgb,var(--systemPrimary)_10%,transparent)]';
// Apple's glyphs, drawn at 24px (their 24-unit box), which the user preferred to Apple's own 28px.
const icon =
  'inline-grid size-6 flex-none place-items-center transition-colors duration-200 [color:var(--artist-icon,var(--systemPrimary))] group-aria-[current=page]:[color:var(--artist-icon,var(--keyColor))]';
const navLabel = 'sidebar-label min-w-0 truncate';
// "Library", "Playlists" (report §1: 12px/15px 600, secondary, padding 4px 8px).
const list = 'flex flex-col';

function SectionNavLink({
  to,
  end,
  className,
  label,
  onNavigate,
  children,
}: {
  to: string;
  end?: boolean;
  className: string;
  label: string;
  onNavigate: () => void;
  children: React.ReactNode;
}) {
  const location = useLocation();
  const target = to === '/search' && location.pathname !== '/search' ? getLastSearchHref() : to;
  const targetPath = target.split(/[?#]/)[0] ?? target;
  const sameHref = `${location.pathname}${location.search}` === target;

  return (
    <PrefetchNavLink
      to={target}
      end={end}
      state={{ restoreScroll: true }}
      className={className}
      aria-label={label}
      title={label}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        if (sameHref) {
          e.preventDefault();
          scrollPageToTop();
          if (targetPath === '/search') {
            document.querySelector<HTMLInputElement>('main input[type="search"]')?.focus();
          }
        }
        onNavigate();
      }}
    >
      {children}
    </PrefetchNavLink>
  );
}

function NavList({ items, onNavigate }: { items: NavItem[]; onNavigate: () => void }) {
  return (
    <ul className={list}>
      {items.map(({ to, label, Icon }) => (
        <li key={to}>
          <SectionNavLink to={to} label={label} className={item} onNavigate={onNavigate}>
            <Icon size={24} className={icon} />
            <span className={navLabel}>{label}</span>
          </SectionNavLink>
        </li>
      ))}
    </ul>
  );
}

/**
 * macOS draws its own window buttons (the traffic lights) at the top-left of
 * the window, at desktop/src/main.ts's trafficLightPosition; the sidebar
 * keeps that strip clear, and draggable, so the logo sits below them.
 */
const MAC_TRAFFIC_LIGHTS = desktop?.platform === 'darwin';

/** The left glass sidebar (report §1). */
export function Sidebar() {
  const location = useLocation();
  const collapsed = useUi((s) => s.sidebarCollapsed);
  const setCollapsed = useUi((s) => s.setSidebarCollapsed);
  const drawerOpen = useUi((s) => s.drawerOpen);
  const setDrawerOpen = useUi((s) => s.setDrawerOpen);
  const update = useExtensionUpdate();
  const softwareUpdate = useSoftwareUpdate();
  const navRef = useRef<HTMLElement>(null);
  const close = () => {
    setDrawerOpen(false);
    document.getElementById('ciel-mobile-menu')?.focus({ preventScroll: true });
  };

  useEffect(() => {
    const desktopLayout = window.matchMedia('(min-width: 484px)');
    const closeOnDesktop = () => {
      if (desktopLayout.matches) setDrawerOpen(false);
    };
    desktopLayout.addEventListener('change', closeOnDesktop);
    return () => desktopLayout.removeEventListener('change', closeOnDesktop);
  }, [setDrawerOpen]);

  useEffect(() => {
    if (!drawerOpen) return;
    const nav = navRef.current;
    nav?.querySelector<HTMLElement>('a[href], button:not(:disabled)')?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      } else if (nav) {
        containTabFocus(nav, event);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  return (
    <>
      {/* Below 484px the sidebar is a drawer opened from the top bar's menu button. */}
      <nav
        ref={navRef}
        id="ciel-sidebar"
        tabIndex={-1}
        className="glass-pill ciel-glass-sidebar ciel-sidebar absolute inset-y-0 left-0 z-(--z-web-chrome) flex w-(--web-navigation-width) flex-col overflow-hidden rounded-none shadow-none! [contain:layout_style] after:shadow-[inset_-1px_0_0_var(--glassMaterialInnerStroke)]! max-sm:w-[min(280px,100vw)] max-sm:-translate-x-full max-sm:transition-transform max-sm:duration-(--duration-panel) max-sm:ease-panel max-sm:will-change-transform max-sm:data-[open=true]:translate-none"
        data-open={drawerOpen}
        data-collapsed={collapsed}
        aria-label="Main navigation"
      >
        {MAC_TRAFFIC_LIGHTS && (
          <div className="relative z-1 h-10 flex-none" style={{ WebkitAppRegion: 'drag' } as CSSProperties} aria-hidden="true" />
        )}
        <div className={`sidebar-heading relative z-1 flex items-center justify-between px-4.5 ${MAC_TRAFFIC_LIGHTS ? 'h-12' : 'mt-1 h-15'}`}>
          <PrefetchLink
            to="/home"
            state={{ restoreScroll: true }}
            className="sidebar-brand inline-flex items-center gap-2 rounded-[6px]"
            aria-label="Ciel, Home"
            onClick={(e) => {
              if (location.pathname === '/home') {
                e.preventDefault();
                scrollPageToTop();
              }
              close();
            }}
          >
            {/* White on dark, as Apple's own wordmark; tints to the artist's colour on artist pages while leaving the text primary. */}
            <LogoMark size={22} className="transition-colors duration-200 [color:var(--artist-icon,var(--systemPrimary))]" />
            <span className="sidebar-label type-[700_19px/24px] tracking-[-0.01em]">Ciel</span>
          </PrefetchLink>

        </div>
        <div className="relative z-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-1 [mask-image:linear-gradient(180deg,transparent_0%,#000_10px,#000_calc(100%-12px),transparent_100%)] [scrollbar-width:none]">
          <NavList items={PRIMARY} onNavigate={close} />

        </div>
        <div className="relative z-1 flex flex-col gap-2 px-3 pt-2.5 pb-4">
          {!config.desktop && (
            <SectionNavLink to="/extension" label="Ciel Extension" className={item} onNavigate={close}>
              {/* Chrome's own toolbar glyph for extensions (Material "extension"). */}
              <span className={icon}>
                <MdOutlineExtension size={18} />
              </span>
              <span className={navLabel}>Ciel Extension</span>
              {update.state === 'available' && (
                <span className="sidebar-badge ml-auto shrink-0 rounded-[10px] bg-key-bg px-[7px] py-0.5 type-subhead-emphasized text-white" title={`Version ${update.latest.version} is available`}>
                  Update
                </span>
              )}
            </SectionNavLink>
          )}
          {config.desktop && softwareUpdate?.available && (
            <button type="button" className={`${item} w-full text-left`} aria-label="Software Update" title="Software Update" onClick={openUpdateDialog}>
              <span className={icon}>
                <CircleArrowDown size={18} />
              </span>
              <span className={navLabel}>
                {softwareUpdate.download.state === 'ready'
                  ? 'Install Update'
                  : softwareUpdate.download.state === 'downloading'
                    ? 'Downloading…'
                    : 'Software Update'}
              </span>
              <span className="sidebar-badge ml-auto shrink-0 rounded-[10px] bg-key-bg px-[7px] py-0.5 type-subhead-emphasized text-white" title={`Ciel ${softwareUpdate.available.version} is available`}>
                {softwareUpdate.available.version}
              </span>
            </button>
          )}
          <button type="button" className={`sidebar-collapse-toggle ${item} w-full text-left max-sm:hidden`}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}>
              <span className={`${icon} ciel-sidebar-symbol`} aria-hidden="true">
                <PanelLeftOpen size={24} data-visible={collapsed} />
                <PanelLeftClose size={24} data-visible={!collapsed} />
            </span>
            <span className={navLabel}>{collapsed ? 'Expand sidebar' : 'Collapse sidebar'}</span>
          </button>
          <AccountButton />
        </div>
      </nav>
      {drawerOpen && <div className="absolute inset-0 z-[calc(var(--z-web-chrome)-1)] hidden bg-scrim max-sm:block" onClick={close} aria-hidden="true" />}
    </>
  );
}
