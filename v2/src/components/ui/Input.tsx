import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { Icon, type IconName } from '@/icons/Icon';
import { cn } from '@/lib/cn';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  icon?: IconName;
  prefix?: string;
  trailing?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, Props>(function Input({ label, hint, error, icon, prefix, trailing, className, id, ...rest }, ref) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const desc = error ? `${inputId}-err` : hint ? `${inputId}-hint` : undefined;
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {label && <label htmlFor={inputId} className="text-sm font-medium text-ink">{label}</label>}
      <div className={cn('flex h-11 items-center gap-2 rounded-md border bg-surface px-3 transition duration-fast',
        'focus-within:border-accent/70 focus-within:ring-2 focus-within:ring-accent/20',
        error ? 'border-danger/60' : 'border-line')}>
        {icon && <Icon name={icon} className="text-muted" />}
        {prefix && <span className="text-muted tnum">{prefix}</span>}
        <input ref={ref} id={inputId} aria-invalid={!!error || undefined} aria-describedby={desc}
          className="h-full min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-subtle [&:focus-visible]:outline-none" {...rest} />
        {trailing}
      </div>
      {error ? <p id={`${inputId}-err`} className="text-sm text-danger" role="alert">{error}</p>
        : hint ? <p id={`${inputId}-hint`} className="text-sm text-muted">{hint}</p> : null}
    </div>
  );
});
