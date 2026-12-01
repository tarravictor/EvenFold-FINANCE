import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import { useInvite } from '@/api/hooks';
import { api } from '@/api/mockServer';
import { invalidate, setData } from '@/api/query';
import { keys } from '@/api/keys';
import type { User } from '@/api/types';
import { Avatar, Button, Input, Modal, Skeleton, TabPanel, Tabs, toast, ErrorState } from '@/components/ui';
import { useUI, type InviteTab } from '@/app/ui-state';
import { Icon } from '@/icons/Icon';
import { timeAgo } from '@/lib/time';

export function InviteModal() {
  const { inviteOpen, closeInvite, inviteTab } = useUI();
  const [tab, setTab] = useState<InviteTab>(inviteTab);
  useEffect(() => { if (inviteOpen) setTab(inviteTab); }, [inviteOpen, inviteTab]);
  return (
    <Modal open={inviteOpen} onClose={closeInvite} title="Add a friend" description="Connections see nothing about your money until you choose to share.">
      <Tabs idBase="invite" label="Ways to connect" value={tab} onChange={setTab} items={[
        { id: 'link', label: 'Link & QR' }, { id: 'code', label: 'Code' }, { id: 'direct', label: 'Username' }, { id: 'join', label: 'Enter code' },
      ]} />
      <div className="pt-6">
        {tab === 'link' && <TabPanel idBase="invite" id="link"><LinkTab /></TabPanel>}
        {tab === 'code' && <TabPanel idBase="invite" id="code"><CodeTab /></TabPanel>}
        {tab === 'direct' && <TabPanel idBase="invite" id="direct"><DirectTab /></TabPanel>}
        {tab === 'join' && <TabPanel idBase="invite" id="join"><JoinTab onDone={closeInvite} /></TabPanel>}
      </div>
    </Modal>
  );
}

async function copy(text: string, what: string) {
  try { await navigator.clipboard.writeText(text); toast(`${what} copied`); }
  catch { toast.error(`Couldn't copy automatically. Select the ${what.toLowerCase()} and copy it.`); }
}

function LinkTab() {
  const { data, status, error, refetch } = useInvite();
  const [svg, setSvg] = useState('');
  useEffect(() => {
    if (!data) return;
    QRCode.toString(data.url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#0E0F13', light: '#FFFFFF' } }).then(setSvg).catch(() => setSvg(''));
  }, [data]);
  if (status === 'error') return <ErrorState compact error={error} onRetry={refetch} />;
  const share = async () => {
    if (!data) return;
    if (navigator.share) { try { await navigator.share({ title: 'Join me on EvenFold', text: `Let's keep our shared expenses even. Use my code ${data.code}`, url: data.url }); } catch { /* user cancelled */ } }
    else copy(data.url, 'Link');
  };
  return (
    <div className="flex flex-col items-center gap-6">
      <div className="rounded-lg bg-white p-4" aria-label={data ? `QR code for ${data.url}` : 'Loading QR code'} role="img">
        {svg ? <div className="h-44 w-44 [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} /> : <div className="h-44 w-44 animate-pulse rounded-sm bg-neutral-200" />}
      </div>
      <div className="flex w-full items-center gap-2 rounded-md border border-line p-2 pl-3">
        {data ? <span className="min-w-0 flex-1 truncate font-mono text-sm">{data.url}</span> : <Skeleton className="h-4 flex-1" />}
        <Button size="sm" icon="copy" disabled={!data} onClick={() => data && copy(data.url, 'Link')}>Copy</Button>
      </div>
      <div className="flex w-full flex-col gap-2 sm:flex-row">
        <Button block icon="share" variant="primary" disabled={!data} onClick={share}>Share invite</Button>
      </div>
      {data && <p className="text-xs text-muted">Link expires {timeAgo(data.expiresAt)}. It only lets someone send you a request; you still approve.</p>}
    </div>
  );
}

function CodeTab() {
  const { data, status, error, refetch } = useInvite();
  const [busy, setBusy] = useState(false);
  if (status === 'error') return <ErrorState compact error={error} onRetry={refetch} />;
  const regen = async () => {
    setBusy(true);
    try { const inv = await api.regenerateInvite(); setData(keys.invite, () => inv); invalidate(keys.invite); toast('New code ready. The old one stops working.'); }
    catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="flex flex-col items-center gap-6 py-4 text-center">
      <p className="eyebrow">Your invite code</p>
      {data ? <p className="font-mono text-4xl font-semibold tracking-[0.12em]" aria-live="polite">{data.code}</p> : <Skeleton className="h-10 w-48" />}
      <div className="flex gap-2">
        <Button icon="copy" disabled={!data} onClick={() => data && copy(data.code, 'Code')}>Copy code</Button>
        <Button variant="ghost" icon="refresh" loading={busy} onClick={regen}>New code</Button>
      </div>
      <p className="max-w-xs text-xs text-muted">Friends enter this under “Enter code”. Making a new code switches off the old one right away.</p>
    </div>
  );
}

function DirectTab() {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<User[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState<string[]>([]);
  const [err, setErr] = useState<string>();
  useEffect(() => {
    if (q.trim().length < 2) { setResults(null); return; }
    let live = true;
    setLoading(true); setErr(undefined);
    const t = setTimeout(() => api.searchPeople(q).then((r) => live && setResults(r)).catch((e: Error) => live && setErr(e.message)).finally(() => live && setLoading(false)), 250);
    return () => { live = false; clearTimeout(t); };
  }, [q]);
  const send = async (u: User) => {
    setSent((s) => [...s, u.id]);
    try { await api.sendRequest(u.id); invalidate(keys.connections); toast(`Request sent to ${u.name.split(' ')[0]}`); }
    catch (e) { setSent((s) => s.filter((x) => x !== u.id)); toast.error((e as Error).message); }
  };
  return (
    <div className="flex flex-col gap-4">
      <Input icon="at-sign" label="Username or email" placeholder="e.g. tessaq or tess@example.com" value={q} onChange={(e) => setQ(e.target.value)} data-autofocus
        hint="Only people who allow discovery show up." trailing={loading ? <Icon name="loader" size={16} className="animate-spin text-muted" /> : null} />
      {err && <p className="text-sm text-danger" role="alert">{err}</p>}
      {results && results.length === 0 && !loading && <p className="py-4 text-center text-sm text-muted">No one found. Try their exact username, or share your link instead.</p>}
      {results && results.length > 0 && (
        <ul className="divide-y divide-line rounded-md border border-line">
          {results.map((u) => (
            <li key={u.id} className="flex items-center gap-3 p-3">
              <Avatar user={u} size="sm" /><div className="flex-1"><p className="text-sm font-medium">{u.name}</p><p className="text-xs text-muted">@{u.username}</p></div>
              {sent.includes(u.id) ? <span className="flex items-center gap-1 text-sm text-accent-text"><Icon name="check" size={16} />Sent</span>
                : <Button size="sm" icon="user-plus" onClick={() => send(u)}>Connect</Button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function JoinTab({ onDone, initial = '' }: { onDone?: () => void; initial?: string }) {
  const [code, setCode] = useState(initial);
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setBusy(true); setErr(undefined);
    try {
      const r = await api.redeem(code);
      invalidate(keys.connections, keys.groups);
      onDone?.();
      if (r.kind === 'group') { toast("You're in! Welcome to the group."); navigate(`/groups/${r.groupId}`); }
      else { toast(`Request sent to ${r.connection.user.name.split(' ')[0]}. You'll be connected once they accept.`); navigate('/people?tab=requests'); }
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Input label="Invite code" placeholder="EVFN-7K2Q" value={code} maxLength={9} autoCapitalize="characters" autoComplete="off" spellCheck={false} data-autofocus
        onChange={(e) => { setCode(e.target.value.toUpperCase()); setErr(undefined); }} error={err} className="font-mono"
        hint="Works for a friend's code or a group code. Try EVFN-TESS or EVFN-JM88 in this demo." />
      <Button type="submit" variant="primary" loading={busy} disabled={code.trim().length < 9}>Continue</Button>
    </form>
  );
}
