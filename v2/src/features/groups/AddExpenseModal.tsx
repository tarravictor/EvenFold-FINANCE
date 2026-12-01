import { useEffect, useMemo, useState } from 'react';
import type { Group } from '@/api/types';
import { Avatar, Button, Input, Modal } from '@/components/ui';
import { Icon, type IconName } from '@/icons/Icon';
import { evenSplit, formatPHP, toCentavos } from '@/lib/money';
import { cn } from '@/lib/cn';
import { addExpense } from './actions';

const CATEGORIES: Array<{ icon: IconName; label: string }> = [
  { icon: 'utensils', label: 'Food' }, { icon: 'shopping-cart', label: 'Groceries' }, { icon: 'bus', label: 'Transport' },
  { icon: 'home', label: 'Lodging' }, { icon: 'zap', label: 'Bills' }, { icon: 'shopping-bag', label: 'Shopping' },
  { icon: 'party-popper', label: 'Fun' }, { icon: 'receipt', label: 'Other' },
];

export function AddExpenseModal({ open, onClose, group, meId }: { open: boolean; onClose: () => void; group: Group; meId: string }) {
  const ids = useMemo(() => group.members.map((m) => m.user.id), [group.members]);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [icon, setIcon] = useState<IconName>('utensils');
  const [paidBy, setPaidBy] = useState(meId);
  const [split, setSplit] = useState<string[]>(ids);
  const [errors, setErrors] = useState<{ title?: string; amount?: string; split?: string }>({});

  useEffect(() => { if (open) { setTitle(''); setAmount(''); setPaidBy(meId); setSplit(ids); setErrors({}); } }, [open, ids, meId]);

  const cents = toCentavos(amount || 0);
  const shares = evenSplit(cents, split.length);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!title.trim()) errs.title = 'What was this for?';
    if (!(cents > 0)) errs.amount = 'Enter an amount above ₱0.';
    if (!split.length) errs.split = 'Pick at least one person to split with.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    onClose(); // optimistic: the row appears immediately, rolls back if the request fails
    void addExpense(group.id, { title: title.trim(), amount: cents, paidBy, splitAmong: split, icon });
  };

  return (
    <Modal open={open} onClose={onClose} title="Add expense" description={`Split evenly in ${group.name}`}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" type="submit" form="add-expense">Add expense</Button></>}>
      <form id="add-expense" onSubmit={submit} className="flex flex-col gap-6" noValidate>
        <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
          <Input label="Description" placeholder="e.g. Dinner at Session Rd" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} data-autofocus maxLength={60} />
          <Input label="Amount" prefix="₱" inputMode="decimal" placeholder="0.00" value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} error={errors.amount} className="tnum" />
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Category</legend>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <button type="button" key={c.icon} aria-pressed={icon === c.icon} onClick={() => setIcon(c.icon)}
                className={cn('flex h-9 items-center gap-2 rounded-full border px-3 text-sm transition duration-fast', icon === c.icon ? 'border-accent text-ink' : 'border-line text-muted hover:text-ink')}>
                <Icon name={c.icon} size={16} active={icon === c.icon} />{c.label}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-col gap-2">
          <label htmlFor="paid-by" className="text-sm font-medium">Paid by</label>
          <select id="paid-by" value={paidBy} onChange={(e) => setPaidBy(e.target.value)} className="h-11 rounded-md border border-line bg-surface px-3 text-ink">
            {group.members.map((m) => <option key={m.user.id} value={m.user.id}>{m.user.id === meId ? 'You' : m.user.name}</option>)}
          </select>
        </div>
        <fieldset>
          <legend className="mb-2 flex w-full items-center justify-between text-sm font-medium">
            Split evenly between
            <button type="button" className="text-xs font-medium text-accent-text hover:underline" onClick={() => setSplit(split.length === ids.length ? [] : ids)}>
              {split.length === ids.length ? 'Clear' : 'Select all'}
            </button>
          </legend>
          <ul className="divide-y divide-line rounded-md border border-line">
            {group.members.map((m) => {
              const on = split.includes(m.user.id);
              const share = on ? shares[split.indexOf(m.user.id)] : 0;
              return (
                <li key={m.user.id}>
                  <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5">
                    <input type="checkbox" checked={on} className="h-4 w-4 accent-[rgb(var(--accent))]"
                      onChange={() => setSplit((s) => (on ? s.filter((x) => x !== m.user.id) : ids.filter((x) => x === m.user.id || s.includes(x))))} />
                    <Avatar user={m.user} size="sm" />
                    <span className="flex-1 text-sm">{m.user.id === meId ? 'You' : m.user.name}</span>
                    <span className={cn('tnum text-sm', on ? 'text-ink' : 'text-subtle')}>{formatPHP(share)}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          {errors.split && <p className="mt-2 text-sm text-danger" role="alert">{errors.split}</p>}
        </fieldset>
      </form>
    </Modal>
  );
}
