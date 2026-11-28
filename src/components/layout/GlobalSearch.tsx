import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Building2, ClipboardList, CornerDownLeft, Monitor, Search, Users } from 'lucide-react';
import { useAuth, useUser } from '@/contexts/AuthContext';
import { useAsync } from '@/hooks/useAsync';
import { useDebounce } from '@/hooks/useUtils';
import { searchService, type SearchResult } from '@/services/searchService';
import { cn } from '@/utils/cn';
import { Spinner } from '@/components/ui';

const GROUP_ICON = {
  Chamados: ClipboardList,
  Funcionários: Users,
  Equipamentos: Monitor,
  Departamentos: Building2,
};

/** Botão do header que abre a busca global (atalho Ctrl/⌘ + K). */
export function GlobalSearch() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const isMac = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="focus-ring flex h-9 w-full max-w-md items-center gap-2.5 rounded-md border border-line bg-subtle/60 px-3 text-left text-sm text-faint transition hover:border-line-strong hover:bg-surface"
      >
        <Search className="h-4 w-4 shrink-0" />
        <span className="flex-1 truncate">Pesquisar chamados, pessoas, equipamentos…</span>
        <kbd className="hidden rounded border border-line bg-surface px-1.5 py-px text-2xs font-medium text-muted sm:inline">
          {isMac ? '⌘' : 'Ctrl'} K
        </kbd>
      </button>
      {open && <SearchPalette onClose={() => setOpen(false)} />}
    </>
  );
}

function SearchPalette({ onClose }: { onClose: () => void }) {
  const { can } = useAuth();
  const user = useUser();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const debounced = useDebounce(query, 200);
  const inputRef = useRef<HTMLInputElement>(null);

  const { data, loading, refreshing } = useAsync(() => searchService.search(debounced, user, can), [debounced, user.role]);
  const results = useMemo(() => data ?? [], [data]);

  useEffect(() => setActive(0), [debounced]);
  useEffect(() => {
    inputRef.current?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  const go = (r: SearchResult) => {
    onClose();
    navigate(r.href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    }
    if (e.key === 'Enter' && results[active]) go(results[active]);
  };

  const groups = results.reduce<Record<string, { item: SearchResult; index: number }[]>>((acc, item, index) => {
    (acc[item.group] ??= []).push({ item, index });
    return acc;
  }, {});

  const busy = (loading || refreshing) && debounced.length >= 2;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]" onKeyDown={onKeyDown}>
      <div className="absolute inset-0 animate-fade-in bg-[#0B1A36]/40 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pesquisa global"
        className="relative w-full max-w-xl animate-pop-in overflow-hidden rounded-xl border border-line bg-surface shadow-modal"
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="h-[18px] w-[18px] shrink-0 text-faint" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Número do chamado, nome, patrimônio…"
            className="h-14 flex-1 bg-transparent text-md text-ink outline-none placeholder:text-faint"
            aria-label="Termo de pesquisa"
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls="search-results"
          />
          {busy && <Spinner className="h-4 w-4" />}
          <kbd className="rounded border border-line px-1.5 py-px text-2xs text-muted">Esc</kbd>
        </div>

        <div id="search-results" role="listbox" className="max-h-[52vh] overflow-y-auto p-2">
          {debounced.length < 2 ? (
            <p className="px-3 py-8 text-center text-sm text-muted">Digite pelo menos 2 letras para pesquisar.</p>
          ) : !busy && results.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-muted">
              Nada encontrado para <span className="font-medium text-ink">“{debounced}”</span>. Tente o número do chamado ou o nome da pessoa.
            </p>
          ) : (
            Object.entries(groups).map(([group, items]) => {
              const Icon = GROUP_ICON[group as keyof typeof GROUP_ICON];
              return (
                <div key={group} className="mb-1">
                  <p className="px-3 pb-1 pt-2 text-xs font-medium text-faint">{group}</p>
                  {items.map(({ item, index }) => (
                    <button
                      key={item.id}
                      role="option"
                      aria-selected={index === active}
                      onMouseEnter={() => setActive(index)}
                      onClick={() => go(item)}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-md px-3 py-2 text-left transition-colors',
                        index === active ? 'bg-brand-50' : 'hover:bg-subtle',
                      )}
                    >
                      <Icon className={cn('h-4 w-4 shrink-0', index === active ? 'text-brand-600' : 'text-faint')} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">{item.title}</p>
                        <p className="truncate text-xs text-muted">{item.subtitle}</p>
                      </div>
                      {item.meta && <span className="num shrink-0 text-xs font-medium text-muted">{item.meta}</span>}
                      {index === active && <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-brand-600" />}
                    </button>
                  ))}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
