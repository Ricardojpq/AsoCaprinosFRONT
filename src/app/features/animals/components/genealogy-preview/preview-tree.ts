import { PedigreeNode } from '../../models/interfaces/pedigree.interface';
import { ParentCard, ParentRole } from '../../utils/parent-roles';

export const PREVIEW_GENERATIONS = 3;
export const PARENT_SUBTREE_DEPTH = PREVIEW_GENERATIONS - 1;

export interface PreviewChild {
  name: string;
  code: string;
  sex: 'M' | 'H' | null;
}

export interface LinkedParentReference {
  kind: 'linked';
  codFinca: number;
  codAnimal: string;
  card: ParentCard;
}

export interface ExternalParentReference {
  kind: 'external';
  name: string;
  tattoo: string;
  registry: string;
}

export type ParentReference = LinkedParentReference | ExternalParentReference;

const SEX_BY_ROLE: Record<ParentRole, 'M' | 'H'> = { padre: 'M', madre: 'H' };
const UNNAMED_CHILD = 'Animal en registro';

function blankNode(): PedigreeNode {
  return {
    id: null,
    cod_finca: null,
    cod_animal: null,
    nomb_animal: null,
    sexo: null,
    fec_nacim: null,
    nomb_raza: null,
    estado: 'EN_FINCA',
    coef_consanguinidad: null,
    cod_padre: null,
    cod_finca_padre: null,
    cod_madre: null,
    cod_finca_madre: null,
    es_externo: false,
    has_more: false,
    metricas: [],
    padre: null,
    madre: null,
  };
}

export function sameReference(a: ParentReference | null, b: ParentReference | null): boolean {
  if (a?.kind !== 'linked' || b?.kind !== 'linked') {
    return a === b || JSON.stringify(a) === JSON.stringify(b);
  }
  return a.codFinca === b.codFinca && a.codAnimal === b.codAnimal;
}

export function nodeFromCard(ref: LinkedParentReference, role: ParentRole): PedigreeNode {
  return {
    ...blankNode(),
    cod_finca: ref.codFinca,
    cod_animal: ref.codAnimal,
    nomb_animal: ref.card.name,
    tatuaje: ref.card.tattoo,
    nomb_finca: ref.card.farm,
    sexo: SEX_BY_ROLE[role],
  };
}

export function nodeFromExternal(ref: ExternalParentReference, role: ParentRole): PedigreeNode {
  return {
    ...blankNode(),
    nomb_animal: ref.name || null,
    tatuaje: ref.tattoo || null,
    nro_registro: ref.registry || null,
    sexo: SEX_BY_ROLE[role],
    estado: 'EXTERNO',
    es_externo: true,
  };
}

export function buildPreviewRoot(
  child: PreviewChild,
  father: PedigreeNode | null,
  mother: PedigreeNode | null,
): PedigreeNode {
  return {
    ...blankNode(),
    nomb_animal: child.name.trim() || UNNAMED_CHILD,
    cod_animal: child.code.trim() || null,
    sexo: child.sex,
    padre: father,
    madre: mother,
  };
}
