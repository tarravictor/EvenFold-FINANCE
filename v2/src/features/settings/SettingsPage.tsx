import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useConnections, useMe, usePrivacy } from '@/api/hooks';
import { api, getSim, setSim, type SimSettings } from '@/api/mockServer';
import { keys } from '@/api/keys';
import { clearCache, mutate } from '@/api/query';
import type { PrivacySettings, ShareLevel } from '@/api/types';
import { Avatar, Button, Card, ErrorState, Input, Segmented, Skeleton, Switch, toast } from '@/components/ui';
import { useUI } from '@/app/ui-state';
import { removeConnection, setShare } from '@/features/friends/actions';
import { SHARE_OPTIONS } from '@/features/friends/FriendRow';
import { Icon, type IconName } from '@/icons/Icon';

const sections: Array<{ id: string; label: string; icon: IconName }> = [
  { id: 'privacy', label: 'Privacy', icon: 'shield' }, { id: 'connections', label: 'Connections', icon: 'users' },
  { id: 'account', label: 'Account', icon: 'user' }, { id: 'appearance', label: 'Appearance', icon: 'sun' }, { id: 'demo', label: 'Demo tools', icon: 'sparkle' },
];

export function SettingsPage() {
  const { hash } = useLocation();
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' }); }, [hash]);
  return (
    <div className="animate-fade-up">
      <h1 className="text-3xl font-semibold tracking-tight">Settings</h1>
      <div className="mt-10 grid gap-10 lg:grid-cols-[200px_1fr]">
        <nav aria-label="Settings sections" className="hidden lg:block">
          <ul className="sticky top-24 flex flex-col gap-1">
            {sections.map((s) => <li key={s.id}><a href={`#${s.id}`} className="flex h-10 items-center gap-3 rounded-md px-3 text-sm text-muted hover:bg-surface hover:text-ink"><Icon name={s.icon} size={16} />{s.label}</a></li>)}
          </ul>
        </nav>
        <div className="flex max-w-2xl flex-col gap-12">
          <PrivacySection /><ConnectionsSection /><AccountSection /><AppearanceSection /><DemoSection />
        </div>
      </div>
    </div>
  );
}

function Section({ id, title, desc, children }: { id: string; title: string; desc: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-24">
      <h2 id={`${id}-h`} className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-muted">{desc}</p>
      <div className="mt-6">{children}</div>
    </section>
  );
}

function PrivacySection() {
  const { data, status, error, refetch } = usePrivacy();
  const update = (p: Partial<PrivacySettings>) => mutate({ request: () => api.setPrivacy(p), optimistic: [[keys.privacy, (prev: PrivacySettings) => ({ ...prev, ...p })]], invalidates: [keys.privacy] })
    .then(() => toast('Privacy updated')).catch((e: Error) => toast.error(e.message));
  return (
    <Section id="privacy" title="Privacy" desc="EvenFold never shows your balance or transactions to anyone. These control the summary labels connections can see.">
      {status === 'error' ? <ErrorState compact error={error} onRetry={refetch} /> : !data ? <Skeleton className="h-64" /> : (
        <Card className="divide-y divide-line py-2">
          <div className="flex flex-col gap-3 py-4">
            <p className="text-sm font-medium">Default for new connections</p>
            <p className="text-sm text-muted">What a new friend can see before you change it for them. Recommended: Nothing.</p>
            <Segmented label="Default sharing" options={SHARE_OPTIONS} value={data.defaultShare} onChange={(v: ShareLevel) => update({ defaultShare: v })} />
          </div>
          <Switch label="Show my status in new groups" description="Off by default. You can turn it on per group." checked={data.showInGroupsByDefault} onChange={(v) => update({ showInGroupsByDefault: v })} />
          <Switch label="Let people find me by username" checked={data.discoverableByUsername} onChange={(v) => update({ discoverableByUsername: v })} />
          <Switch label="Let people find me by email" description="Your email is never shown, only matched." checked={data.discoverableByEmail} onChange={(v) => update({ discoverableByEmail: v })} />
        </Card>
      )}
    </Section>
  );
}

function ConnectionsSection() {
  const { data, status, error, refetch } = useConnections();
  const friends = data?.filter((c) => c.status === 'connected') ?? [];
  return (
    <Section id="connections" title="Connections" desc="Change what each person sees, or remove them. Removing stops all sharing immediately.">
      {status === 'error' ? <ErrorState compact error={error} onRetry={refetch} /> : !data ? <Skeleton className="h-48" /> : friends.length === 0 ? (
        <Card><p className="text-sm text-muted">No connections yet.</p></Card>
      ) : (
        <ul className="card divide-y divide-line">
          {friends.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-4 p-4 sm:px-6">
              <Avatar user={c.user} size="sm" /><span className="min-w-32 flex-1 text-sm">{c.user.name}</span>
              <Segmented label={`What ${c.user.name} can see`} options={SHARE_OPTIONS} value={c.myShare} onChange={(v) => setShare(c, v)} />
              <button className="text-sm text-muted hover:text-danger" onClick={() => removeConnection(c)} aria-label={`Remove ${c.user.name}`}><Icon name="user-x" /></button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function AccountSection() {
  const { data: me } = useMe();
  return (
    <Section id="account" title="Account" desc="How you appear to connections.">
      {!me ? <Skeleton className="h-48" /> : (
        <Card className="flex flex-col gap-6">
          <div className="flex items-center gap-4"><Avatar user={me} size="lg" /><div><p className="font-medium">{me.name}</p><p className="text-sm text-muted">@{me.username}</p></div></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Display name" defaultValue={me.name} readOnly hint="Editing arrives with the real backend." />
            <Input label="Username" defaultValue={me.username} prefix="@" readOnly />
          </div>
          <Button variant="ghost" icon="log-out" className="self-start" onClick={() => toast('Sign-out is disabled in the demo', { tone: 'info' })}>Sign out</Button>
        </Card>
      )}
    </Section>
  );
}

function AppearanceSection() {
  const { theme, setTheme } = useUI();
  return (
    <Section id="appearance" title="Appearance" desc="Dark is the default. Your device's reduced-motion setting is always respected.">
      <Card>
        <Segmented label="Theme" value={theme} onChange={setTheme} options={[{ id: 'dark', label: 'Dark' }, { id: 'light', label: 'Light' }]} />
      </Card>
    </Section>
  );
}

function DemoSection() {
  const [sim, setS] = useState<SimSettings>(getSim);
  const save = (s: SimSettings) => { setS(s); setSim(s); };
  const reset = async () => {
    save({ failRate: 0, slow: false });
    try { localStorage.removeItem('evenfold.onboarded'); localStorage.removeItem('evenfold.whatsnew'); } catch { /* ignore */ }
    await api.reset(); clearCache(); toast('Demo data reset'); location.assign('/');
  };
  return (
    <Section id="demo" title="Demo tools" desc="For reviewing loading and error states. Not part of the shipped product.">
      <Card className="divide-y divide-line py-2">
        <Switch label="Simulate a flaky network" description="About 1 in 3 requests fail, so you can see error states and rollbacks." checked={sim.failRate > 0} onChange={(v) => save({ ...sim, failRate: v ? 0.35 : 0 })} />
        <Switch label="Simulate a slow network" description="Adds about 1.5s to every request, to see skeletons." checked={sim.slow} onChange={(v) => save({ ...sim, slow: v })} />
        <div className="flex items-center justify-between gap-4 py-4">
          <div><p className="text-sm font-medium">Reset demo</p><p className="text-sm text-muted">Restores sample data and replays onboarding.</p></div>
          <Button variant="danger" icon="refresh" onClick={reset}>Reset</Button>
        </div>
      </Card>
    </Section>
  );
}
