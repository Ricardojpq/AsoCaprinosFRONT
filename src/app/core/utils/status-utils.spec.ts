import { bulkStatusMessage, statusesForAnimals } from './status-utils';

describe('status-utils', () => {
  it('should keep the statuses that apply to the selected sexes', () => {
    const statuses = [{ nombre: 'DESCANSO', sexo: null }, { nombre: 'CELO', sexo: 'H' }, { nombre: 'X', sexo: 'M' }];
    const names = (animals: { sexo_animal?: string }[]) => statusesForAnimals(statuses, animals).map(s => s.nombre);
    expect(names([{ sexo_animal: 'M' }])).toEqual(['DESCANSO', 'X']);
    expect(names([{ sexo_animal: 'M' }, { sexo_animal: 'H' }])).toEqual(['DESCANSO', 'CELO', 'X']);
  });

  it('should only report success when nothing was skipped', () => {
    expect(bulkStatusMessage({ exitosos: 2 }).severity).toBe('success');
    const none = bulkStatusMessage({ exitosos: 0, omitidos: 1, omitidos_detalle: [{ razon: 'No aplica para machos' }] });
    expect(none.severity).toBe('error');
    expect(none.detail).toContain('1 omitido(s): No aplica para machos');
    expect(bulkStatusMessage({ exitosos: 1, fallidos: 1 }).severity).toBe('warn');
  });
});
