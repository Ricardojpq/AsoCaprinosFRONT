import { PedigreeNode } from '../../models/interfaces/pedigree.interface';

export interface PedigreeRef {
  codFinca: number;
  codAnimal: string;
}

export interface PedigreeCrumb {
  ref: PedigreeRef;
  name: string;
}

export function sameRef(a: PedigreeRef, b: PedigreeRef): boolean {
  return a.codFinca === b.codFinca && a.codAnimal === b.codAnimal;
}

export function startTrail(ref: PedigreeRef, name = ''): PedigreeCrumb[] {
  return [{ ref, name: name || ref.codAnimal }];
}

export function crumbFromNode(node: PedigreeNode): PedigreeCrumb | null {
  if (node.cod_finca == null || node.cod_animal == null) {
    return null;
  }
  return {
    ref: { codFinca: node.cod_finca, codAnimal: node.cod_animal },
    name: node.nomb_animal || node.cod_animal,
  };
}

export function pushCrumb(trail: PedigreeCrumb[], crumb: PedigreeCrumb): PedigreeCrumb[] {
  const last = trail[trail.length - 1];
  return last && sameRef(last.ref, crumb.ref) ? trail : [...trail, crumb];
}

export function truncateTrail(trail: PedigreeCrumb[], index: number): PedigreeCrumb[] {
  return index >= 0 && index < trail.length - 1 ? trail.slice(0, index + 1) : trail;
}

export function renameCurrent(trail: PedigreeCrumb[], name: string): PedigreeCrumb[] {
  const last = trail[trail.length - 1];
  return !last || !name || last.name === name ? trail : [...trail.slice(0, -1), { ...last, name }];
}
