/** All money is stored as integer centavos to avoid float drift. */
export type Centavos = number;

const fmt = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 2 });
const fmtShort = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 });

export const formatPHP = (c: Centavos) => fmt.format(c / 100);
export const formatPHPShort = (c: Centavos) => fmtShort.format(Math.round(c / 100));
export const toCentavos = (pesos: string | number) => Math.round(Number(pesos) * 100);

/** Splits an amount evenly; leftover centavos go to the first members so the total always matches. */
export function evenSplit(total: Centavos, count: number): Centavos[] {
  if (count <= 0) return [];
  const base = Math.floor(total / count);
  const rem = total - base * count;
  return Array.from({ length: count }, (_, i) => base + (i < rem ? 1 : 0));
}
