import type { Category } from '@/types';

export const mockCategories: Category[] = [
  { id: 'hardware', name: 'Hardware', description: 'Computadores, notebooks, monitores e periféricos com defeito.', icon: 'cpu', active: true },
  { id: 'software', name: 'Software', description: 'Instalação, licença ou erro em programas.', icon: 'app', active: true },
  { id: 'rede', name: 'Rede e Internet', description: 'Sem conexão, Wi-Fi instável, VPN e pastas de rede.', icon: 'wifi', active: true },
  { id: 'sistemas', name: 'Sistemas', description: 'ERP, ponto eletrônico e sistemas internos.', icon: 'server', active: true },
  { id: 'impressoras', name: 'Impressoras', description: 'Impressão, digitalização e suprimentos.', icon: 'printer', active: true },
  { id: 'acesso', name: 'Acesso e permissões', description: 'Senhas, contas de usuário e liberação de acesso.', icon: 'key', active: true },
  { id: 'outros', name: 'Outros', description: 'Demais solicitações de TI.', icon: 'help', active: true },
];
