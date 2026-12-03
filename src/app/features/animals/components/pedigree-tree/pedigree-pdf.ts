import jsPDF from 'jspdf';
import { PedigreeNode } from '../../models/interfaces/pedigree.interface';
import { PedigreeCell, buildCells, clampGenerations, formatBirthDate, visibleGenerations } from './pedigree-layout';
import { NODE_SIZES, canvasSize, columnLayout, linkSegments, linkedTriples } from './pedigree-geometry';

export interface PedigreeSnapshot {
  root: PedigreeNode;
  cells: PedigreeCell[];
  generations: number;
}

type Rgb = [number, number, number];

const DENSITY = 'normal';
const A4 = { long: 297, short: 210 };
const MARGIN = 12;
const HEADER = 22;
const MM_TO_PT = 72 / 25.4;
const MAX_SCALE = 0.3;
const PADDING_PX = 10;
const STRIPE_PX = 3;
const LINE_PX = { title: 15, text: 13 };
const FONT_PX = { title: 12, text: 10, column: 10 };
const COLORS: Record<'ink' | 'muted' | 'border' | 'root' | 'father' | 'mother', Rgb> = {
  ink: [15, 23, 42],
  muted: [71, 85, 105],
  border: [203, 213, 225],
  root: [230, 137, 15],
  father: [42, 120, 214],
  mother: [219, 39, 119],
};

type Orientation = 'landscape' | 'portrait';

interface Frame {
  orientation: Orientation;
  pageWidth: number;
  scale: number;
  originX: number;
  originY: number;
}

export function pedigreeSnapshot(root: PedigreeNode, requestedGenerations: number): PedigreeSnapshot {
  const generations = visibleGenerations(root, clampGenerations(requestedGenerations));
  return { root, generations, cells: buildCells(root, generations, DENSITY) };
}

export function createPedigreePdf(snapshot: PedigreeSnapshot, issuedOn: Date = new Date()): jsPDF {
  const frame = bestFrame(snapshot);
  const pdf = new jsPDF({ orientation: frame.orientation, unit: 'mm', format: 'a4' });
  drawHeader(pdf, snapshot.root, issuedOn, frame);
  drawColumns(pdf, snapshot.generations, frame);
  drawLinks(pdf, snapshot.cells, frame);
  snapshot.cells.forEach(cell => drawNode(pdf, cell, frame));
  return pdf;
}

function bestFrame(snapshot: PedigreeSnapshot): Frame {
  const landscape = fitFrame(snapshot, 'landscape');
  const portrait = fitFrame(snapshot, 'portrait');
  return portrait.scale > landscape.scale ? portrait : landscape;
}

function fitFrame({ cells, generations }: PedigreeSnapshot, orientation: Orientation): Frame {
  const pageWidth = orientation === 'landscape' ? A4.long : A4.short;
  const pageHeight = orientation === 'landscape' ? A4.short : A4.long;
  const canvas = canvasSize(cells, generations, DENSITY);
  const availableWidth = pageWidth - MARGIN * 2;
  const availableHeight = pageHeight - MARGIN * 2 - HEADER;
  const scale = Math.min(availableWidth / canvas.width, availableHeight / canvas.height, MAX_SCALE);
  return {
    orientation,
    pageWidth,
    scale,
    originX: MARGIN + (availableWidth - canvas.width * scale) / 2,
    originY: MARGIN + HEADER,
  };
}

function drawHeader(pdf: jsPDF, root: PedigreeNode, issuedOn: Date, frame: Frame): void {
  pdf.setTextColor(...COLORS.ink).setFont('helvetica', 'bold').setFontSize(16);
  pdf.text(`Árbol genealógico · ${root.nomb_animal || root.cod_animal || ''}`, MARGIN, MARGIN + 4);
  const details = [root.cod_animal, root.tatuaje && `Tatuaje ${root.tatuaje}`, root.nomb_finca].filter(Boolean).join(' · ');
  pdf.setTextColor(...COLORS.muted).setFont('helvetica', 'normal').setFontSize(10);
  pdf.text(details, MARGIN, MARGIN + 10);
  pdf.text(`Generado el ${formatBirthDate(isoDate(issuedOn))}`, frame.pageWidth - MARGIN, MARGIN + 10, { align: 'right' });
}

function drawColumns(pdf: jsPDF, generations: number, frame: Frame): void {
  pdf.setTextColor(...COLORS.muted).setFont('helvetica', 'bold').setFontSize(fontPt(FONT_PX.column, frame));
  for (const column of columnLayout(generations, DENSITY)) {
    pdf.text(column.label, frame.originX + column.x * frame.scale, frame.originY + FONT_PX.column * frame.scale);
  }
}

function drawLinks(pdf: jsPDF, cells: PedigreeCell[], frame: Frame): void {
  pdf.setDrawColor(...COLORS.border).setLineWidth(0.3).setLineDashPattern([], 0);
  for (const [child, father, mother] of linkedTriples(cells)) {
    for (const [x1, y1, x2, y2] of linkSegments(child, father, mother, DENSITY)) {
      pdf.line(px(x1, frame, 'x'), px(y1, frame, 'y'), px(x2, frame, 'x'), px(y2, frame, 'y'));
    }
  }
}

function drawNode(pdf: jsPDF, cell: PedigreeCell, frame: Frame): void {
  const { width, height } = NODE_SIZES[DENSITY];
  const box = { x: px(cell.x, frame, 'x'), y: px(cell.y, frame, 'y'), w: width * frame.scale, h: height * frame.scale };
  pdf.setDrawColor(...COLORS.border).setLineWidth(0.25).setLineDashPattern(cell.node && !cell.external ? [] : [1, 0.8], 0);
  pdf.setFillColor(255, 255, 255).roundedRect(box.x, box.y, box.w, box.h, 1, 1, 'FD');
  pdf.setLineDashPattern([], 0);
  if (cell.node && !cell.external) {
    pdf.setFillColor(...stripeColor(cell)).rect(box.x, box.y, box.w, STRIPE_PX * frame.scale, 'F');
  }
  drawNodeText(pdf, cell, box, frame);
}

function drawNodeText(pdf: jsPDF, cell: PedigreeCell, box: { x: number; y: number; w: number }, frame: Frame): void {
  const left = box.x + PADDING_PX * frame.scale;
  const maxWidth = box.w - PADDING_PX * 2 * frame.scale;
  let y = box.y + (PADDING_PX + LINE_PX.title) * frame.scale;
  pdf.setTextColor(...(cell.node ? COLORS.ink : COLORS.muted)).setFont('helvetica', 'bold').setFontSize(fontPt(FONT_PX.title, frame));
  pdf.text(fit(pdf, cell.title, maxWidth), left, y);
  pdf.setTextColor(...COLORS.muted).setFont('helvetica', 'normal').setFontSize(fontPt(FONT_PX.text, frame));
  const lineage = [cell.lineage, cell.stateChip].filter(Boolean).join(' · ');
  for (const line of [cell.code, cell.detail, lineage].filter(Boolean)) {
    y += LINE_PX.text * frame.scale;
    pdf.text(fit(pdf, line, maxWidth), left, y);
  }
}

function stripeColor(cell: PedigreeCell): Rgb {
  if (cell.line === 'root') {
    return COLORS.root;
  }
  return cell.isMale ? COLORS.father : COLORS.mother;
}

function fit(pdf: jsPDF, text: string, maxWidth: number): string {
  if (pdf.getTextWidth(text) <= maxWidth) {
    return text;
  }
  let cut = text;
  while (cut.length > 1 && pdf.getTextWidth(cut + '…') > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return cut.trimEnd() + '…';
}

function px(value: number, frame: Frame, axis: 'x' | 'y'): number {
  return (axis === 'x' ? frame.originX : frame.originY) + value * frame.scale;
}

function fontPt(sizePx: number, frame: Frame): number {
  return sizePx * frame.scale * MM_TO_PT;
}

function isoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
