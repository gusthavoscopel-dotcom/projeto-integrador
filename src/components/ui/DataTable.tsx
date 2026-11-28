import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';
import { Skeleton } from './Feedback';

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  className?: string;
  /** Esconde a coluna abaixo deste breakpoint (a visão em cartões cobre o celular). */
  hideBelow?: 'lg' | 'xl' | '2xl';
  align?: 'left' | 'right';
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[] | undefined;
  rowKey: (row: T) => string;
  loading?: boolean;
  refreshing?: boolean;
  onRowClick?: (row: T) => void;
  /** Cartão usado no lugar da tabela em telas pequenas. */
  mobileCard?: (row: T) => ReactNode;
  empty?: ReactNode;
  skeletonRows?: number;
  label: string;
}

const hide = { lg: 'hidden lg:table-cell', xl: 'hidden xl:table-cell', '2xl': 'hidden 2xl:table-cell' };

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading,
  refreshing,
  onRowClick,
  mobileCard,
  empty,
  skeletonRows = 6,
  label,
}: DataTableProps<T>) {
  const isEmpty = !loading && rows && rows.length === 0;

  return (
    <div className={cn('relative transition-opacity', refreshing && 'opacity-60')}>
      {/* Tabela — tablet e desktop */}
      <div className={cn('overflow-x-auto', mobileCard && 'hidden md:block')}>
        <table className="w-full border-collapse text-left" aria-label={label} aria-busy={loading || refreshing}>
          <thead>
            <tr className="border-b border-line bg-subtle/60">
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={cn(
                    'whitespace-nowrap px-4 py-2.5 text-xs font-medium text-muted first:pl-5 last:pr-5',
                    c.hideBelow && hide[c.hideBelow],
                    c.align === 'right' && 'text-right',
                    c.className,
                  )}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {loading
              ? Array.from({ length: skeletonRows }, (_, i) => (
                  <tr key={i}>
                    {columns.map((c, j) => (
                      <td key={c.key} className={cn('px-4 py-[var(--row-py)] first:pl-5 last:pr-5', c.hideBelow && hide[c.hideBelow])}>
                        <Skeleton className={cn('h-4', j === 0 ? 'w-40' : 'w-20')} />
                      </td>
                    ))}
                  </tr>
                ))
              : rows?.map((row) => (
                  <tr
                    key={rowKey(row)}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={cn('group transition-colors', onRowClick && 'cursor-pointer hover:bg-subtle/70')}
                  >
                    {columns.map((c) => (
                      <td
                        key={c.key}
                        className={cn(
                          'px-4 py-[var(--row-py)] align-middle text-base first:pl-5 last:pr-5',
                          c.hideBelow && hide[c.hideBelow],
                          c.align === 'right' && 'text-right',
                          c.className,
                        )}
                      >
                        {c.cell(row)}
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>

      {/* Cartões — celular */}
      {mobileCard && (
        <ul className="divide-y divide-line md:hidden" aria-label={label}>
          {loading
            ? Array.from({ length: 4 }, (_, i) => (
                <li key={i} className="space-y-2 p-4">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </li>
              ))
            : rows?.map((row) => (
                <li
                  key={rowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn('p-4', onRowClick && 'cursor-pointer active:bg-subtle')}
                >
                  {mobileCard(row)}
                </li>
              ))}
        </ul>
      )}

      {isEmpty && empty}
    </div>
  );
}
