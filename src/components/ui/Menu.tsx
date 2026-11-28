import { useCallback, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/utils/cn';
import { useClickOutside, useEscape } from '@/hooks/useUtils';

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
  hint?: string;
}

interface DropdownProps {
  trigger: (props: { open: boolean; toggle: () => void }) => ReactNode;
  items?: (MenuItem | 'separator')[];
  children?: (close: () => void) => ReactNode;
  align?: 'left' | 'right';
  width?: string;
  className?: string;
}

/** Menu suspenso com fechamento por clique externo e Esc. */
export function Dropdown({ trigger, items, children, align = 'right', width = 'w-52', className }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside([ref], close, open);
  useEscape(close, open);

  return (
    <div ref={ref} className={cn('relative', className)}>
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && (
        <div
          role="menu"
          className={cn(
            'absolute top-full z-40 mt-1.5 origin-top animate-pop-in rounded-lg border border-line bg-surface p-1 shadow-pop',
            align === 'right' ? 'right-0' : 'left-0',
            width,
          )}
        >
          {children?.(close)}
          {items?.map((item, i) =>
            item === 'separator' ? (
              <div key={`sep-${i}`} className="my-1 h-px bg-line" />
            ) : (
              <button
                key={item.label}
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  close();
                  item.onSelect();
                }}
                className={cn(
                  'focus-ring flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm transition disabled:opacity-50',
                  item.danger
                    ? 'text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-400/10'
                    : 'text-ink-2 hover:bg-subtle hover:text-ink',
                )}
              >
                {item.icon && <span className="flex h-4 w-4 items-center justify-center opacity-80">{item.icon}</span>}
                <span className="flex-1">{item.label}</span>
                {item.hint && <span className="text-xs text-faint">{item.hint}</span>}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}
