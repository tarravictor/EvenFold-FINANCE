import { useParams } from 'react-router-dom';
import { Card } from '@/components/ui';
import { JoinTab } from './InviteModal';

/** Landing for shared links: /join/EVFN-XXXX. Pre-fills the code; the person still confirms. */
export function JoinPage() {
  const { code = '' } = useParams();
  return (
    <div className="mx-auto max-w-md animate-fade-up py-10">
      <p className="eyebrow mb-2">You've been invited</p>
      <h1 className="text-2xl font-semibold tracking-tight">Join on EvenFold</h1>
      <p className="mt-2 text-muted">Connecting shares nothing about your money. You choose what to show, later, per person.</p>
      <Card className="mt-8"><JoinTab initial={code.toUpperCase()} /></Card>
    </div>
  );
}
