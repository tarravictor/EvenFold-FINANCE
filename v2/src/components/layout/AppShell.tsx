import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Icon, type IconName } from '@/icons/Icon';
import { IconButton, Avatar } from '@/components/ui';
import { useUI } from '@/app/ui-state';
import { useConnections, useGroups, useMe, useNotifications } from '@/api/hooks';
import { cn } from '@/lib/cn';
import { Logo } from './Logo';

const nav: Array<{ to: string; label: string; icon: IconName }> = [
  { to: '/', label: 'Home', icon: 'home' },
  { to: '/people', label: 'Friends & Groups', icon: 'users' },
  { to: '/notifications', label: 'Notifications', icon: 'bell' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
];

export function AppShell() {
  const { sidebarCollapsed, toggleSidebar, openInvite } = useUI();
  const { data: notes } = useNotifications();
  const unread = notes?.filter((n) => !n.read).length ?? 0;
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);

  // Move focus to the page on route change so keyboard and screen reader users land on new content.
  useEffect(() => { mainRef.current?.focus({ preventScroll: true }); window.scrollTo(0, 0); }, [pathname]);

  return (
    <div className="min-h-screen bg-bg">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-md focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-ink">Skip to content</a>

      {/* Sidebar (md and up) */}
      <aside className={cn('fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-line bg-bg transition-[width] duration-slow ease-out md:flex',
        sidebarCollapsed ? 'w-[76px]' : 'w-64')} aria-label="Primary">
        <div className="flex h-16 items-center px-6"><Logo compact={sidebarCollapsed} /></div>
        <nav className="mt-4 flex flex-1 flex-col gap-1 px-4">
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'} title={sidebarCollapsed ? n.label : undefined}
              className={({ isActive }) => cn('group flex h-11 items-center gap-3 rounded-md px-3 text-sm transition-colors duration-fast',
                isActive ? 'bg-surface text-ink' : 'text-muted hover:bg-surface hover:text-ink')}>
              {({ isActive }) => (<>
                <span className="relative"><Icon name={n.icon} active={isActive} className={isActive ? 'text-accent-text' : ''} />
                  {n.to === '/notifications' && unread > 0 && <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-accent" aria-hidden />}</span>
                {!sidebarCollapsed && <span className="truncate">{n.label}</span>}
                {!sidebarCollapsed && n.to === '/notifications' && unread > 0 && <span className="tnum ml-auto text-xs text-muted">{unread}<span className="sr-only"> unread</span></span>}
              </>)}
            </NavLink>
          ))}
        </nav>
        <div className="flex flex-col gap-1 p-4">
          {!sidebarCollapsed && (
            <button onClick={() => openInvite('link')} className="mb-2 rounded-lg border border-line p-4 text-left transition hover:border-muted/40">
              <Icon name="user-plus" className="mb-2 text-accent-text" />
              <p className="text-sm font-medium">Invite a friend</p>
              <p className="text-xs text-muted">Share a link, code or QR</p>
            </button>
          )}
          <button onClick={toggleSidebar} className="flex h-10 items-center gap-3 rounded-md px-3 text-sm text-muted hover:bg-surface hover:text-ink"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!sidebarCollapsed}>
            <Icon name={sidebarCollapsed ? 'panel-left-open' : 'panel-left-close'} />
            {!sidebarCollapsed && 'Collapse'}
          </button>
        </div>
      </aside>

      <div className={cn('transition-[padding] duration-slow ease-out', sidebarCollapsed ? 'md:pl-[76px]' : 'md:pl-64')}>
        <TopBar unread={unread} />
        <main id="main" ref={mainRef} tabIndex={-1} className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 outline-none sm:px-6 md:pb-16 lg:px-10">
          <Outlet />
        </main>
      </div>

      {/* Bottom shortcuts (mobile) */}
      <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-line bg-bg/90 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 backdrop-blur md:hidden">
        {nav.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => cn('flex min-w-16 flex-col items-center gap-1 rounded-md px-2 py-1 text-[11px]', isActive ? 'text-ink' : 'text-muted')}>
            {({ isActive }) => (<><span className="relative"><Icon name={n.icon} active={isActive} className={isActive ? 'text-accent-text' : ''} />
              {n.to === '/notifications' && unread > 0 && <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-accent" aria-hidden />}</span>
              {n.label === 'Friends & Groups' ? 'People' : n.label}</>)}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

function TopBar({ unread }: { unread: number }) {
  const navigate = useNavigate();
  const { data: me } = useMe();
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-line/60 bg-bg/85 px-4 backdrop-blur sm:px-6 lg:px-10">
      <span className="md:hidden"><Logo compact /></span>
      <GlobalSearch />
      <div className="ml-auto flex items-center gap-1">
        <IconButton icon="bell" label={unread ? `Notifications, ${unread} unread` : 'Notifications'} badge={unread > 0} onClick={() => navigate('/notifications')} />
        <button onClick={() => navigate('/settings')} className="ml-1 rounded-full" aria-label="Account and settings">
          {me ? <Avatar user={me} size="sm" /> : <span className="skeleton block h-7 w-7 rounded-full" />}
        </button>
      </div>
    </header>
  );
}

/** Minimal search across friends and groups. Combobox pattern with arrow-key selection. */
function GlobalSearch() {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const { data: conns } = useConnections();
  const { data: groups } = useGroups();
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    const g = (groups ?? []).filter((x) => x.name.toLowerCase().includes(s)).map((x) => ({ id: x.id, label: x.name, sub: `${x.memberCount} members`, icon: x.icon, to: `/groups/${x.id}` }));
    const p = (conns ?? []).filter((c) => c.status === 'connected' && (c.user.name.toLowerCase().includes(s) || c.user.username.includes(s)))
      .map((c) => ({ id: c.id, label: c.user.name, sub: `@${c.user.username}`, icon: 'user' as IconName, to: `/people?tab=friends&focus=${c.id}` }));
    return [...g, ...p].slice(0, 6);
  }, [q, conns, groups]);
  const go = (to: string) => { setQ(''); setOpen(false); navigate(to); };
  return (
    <div className="relative w-full max-w-sm">
      <div className="flex h-10 items-center gap-2 rounded-md border border-transparent bg-surface px-3 text-muted transition focus-within:border-line">
        <Icon name="search" size={16} />
        <input role="combobox" aria-expanded={open && results.length > 0} aria-controls="search-results" aria-autocomplete="list"
          aria-activedescendant={results[active] ? `sr-${results[active].id}` : undefined}
          value={q} placeholder="Search" aria-label="Search friends and groups"
          onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0); }}
          onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
            if (e.key === 'Enter' && results[active]) go(results[active].to);
            if (e.key === 'Escape') { setQ(''); setOpen(false); }
          }}
          className="h-full w-full bg-transparent text-sm text-ink outline-none placeholder:text-subtle [&:focus-visible]:outline-none" />
      </div>
      {open && q && (
        <ul id="search-results" role="listbox" className="absolute left-0 right-0 top-12 animate-scale-in overflow-hidden rounded-md border border-line bg-surface p-1 shadow-[var(--shadow-pop)]">
          {results.length === 0 && <li className="px-3 py-3 text-sm text-muted">No friends or groups match “{q}”.</li>}
          {results.map((r, i) => (
            <li key={r.id} id={`sr-${r.id}`} role="option" aria-selected={i === active} onMouseDown={() => go(r.to)} onMouseEnter={() => setActive(i)}
              className={cn('flex cursor-pointer items-center gap-3 rounded-sm px-3 py-2', i === active && 'bg-surface-2')}>
              <Icon name={r.icon} className="text-muted" /><span className="text-sm">{r.label}</span><span className="ml-auto text-xs text-muted">{r.sub}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
