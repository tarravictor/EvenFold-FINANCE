/**
 * A deliberately small query cache: keyed reads, prefix invalidation and
 * optimistic writes with rollback. Enough for the mock; swap for TanStack
 * Query when a real backend lands (docs/08-next-steps.md).
 */
import { useCallback, useEffect, useSyncExternalStore } from 'react';

type Status = 'loading' | 'success' | 'error';
interface Entry<T = unknown> { status: Status; data?: T; error?: Error; fetcher: () => Promise<T>; inflight?: Promise<void>; stale: boolean }

const cache = new Map<string, Entry>();
const listeners = new Set<() => void>();
let version = 0;
const emit = () => { version++; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };

function run(key: string) {
  const e = cache.get(key);
  if (!e || e.inflight) return;
  e.inflight = e.fetcher()
    .then((data) => { Object.assign(e, { status: 'success', data, error: undefined, stale: false }); })
    .catch((error: Error) => { Object.assign(e, { status: e.data !== undefined ? 'success' : 'error', error, stale: false }); })
    .finally(() => { e.inflight = undefined; emit(); });
}

export interface QueryResult<T> { status: Status; data: T | undefined; error: Error | undefined; refetching: boolean; refetch: () => void }

export function useQuery<T>(key: string, fetcher: () => Promise<T>): QueryResult<T> {
  useSyncExternalStore(subscribe, () => version);
  let e = cache.get(key) as Entry<T> | undefined;
  if (!e) { e = { status: 'loading', fetcher, stale: true }; cache.set(key, e as Entry); }
  else e.fetcher = fetcher;
  useEffect(() => { const x = cache.get(key); if (x?.stale) run(key); }, [key, e.stale]);
  const refetch = useCallback(() => {
    const x = cache.get(key);
    if (x) { if (x.status === 'error') x.status = 'loading'; x.stale = true; emit(); run(key); }
  }, [key]);
  return { status: e.status, data: e.data, error: e.status === 'error' ? e.error : undefined, refetching: !!e.inflight && e.data !== undefined, refetch };
}

export function invalidate(...prefixes: string[]) {
  for (const [k, e] of cache) if (prefixes.some((p) => k.startsWith(p))) { e.stale = true; run(k); }
  emit();
}

export function setData<T>(key: string, updater: (prev: T) => T) {
  const e = cache.get(key) as Entry<T> | undefined;
  if (e && e.data !== undefined) { e.data = updater(e.data); emit(); }
}
export function getData<T>(key: string): T | undefined { return cache.get(key)?.data as T | undefined; }

/**
 * Optimistic mutation: apply `optimistic` edits to cached keys now,
 * run the request, roll back on failure, then refresh `invalidates`.
 */
export async function mutate<R>(opts: {
  request: () => Promise<R>;
  optimistic?: Array<[key: string, updater: (prev: any) => any]>;
  invalidates?: string[];
}): Promise<R> {
  const snapshots = (opts.optimistic ?? []).map(([k]) => [k, cache.get(k)?.data] as const);
  opts.optimistic?.forEach(([k, fn]) => setData(k, fn));
  try {
    const r = await opts.request();
    return r;
  } catch (err) {
    snapshots.forEach(([k, d]) => { const e = cache.get(k); if (e && d !== undefined) e.data = d; });
    emit();
    throw err;
  } finally {
    if (opts.invalidates?.length) invalidate(...opts.invalidates);
  }
}

export function clearCache() { cache.clear(); emit(); }
