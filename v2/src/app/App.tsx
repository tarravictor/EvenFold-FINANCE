import { useEffect, useState } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { UIProvider } from './ui-state';
import { AppShell } from '@/components/layout/AppShell';
import { Toaster, EmptyState, Button } from '@/components/ui';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { FriendsHubPage } from '@/features/friends/FriendsHubPage';
import { GroupDetailPage } from '@/features/groups/GroupDetailPage';
import { CreateGroupModal } from '@/features/groups/CreateGroupModal';
import { InviteModal } from '@/features/invites/InviteModal';
import { JoinPage } from '@/features/invites/JoinPage';
import { NotificationsPage } from '@/features/notifications/NotificationsPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { Onboarding } from '@/features/onboarding/Onboarding';
import { WhatsNew } from '@/features/announcement/WhatsNew';
import { DesignSystemPage } from '@/features/design-system/DesignSystemPage';

const flag = (k: string) => { try { return localStorage.getItem(k); } catch { return '1'; } };
const setFlag = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

function FirstRun() {
  const [whatsNew, setWhatsNew] = useState(false);
  const [tour, setTour] = useState(false);
  useEffect(() => {
    if (location.pathname.startsWith('/join') || location.pathname.startsWith('/design')) return;
    if (flag('evenfold.whatsnew') !== '2.0') setWhatsNew(true);
  }, []);
  const closeNews = () => { setFlag('evenfold.whatsnew', '2.0'); setWhatsNew(false); };
  return (
    <>
      <WhatsNew open={whatsNew} onClose={closeNews} onTour={() => { closeNews(); setTour(true); }} />
      {tour && <Onboarding onClose={() => { setFlag('evenfold.onboarded', '1'); setTour(false); }} />}
    </>
  );
}

function NotFound() {
  return <EmptyState icon="globe" title="This page wandered off" body="The link may be old, or the page moved." action={<Link to="/"><Button variant="primary">Back to Home</Button></Link>} />;
}

export function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <UIProvider>
        <Routes>
          <Route path="/design" element={<DesignSystemPage />} />
          <Route element={<AppShell />}>
            <Route index element={<DashboardPage />} />
            <Route path="people" element={<FriendsHubPage />} />
            <Route path="groups/:id" element={<GroupDetailPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="join/:code" element={<JoinPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
        <InviteModal />
        <CreateGroupModal />
        <FirstRun />
        <Toaster />
      </UIProvider>
    </BrowserRouter>
  );
}
