import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';
import type { Tone } from '@/utils/meta';

const TONES: Record<Tone, { badge: string; dot: string }> = {
  neutral: { badge: 'bg-subtle text-ink-2 ring-line', dot: 'bg-faint' },
  slate: { badge: 'bg-slate-100 text-slate-700 ring-slate-500/15 dark:bg-slate-400/10 dark:text-slate-300', dot: 'bg-slate-400' },
  blue: { badge: 'bg-blue-50 text-blue-700 ring-blue-600/15 dark:bg-blue-400/10 dark:text-blue-300', dot: 'bg-blue-500' },
  sky: { badge: 'bg-sky-50 text-sky-700 ring-sky-600/15 dark:bg-sky-400/10 dark:text-sky-300', dot: 'bg-sky-500' },
  amber: { badge: 'bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-400/10 dark:text-amber-300', dot: 'bg-amber-500' },
  orange: { badge: 'bg-orange-50 text-orange-700 ring-orange-600/15 dark:bg-orange-400/10 dark:text-orange-300', dot: 'bg-orange-500' },
  violet: { badge: 'bg-violet-50 text-violet-700 ring-violet-600/15 dark:bg-violet-400/10 dark:text-violet-300', dot: 'bg-violet-500' },
  green: { badge: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-400/10 dark:text-emerald-300', dot: 'bg-emerald-500' },
  red: { badge: 'bg-red-50 text-red-700 ring-red-600/15 dark:bg-red-400/10 dark:text-red-300', dot: 'bg-red-500' },
};

export const toneDot = (tone: Tone) => TONES[tone].dot;

interface BadgeProps {
  tone?: Tone;
  dot?: boolean;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Badge({ tone = 'neutral', dot, icon, className, children }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-sm px-2 text-xs font-medium ring-1 ring-inset',
        TONES[tone].badge,
        className,
      )}
    >
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full', TONES[tone].dot)} />}
      {icon}
      {children}
    </span>
  );
}
