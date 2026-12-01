import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useConnections, useGroups } from '@/api/hooks';
import { Button, EmptyState, ErrorState, LoadingBlock, Skeleton, TabPanel, Tabs } from '@/components/ui';
import { useUI } from '@/app/ui-state';
import { GroupCard, GroupCardSkeleton } from '@/features/groups/GroupCard';
import { FriendCard, RequestRow } from './FriendRow';
import { Icon } from '@/icons/Icon';

type Tab = 'friends' | 'groups' | 'requests';

export function FriendsHubPage() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'friends';
  const focus = params.get('focus');
  const setTab = (t: Tab) => setParams({ tab: t }, { replace: true });
  const conns = useConnections();
  const groups = useGroups();
  const { openInvite, setCreateGroupOpen } = useUI();

  const friends = conns.data?.filter((c) => c.status === 'connected') ?? [];
  const requests = conns.data?.filter((c) => c.status !== 'connected') ?? [];
  const incoming = requests.filter((c) => c.status === 'pending_incoming').length;

  useEffect(() => { if (focus) document.getElementById(`conn-${focus}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [focus, conns.data]);

  return (
    <div className="animate-fade-up">
      <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow mb-2">New in 2.0</p>
          <h1 className="text-3xl font-semibold tracking-tight">Friends &amp; Groups</h1>
          <p className="mt-2 max-w-lg text-muted">Stay organized with the people you spend with. You decide what each person sees, and by default it's nothing.</p>
        </div>
        <div className="flex gap-2">
          <Button icon="hash" onClick={() => openInvite('join')}>Enter a code</Button>
          {tab === 'groups' ? <Button variant="primary" icon="plus" onClick={() => setCreateGroupOpen(true)}>New group</Button>
            : <Button variant="primary" icon="user-plus" onClick={() => openInvite('link')}>Invite</Button>}
        </div>
      </header>

      <div className="mt-10">
        <Tabs idBase="hub" label="Friends and groups" value={tab} onChange={setTab} items={[
          { id: 'friends', label: 'Friends', count: friends.length }, { id: 'groups', label: 'Groups', count: groups.data?.length }, { id: 'requests', label: 'Requests', count: incoming },
        ]} />
        <div className="pt-6">
          {tab === 'friends' && (
            <TabPanel idBase="hub" id="friends">
              {conns.status === 'loading' ? <LoadingBlock label="Loading friends"><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-72" />)}</div></LoadingBlock>
                : conns.status === 'error' ? <ErrorState error={conns.error} onRetry={conns.refetch} />
                : friends.length === 0 ? (
                  <EmptyState icon="users" title="No connections yet" body="Invite a friend with a link, a code or a QR. You both choose what to share. Nothing is visible until you do."
                    action={<Button variant="primary" icon="user-plus" onClick={() => openInvite('link')}>Invite a friend</Button>} />
                ) : (
                  <>
                    <PrivacyNote />
                    <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{friends.map((c) => <FriendCard key={c.id} c={c} highlight={c.id === focus} />)}</ul>
                  </>
                )}
            </TabPanel>
          )}
          {tab === 'groups' && (
            <TabPanel idBase="hub" id="groups">
              {groups.status === 'loading' ? <LoadingBlock label="Loading groups"><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <GroupCardSkeleton key={i} />)}</div></LoadingBlock>
                : groups.status === 'error' ? <ErrorState error={groups.error} onRetry={groups.refetch} />
                : (groups.data ?? []).length === 0 ? (
                  <EmptyState icon="users" title="Start your first group" body="Trips, bills, a barkada fund. Add expenses once and EvenFold folds them into the fewest payments."
                    action={<Button variant="primary" icon="plus" onClick={() => setCreateGroupOpen(true)}>New group</Button>} />
                ) : (
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {groups.data!.map((g) => <GroupCard key={g.id} g={g} />)}
                    <button onClick={() => setCreateGroupOpen(true)} className="flex min-h-56 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line text-muted transition hover:border-muted/40 hover:text-ink">
                      <Icon name="plus" /><span className="text-sm">New group</span>
                    </button>
                  </div>
                )}
            </TabPanel>
          )}
          {tab === 'requests' && (
            <TabPanel idBase="hub" id="requests">
              {conns.status === 'loading' ? <LoadingBlock label="Loading requests"><Skeleton className="h-40" /></LoadingBlock>
                : conns.status === 'error' ? <ErrorState error={conns.error} onRetry={conns.refetch} />
                : requests.length === 0 ? (
                  <EmptyState icon="inbox" title="No pending requests" body="When someone uses your link or code, you'll see them here to accept or decline."
                    action={<Button icon="share" onClick={() => openInvite('link')}>Share your invite</Button>} />
                ) : <ul className="card divide-y divide-line">{requests.map((c) => <RequestRow key={c.id} c={c} />)}</ul>}
            </TabPanel>
          )}
        </div>
      </div>
    </div>
  );
}

function PrivacyNote() {
  return (
    <div className="mb-6 flex items-start gap-3 rounded-md border border-line p-4 text-sm">
      <Icon name="shield-check" className="mt-0.5 text-accent-text" />
      <p className="text-muted"><span className="text-ink">Privacy first.</span> Friends only ever see a status label and goal progress you opt into. Never balances, never transactions.</p>
    </div>
  );
}
