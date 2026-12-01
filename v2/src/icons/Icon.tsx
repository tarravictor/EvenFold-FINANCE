import { useId, type SVGProps } from 'react';
import { iconData, type IconName } from './icons.generated';

export type { IconName };

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName;
  size?: 16 | 20 | 24 | 28 | 32;
  /** Fill the icon (Hairline's "active" state), e.g. the current nav item. */
  active?: boolean;
  /** Accessible name. Without one the icon is decorative and hidden from screen readers. */
  label?: string;
}

/**
 * Renders a vendored Hairline icon. Stroke weight comes from the
 * --icon-stroke token so the whole app can be tuned in one place.
 */
export function Icon({ name, size = 20, active = false, label, className, ...rest }: IconProps) {
  const uid = useId().replace(/:/g, '');
  const raw = iconData[name][active ? 'solid' : 'outline'];
  // Solid drawings use a mask with a fixed id; make it unique per instance.
  const html = active ? raw.replace(/id="m(\d+)"/g, `id="${uid}m$1"`).replace(/url\(#m(\d+)\)/g, `url(#${uid}m$1)`) : raw;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ strokeWidth: 'var(--icon-stroke)' }}
      className={['shrink-0 transition-transform duration-base ease-out', className].filter(Boolean).join(' ')}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      dangerouslySetInnerHTML={{ __html: html }}
      {...rest}
    />
  );
}
