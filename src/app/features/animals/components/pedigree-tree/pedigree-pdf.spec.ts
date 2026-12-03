import { PedigreeNode } from '../../models/interfaces/pedigree.interface';
import { createPedigreePdf, pedigreeSnapshot } from './pedigree-pdf';

function animal(code: string, extra: Partial<PedigreeNode> = {}): PedigreeNode {
  return {
    id: 1, cod_finca: 1, cod_animal: code, nomb_animal: `Animal ${code} con un nombre bastante largo`, sexo: 'H',
    fec_nacim: '2020-01-02', nomb_raza: 'Alpina', estado: 'EN_FINCA', coef_consanguinidad: null, cod_padre: null,
    cod_finca_padre: null, cod_madre: null, cod_finca_madre: null, es_externo: false, has_more: false, metricas: [],
    ...extra,
  };
}

function fullTree(code: string, depth: number): PedigreeNode {
  return depth <= 1
    ? animal(code)
    : animal(code, { padre: fullTree(code + 'P', depth - 1), madre: fullTree(code + 'M', depth - 1) });
}

describe('pedigree-pdf', () => {
  it('builds the snapshot trimmed to the known generations', () => {
    const snapshot = pedigreeSnapshot(fullTree('R', 2), 5);
    expect(snapshot.generations).toBe(3);
    expect(snapshot.cells.some(cell => cell.key === 'rootPP')).toBeTrue();
  });

  it('draws a one-page landscape PDF for a shallow tree', () => {
    const pdf = createPedigreePdf(pedigreeSnapshot(fullTree('R', 2), 3), new Date(2026, 11, 3));
    expect(pdf.getNumberOfPages()).toBe(1);
    expect(pdf.internal.pageSize.getWidth()).toBeGreaterThan(pdf.internal.pageSize.getHeight());
  });

  it('switches to portrait when a full five-generation tree fits better', () => {
    const pdf = createPedigreePdf(pedigreeSnapshot(fullTree('R', 5), 5));
    expect(pdf.internal.pageSize.getHeight()).toBeGreaterThan(pdf.internal.pageSize.getWidth());
  });
});
