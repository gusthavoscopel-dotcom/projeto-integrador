import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

interface TabItem<T extends string> {
  value: T;
  label: string;
  count?: number;
  icon?: ReactNode;
}

interface TabsProps<T extends string> {
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/** Abas com sublinhado — para alternar visões de uma mesma lista. */
export function Tabs<T extends string>({ items, value, onChange, className }: TabsProps<T>) {
  return (
    <div role="tablist" className={cn('-mb-px flex gap-1 overflow-x-auto border-b border-line', className)}>
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              'focus-ring relative flex shrink-0 items-center gap-2 whitespace-nowrap rounded-t-md px-3 pb-2.5 pt-2 text-sm font-medium transition-colors',
              active ? 'text-ink' : 'text-muted hover:text-ink',
            )}
          >
            {item.icon}
            {item.label}
            {item.count !== undefined && (
              <span
                className={cn(
                  'num rounded px-1.5 py-px text-2xs font-semibold',
                  active ? 'bg-brand-50 text-brand-700' : 'bg-subtle text-muted',
                )}
              >
                {item.count}
              </span>
            )}
            {active && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand-600" />}
          </button>
        );
      })}
    </div>
  );
}

interface SegmentedProps<T extends string> {
  items: { value: T; label: string; icon?: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  className?: string;
  ariaLabel?: string;
}

/** Controle segmentado — para escolhas curtas e mutuamente exclusivas. */
export function Segmented<T extends string>({ items, value, onChange, size = 'md', className, ariaLabel }: SegmentedProps<T>) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={cn('inline-flex rounded-md border border-line bg-subtle p-0.5', className)}>
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(item.value)}
            className={cn(
              'focus-ring inline-flex items-center gap-1.5 whitespace-nowrap rounded-[5px] font-medium transition',
              size === 'sm' ? 'h-6 px-2 text-xs' : 'h-7 px-2.5 text-sm',
              active ? 'bg-surface text-ink shadow-[0_1px_2px_rgb(11_26_54/0.1)]' : 'text-muted hover:text-ink',
            )}
          >
            {item.icon}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
