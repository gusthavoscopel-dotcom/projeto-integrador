import type { Employee } from '@/types/employee';
import type { Equipment } from '@/types/equipment';
import type { Ticket, TicketCategory, TicketEvent, TicketPriority, TicketStatus } from '@/types/ticket';
import { createRandom } from '@/utils/random';
import { TECHNICIAN_IDS } from './mockEmployees';

// [título, descrição, diagnóstico, solução]
type Template = [string, string, string, string];

const TEMPLATES: Record<TicketCategory, Template[]> = {
  hardware: [
    ['Computador não liga após queda de energia', 'Depois da queda de energia de hoje cedo o computador não liga mais. A luz da fonte acende, mas a tela fica preta.', 'Fonte de alimentação danificada pelo pico de tensão.', 'Fonte substituída por unidade do estoque e estabilizador instalado.'],
    ['Notebook superaquecendo e desligando', 'O notebook esquenta muito e desliga sozinho quando abro várias abas e a planilha de custos ao mesmo tempo.', 'Acúmulo de poeira no cooler e pasta térmica ressecada.', 'Limpeza interna completa e troca da pasta térmica. Temperatura normalizada.'],
    ['Teclado com teclas falhando', 'As teclas A, S e Enter falham com frequência. Preciso apertar várias vezes.', 'Membrana do teclado com desgaste.', 'Teclado substituído por um novo modelo USB.'],
    ['Monitor piscando intermitentemente', 'O monitor fica piscando a cada poucos minutos e às vezes perde o sinal.', 'Cabo HDMI com mau contato.', 'Cabo substituído por DisplayPort. Monitor estável.'],
    ['Mouse sem fio sem resposta', 'O mouse sem fio parou de responder mesmo após troca das pilhas.', 'Receptor USB com defeito.', 'Kit teclado e mouse substituído.'],
  ],
  software: [
    ['Excel travando ao abrir planilhas grandes', 'O Excel congela ao abrir a planilha de fechamento mensal (cerca de 40 MB).', 'Suplemento antigo conflitando com a versão atual do Office.', 'Suplemento removido e Office reparado. Planilha abre em poucos segundos.'],
    ['Erro ao atualizar o Windows', 'Aparece o erro 0x80070002 sempre que tento instalar as atualizações pendentes.', 'Cache do Windows Update corrompido.', 'Cache limpo e serviços reiniciados. Atualizações instaladas.'],
    ['Pacote Office solicitando ativação', 'Word e Excel abrem com aviso de produto não licenciado.', 'Licença desvinculada após troca de senha da conta.', 'Licença reatribuída no portal e Office reativado.'],
    ['Instalação do leitor de PDF com assinatura', 'Preciso de um leitor de PDF que permita assinar contratos digitalmente.', 'Software não homologado na estação.', 'Leitor homologado instalado e certificado digital configurado.'],
    ['Antivírus bloqueando aplicativo interno', 'O antivírus bloqueia o aplicativo de cotações e não consigo abrir.', 'Falso positivo na assinatura do executável.', 'Exceção criada na política central do antivírus.'],
  ],
  rede: [
    ['Sem acesso à internet na estação', 'Meu computador mostra "sem internet", mas os colegas ao lado estão conectados.', 'Configuração de IP fixo conflitando com o DHCP.', 'Estação configurada para DHCP e reserva criada no servidor.'],
    ['Wi-Fi da sala de reuniões instável', 'A conexão cai várias vezes durante as videochamadas na sala de reuniões.', 'Access point saturado e em canal congestionado.', 'Canal ajustado e potência rebalanceada entre os access points.'],
    ['VPN não conecta fora da empresa', 'Em home office a VPN fica em "conectando" e depois mostra tempo esgotado.', 'Certificado do cliente VPN expirado.', 'Novo certificado emitido e perfil de VPN reinstalado.'],
    ['Lentidão para acessar a pasta compartilhada', 'Abrir arquivos da pasta do setor está levando mais de um minuto.', 'Mapeamento apontando para servidor antigo.', 'Unidade remapeada para o servidor de arquivos atual.'],
    ['Ponto de rede sem sinal', 'O ponto de rede da mesa nova não funciona.', 'Ponto não estava ligado ao switch no rack.', 'Patch cord conectado e porta habilitada no switch.'],
  ],
  sistemas: [
    ['Erro ao emitir nota fiscal no ERP', 'Ao emitir NF-e aparece "rejeição 539 — duplicidade". Clientes aguardando faturamento.', 'Numeração da série dessincronizada após falha de comunicação com a SEFAZ.', 'Numeração corrigida e notas pendentes reenviadas com sucesso.'],
    ['Relatório de vendas não carrega', 'O relatório mensal de vendas fica carregando e não abre.', 'Consulta sem índice após aumento do volume de pedidos.', 'Índice criado no banco e relatório otimizado.'],
    ['Sistema de ponto não registra batida', 'Bati o ponto pelo sistema e o registro não aparece no espelho.', 'Fila de sincronização parada no servidor de ponto.', 'Serviço reiniciado e batidas reprocessadas.'],
    ['Falha na integração do estoque', 'As saídas de estoque não estão sendo atualizadas no ERP desde ontem.', 'Token da integração expirado.', 'Token renovado e rotina de integração reprocessada.'],
    ['Tela branca no módulo financeiro', 'O módulo de contas a pagar abre só uma tela branca.', 'Cache do navegador com versão antiga do sistema.', 'Cache limpo e atalho atualizado para a nova versão.'],
  ],
  impressoras: [
    ['Impressora atolando papel', 'A impressora do setor atola papel a cada cinco ou seis folhas.', 'Rolete de tração gasto.', 'Kit de roletes substituído e impressora testada.'],
    ['Impressora não aparece na rede', 'Ninguém do setor consegue imprimir. A impressora sumiu da lista.', 'Impressora recebeu novo IP após reinício do roteador.', 'IP fixo configurado e fila de impressão atualizada.'],
    ['Impressão saindo manchada', 'As folhas saem com manchas e faixas cinzas.', 'Cilindro do toner danificado.', 'Toner e cilindro substituídos.'],
    ['Solicitação de troca de toner', 'O toner está no fim e a impressão já está falhando.', 'Toner esgotado.', 'Toner novo instalado. Estoque atualizado.'],
    ['Scanner não envia para o e-mail', 'Digitalizo os documentos, mas o e-mail não chega.', 'Senha da conta de envio expirada na impressora.', 'Credencial SMTP atualizada na multifuncional.'],
  ],
  acesso: [
    ['Liberação de acesso à pasta do setor', 'Preciso de acesso de leitura à pasta de documentos compartilhados do setor.', 'Usuário fora do grupo de segurança da pasta.', 'Usuário incluído no grupo com permissão de leitura.'],
    ['Senha do e-mail bloqueada', 'Errei a senha algumas vezes e a conta de e-mail foi bloqueada.', 'Bloqueio automático por tentativas inválidas.', 'Conta desbloqueada e senha temporária enviada ao colaborador.'],
    ['Criação de usuário para novo colaborador', 'Novo colaborador começa na segunda. Precisa de e-mail, ERP e acesso à rede.', 'Solicitação de onboarding.', 'Contas criadas e credenciais entregues ao gestor.'],
    ['Permissão no módulo de compras', 'Preciso aprovar pedidos de compra, mas a opção não aparece para mim.', 'Perfil sem a permissão de aprovador.', 'Permissão de aprovador incluída após autorização do gestor.'],
    ['Redefinição de senha do ERP', 'Esqueci a senha do ERP e o link de redefinição não chega.', 'E-mail de recuperação cadastrado incorretamente.', 'E-mail corrigido e senha redefinida.'],
  ],
  outros: [
    ['Configuração de ramal telefônico', 'Mudei de mesa e o ramal não toca no telefone novo.', 'Ramal vinculado ao aparelho antigo.', 'Ramal migrado para o novo aparelho.'],
    ['Instalação de projetor na sala 2', 'Precisamos do projetor instalado na sala 2 para o treinamento de quinta.', 'Solicitação de instalação.', 'Projetor instalado e testado com notebook e HDMI.'],
    ['Solicitação de novo headset', 'O headset atual está com o microfone falhando nas chamadas.', 'Cabo do microfone rompido.', 'Headset novo entregue ao colaborador.'],
    ['Dúvida sobre uso do Teams', 'Como agendar reunião com pessoas de fora da empresa pelo Teams?', 'Dúvida de uso.', 'Orientação passada e guia rápido enviado por e-mail.'],
    ['Mudança de estação de trabalho', 'Vou mudar de sala e preciso que o computador e o telefone sejam levados.', 'Solicitação de remanejamento.', 'Equipamentos remanejados e testados no novo local.'],
  ],
};

const PROGRESS_NOTES = [
  'Acessei a estação remotamente para coletar informações.',
  'Verificando os registros do equipamento.',
  'Aguardando retorno do fornecedor.',
  'Solicitei peça de reposição ao almoxarifado.',
  'Agendado atendimento presencial com o colaborador.',
  'Testes iniciais realizados, problema reproduzido.',
];

const CATEGORY_WEIGHTS: [TicketCategory, number][] = [
  ['hardware', 18],
  ['software', 16],
  ['rede', 15],
  ['sistemas', 17],
  ['impressoras', 13],
  ['acesso', 14],
  ['outros', 7],
];

const PRIORITY_WEIGHTS: [TicketPriority, number][] = [
  ['baixa', 24],
  ['media', 40],
  ['alta', 26],
  ['urgente', 10],
];

// Horas típicas de resolução por prioridade [mín, máx]
const RESOLUTION_HOURS: Record<TicketPriority, [number, number]> = {
  urgente: [1, 6],
  alta: [2, 18],
  media: [4, 40],
  baixa: [8, 90],
};

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export function buildMockTickets(employees: Employee[], equipment: Equipment[], now = new Date()): Ticket[] {
  const rand = createRandom(4242);
  const weighted = <T,>(list: [T, number][]): T => {
    const total = list.reduce((a, [, w]) => a + w, 0);
    let r = rand.next() * total;
    for (const [v, w] of list) {
      if ((r -= w) < 0) return v;
    }
    return list[0][0];
  };

  const requesters = employees.filter((e) => e.status === 'ativo' && !TECHNICIAN_IDS.includes(e.id) && e.id !== 'emp-01');
  const pickTechnician = () => weighted<string>([['emp-02', 40], ['emp-03', 25], ['emp-04', 20], ['emp-05', 15]]);

  const COUNT = 150;
  const drafts = Array.from({ length: COUNT }, (_, i) => {
    // Distribuição concentrada nos dias recentes
    const daysAgo = rand.chance(0.07) ? rand.next() * 5 : Math.pow(rand.next(), 1.3) * 178;
    let created = now.getTime() - daysAgo * DAY - rand.int(0, 8) * HOUR;
    // Evita horários de madrugada
    const d = new Date(created);
    if (d.getHours() < 8 || d.getHours() > 18) {
      d.setHours(rand.int(8, 17), rand.int(0, 59));
      created = Math.min(d.getTime(), now.getTime() - 20 * 60_000);
    }
    const requester = i % 16 === 0 ? employees.find((e) => e.id === 'emp-07')! : rand.pick(requesters);
    return { created, requester };
  }).sort((a, b) => a.created - b.created);

  const juliana = employees.find((e) => e.id === 'emp-07')!;
  return drafts.map(({ created, requester: drafted }, index) => {
    // Garante chamados recentes da conta de demonstração do perfil Funcionário
    const requester = index === COUNT - 2 || index === COUNT - 7 ? juliana : drafted;
    const category = weighted(CATEGORY_WEIGHTS);
    const priority = weighted(PRIORITY_WEIGHTS);
    const [title, description, diagnosis, solution] = rand.pick(TEMPLATES[category]);
    const ageDays = (now.getTime() - created) / DAY;

    let target: TicketStatus;
    const r = rand.next();
    if (ageDays > 12) target = r < 0.86 ? 'encerrado' : 'resolvido';
    else if (ageDays > 4) target = r < 0.35 ? 'encerrado' : r < 0.6 ? 'resolvido' : r < 0.8 ? 'em_analise' : 'em_atendimento';
    else target = r < 0.42 ? 'aberto' : r < 0.72 ? 'em_atendimento' : r < 0.86 ? 'em_analise' : 'resolvido';

    const needsEquipment = ['hardware', 'impressoras', 'rede'].includes(category);
    const ownEquipment = equipment.filter((e) => e.responsibleId === requester.id);
    const deptEquipment = equipment.filter((e) => e.departmentId === requester.departmentId);
    const equipmentId = needsEquipment
      ? (ownEquipment[0] ?? (deptEquipment.length ? rand.pick(deptEquipment) : undefined))?.id
      : undefined;

    const id = `tkt-${String(index + 1).padStart(3, '0')}`;
    const createdDate = new Date(created);
    const number = `CH-${createdDate.getFullYear()}-${String(index + 101).padStart(4, '0')}`;
    const timeline: TicketEvent[] = [];
    const ev = (type: TicketEvent['type'], at: number, authorId: string, extra: Partial<TicketEvent> = {}) =>
      timeline.push({ id: `${id}-ev${timeline.length + 1}`, type, authorId, createdAt: new Date(at).toISOString(), ...extra });

    ev('created', created, requester.id, { message: 'Chamado registrado pelo solicitante.' });

    let status: TicketStatus = 'aberto';
    let technicianId: string | undefined;
    let firstResponseAt: number | undefined;
    let resolvedAt: number | undefined;
    let closedAt: number | undefined;
    let cursor = created;
    const limit = now.getTime() - 5 * 60_000;
    const advance = (hours: number) => {
      const next = cursor + hours * HOUR;
      if (next > limit) return false;
      cursor = next;
      return true;
    };

    if (target !== 'aberto') {
      const tech = pickTechnician();
      if (advance(0.15 + rand.next() * (priority === 'urgente' ? 0.6 : 4))) {
        technicianId = tech;
        firstResponseAt = cursor;
        status = 'em_atendimento';
        ev('assigned', cursor, tech, { message: 'Atendimento assumido.' });
        ev('status_changed', cursor, tech, { from: 'aberto', to: 'em_atendimento' });

        const [minH, maxH] = RESOLUTION_HOURS[priority];
        const total = minH + rand.next() * (maxH - minH);

        if (rand.chance(0.55) && advance(total * 0.3)) {
          ev('comment', cursor, tech, { message: rand.pick(PROGRESS_NOTES) });
        }
        if ((target === 'em_analise' || rand.chance(0.25)) && advance(total * 0.15)) {
          status = 'em_analise';
          ev('status_changed', cursor, tech, { from: 'em_atendimento', to: 'em_analise' });
        }
        if ((target === 'resolvido' || target === 'encerrado') && advance(total * 0.4)) {
          ev('diagnosis', cursor, tech, { message: diagnosis });
          if (advance(total * 0.15)) {
            ev('solution', cursor, tech, { message: solution });
            ev('status_changed', cursor, tech, { from: status, to: 'resolvido' });
            status = 'resolvido';
            resolvedAt = cursor;
            if (target === 'encerrado' && advance(2 + rand.next() * 30)) {
              ev('closed', cursor, tech, { message: 'Atendimento encerrado. Solicitante confirmou a solução.' });
              status = 'encerrado';
              closedAt = cursor;
            }
          }
        }
      }
    }

    const ticket: Ticket = {
      id,
      number,
      title,
      description,
      requesterId: requester.id,
      departmentId: requester.departmentId,
      equipmentId,
      category,
      priority,
      status,
      technicianId,
      createdAt: createdDate.toISOString(),
      updatedAt: new Date(cursor).toISOString(),
      firstResponseAt: firstResponseAt ? new Date(firstResponseAt).toISOString() : undefined,
      resolvedAt: resolvedAt ? new Date(resolvedAt).toISOString() : undefined,
      closedAt: closedAt ? new Date(closedAt).toISOString() : undefined,
      diagnosis: timeline.some((e) => e.type === 'diagnosis') ? diagnosis : undefined,
      solution: resolvedAt ? solution : undefined,
      attachments: [],
      timeline,
    };
    return ticket;
  });
}
