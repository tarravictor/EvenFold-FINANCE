import { evenSplit, type Centavos } from '@/lib/money';
import type { Expense, ID, Settlement } from './types';

/** Net position per member: positive means the group owes them. */
export function netBalances(memberIds: ID[], expenses: Expense[], settlements: Settlement[]): Record<ID, Centavos> {
  const net: Record<ID, Centavos> = Object.fromEntries(memberIds.map((id) => [id, 0]));
  for (const e of expenses) {
    const shares = evenSplit(e.amount, e.splitAmong.length);
    net[e.paidBy] = (net[e.paidBy] ?? 0) + e.amount;
    e.splitAmong.forEach((id, i) => (net[id] = (net[id] ?? 0) - shares[i]));
  }
  for (const s of settlements) {
    net[s.from] = (net[s.from] ?? 0) + s.amount;
    net[s.to] = (net[s.to] ?? 0) - s.amount;
  }
  return net;
}

export interface Transfer { from: ID; to: ID; amount: Centavos }

/**
 * "Even-fold": the fewest simple transfers that settle everyone.
 * Greedy largest-debtor to largest-creditor; at most n-1 transfers.
 */
export function simplifyDebts(net: Record<ID, Centavos>): Transfer[] {
  const debtors = Object.entries(net).filter(([, v]) => v < 0).map(([id, v]) => ({ id, v: -v }));
  const creditors = Object.entries(net).filter(([, v]) => v > 0).map(([id, v]) => ({ id, v }));
  debtors.sort((a, b) => b.v - a.v);
  creditors.sort((a, b) => b.v - a.v);
  const out: Transfer[] = [];
  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amt = Math.min(debtors[i].v, creditors[j].v);
    if (amt > 0) out.push({ from: debtors[i].id, to: creditors[j].id, amount: amt });
    debtors[i].v -= amt;
    creditors[j].v -= amt;
    if (debtors[i].v === 0) i++;
    if (creditors[j].v === 0) j++;
  }
  return out;
}
