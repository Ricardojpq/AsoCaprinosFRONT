import { PedigreeNode } from '../../models/interfaces/pedigree.interface';
import {
  buildCells,
  buildListTree,
  clampGenerations,
  formatBirthDate,
  positionalPath,
  resolveNodeAt,
  roleLabel,
  visibleGenerations,
} from './pedigree-layout';
import { COLUMN_GAPS, HEADER_HEIGHT, NODE_SIZES, ROW_GAP, buildLinks, canvasSize } from './pedigree-geometry';

function node(code: string | null, extra: Partial<PedigreeNode> = {}): PedigreeNode {
  return {
    id: 1,
    cod_finca: code ? 1 : null,
    cod_animal: code,
    nomb_animal: code,
    sexo: 'M',
    fec_nacim: '2019-05-01',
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
    ...extra,
  };
}

describe('pedigree-layout', () => {
  const root = node('R', { padre: node('F', { padre: node('FF') }), madre: node('M') });

  it('limita las generaciones a 2-5', () => {
    expect(clampGenerations(1)).toBe(2);
    expect(clampGenerations(9)).toBe(5);
    expect(clampGenerations(4)).toBe(4);
  });

  it('calcula rutas posicionales', () => {
    expect(positionalPath(0, 0)).toBe('root');
    expect(positionalPath(1, 1)).toBe('rootM');
    expect(positionalPath(2, 1)).toBe('rootPM');
    expect(positionalPath(2, 2)).toBe('rootMP');
  });

  it('resuelve nodos por ruta y devuelve null si falta', () => {
    expect(resolveNodeAt(root, 'rootPP')?.cod_animal).toBe('FF');
    expect(resolveNodeAt(root, 'rootMP')).toBeNull();
  });

  it('dibuja todos los huecos y numera como ahnentafel', () => {
    const cells = buildCells(root, 3, 'normal');
    expect(cells.length).toBe(7);
    expect(cells.map(c => c.ahnentafel).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(cells.find(c => c.key === 'rootMP')?.title).toBe('Desconocido');
  });

  it('centra al hijo entre sus padres', () => {
    const cells = buildCells(root, 3, 'normal');
    const y = (key: string) => cells.find(c => c.key === key)!.y;
    expect(y('rootP')).toBeCloseTo((y('rootPP') + y('rootPM')) / 2);
    expect(y('root')).toBeCloseTo((y('rootP') + y('rootM')) / 2);
  });

  it('genera un conector por cada hijo con padres y el tamaño del lienzo', () => {
    const cells = buildCells(root, 3, 'compact');
    expect(buildLinks(cells, 'compact').length).toBe(3);
    const { width, height } = NODE_SIZES.compact;
    const size = canvasSize(cells, 3, 'compact');
    expect(size.width).toBe(3 * width + 2 * COLUMN_GAPS.compact);
    expect(size.height).toBe(HEADER_HEIGHT + 4 * (height + ROW_GAP) - ROW_GAP);
  });

  it('no dibuja huecos detras de externos ni de desconocidos y compacta las filas', () => {
    const external = node(null, { es_externo: true, estado: 'EXTERNO' });
    const cells = buildCells(node('R', { padre: external }), 4, 'normal');
    expect(cells.map(c => c.key).sort()).toEqual(['root', 'rootM', 'rootP']);
    const { height } = NODE_SIZES.normal;
    expect(canvasSize(cells, 4, 'normal').height).toBe(HEADER_HEIGHT + 2 * (height + ROW_GAP) - ROW_GAP);
  });

  it('recorta las generaciones a las conocidas mas una si se puede seguir', () => {
    expect(visibleGenerations(root, 5)).toBe(4);
    expect(visibleGenerations(root, 3)).toBe(3);
    expect(visibleGenerations(node('R'), 4)).toBe(2);
    const external = node(null, { es_externo: true, estado: 'EXTERNO' });
    expect(visibleGenerations(node('R', { padre: external, madre: external }), 5)).toBe(2);
  });

  it('arma el arbol de lista anidado', () => {
    const tree = buildListTree(buildCells(root, 3, 'normal'))!;
    expect(tree.children.length).toBe(2);
    expect(tree.children[0].children[0].level).toBe(3);
  });

  it('muestra fecha completa, raza, tipo racial y si hay mas ancestros', () => {
    expect(formatBirthDate('2019-05-01')).toBe('01/05/2019');
    expect(formatBirthDate(null)).toBe('');
    const animal = node('R', { nomb_raza: 'Nubia', nomb_sangre: 'A1', porcen_sangre: 96.8, has_more: true });
    const cell = buildCells(animal, 2, 'normal').find(c => c.key === 'root')!;
    expect(cell.detail).toBe('01/05/2019 · Nubia');
    expect(cell.lineage).toBe('A1 · 96.8%');
    expect(cell.hasMore).toBeTrue();
  });

  it('describe el rol por posicion y no navega en externos', () => {
    expect(roleLabel('rootPM')).toBe('Abuela paterna');
    const external = node(null, { es_externo: true, estado: 'EXTERNO', nomb_animal: 'Coronel' });
    const cell = buildCells(node('R', { padre: external }), 2, 'normal').find(c => c.key === 'rootP')!;
    expect(cell.interactive).toBeFalse();
    expect(cell.stateChip).toBe('Externo');
  });
});
