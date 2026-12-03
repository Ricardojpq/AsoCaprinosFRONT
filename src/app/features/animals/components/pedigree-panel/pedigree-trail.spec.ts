import { PedigreeNode } from '../../models/interfaces/pedigree.interface';
import { PedigreeCrumb, crumbFromNode, pushCrumb, renameCurrent, startTrail, truncateTrail } from './pedigree-trail';

function node(code: string | null, name: string | null = null): PedigreeNode {
  return { cod_finca: code ? 1 : null, cod_animal: code, nomb_animal: name } as PedigreeNode;
}

describe('pedigree-trail', () => {
  const root = startTrail({ codFinca: 1, codAnimal: 'A' }, 'Canela');
  const crumb = (code: string): PedigreeCrumb => ({ ref: { codFinca: 1, codAnimal: code }, name: code });

  it('starts with the code as name when none is given', () => {
    expect(startTrail({ codFinca: 1, codAnimal: 'A' })[0].name).toBe('A');
  });

  it('builds a crumb from a registered node and rejects externals', () => {
    expect(crumbFromNode(node('B', 'Trueno'))?.name).toBe('Trueno');
    expect(crumbFromNode(node('B'))?.name).toBe('B');
    expect(crumbFromNode(node(null, 'Externo'))).toBeNull();
  });

  it('pushes new crumbs and ignores a repeat of the current one', () => {
    const next = pushCrumb(root, crumb('B'));
    expect(next.length).toBe(2);
    expect(pushCrumb(next, crumb('B'))).toBe(next);
  });

  it('truncates back to a crumb and keeps the trail when the index is the current one', () => {
    const trail = pushCrumb(pushCrumb(root, crumb('B')), crumb('C'));
    expect(truncateTrail(trail, 0).map(c => c.name)).toEqual(['Canela']);
    expect(truncateTrail(trail, 1).length).toBe(2);
    expect(truncateTrail(trail, 2)).toBe(trail);
    expect(truncateTrail(trail, -1)).toBe(trail);
  });

  it('renames only the current crumb and ignores empty names', () => {
    const trail = pushCrumb(root, crumb('B'));
    expect(renameCurrent(trail, 'Trueno').map(c => c.name)).toEqual(['Canela', 'Trueno']);
    expect(renameCurrent(trail, '')).toBe(trail);
  });
});
