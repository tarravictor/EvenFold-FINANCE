import { netBalances, simplifyDebts } from './balances';
import { evenSplit } from '@/lib/money';
import type { Expense } from './types';

const exp = (amount: number, paidBy: string, splitAmong: string[]): Expense => ({ id: 'e', title: 't', amount, paidBy, splitAmong, icon: 'receipt', date: '' });

describe('evenSplit', () => {
  it('always sums to the total, distributing leftover centavos', () => {
    expect(evenSplit(1000, 3)).toEqual([334, 333, 333]);
    for (const [t, n] of [[1, 3], [99_999, 7], [312_500, 4]]) expect(evenSplit(t, n).reduce((a, b) => a + b, 0)).toBe(t);
  });
});

describe('netBalances + simplifyDebts', () => {
  it('nets to zero across the group', () => {
    const net = netBalances(['a', 'b', 'c'], [exp(900, 'a', ['a', 'b', 'c']), exp(300, 'b', ['a', 'b', 'c'])], []);
    expect(Object.values(net).reduce((s, v) => s + v, 0)).toBe(0);
    expect(net).toEqual({ a: 500, b: -100, c: -400 });
  });
  it('settles everyone with at most n-1 transfers', () => {
    const ids = ['a', 'b', 'c', 'd'];
    const net = netBalances(ids, [exp(1_200_000, 'a', ids), exp(360_000, 'b', ids), exp(248_000, 'c', ids), exp(312_500, 'd', ids)], []);
    const t = simplifyDebts(net);
    expect(t.length).toBeLessThanOrEqual(ids.length - 1);
    const after = { ...net };
    t.forEach(({ from, to, amount }) => { after[from] += amount; after[to] -= amount; });
    expect(Object.values(after).every((v) => v === 0)).toBe(true);
  });
  it('applies settlements', () => {
    const net = netBalances(['a', 'b'], [exp(1000, 'a', ['a', 'b'])], [{ id: 's', from: 'b', to: 'a', amount: 500, date: '' }]);
    expect(net).toEqual({ a: 0, b: 0 });
    expect(simplifyDebts(net)).toEqual([]);
  });
});
