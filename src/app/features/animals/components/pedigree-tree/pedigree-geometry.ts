import { PedigreeNode } from '../../models/interfaces/pedigree.interface';

export type PedigreeDensity = 'normal' | 'compact';

export const ROOT_PATH = 'root';
export const ROW_GAP = 8;
export const HEADER_HEIGHT = 24;

export const NODE_SIZES: Record<PedigreeDensity, { width: number; height: number }> = {
  normal: { width: 196, height: 86 },
  compact: { width: 148, height: 54 },
};

export const COLUMN_GAPS: Record<PedigreeDensity, number> = {
  normal: 40,
  compact: 24,
};

export const COLUMN_LABELS = ['Animal', 'Padres', 'Abuelos', 'Bisabuelos', 'Tatarabuelos'];

export interface PedigreeSlot {
  key: string;
  generation: number;
  index: number;
  node: PedigreeNode | null;
  x: number;
  y: number;
}

export interface PedigreeLink {
  key: string;
  d: string;
}

interface Positioned {
  key: string;
  x: number;
  y: number;
}

export function canHaveAncestors(node: PedigreeNode | null | undefined): node is PedigreeNode {
  return !!node && !node.es_externo && node.estado !== 'EXTERNO';
}

export function placeSlots(root: PedigreeNode, generations: number, density: PedigreeDensity): PedigreeSlot[] {
  const { width, height } = NODE_SIZES[density];
  const slots: PedigreeSlot[] = [];
  let nextRow = 0;

  const place = (key: string, generation: number, index: number, node: PedigreeNode | null): number => {
    const showParents = generation + 1 < generations && canHaveAncestors(node);
    const centerY = showParents
      ? (place(key + 'P', generation + 1, index * 2, node.padre ?? null) +
          place(key + 'M', generation + 1, index * 2 + 1, node.madre ?? null)) / 2
      : HEADER_HEIGHT + nextRow++ * (height + ROW_GAP) + height / 2;
    slots.push({ key, generation, index, node, x: generation * (width + COLUMN_GAPS[density]), y: centerY - height / 2 });
    return centerY;
  };

  place(ROOT_PATH, 0, 0, root);
  return slots;
}

export function canvasSize(slots: Positioned[], generations: number, density: PedigreeDensity): { width: number; height: number } {
  const { width, height } = NODE_SIZES[density];
  const bottom = slots.reduce((max, slot) => Math.max(max, slot.y + height), HEADER_HEIGHT + height);
  return {
    width: generations * width + (generations - 1) * COLUMN_GAPS[density],
    height: bottom,
  };
}

export function columnLayout(generations: number, density: PedigreeDensity): { key: string; label: string; x: number }[] {
  const { width } = NODE_SIZES[density];
  return Array.from({ length: generations }, (_, generation) => ({
    key: `col${generation}`,
    label: COLUMN_LABELS[generation],
    x: generation * (width + COLUMN_GAPS[density]),
  }));
}

export function buildLinks(cells: Positioned[], density: PedigreeDensity): PedigreeLink[] {
  return linkedTriples(cells).map(([child, father, mother]) => ({
    key: child.key,
    d: linkPath(child, father, mother, density),
  }));
}

export type LinkSegment = [x1: number, y1: number, x2: number, y2: number];

export function linkSegments(child: Positioned, father: Positioned, mother: Positioned, density: PedigreeDensity): LinkSegment[] {
  const { width, height } = NODE_SIZES[density];
  const startX = child.x + width;
  const startY = child.y + height / 2;
  const midX = startX + COLUMN_GAPS[density] / 2;
  const fatherY = father.y + height / 2;
  const motherY = mother.y + height / 2;
  return [
    [startX, startY, midX, startY],
    [midX, fatherY, midX, motherY],
    [midX, fatherY, father.x, fatherY],
    [midX, motherY, mother.x, motherY],
  ];
}

function linkPath(child: Positioned, father: Positioned, mother: Positioned, density: PedigreeDensity): string {
  return linkSegments(child, father, mother, density)
    .map(([x1, y1, x2, y2]) => `M${x1} ${y1}L${x2} ${y2}`)
    .join('');
}

export function linkedTriples<T extends Positioned>(cells: T[]): [T, T, T][] {
  const byKey = new Map(cells.map(cell => [cell.key, cell]));
  return cells.flatMap(cell => {
    const father = byKey.get(cell.key + 'P');
    const mother = byKey.get(cell.key + 'M');
    return father && mother ? [[cell, father, mother] as [T, T, T]] : [];
  });
}
