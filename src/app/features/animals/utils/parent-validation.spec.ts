import { validateParentCandidate, ParentValidationContext } from './parent-validation';
import { buildParentPayload } from './parent-payload';

describe('validateParentCandidate', () => {
  const base: ParentValidationContext = {
    role: 'padre',
    candidate: { cod_finca: 1, cod_animal: 'HLE-M1', fec_nacim: '2020-01-10' },
    ownCode: 'HLE-H9',
    ownBirth: new Date(2022, 0, 1),
    otherParent: { cod_finca: 1, cod_animal: 'HLE-H2' }
  };

  it('accepts a valid parent', () => {
    expect(validateParentCandidate(base)).toBeNull();
  });

  it('rejects the animal itself', () => {
    expect(validateParentCandidate({ ...base, ownCode: 'HLE-M1' })).toContain('propio padre');
  });

  it('rejects the same animal as father and mother', () => {
    const context = { ...base, otherParent: { cod_finca: 1, cod_animal: 'HLE-M1' } };
    expect(validateParentCandidate(context)).toContain('no pueden ser el mismo animal');
  });

  it('rejects a parent born on or after the animal', () => {
    const context = { ...base, ownBirth: '2020-01-10' };
    expect(validateParentCandidate(context)).toContain('nacido antes');
  });

  it('skips the date rule when a birth date is unknown', () => {
    expect(validateParentCandidate({ ...base, ownBirth: null })).toBeNull();
  });
});

describe('buildParentPayload', () => {
  it('sends only the link when the parent is linked', () => {
    const payload = buildParentPayload({ cod_finca_padre: 3, cod_padre: 'A-1', nombre_padre: 'x' }, 'padre');
    expect(payload).toEqual({
      cod_finca_padre: 3, cod_padre: 'A-1', nombre_padre: null, tatuaje_padre: null, nro_reg_padre: null
    });
  });

  it('sends only the text when the parent is external', () => {
    const payload = buildParentPayload({ nombre_madre: ' Luna ', tatuaje_madre: 'T1' }, 'madre');
    expect(payload).toEqual({
      cod_finca_madre: null, cod_madre: null, nombre_madre: 'Luna', tatuaje_madre: 'T1', nro_reg_madre: null
    });
  });
});
