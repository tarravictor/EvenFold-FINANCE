import { useEffect, useState } from 'react';
import { api } from '@/api/mockServer';
import { useGroups, useMe } from '@/api/hooks';
import type { ActivityItem } from '@/api/types';
import type { IconName } from '@/icons/Icon';

export interface FeedItem extends ActivityItem { groupId: string; groupName: string; groupIcon: IconName; actorName: string }

/** Merges every group's activity into one feed, newest first. */
export function useAllActivity() {
  const groups = useGroups();
  const { data: me } = useMe();
  const [items, setItems] = useState<FeedItem[] | null>(null);
  const [error, setError] = useState<Error>();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!groups.data || !me) return;
    let live = true;
    Promise.all(groups.data.map((g) => api.group(g.id)))
      .then((full) => {
        if (!live) return;
        const all = full.flatMap((g) => g.activity.map((a) => ({
          ...a, groupId: g.id, groupName: g.name, groupIcon: g.icon,
          actorName: a.actor === me.id ? 'You' : g.members.find((m) => m.user.id === a.actor)?.user.name.split(' ')[0] ?? 'Someone',
        })));
        setItems(all.sort((a, b) => b.at.localeCompare(a.at)));
        setError(undefined);
      })
      .catch((e: Error) => live && setError(e));
    return () => { live = false; };
  }, [groups.data, me, n]);
  return { items: items ?? [], loading: !error && (groups.status === 'loading' || items === null), error: error ?? groups.error, retry: () => { setError(undefined); setN((x) => x + 1); groups.refetch(); } };
}
