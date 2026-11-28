import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { cn } from '@/utils/cn';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'inverse' | 'link';
type Size = 'xs' | 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
  iconRight?: ReactNode;
}

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-brand-600 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_1px_2px_rgb(11_26_54/0.18)] hover:bg-brand-700 dark:hover:bg-brand-500 disabled:bg-brand-600/50',
  secondary: 'border border-line bg-surface text-ink shadow-[0_1px_1px_rgb(11_26_54/0.04)] hover:border-line-strong hover:bg-subtle',
  ghost: 'text-ink-2 hover:bg-subtle hover:text-ink',
  danger: 'bg-red-600 text-white hover:bg-red-700 disabled:bg-red-600/50',
  inverse: 'bg-navy text-white hover:bg-navy/90',
  link: 'h-auto px-0 text-brand-600 hover:text-brand-700 hover:underline underline-offset-4',
};

const SIZES: Record<Size, string> = {
  xs: 'h-7 gap-1.5 px-2 text-xs',
  sm: 'h-8 gap-1.5 px-2.5 text-sm',
  md: 'h-9 gap-2 px-3.5 text-sm',
  lg: 'h-10 gap-2 px-4 text-base',
};

const BASE =
  'focus-ring inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap rounded-md font-medium transition-[background-color,border-color,color,transform] duration-150 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60 disabled:active:translate-y-0';

export const buttonClasses = (variant: Variant = 'primary', size: Size = 'md', className?: string) =>
  cn(BASE, VARIANTS[variant], variant !== 'link' && SIZES[size], variant === 'link' && 'gap-1.5 text-sm', className);

/** Link de navegação com aparência de botão (evita <button> dentro de <a>). */
export function ButtonLink({
  variant = 'primary',
  size = 'md',
  icon,
  className,
  children,
  ...rest
}: LinkProps & { variant?: Variant; size?: Size; icon?: ReactNode }) {
  return (
    <Link className={buttonClasses(variant, size, className)} {...rest}>
      {icon}
      {children}
    </Link>
  );
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, icon, iconRight, className, children, disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={buttonClasses(variant, size, className)}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
      {!loading && iconRight}
    </button>
  );
});

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  size?: 'sm' | 'md';
  variant?: 'ghost' | 'secondary';
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, size = 'md', variant = 'ghost', className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'focus-ring inline-flex shrink-0 items-center justify-center rounded-md text-muted transition hover:bg-subtle hover:text-ink disabled:opacity-50',
        size === 'sm' ? 'h-7 w-7' : 'h-9 w-9',
        variant === 'secondary' && 'border border-line bg-surface',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});
