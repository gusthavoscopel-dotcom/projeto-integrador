import type { Employee } from '@/types/employee';
import { createRandom, fakeCpf } from '@/utils/random';
import { normalize } from '@/utils/format';

// [nome, departamento, cargo, admissão, situação]
type Row = [string, string, string, string, 'ativo' | 'inativo'];

const rows: Row[] = [
  ['Mariana Costa', 'dep-ti', 'Coordenadora de TI', '2020-02-03', 'ativo'],
  ['Rafael Lima', 'dep-ti', 'Analista de Suporte', '2021-06-14', 'ativo'],
  ['Bruno Tavares', 'dep-ti', 'Técnico de Suporte', '2022-09-05', 'ativo'],
  ['Camila Rocha', 'dep-ti', 'Analista de Infraestrutura', '2021-01-18', 'ativo'],
  ['Diego Martins', 'dep-ti', 'Técnico de Redes', '2023-03-20', 'ativo'],
  ['Larissa Mendes', 'dep-ti', 'Desenvolvedora de Sistemas', '2022-04-11', 'ativo'],
  ['Juliana Alves', 'dep-fin', 'Analista Financeira', '2022-08-01', 'ativo'],
  ['Ricardo Nogueira', 'dep-fin', 'Gerente Financeiro', '2019-04-15', 'ativo'],
  ['Patrícia Gomes', 'dep-fin', 'Assistente Financeira', '2023-02-06', 'inativo'],
  ['Fernando Prado', 'dep-fin', 'Analista Contábil', '2020-10-19', 'ativo'],
  ['Aline Barbosa', 'dep-fin', 'Analista de Tesouraria', '2024-01-08', 'ativo'],
  ['Sônia Ribeiro', 'dep-rh', 'Gerente de RH', '2019-06-03', 'ativo'],
  ['Thiago Freitas', 'dep-rh', 'Analista de Departamento Pessoal', '2021-11-22', 'ativo'],
  ['Beatriz Cardoso', 'dep-rh', 'Assistente de RH', '2026-08-03', 'ativo'],
  ['Gabriela Pires', 'dep-rh', 'Recrutadora', '2022-05-16', 'inativo'],
  ['Eduardo Matos', 'dep-com', 'Gerente Comercial', '2019-03-11', 'ativo'],
  ['Vanessa Lopes', 'dep-com', 'Executiva de Vendas', '2021-07-05', 'ativo'],
  ['Lucas Teixeira', 'dep-com', 'Representante Comercial', '2023-05-02', 'ativo'],
  ['Renata Moraes', 'dep-com', 'Analista de Marketing', '2022-02-14', 'ativo'],
  ['Felipe Araújo', 'dep-com', 'Executivo de Contas', '2020-08-24', 'ativo'],
  ['Carolina Duarte', 'dep-com', 'Assistente Comercial', '2026-09-14', 'ativo'],
  ['Helena Vieira', 'dep-adm', 'Diretora Administrativa', '2019-03-04', 'ativo'],
  ['Marcos Antunes', 'dep-adm', 'Assistente Administrativo', '2022-10-03', 'ativo'],
  ['Priscila Campos', 'dep-adm', 'Recepcionista', '2023-08-21', 'ativo'],
  ['André Fonseca', 'dep-adm', 'Analista de Compras', '2021-03-29', 'ativo'],
  ['Roberto Silveira', 'dep-ope', 'Supervisor de Operações', '2019-09-09', 'ativo'],
  ['Jéssica Monteiro', 'dep-ope', 'Analista de Logística', '2022-01-10', 'ativo'],
  ['Paulo Henrique Dias', 'dep-ope', 'Conferente', '2023-04-17', 'ativo'],
  ['Mateus Barros', 'dep-ope', 'Operador de Empilhadeira', '2024-02-19', 'ativo'],
  ['Daniela Castro', 'dep-ope', 'Planejadora de Produção', '2021-09-13', 'ativo'],
  ['Wesley Pereira', 'dep-ope', 'Motorista', '2020-05-25', 'inativo'],
  ['Natália Ramos', 'dep-ope', 'Auxiliar de Expedição', '2026-10-05', 'ativo'],
];

export const COMPANY_DOMAIN = 'aurora.com.br';

export function buildMockEmployees(): Employee[] {
  const rand = createRandom(2026);
  return rows.map(([name, departmentId, role, admissionDate, status], i) => {
    const parts = normalize(name).split(' ');
    const email = `${parts[0]}.${parts[parts.length - 1]}@${COMPANY_DOMAIN}`;
    const phone = `(27) 9${rand.int(8100, 9999)}-${String(rand.int(0, 9999)).padStart(4, '0')}`;
    return {
      id: `emp-${String(i + 1).padStart(2, '0')}`,
      name,
      cpf: fakeCpf(rand),
      email,
      phone,
      departmentId,
      role,
      admissionDate,
      status,
    };
  });
}

/** Funcionários que atuam como técnicos no help desk. */
export const TECHNICIAN_IDS = ['emp-02', 'emp-03', 'emp-04', 'emp-05'];
