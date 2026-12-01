import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

type Theme = 'dark' | 'light';
interface UIState {
  theme: Theme;
  setTheme: (t: Theme) => void;
  inviteOpen: boolean;
  openInvite: (tab?: InviteTab) => void;
  closeInvite: () => void;
  inviteTab: InviteTab;
  createGroupOpen: boolean;
  setCreateGroupOpen: (v: boolean) => void;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
}
export type InviteTab = 'link' | 'code' | 'direct' | 'join';

const Ctx = createContext<UIState | null>(null);
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

export function UIProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => (read('evenfold.theme') as Theme) || 'dark');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteTab, setInviteTab] = useState<InviteTab>('link');
  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [sidebarCollapsed, setCollapsed] = useState(() => read('evenfold.sidebar') === 'collapsed');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0E0F13' : '#FFFFFF');
  }, [theme]);

  const setTheme = useCallback((t: Theme) => { setThemeState(t); write('evenfold.theme', t); }, []);
  const toggleSidebar = useCallback(() => setCollapsed((c) => { write('evenfold.sidebar', c ? 'open' : 'collapsed'); return !c; }), []);
  const openInvite = useCallback((tab: InviteTab = 'link') => { setInviteTab(tab); setInviteOpen(true); }, []);
  const closeInvite = useCallback(() => setInviteOpen(false), []);

  const value = useMemo(() => ({ theme, setTheme, inviteOpen, openInvite, closeInvite, inviteTab, createGroupOpen, setCreateGroupOpen, sidebarCollapsed, toggleSidebar }),
    [theme, setTheme, inviteOpen, openInvite, closeInvite, inviteTab, createGroupOpen, sidebarCollapsed, toggleSidebar]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useUI() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useUI must be used inside UIProvider');
  return v;
}
