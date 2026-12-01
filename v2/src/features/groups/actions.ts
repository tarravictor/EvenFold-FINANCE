import { api } from '@/api/mockServer';
import { keys } from '@/api/keys';
import { mutate } from '@/api/query';
import { toast } from '@/components/ui';
import type { Expense, Group, GroupRole } from '@/api/types';
import { formatPHP } from '@/lib/money';

const fail = (e: unknown, retry?: () => void) => toast.error((e as Error).message, retry ? { label: 'Retry', onClick: retry } : undefined);

export async function addExpense(groupId: string, input: Omit<Expense, 'id' | 'date'>) {
  const temp: Expense = { ...input, id: `tmp_${Date.now()}`, date: new Date().toISOString() };
  try {
    await mutate({
      request: () => api.addExpense(groupId, input),
      optimistic: [[keys.group(groupId), (g: Group) => ({ ...g, expenses: [temp, ...g.expenses],
        activity: [{ id: temp.id, actor: input.paidBy, kind: 'expense', text: `added ${input.title}`, amount: input.amount, at: temp.date }, ...g.activity] })]],
      invalidates: [keys.group(groupId), keys.groups, keys.overview],
    });
    toast(`Added ${input.title} · ${formatPHP(input.amount)}`);
    return true;
  } catch (e) { fail(e, () => addExpense(groupId, input)); return false; }
}

export async function settle(groupId: string, from: string, to: string, amount: number, toName: string) {
  try {
    await mutate({
      request: () => api.settle(groupId, from, to, amount),
      optimistic: [[keys.group(groupId), (g: Group) => ({ ...g, settlements: [{ id: `tmp_${Date.now()}`, from, to, amount, date: new Date().toISOString() }, ...g.settlements] })]],
      invalidates: [keys.group(groupId), keys.groups, keys.overview],
    });
    toast(`Recorded ${formatPHP(amount)} to ${toName}. Quits na kayo!`);
    return true;
  } catch (e) { fail(e); return false; }
}

export async function setRole(groupId: string, userId: string, role: GroupRole) {
  try {
    await mutate({
      request: () => api.setRole(groupId, userId, role),
      optimistic: [[keys.group(groupId), (g: Group) => ({ ...g, members: g.members.map((m) => (m.user.id === userId ? { ...m, role } : m)) })]],
      invalidates: [keys.group(groupId)],
    });
    toast(`Role updated to ${role}`);
  } catch (e) { fail(e); }
}

export async function removeMember(groupId: string, userId: string, name: string) {
  try {
    await mutate({
      request: () => api.removeMember(groupId, userId),
      optimistic: [[keys.group(groupId), (g: Group) => ({ ...g, members: g.members.filter((m) => m.user.id !== userId) })]],
      invalidates: [keys.group(groupId), keys.groups],
    });
    toast(`${name} was removed from the group`);
  } catch (e) { fail(e); }
}

export async function setGroupShare(groupId: string, share: boolean, meId: string) {
  try {
    await mutate({
      request: () => api.setGroupShare(groupId, share),
      optimistic: [[keys.group(groupId), (g: Group) => ({ ...g, members: g.members.map((m) => (m.user.id === meId ? { ...m, shareStatus: share } : m)) })]],
      invalidates: [keys.group(groupId)],
    });
    toast(share ? 'Your status is now visible to this group' : 'Your status is hidden from this group');
  } catch (e) { fail(e); }
}
