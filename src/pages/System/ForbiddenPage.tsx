import { ShieldOff } from 'lucide-react';
import { useUser } from '@/contexts/AuthContext';
import { ROLE_META } from '@/utils/meta';
import { ButtonLink, EmptyState } from '@/components/ui';

export function ForbiddenPage() {
  const user = useUser();
  return (
    <div className="panel">
      <EmptyState
        icon={<ShieldOff />}
        title="Esta área não está disponível para o seu perfil"
        description={`Você está acessando como ${ROLE_META[user.role].label}. Peça a um administrador para liberar o acesso, se precisar.`}
        action={
          <ButtonLink to="/" variant="secondary">
            Voltar para o início
          </ButtonLink>
        }
      />
    </div>
  );
}
