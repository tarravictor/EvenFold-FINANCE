import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar, AvatarStack, Badge, Button, Card, EmptyState, HealthBadge, IconButton, Input, Modal, Progress, Segmented, Skeleton, Switch, Tabs, Toaster, toast } from '@/components/ui';
import { Icon } from '@/icons/Icon';
import { iconData, type IconName } from '@/icons/icons.generated';
import { iconUsage } from '@/icons/mapping';
import { useUI } from '@/app/ui-state';
import { Logo } from '@/components/layout/Logo';

const colors = ['bg', 'surface', 'surface-2', 'line', 'ink', 'muted', 'subtle', 'accent', 'accent-text', 'danger', 'warn'];
const demoUser = { id: 'x', name: 'Bea Ramos', hue: 20 };

/** Living component library at /design. Every component, every state, both themes. */
export function DesignSystemPage() {
  const { theme, setTheme } = useUI();
  const [tab, setTab] = useState<'a' | 'b' | 'c'>('a');
  const [sw, setSw] = useState(true);
  const [seg, setSeg] = useState<'none' | 'status'>('none');
  const [modal, setModal] = useState(false);
  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <header className="flex items-center justify-between"><Logo /><div className="flex items-center gap-3">
        <Segmented label="Theme" value={theme} onChange={setTheme} options={[{ id: 'dark', label: 'Dark' }, { id: 'light', label: 'Light' }]} />
        <Link to="/" className="text-sm text-muted hover:text-ink">Open app</Link></div></header>
      <h1 className="mt-12 text-4xl font-semibold tracking-tight">Design system</h1>
      <p className="mt-2 max-w-xl text-muted">Black base, white type, one mint accent used sparingly. 8px grid, 8–16px radii, 150–250ms motion, Hairline icons only.</p>

      <Block title="Colour tokens">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {colors.map((c) => (
            <div key={c}><div className="h-16 rounded-md border border-line" style={{ background: `rgb(var(--${c}))` }} /><p className="mt-2 font-mono text-xs">--{c}</p></div>
          ))}
        </div>
      </Block>
      <Block title="Type scale (Inter)">
        <div className="space-y-3">
          <p className="tnum text-6xl font-semibold tracking-tight">₱86,423.50</p>
          <p className="text-3xl font-semibold tracking-tight">Page title 30/600</p>
          <p className="text-lg font-semibold">Section title 18/600</p>
          <p>Body 16/400, line-height 1.6</p>
          <p className="text-sm text-muted">Secondary 14/400</p>
          <p className="eyebrow">Eyebrow 12/500 caps</p>
        </div>
      </Block>
      <Block title="Buttons">
        <div className="flex flex-wrap gap-3">
          <Button variant="primary" icon="plus">Primary</Button><Button icon="user-plus">Secondary</Button><Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button><Button variant="primary" loading>Saving</Button><Button disabled>Disabled</Button>
          <Button size="sm">Small</Button><Button size="lg" variant="primary">Large</Button><IconButton icon="bell" label="Notifications" badge />
        </div>
      </Block>
      <Block title="Inputs">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Description" placeholder="e.g. Dinner" /><Input label="Amount" prefix="₱" placeholder="0.00" hint="Split evenly" />
          <Input label="Search" icon="search" placeholder="Search friends" /><Input label="Invite code" defaultValue="EVFN-00" error="Codes look like EVFN-7K2Q." />
        </div>
      </Block>
      <Block title="Cards, avatars, badges">
        <div className="grid gap-4 sm:grid-cols-2">
          <Card><p className="eyebrow">Card</p><p className="tnum mt-2 text-2xl font-semibold">₱3,118.00</p><div className="mt-4"><Progress value={69} label="demo" /></div></Card>
          <Card className="flex flex-col gap-4">
            <div className="flex items-center gap-3"><Avatar user={demoUser} size="sm" /><Avatar user={demoUser} /><Avatar user={demoUser} size="lg" /><AvatarStack users={[{ ...demoUser, id: '1' }, { id: '2', name: 'Carlo M', hue: 210 }, { id: '3', name: 'Jessa L', hue: 300 }, { id: '4', name: 'Paolo R', hue: 45 }, { id: '5', name: 'Nico V', hue: 120 }]} /></div>
            <div className="flex flex-wrap gap-2"><HealthBadge status="on_track" /><HealthBadge status="watch" /><HealthBadge status="over_budget" /><Badge><Icon name="lock" size={16} />Private</Badge><Badge tone="accent"><Icon name="crown" size={16} />Owner</Badge></div>
          </Card>
        </div>
      </Block>
      <Block title="Tabs, segmented, switch">
        <Tabs idBase="ds" label="Demo" value={tab} onChange={setTab} items={[{ id: 'a', label: 'Overview' }, { id: 'b', label: 'Friends', count: 4 }, { id: 'c', label: 'Groups' }]} />
        <div className="mt-6 flex flex-wrap items-center gap-6"><Segmented label="Share" value={seg} onChange={setSeg} options={[{ id: 'none', label: 'Nothing' }, { id: 'status', label: 'Status' }]} /></div>
        <Card className="mt-4 max-w-md py-0"><Switch label="Show my status" description="Only a label, never amounts." checked={sw} onChange={setSw} /></Card>
      </Block>
      <Block title="Toasts, modal, skeletons, empty state">
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => toast('Added Dinner · ₱3,125.00')}>Success toast</Button>
          <Button onClick={() => toast.error("We couldn't reach EvenFold.", { label: 'Retry', onClick: () => {} })}>Error toast</Button>
          <Button onClick={() => setModal(true)}>Open modal</Button>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <Card className="space-y-3"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-10 w-2/3" /><Skeleton className="h-2 w-full" /></Card>
          <Card className="p-0"><EmptyState compact icon="users" title="No connections yet" body="Invite a friend with a link, code or QR." action={<Button variant="primary" size="sm">Invite</Button>} /></Card>
        </div>
        <Modal open={modal} onClose={() => setModal(false)} title="Record a payment" description="Example dialog" footer={<><Button variant="ghost" onClick={() => setModal(false)}>Cancel</Button><Button variant="primary" onClick={() => setModal(false)}>Confirm</Button></>}>
          <p className="text-muted">Focus is trapped here. Esc closes. Focus returns to the button that opened it.</p>
        </Modal>
      </Block>
      <Block title={`Icon mapping (${iconUsage.length} uses, ${Object.keys(iconData).length} vendored)`}>
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full text-left text-sm">
            <thead className="text-muted"><tr className="border-b border-line"><th className="p-3 font-medium">Icon</th><th className="p-3 font-medium">Hairline name</th><th className="p-3 font-medium">Area</th><th className="p-3 font-medium">Meaning</th></tr></thead>
            <tbody>
              {iconUsage.map((u, i) => (
                <tr key={i} className="border-b border-line last:border-0">
                  <td className="p-3"><span className="flex gap-2"><Icon name={u.icon} /><Icon name={u.icon as IconName} active className="text-accent-text" /></span></td>
                  <td className="p-3 font-mono text-xs">{u.icon}</td><td className="p-3 text-muted">{u.area}</td><td className="p-3">{u.meaning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Block>
      <Toaster />
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="mt-16"><h2 className="mb-6 text-lg font-semibold">{title}</h2>{children}</section>;
}
