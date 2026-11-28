import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/utils/cn';

interface PaginationProps {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onChange: (page: number) => void;
  noun?: [string, string]; // singular, plural
}

function pages(current: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, total, current, current - 1, current + 1]);
  const list = [...set].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | '…')[] = [];
  list.forEach((p, i) => {
    if (i > 0 && p - list[i - 1] > 1) out.push('…');
    out.push(p);
  });
  return out;
}

export function Pagination({ page, totalPages, total, pageSize, onChange, noun = ['registro', 'registros'] }: PaginationProps) {
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const btn = 'focus-ring inline-flex h-8 min-w-8 items-center justify-center rounded-md px-2 text-sm transition';

  return (
    <nav aria-label="Paginação" className="flex flex-col items-center justify-between gap-3 px-4 py-3 sm:flex-row">
      <p className="num text-sm text-muted">
        <span className="font-medium text-ink">
          {from}–{to}
        </span>{' '}
        de {total} {total === 1 ? noun[0] : noun[1]}
      </p>
      <div className="flex items-center gap-1">
        <button
          className={cn(btn, 'text-muted hover:bg-subtle hover:text-ink disabled:pointer-events-none disabled:opacity-40')}
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          aria-label="Página anterior"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        {pages(page, totalPages).map((p, i) =>
          p === '…' ? (
            <span key={`gap-${i}`} className="px-1 text-faint">
              …
            </span>
          ) : (
            <button
              key={p}
              onClick={() => onChange(p)}
              aria-current={p === page ? 'page' : undefined}
              className={cn(
                btn,
                'num',
                p === page ? 'bg-navy font-semibold text-white dark:bg-brand-600' : 'text-ink-2 hover:bg-subtle',
              )}
            >
              {p}
            </button>
          ),
        )}
        <button
          className={cn(btn, 'text-muted hover:bg-subtle hover:text-ink disabled:pointer-events-none disabled:opacity-40')}
          onClick={() => onChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Próxima página"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </nav>
  );
}
