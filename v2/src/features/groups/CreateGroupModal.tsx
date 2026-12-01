import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Avatar, Button, Input, Modal, toast } from '@/components/ui';
import { Icon, type IconName } from '@/icons/Icon';
import { useConnections } from '@/api/hooks';
import { api } from '@/api/mockServer';
import { invalidate } from '@/api/query';
import { keys } from '@/api/keys';
import { useUI } from '@/app/ui-state';
import { cn } from '@/lib/cn';

export const GROUP_ICONS: IconName[] = ['tent', 'home', 'building', 'plane', 'utensils', 'party-popper', 'heart', 'briefcase', 'graduation-cap', 'gift', 'car', 'coffee'];

export function CreateGroupModal() {
  const { createGroupOpen: open, setCreateGroupOpen, openInvite } = useUI();
  const { data: conns } = useConnections();
  const friends = (conns ?? []).filter((c) => c.status === 'connected');
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<IconName>('tent');
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const close = () => { setCreateGroupOpen(false); setName(''); setPicked([]); setError(undefined); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError('Give your group a name.'); return; }
    setBusy(true);
    try {
      const g = await api.createGroup({ name, icon, memberIds: picked });
      invalidate(keys.groups);
      close();
      toast(`${g.name} is ready`);
      navigate(`/groups/${g.id}`);
    } catch (err) { toast.error((err as Error).message); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={close} title="New group" description="Track shared costs and goals together. Each member decides what they share."
      footer={<><Button variant="ghost" onClick={close}>Cancel</Button><Button variant="primary" type="submit" form="create-group" loading={busy}>Create group</Button></>}>
      <form id="create-group" onSubmit={submit} className="flex flex-col gap-6">
        <Input label="Group name" placeholder="e.g. Baguio Barkada Trip" value={name} maxLength={40} data-autofocus
          onChange={(e) => { setName(e.target.value); setError(undefined); }} error={error} />
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Cover icon</legend>
          <div className="grid grid-cols-6 gap-2">
            {GROUP_ICONS.map((i) => (
              <button type="button" key={i} onClick={() => setIcon(i)} aria-pressed={icon === i} aria-label={i.replace(/-/g, ' ')}
                className={cn('flex aspect-square items-center justify-center rounded-md border transition duration-fast',
                  icon === i ? 'border-accent text-accent-text' : 'border-line text-muted hover:text-ink')}>
                <Icon name={i} active={icon === i} />
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Add friends <span className="font-normal text-muted">(optional)</span></legend>
          {friends.length === 0 ? (
            <div className="rounded-md border border-dashed border-line p-4 text-sm text-muted">
              No connections yet. You can share the group code after creating it, or{' '}
              <button type="button" className="font-medium text-accent-text hover:underline" onClick={() => { close(); openInvite('link'); }}>invite a friend first</button>.
            </div>
          ) : (
            <ul className="flex flex-col">
              {friends.map((c) => {
                const on = picked.includes(c.user.id);
                return (
                  <li key={c.id}>
                    <label className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-surface-2">
                      <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--accent))]" checked={on}
                        onChange={() => setPicked((p) => (on ? p.filter((x) => x !== c.user.id) : [...p, c.user.id]))} />
                      <Avatar user={c.user} size="sm" /><span className="text-sm">{c.user.name}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </fieldset>
      </form>
    </Modal>
  );
}
