import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Icon, type IconName } from '@/icons/Icon';
import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  icon?: IconName;
  iconRight?: IconName;
  loading?: boolean;
  block?: boolean;
}

const variants: Record<ButtonVariant, string> = {
  // The single place mint is used as a fill: the primary action.
  primary: 'bg-accent text-accent-ink hover:brightness-110 active:brightness-95',
  secondary: 'bg-surface-2 text-ink border border-line hover:border-muted/40',
  ghost: 'text-ink hover:bg-surface-2',
  danger: 'text-danger border border-danger/40 hover:bg-danger/10',
};
const sizes = { sm: 'h-8 px-3 text-sm gap-1.5', md: 'h-10 px-4 text-sm gap-2', lg: 'h-12 px-6 text-base gap-2' };

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = 'secondary', size = 'md', icon, iconRight, loading, block, className, children, disabled, ...rest }, ref,
) {
  return (
    <button
      ref={ref}
      className={cn(
        'inline-flex select-none items-center justify-center rounded-md font-medium transition duration-fast ease-out',
        'active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50',
        variants[variant], sizes[size], block && 'w-full', className,
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Icon name="loader" size={size === 'sm' ? 16 : 20} className="animate-spin" /> : icon && <Icon name={icon} size={size === 'sm' ? 16 : 20} />}
      {children}
      {iconRight && !loading && <Icon name={iconRight} size={16} />}
    </button>
  );
});

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> { icon: IconName; label: string; active?: boolean; badge?: boolean }
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton({ icon, label, active, badge, className, ...rest }, ref) {
  return (
    <button ref={ref} aria-label={label} title={label}
      className={cn('relative inline-flex h-10 w-10 items-center justify-center rounded-md text-muted transition duration-fast ease-out hover:bg-surface-2 hover:text-ink active:scale-95', active && 'text-ink', className)}
      {...rest}>
      <Icon name={icon} active={active} />
      {badge && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-accent ring-2 ring-bg" aria-hidden />}
    </button>
  );
});
