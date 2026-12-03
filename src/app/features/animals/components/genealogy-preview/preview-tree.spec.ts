import {
  ExternalParentReference,
  LinkedParentReference,
  buildPreviewRoot,
  nodeFromCard,
  nodeFromExternal,
  sameReference,
} from './preview-tree';

describe('preview-tree', () => {
  const linked: LinkedParentReference = {
    kind: 'linked',
    codFinca: 12,
    codAnimal: 'HLE-M3',
    card: { name: 'Trueno', code: 'HLE-M3', tattoo: 'T-0102', farm: 'Hato La Esperanza' },
  };
  const external: ExternalParentReference = { kind: 'external', name: 'Coronel', tattoo: '', registry: 'R-9' };

  it('builds a linked parent node from the picker card', () => {
    const node = nodeFromCard(linked, 'padre');
    expect(node.cod_animal).toBe('HLE-M3');
    expect(node.nomb_animal).toBe('Trueno');
    expect(node.sexo).toBe('M');
    expect(node.es_externo).toBeFalse();
  });

  it('builds an external parent node from free text', () => {
    const node = nodeFromExternal(external, 'madre');
    expect(node.es_externo).toBeTrue();
    expect(node.estado).toBe('EXTERNO');
    expect(node.sexo).toBe('H');
    expect(node.tatuaje).toBeNull();
    expect(node.nro_registro).toBe('R-9');
  });

  it('uses a placeholder name for an unnamed child', () => {
    const root = buildPreviewRoot({ name: ' ', code: '', sex: 'H' }, null, null);
    expect(root.nomb_animal).toBe('Animal en registro');
    expect(root.cod_animal).toBeNull();
    expect(root.padre).toBeNull();
  });

  it('attaches both parents to the root', () => {
    const father = nodeFromCard(linked, 'padre');
    const mother = nodeFromExternal(external, 'madre');
    const root = buildPreviewRoot({ name: 'Canela', code: 'HLE-H12', sex: 'H' }, father, mother);
    expect(root.padre).toBe(father);
    expect(root.madre).toBe(mother);
  });

  it('compares linked references by farm and code only', () => {
    const renamed = { ...linked, card: { ...linked.card, name: 'Otro' } };
    expect(sameReference(linked, renamed)).toBeTrue();
    expect(sameReference(linked, { ...linked, codAnimal: 'HLE-M4' })).toBeFalse();
    expect(sameReference(external, { ...external })).toBeTrue();
    expect(sameReference(null, null)).toBeTrue();
  });
});
