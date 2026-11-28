import { cn } from '@/utils/cn';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('h-8 w-8 shrink-0', className)} aria-hidden>
      <rect width="32" height="32" rx="8" fill="#0B1A36" />
      <path d="M8 10l8 13 8-13" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M13 10l3 5 3-5" fill="none" stroke="#6E8FFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark />
      {!compact && (
        <div className="leading-none">
          <p className="text-[17px] font-bold tracking-[-0.03em] text-ink">Vértice</p>
          <p className="mt-1 text-2xs font-medium text-muted">Gestão e Suporte</p>
        </div>
      )}
    </div>
  );
}
