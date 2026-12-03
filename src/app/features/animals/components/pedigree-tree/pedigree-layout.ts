import { PedigreeNode } from '../../models/interfaces/pedigree.interface';
import { PedigreeDensity, ROOT_PATH, canHaveAncestors, placeSlots } from './pedigree-geometry';

export type PedigreeLine = 'root' | 'father' | 'mother';

export const MIN_GENERATIONS = 2;
export const MAX_GENERATIONS = 5;

const WORDS_MALE = ['Animal', 'Padre', 'Abuelo', 'Bisabuelo', 'Tatarabuelo'];
const WORDS_FEMALE = ['Animal', 'Madre', 'Abuela', 'Bisabuela', 'Tatarabuela'];

export interface PedigreeCell {
  key: string;
  generation: number;
  ahnentafel: number;
  node: PedigreeNode | null;
  line: PedigreeLine;
  isMale: boolean;
  x: number;
  y: number;
  roleLabel: string;
  title: string;
  code: string;
  detail: string;
  lineage: string;
  stateChip: string;
  external: boolean;
  interactive: boolean;
  hasMore: boolean;
  ariaLabel: string;
}

export interface PedigreeListItem {
  key: string;
  level: number;
  cell: PedigreeCell;
  children: PedigreeListItem[];
}

export function clampGenerations(value: number): number {
  return Math.min(MAX_GENERATIONS, Math.max(MIN_GENERATIONS, Math.round(value)));
}

export function visibleGenerations(root: PedigreeNode, requested: number): number {
  const levels = knownLevels(root);
  const deepest = levels[levels.length - 1];
  const canHaveMore = deepest.some(node => canHaveAncestors(node));
  return clampGenerations(Math.min(requested, levels.length + (canHaveMore ? 1 : 0)));
}

function knownLevels(root: PedigreeNode): PedigreeNode[][] {
  const levels: PedigreeNode[][] = [[root]];
  for (;;) {
    const next = levels[levels.length - 1]
      .flatMap(node => [node.padre, node.madre])
      .filter((parent): parent is PedigreeNode => !!parent);
    if (!next.length) {
      return levels;
    }
    levels.push(next);
  }
}

export function positionalPath(generation: number, index: number): string {
  let path = ROOT_PATH;
  for (let bit = generation - 1; bit >= 0; bit--) {
    path += (index >> bit) & 1 ? 'M' : 'P';
  }
  return path;
}

export function resolveNodeAt(root: PedigreeNode, path: string): PedigreeNode | null {
  let node: PedigreeNode | null | undefined = root;
  for (const step of path.slice(ROOT_PATH.length)) {
    node = step === 'P' ? node?.padre : node?.madre;
    if (!node) {
      return null;
    }
  }
  return node ?? null;
}

export function roleLabel(path: string): string {
  const steps = path.slice(ROOT_PATH.length);
  if (!steps) {
    return WORDS_MALE[0];
  }
  const male = steps.endsWith('P');
  const word = (male ? WORDS_MALE : WORDS_FEMALE)[steps.length] ?? (male ? 'Ancestro' : 'Ancestra');
  if (steps.length < 2) {
    return word;
  }
  const paternal = steps.startsWith('P');
  const suffix = male ? (paternal ? 'paterno' : 'materno') : paternal ? 'paterna' : 'materna';
  return `${word} ${suffix}`;
}

export function buildCells(root: PedigreeNode, generations: number, density: PedigreeDensity): PedigreeCell[] {
  return placeSlots(root, generations, density).map(slot => ({
    ...describeCell(slot.key, slot.generation, slot.index, slot.node),
    x: slot.x,
    y: slot.y,
  }));
}

export function buildListTree(cells: PedigreeCell[]): PedigreeListItem | null {
  const byKey = new Map(cells.map(cell => [cell.key, cell]));
  const build = (key: string): PedigreeListItem => {
    const cell = byKey.get(key)!;
    const hasParents = byKey.has(key + 'P');
    return {
      key,
      level: cell.generation + 1,
      cell,
      children: hasParents ? [build(key + 'P'), build(key + 'M')] : [],
    };
  };
  return byKey.has(ROOT_PATH) ? build(ROOT_PATH) : null;
}

function describeCell(key: string, generation: number, index: number, node: PedigreeNode | null) {
  const steps = key.slice(ROOT_PATH.length);
  const line: PedigreeLine = !steps ? 'root' : steps.startsWith('P') ? 'father' : 'mother';
  const positionalMale = steps ? steps.endsWith('P') : node?.sexo === 'M';
  const isMale = node?.sexo ? node.sexo === 'M' : positionalMale;
  const role = roleLabel(key);
  const base = { key, generation, ahnentafel: 2 ** generation + index, node, line, isMale, roleLabel: role };
  return node ? { ...base, ...describeNode(node, role, generation) } : { ...base, ...describeUnknown(role) };
}

function describeUnknown(role: string) {
  return {
    title: 'Desconocido',
    code: '',
    detail: '',
    lineage: '',
    stateChip: '',
    external: false,
    interactive: false,
    hasMore: false,
    ariaLabel: `${role}: desconocido`,
  };
}

function describeNode(node: PedigreeNode, role: string, generation: number) {
  const external = node.es_externo || node.estado === 'EXTERNO';
  const registered = !external && node.cod_animal != null && node.cod_finca != null;
  const title = node.nomb_animal || node.cod_animal || 'Sin nombre';
  const birthDate = formatBirthDate(node.fec_nacim);
  const stateChip = stateLabel(node, external);
  const lineage = [node.nomb_sangre, bloodShare(node)].filter(Boolean).join(' · ');
  const ariaParts = [
    title,
    node.cod_animal,
    node.tatuaje ? `tatuaje ${node.tatuaje}` : null,
    birthDate ? `nacido el ${birthDate}` : null,
    node.nomb_raza ? `raza ${node.nomb_raza}` : null,
    lineage ? `tipo racial ${lineage}` : null,
    stateChip ? stateChip.toLowerCase() : null,
  ].filter(Boolean);
  return {
    title,
    code: [node.cod_animal, node.tatuaje].filter(Boolean).join(' · '),
    detail: [birthDate, node.nomb_raza].filter(Boolean).join(' · '),
    lineage,
    stateChip,
    external,
    interactive: registered && generation > 0,
    hasMore: registered && node.has_more,
    ariaLabel: `${role}: ${ariaParts.join(', ')}`,
  };
}

export function formatBirthDate(isoDate: string | null): string {
  const match = isoDate?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '';
}

export function stateChipClass(cell: PedigreeCell): string {
  return cell.external ? 'ped-chip-dashed text-muted-color' : 'bg-emphasis text-muted-color';
}

function stateLabel(node: PedigreeNode, external: boolean): string {
  if (external) {
    return 'Externo';
  }
  return node.estado === 'VENDIDO' ? 'Vendido' : node.estado === 'FALLECIDO' ? 'Fallecido' : '';
}

function bloodShare(node: PedigreeNode): string {
  const share = node.porcen_sangre;
  return share != null && share !== '' ? `${Number(share)}%` : '';
}
