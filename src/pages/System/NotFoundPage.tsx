import { MapPinOff } from 'lucide-react';
import { ButtonLink, EmptyState } from '@/components/ui';

export function NotFoundPage() {
  return (
    <div className="panel">
      <EmptyState
        icon={<MapPinOff />}
        title="Página não encontrada"
        description="O endereço pode ter mudado ou o registro foi excluído."
        action={
          <ButtonLink to="/" variant="secondary">
            Ir para o início
          </ButtonLink>
        }
      />
    </div>
  );
}
