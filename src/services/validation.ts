/**
 * Regras de validação dos formulários.
 * Usadas pelas telas (feedback imediato) e pelos serviços (simulando a
 * validação do servidor). Quando houver back-end, o servidor continua
 * sendo a fonte da verdade e estas regras servem só para a experiência.
 */
import type { DepartmentInput, EmployeeInput, EquipmentInput, TicketInput } from '@/types';
import type { FieldErrors } from '@/utils/validators';
import { isValidCpf, isValidEmail, isValidPhone } from '@/utils/validators';
import { todayISO } from '@/utils/format';

const required = (v: unknown) => (typeof v === 'string' ? v.trim().length > 0 : v !== undefined && v !== null);

export function validateEmployee(input: Partial<EmployeeInput>): FieldErrors<EmployeeInput> {
  const e: FieldErrors<EmployeeInput> = {};
  if (!required(input.name)) e.name = 'Informe o nome completo.';
  else if ((input.name ?? '').trim().split(/\s+/).length < 2) e.name = 'Informe nome e sobrenome.';
  if (!required(input.cpf)) e.cpf = 'Informe o CPF.';
  else if (!isValidCpf(input.cpf!)) e.cpf = 'CPF inválido. Confira os dígitos.';
  if (!required(input.email)) e.email = 'Informe o e-mail.';
  else if (!isValidEmail(input.email!)) e.email = 'Use um e-mail no formato nome@empresa.com.br.';
  if (!required(input.phone)) e.phone = 'Informe o telefone.';
  else if (!isValidPhone(input.phone!)) e.phone = 'Telefone deve ter DDD e 8 ou 9 dígitos.';
  if (!required(input.departmentId)) e.departmentId = 'Selecione o departamento.';
  if (!required(input.role)) e.role = 'Informe o cargo.';
  if (!required(input.admissionDate)) e.admissionDate = 'Informe a data de admissão.';
  else if (input.admissionDate! > todayISO()) e.admissionDate = 'A admissão não pode ser uma data futura.';
  return e;
}

export function validateDepartment(input: Partial<DepartmentInput>): FieldErrors<DepartmentInput> {
  const e: FieldErrors<DepartmentInput> = {};
  if (!required(input.name)) e.name = 'Informe o nome do departamento.';
  if (!required(input.code)) e.code = 'Informe a sigla.';
  else if (!/^[A-Za-z]{2,5}$/.test(input.code!)) e.code = 'Use de 2 a 5 letras, sem espaços.';
  if (!required(input.location)) e.location = 'Informe a localização.';
  return e;
}

export function validateEquipment(input: Partial<EquipmentInput>): FieldErrors<EquipmentInput> {
  const e: FieldErrors<EquipmentInput> = {};
  if (!required(input.name)) e.name = 'Informe o nome do equipamento.';
  if (!required(input.assetTag)) e.assetTag = 'Informe o número de patrimônio.';
  else if (!/^PAT-\d{5}$/.test(input.assetTag!)) e.assetTag = 'Use o formato PAT-00000.';
  if (!required(input.category)) e.category = 'Selecione a categoria.';
  if (!required(input.brand)) e.brand = 'Informe a marca.';
  if (!required(input.model)) e.model = 'Informe o modelo.';
  if (!required(input.departmentId)) e.departmentId = 'Selecione o departamento.';
  if (!required(input.condition)) e.condition = 'Selecione o estado de conservação.';
  return e;
}

export function validateTicket(input: Partial<TicketInput>): FieldErrors<TicketInput> {
  const e: FieldErrors<TicketInput> = {};
  if (!required(input.title)) e.title = 'Descreva o problema em poucas palavras.';
  else if (input.title!.trim().length < 8) e.title = 'Use pelo menos 8 caracteres.';
  if (!required(input.category)) e.category = 'Selecione a categoria.';
  if (!required(input.priority)) e.priority = 'Selecione a prioridade.';
  if (!required(input.departmentId)) e.departmentId = 'Selecione o departamento.';
  if (!required(input.description)) e.description = 'Conte o que aconteceu.';
  else if (input.description!.trim().length < 20)
    e.description = 'Detalhe um pouco mais (mínimo de 20 caracteres) para agilizar o atendimento.';
  return e;
}

export const MAX_ATTACHMENT_SIZE = 5 * 1024 * 1024; // 5 MB
export const MAX_ATTACHMENTS = 4;
export const ACCEPTED_ATTACHMENTS = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'text/plain'];

export function validateAttachment(file: { name: string; size: number; type: string }): string | null {
  if (!ACCEPTED_ATTACHMENTS.includes(file.type) && !/\.(docx?|xlsx?)$/i.test(file.name))
    return `${file.name}: formato não aceito. Envie imagem, PDF, TXT ou documento do Office.`;
  if (file.size > MAX_ATTACHMENT_SIZE) return `${file.name}: arquivo maior que 5 MB.`;
  return null;
}
