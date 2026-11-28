import { cn } from '@/utils/cn';
import { initials } from '@/utils/format';

const PALETTE = [
  'bg-[#DCE6FF] text-[#1B3EBA] dark:bg-[#1C2C58] dark:text-[#AFC3FF]',
  'bg-[#D7EEF2] text-[#0A5871] dark:bg-[#0E3440] dark:text-[#8FD3E3]',
  'bg-[#E6E1FA] text-[#4A33B5] dark:bg-[#2A2154] dark:text-[#C4B8F7]',
  'bg-[#E3E8EF] text-[#27344F] dark:bg-[#243248] dark:text-[#C7CFDE]',
  'bg-[#FBE7D3] text-[#8A4410] dark:bg-[#3E2814] dark:text-[#F5C394]',
  'bg-[#D9F0E3] text-[#155C37] dark:bg-[#123623] dark:text-[#93DDB3]',
];

function hash(text: string) {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const SIZES = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-7 w-7 text-[11px]',
  md: 'h-8 w-8 text-xs',
  lg: 'h-10 w-10 text-sm',
  xl: 'h-14 w-14 text-lg',
  '2xl': 'h-20 w-20 text-2xl',
};

interface AvatarProps {
  name: string;
  src?: string;
  size?: keyof typeof SIZES;
  className?: string;
}

export function Avatar({ name, src, size = 'md', className }: AvatarProps) {
  if (src) {
    return <img src={src} alt={name} className={cn('shrink-0 rounded-full object-cover', SIZES[size], className)} />;
  }
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold tracking-tight',
        PALETTE[hash(name) % PALETTE.length],
        SIZES[size],
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

/** Avatar + nome + linha secundária, usado em tabelas e listas. */
export function PersonCell({ name, detail, src, size = 'md' }: { name: string; detail?: string; src?: string; size?: AvatarProps['size'] }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Avatar name={name} src={src} size={size} />
      <div className="min-w-0">
        <p className="truncate font-medium text-ink">{name}</p>
        {detail && <p className="truncate text-xs text-muted">{detail}</p>}
      </div>
    </div>
  );
}
