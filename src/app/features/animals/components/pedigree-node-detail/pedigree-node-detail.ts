import { parseDateLocal } from '@core/utils/date-utils';
import { PedigreeEstado, PedigreeNode } from '../../models/interfaces/pedigree.interface';

export interface NodeDetailRow {
  label: string;
  value: string;
}

export interface NodeDetail {
  name: string;
  sex: 'M' | 'H' | null;
  stateLabel: string;
  registered: boolean;
  rows: NodeDetailRow[];
}

const EMPTY = '—';

const STATE_LABELS: Record<PedigreeEstado, string> = {
  EN_FINCA: 'En finca',
  VENDIDO: 'Vendido',
  FALLECIDO: 'Fallecido',
  EXTERNO: 'Externo',
};

export function isRegisteredNode(node: PedigreeNode): boolean {
  return !node.es_externo && node.estado !== 'EXTERNO' && node.cod_finca != null && node.cod_animal != null;
}

export function formatNodeDate(date: string | null | undefined): string {
  if (!date) {
    return EMPTY;
  }
  const parsed = parseDateLocal(date);
  const day = String(parsed.getDate()).padStart(2, '0');
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${parsed.getFullYear()}`;
}

function bloodShare(node: PedigreeNode): string {
  const share = node.porcen_sangre;
  return share != null && share !== '' ? `${Number(share)}%` : EMPTY;
}

function farmLabel(node: PedigreeNode): string {
  return node.nomb_finca || node.abr_finca || EMPTY;
}

export function buildNodeDetail(node: PedigreeNode): NodeDetail {
  return {
    name: node.nomb_animal || node.cod_animal || 'Sin nombre',
    sex: node.sexo,
    stateLabel: STATE_LABELS[node.estado] ?? EMPTY,
    registered: isRegisteredNode(node),
    rows: [
      { label: 'Código', value: node.cod_animal || EMPTY },
      { label: 'Tatuaje', value: node.tatuaje || EMPTY },
      { label: 'Nro. de registro', value: node.nro_registro || EMPTY },
      { label: 'Nacimiento', value: formatNodeDate(node.fec_nacim) },
      { label: 'Tipo racial', value: node.nomb_sangre || EMPTY },
      { label: 'Raza', value: node.nomb_raza || EMPTY },
      { label: '% de sangre', value: bloodShare(node) },
      { label: 'Finca', value: farmLabel(node) },
    ],
  };
}
