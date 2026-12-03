import { PedigreeNode } from '../../models/interfaces/pedigree.interface';
import { buildNodeDetail, formatNodeDate, isRegisteredNode } from './pedigree-node-detail';

function node(extra: Partial<PedigreeNode> = {}): PedigreeNode {
  return {
    cod_finca: 1,
    cod_animal: 'HLE-H1',
    nomb_animal: 'Canela',
    sexo: 'H',
    estado: 'EN_FINCA',
    es_externo: false,
    ...extra,
  } as PedigreeNode;
}

const value = (detail: ReturnType<typeof buildNodeDetail>, label: string) =>
  detail.rows.find(row => row.label === label)?.value;

describe('pedigree-node-detail', () => {
  it('formats dates in local time without losing a day', () => {
    expect(formatNodeDate('2020-03-01')).toBe('01/03/2020');
    expect(formatNodeDate(null)).toBe('—');
  });

  it('describes a registered animal', () => {
    const detail = buildNodeDetail(
      node({ tatuaje: 'T9', nro_registro: 'R-5', fec_nacim: '2020-03-01', nomb_sangre: 'Nubia', nomb_raza: 'Criolla', porcen_sangre: '87.5', nomb_finca: 'La Loma' })
    );
    expect(detail.registered).toBeTrue();
    expect(detail.stateLabel).toBe('En finca');
    expect(value(detail, 'Tatuaje')).toBe('T9');
    expect(value(detail, 'Nro. de registro')).toBe('R-5');
    expect(value(detail, 'Tipo racial')).toBe('Nubia');
    expect(value(detail, '% de sangre')).toBe('87.5%');
    expect(value(detail, 'Finca')).toBe('La Loma');
  });

  it('marks external animals as not registered and fills missing data with a dash', () => {
    const external = node({ cod_finca: null, cod_animal: null, es_externo: true, estado: 'EXTERNO', tatuaje: 'X1' });
    const detail = buildNodeDetail(external);
    expect(isRegisteredNode(external)).toBeFalse();
    expect(detail.registered).toBeFalse();
    expect(detail.stateLabel).toBe('Externo');
    expect(value(detail, 'Código')).toBe('—');
    expect(value(detail, 'Tatuaje')).toBe('X1');
  });
});
