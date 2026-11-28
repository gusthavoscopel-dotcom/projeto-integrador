import { beforeAll, describe, expect, it } from 'vitest';
import { setSimulatedLatency } from '../api';
import { employeeService } from '../employeeService';
import { ticketService } from '../ticketService';
import { departmentService } from '../departmentService';
import { reportService } from '../reportService';
import { mockUsers } from '@/data/mockUsers';
import { isValidCpf } from '@/utils/validators';
import { buildMockEmployees } from '@/data/mockEmployees';
import { getTicketActions } from '../ticketRules';
import { authService } from '../authService';
import { userService } from '../userService';
import { categoryService } from '../categoryService';

beforeAll(() => setSimulatedLatency(0, 0));

describe('dados fictícios', () => {
  it('gera CPFs válidos e únicos', () => {
    const list = buildMockEmployees();
    expect(list.every((e) => isValidCpf(e.cpf))).toBe(true);
    expect(new Set(list.map((e) => e.cpf)).size).toBe(list.length);
  });

  it('gera chamados coerentes com o ciclo de vida', async () => {
    const all = await ticketService.listAll();
    expect(all.length).toBeGreaterThan(60);
    for (const t of all) {
      if (t.status !== 'aberto') expect(t.technicianId).toBeTruthy();
      if (t.status === 'resolvido' || t.status === 'encerrado') expect(t.resolvedAt && t.solution).toBeTruthy();
      expect(new Date(t.updatedAt).getTime()).toBeLessThanOrEqual(Date.now());
      const times = t.timeline.map((e) => e.createdAt);
      expect([...times].sort()).toEqual(times);
    }
    const counts = await ticketService.countByStatus();
    console.log('status', counts);
    const mine = all.filter((t) => t.requesterId === 'emp-07');
    console.log('juliana', mine.length, mine.map((t) => t.status).join(','));
    console.log('rafael ativos', all.filter((t) => t.technicianId === 'emp-02' && ['em_atendimento','em_analise'].includes(t.status)).length);
  });
});

describe('serviços', () => {
  it('filtra e pagina funcionários', async () => {
    const page = await employeeService.list({ search: 'silva' }, 1, 10);
    expect(page.items.every((e) => e.name.toLowerCase().includes('silv'))).toBe(true);
    const ti = await employeeService.list({ departmentId: 'dep-ti' }, 1, 3);
    expect(ti.items).toHaveLength(3);
    expect(ti.totalPages).toBe(2);
  });

  it('impede CPF duplicado', async () => {
    const [first] = await employeeService.listAll();
    await expect(
      employeeService.create({ ...first, email: 'novo@aurora.com.br' }),
    ).rejects.toThrow(/CPF/);
  });

  it('bloqueia excluir departamento com funcionários', async () => {
    await expect(departmentService.remove('dep-ti')).rejects.toThrow(/Transfira/);
  });

  it('percorre o fluxo completo de um chamado', async () => {
    const created = await ticketService.create(
      { title: 'Impressora sem conexão', description: 'A impressora do financeiro não aparece na rede desde cedo.', category: 'impressoras', priority: 'alta', departmentId: 'dep-fin', attachments: [] },
      mockUsers.funcionario,
    );
    expect(created.number).toMatch(/^CH-\d{4}-\d{4}$/);
    expect(created.status).toBe('aberto');
    expect(getTicketActions(created, mockUsers.tecnico).canAssume).toBe(true);
    expect(getTicketActions(created, mockUsers.funcionario).canAssume).toBe(false);

    let t = await ticketService.assume(created.id, mockUsers.tecnico);
    expect(t.status).toBe('em_atendimento');
    t = await ticketService.changeStatus(t.id, 'em_analise', mockUsers.tecnico);
    await expect(ticketService.close(t.id, mockUsers.tecnico)).rejects.toThrow(/solução/);
    t = await ticketService.saveDiagnosis(t.id, 'Endereço IP alterado após reinício do roteador.', mockUsers.tecnico);
    t = await ticketService.saveSolution(t.id, 'IP fixo configurado na impressora e fila atualizada.', mockUsers.tecnico);
    expect(t.status).toBe('resolvido');
    t = await ticketService.close(t.id, mockUsers.tecnico);
    expect(t.status).toBe('encerrado');
    expect(t.timeline.map((e) => e.type)).toEqual(['created', 'assigned', 'status_changed', 'status_changed', 'diagnosis', 'solution', 'status_changed', 'closed']);
    await expect(ticketService.addComment(t.id, 'teste', mockUsers.funcionario)).rejects.toThrow(/encerrado/);
  });

  it('calcula indicadores do dashboard e relatórios', async () => {
    const d = await reportService.dashboard();
    expect(d.tickets.total).toBe(d.tickets.open + d.tickets.inService + d.tickets.resolved);
    expect(d.byPeriod).toHaveLength(30);
    const r = await reportService.reports('90d');
    expect(r.byCategory.reduce((a, s) => a + s.value, 0)).toBe(r.totals.tickets);
    console.log('perf', d.performance, 'tech', r.technicians.map((t) => `${t.name}:${t.resolved}`).join(' '));
  });
});

describe('itens da documentação do grupo', () => {
  it('RF01: login usa as contas cadastradas e respeita o bloqueio', async () => {
    const u = await authService.login('rafael.lima@aurora.com.br', 'demo1234');
    expect(u.role).toBe('tecnico');
    await expect(authService.login('rafael.lima@aurora.com.br', 'errada')).rejects.toThrow(/incorretos/);
    await expect(authService.login('patricia.gomes@aurora.com.br', 'demo1234')).rejects.toThrow(/bloqueada/);
  });

  it('usuários: cria conta, impede duplicada e protege o último admin', async () => {
    const [free] = await userService.employeesWithoutAccount();
    const { user } = await userService.create({ employeeId: free.id, email: free.email, role: 'tecnico', active: true });
    expect(user.role).toBe('tecnico');
    await expect(userService.create({ employeeId: free.id, email: 'x@aurora.com.br', role: 'funcionario', active: true })).rejects.toThrow(/já tem/);
    const admins = (await userService.list({ role: 'admin' })).filter((a) => a.active);
    await userService.update(admins[1].id, { active: false });
    await expect(userService.update(admins[0].id, { role: 'funcionario' })).rejects.toThrow(/administrador/);
  });

  it('RF07: administrador atribui chamado a um técnico', async () => {
    const t = await ticketService.create(
      { title: 'Monitor sem imagem', description: 'O monitor da mesa 4 não mostra imagem desde ontem.', category: 'hardware', priority: 'media', departmentId: 'dep-fin', attachments: [] },
      mockUsers.funcionario,
    );
    const assigned = await ticketService.assign(t.id, 'emp-04', mockUsers.admin);
    expect(assigned.technicianId).toBe('emp-04');
    expect(assigned.status).toBe('em_atendimento');
    expect(assigned.timeline.some((e) => e.type === 'assigned' && e.to === 'emp-04')).toBe(true);
    await expect(ticketService.assign(t.id, 'emp-07', mockUsers.admin)).rejects.toThrow(/técnico/);
  });

  it('categorias: cria, bloqueia exclusão com chamados e rejeita desativada', async () => {
    const c = await categoryService.create({ name: 'Telefonia', description: '', icon: 'phone', active: true });
    expect(c.id).toBe('telefonia');
    await expect(categoryService.remove('hardware')).rejects.toThrow(/Desative/);
    await categoryService.update(c.id, { name: 'Telefonia', description: '', icon: 'phone', active: false });
    await expect(
      ticketService.create({ title: 'Ramal mudo na recepção', description: 'O ramal da recepção não recebe ligações externas.', category: c.id, priority: 'baixa', departmentId: 'dep-adm', attachments: [] }, mockUsers.funcionario),
    ).rejects.toThrow(/categoria/);
  });
});
