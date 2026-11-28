import { Briefcase, Building2, Cpu, Megaphone, Scale, Truck, Users, Wallet, type LucideIcon } from 'lucide-react';
import type { DepartmentIcon as IconKey } from '@/types';
import { cn } from '@/utils/cn';

export const DEPARTMENT_ICONS: Record<IconKey, LucideIcon> = {
  building: Building2,
  wallet: Wallet,
  users: Users,
  briefcase: Briefcase,
  cpu: Cpu,
  truck: Truck,
  megaphone: Megaphone,
  scale: Scale,
};

export function DepartmentIcon({ icon, className }: { icon: IconKey; className?: string }) {
  const Icon = DEPARTMENT_ICONS[icon] ?? Building2;
  return (
    <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-subtle text-ink-2', className)}>
      <Icon className="h-5 w-5" strokeWidth={1.8} />
    </span>
  );
}
