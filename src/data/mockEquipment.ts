import type { Equipment, EquipmentCategory, EquipmentCondition } from '@/types/equipment';

// [nome, categoria, marca, modelo, responsável, departamento, estado, aquisição]
type Row = [string, EquipmentCategory, string, string, string | undefined, string, EquipmentCondition, string];

const rows: Row[] = [
  ['Notebook Coordenação TI', 'notebook', 'Dell', 'Latitude 5440', 'emp-01', 'dep-ti', 'bom', '2023-02-10'],
  ['Notebook Suporte 01', 'notebook', 'Lenovo', 'ThinkPad E14 G5', 'emp-02', 'dep-ti', 'bom', '2023-06-02'],
  ['Notebook Suporte 02', 'notebook', 'Lenovo', 'ThinkPad E14 G5', 'emp-03', 'dep-ti', 'novo', '2025-08-18'],
  ['Servidor de arquivos', 'computador', 'Dell', 'PowerEdge T150', 'emp-04', 'dep-ti', 'bom', '2022-03-15'],
  ['Roteador principal', 'roteador', 'MikroTik', 'RB4011iGS+', 'emp-05', 'dep-ti', 'bom', '2022-03-15'],
  ['Access point Bloco A', 'roteador', 'Ubiquiti', 'UniFi U6 Lite', 'emp-05', 'dep-adm', 'regular', '2021-11-04'],
  ['Access point Bloco B', 'roteador', 'Ubiquiti', 'UniFi U6 Lite', 'emp-05', 'dep-com', 'bom', '2021-11-04'],
  ['Desktop Financeiro 01', 'computador', 'Positivo', 'Master D610', 'emp-07', 'dep-fin', 'regular', '2021-05-20'],
  ['Monitor Financeiro 01', 'monitor', 'LG', '24MP400', 'emp-07', 'dep-fin', 'bom', '2021-05-20'],
  ['Notebook Gerência Financeira', 'notebook', 'Apple', 'MacBook Air M2', 'emp-08', 'dep-fin', 'bom', '2023-09-01'],
  ['Desktop Financeiro 02', 'computador', 'Positivo', 'Master D610', 'emp-10', 'dep-fin', 'ruim', '2020-11-12'],
  ['Impressora Financeiro', 'impressora', 'HP', 'LaserJet Pro M428fdw', undefined, 'dep-fin', 'manutencao', '2020-07-08'],
  ['Desktop RH 01', 'computador', 'Dell', 'OptiPlex 3000', 'emp-13', 'dep-rh', 'bom', '2022-12-05'],
  ['Notebook Gerência RH', 'notebook', 'Dell', 'Inspiron 15 3520', 'emp-12', 'dep-rh', 'bom', '2023-01-23'],
  ['Impressora RH', 'impressora', 'Brother', 'HL-L2350DW', undefined, 'dep-rh', 'regular', '2021-02-17'],
  ['Notebook Comercial 01', 'notebook', 'Lenovo', 'IdeaPad 3', 'emp-17', 'dep-com', 'regular', '2021-08-30'],
  ['Notebook Comercial 02', 'notebook', 'Lenovo', 'IdeaPad 3', 'emp-18', 'dep-com', 'bom', '2023-05-08'],
  ['Notebook Marketing', 'notebook', 'Apple', 'MacBook Pro 14', 'emp-19', 'dep-com', 'novo', '2025-03-14'],
  ['Monitor Marketing', 'monitor', 'Dell', 'P2723QE', 'emp-19', 'dep-com', 'novo', '2025-03-14'],
  ['Telefone IP Comercial', 'telefone', 'Intelbras', 'TIP 425', 'emp-21', 'dep-com', 'bom', '2022-06-01'],
  ['Desktop Recepção', 'computador', 'Positivo', 'Master D580', 'emp-24', 'dep-adm', 'ruim', '2019-10-02'],
  ['Notebook Diretoria', 'notebook', 'Dell', 'XPS 13 Plus', 'emp-22', 'dep-adm', 'bom', '2024-02-12'],
  ['Desktop Compras', 'computador', 'Dell', 'OptiPlex 3000', 'emp-25', 'dep-adm', 'bom', '2022-12-05'],
  ['Impressora multifuncional ADM', 'impressora', 'Epson', 'EcoTank L6270', undefined, 'dep-adm', 'bom', '2023-04-19'],
  ['Desktop Logística', 'computador', 'Positivo', 'Master D610', 'emp-27', 'dep-ope', 'regular', '2021-05-20'],
  ['Coletor de dados 01', 'periferico', 'Zebra', 'TC21', 'emp-28', 'dep-ope', 'bom', '2023-07-11'],
  ['Impressora de etiquetas', 'impressora', 'Zebra', 'ZD220', 'emp-32', 'dep-ope', 'regular', '2022-08-25'],
  ['Notebook Supervisão', 'notebook', 'Lenovo', 'ThinkPad E14 G4', 'emp-26', 'dep-ope', 'bom', '2022-10-14'],
  ['Desktop Planejamento', 'computador', 'Dell', 'OptiPlex 5000', 'emp-30', 'dep-ope', 'bom', '2023-03-03'],
  ['Monitor Planejamento', 'monitor', 'Samsung', 'S24C310', 'emp-30', 'dep-ope', 'manutencao', '2023-03-03'],
  ['Headset Suporte', 'periferico', 'Logitech', 'H390', 'emp-02', 'dep-ti', 'regular', '2022-01-12'],
];

export function buildMockEquipment(): Equipment[] {
  return rows.map(([name, category, brand, model, responsibleId, departmentId, condition, acquiredAt], i) => ({
    id: `eqp-${String(i + 1).padStart(2, '0')}`,
    name,
    assetTag: `PAT-${String(1040 + i * 7).padStart(5, '0')}`,
    category,
    brand,
    model,
    responsibleId,
    departmentId,
    condition,
    acquiredAt,
  }));
}
