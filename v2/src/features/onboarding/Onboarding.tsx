import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui';
import { useUI } from '@/app/ui-state';
import { Icon, type IconName } from '@/icons/Icon';
import { cn } from '@/lib/cn';
import { copy } from '@/content/copy';

const visuals: IconName[][] = [['user-plus', 'qr-code', 'hash'], ['lock', 'eye-off', 'shield-check'], ['split', 'hand-coins', 'circle-check']];

/** 3-step intro to Friends & Groups. Full-screen, keyboard friendly, skippable at every step. */
export function Onboarding({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0);
  const { openInvite } = useUI();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const s = copy.onboarding[step];
  const last = step === copy.onboarding.length - 1;
  useEffect(() => { headingRef.current?.focus(); }, [step]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="onb-title" className="fixed inset-0 z-[55] flex flex-col bg-bg">
      <div className="flex h-16 items-center justify-between px-6">
        <p className="tnum text-sm text-muted" aria-live="polite">Step {step + 1} of {copy.onboarding.length}</p>
        <Button variant="ghost" size="sm" onClick={onClose}>Skip</Button>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <div key={step} className="flex animate-fade-up flex-col items-center">
          <div className="mb-12 flex gap-4" aria-hidden>
            {visuals[step].map((ic, i) => (
              <span key={ic} className={cn('flex h-16 w-16 items-center justify-center rounded-full border text-ink', i === 1 ? 'border-accent text-accent-text' : 'border-line')} style={{ animationDelay: `${i * 60}ms` }}>
                <Icon name={ic} size={28} active={i === 1} />
              </span>
            ))}
          </div>
          <p className="eyebrow mb-3">{s.eyebrow}</p>
          <h2 id="onb-title" ref={headingRef} tabIndex={-1} className="max-w-md text-3xl font-semibold tracking-tight outline-none sm:text-4xl">{s.title}</h2>
          <p className="mt-4 max-w-md text-muted">{s.body}</p>
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-6 px-6 pb-12">
        <div className="flex gap-2" aria-hidden>
          {copy.onboarding.map((_, i) => <span key={i} className={cn('h-1.5 rounded-full transition-all duration-slow ease-out', i === step ? 'w-6 bg-accent' : 'w-1.5 bg-line')} />)}
        </div>
        <div className="flex w-full gap-2">
          {step > 0 && <Button size="lg" onClick={() => setStep(step - 1)} icon="arrow-left" aria-label="Back" />}
          {last ? (
            <>
              <Button size="lg" block onClick={onClose}>Explore first</Button>
              <Button size="lg" block variant="primary" icon="user-plus" onClick={() => { onClose(); openInvite('link'); }}>Invite a friend</Button>
            </>
          ) : <Button size="lg" block variant="primary" iconRight="arrow-right" onClick={() => setStep(step + 1)}>Next</Button>}
        </div>
      </div>
    </div>
  );
}
