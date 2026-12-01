import { api } from '@/api/mockServer';
import { keys } from '@/api/keys';
import { mutate } from '@/api/query';
import { toast } from '@/components/ui';
import type { AppNotification, Connection, ShareLevel } from '@/api/types';

const first = (c: Connection) => c.user.name.split(' ')[0];

export async function respond(c: Connection, accept: boolean) {
  try {
    await mutate({
      request: () => api.respond(c.id, accept),
      optimistic: [
        [keys.connections, (list: Connection[]) => accept ? list.map((x) => (x.id === c.id ? { ...x, status: 'connected' } : x)) : list.filter((x) => x.id !== c.id)],
        [keys.notifications, (list: AppNotification[]) => list.map((n) => (n.ref?.connectionId === c.id ? { ...n, resolved: accept ? 'accepted' : 'declined', read: true } : n))],
      ],
      invalidates: [keys.connections, keys.notifications],
    });
    toast(accept ? `You and ${first(c)} are connected. Nothing is shared until you choose.` : `Request from ${first(c)} declined`);
  } catch (e) { toast.error((e as Error).message, { label: 'Retry', onClick: () => respond(c, accept) }); }
}

/** Cancel an outgoing request, or remove a connection (revokes any sharing at once). */
export async function removeConnection(c: Connection) {
  try {
    await mutate({
      request: () => api.removeConnection(c.id),
      optimistic: [[keys.connections, (list: Connection[]) => list.filter((x) => x.id !== c.id)]],
      invalidates: [keys.connections],
    });
    toast(c.status === 'pending_outgoing' ? `Request to ${first(c)} cancelled` : `Removed ${first(c)}. They can no longer see your status.`);
  } catch (e) { toast.error((e as Error).message); }
}

export async function setShare(c: Connection, level: ShareLevel) {
  try {
    await mutate({
      request: () => api.setShare(c.id, level),
      optimistic: [[keys.connections, (list: Connection[]) => list.map((x) => (x.id === c.id ? { ...x, myShare: level } : x))]],
      invalidates: [keys.connections],
    });
    toast(level === 'none' ? `${first(c)} can't see anything now` : `${first(c)} can now see your ${level === 'status' ? 'status' : 'status and goals'}`);
  } catch (e) { toast.error((e as Error).message); }
}
