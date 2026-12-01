import { Button, Modal } from '@/components/ui';
import { Icon } from '@/icons/Icon';
import { copy } from '@/content/copy';

/** In-app announcement for the December 2026 release. Shown once per device. */
export function WhatsNew({ open, onClose, onTour }: { open: boolean; onClose: () => void; onTour: () => void }) {
  const a = copy.announcement;
  return (
    <Modal open={open} onClose={onClose} title={a.title} description={a.kicker}
      footer={<><Button variant="ghost" onClick={onClose}>{a.secondary}</Button><Button variant="primary" onClick={onTour} data-autofocus>{a.primary}</Button></>}>
      <p className="text-muted">{a.body}</p>
      <ul className="mt-6 flex flex-col gap-4">
        {a.points.map((p) => (
          <li key={p.title} className="flex gap-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line"><Icon name={p.icon} /></span>
            <div><p className="text-sm font-medium">{p.title}</p><p className="text-sm text-muted">{p.body}</p></div>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm text-ink">{a.signoff}</p>
    </Modal>
  );
}
