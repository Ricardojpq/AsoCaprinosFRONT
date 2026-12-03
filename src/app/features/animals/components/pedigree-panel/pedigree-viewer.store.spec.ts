import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { PedigreeNode } from '../../models/interfaces/pedigree.interface';
import { PedigreeService } from '../../services/pedigree.service';
import { PedigreeViewerStore } from './pedigree-viewer.store';

function node(code: string, extra: Partial<PedigreeNode> = {}): PedigreeNode {
  return { cod_finca: 1, cod_animal: code, nomb_animal: `N-${code}`, sexo: 'M', ...extra } as PedigreeNode;
}

describe('PedigreeViewerStore', () => {
  let store: PedigreeViewerStore;
  let getByCode: jasmine.Spy<(finca: number, code: string, depth?: number) => Observable<PedigreeNode>>;
  const sire = node('S');
  const tree = node('A', { padre: sire });

  beforeEach(() => {
    getByCode = jasmine.createSpy('getByCode$').and.callFake((_f: number, code: string) => of(code === 'A' ? tree : sire));
    TestBed.configureTestingModule({
      providers: [PedigreeViewerStore, { provide: PedigreeService, useValue: { getByCode$: getByCode } }],
    });
    store = TestBed.inject(PedigreeViewerStore);
    store.open({ codFinca: 1, codAnimal: 'A' }, 5);
  });

  it('opens an animal and names the first crumb after the loaded root', () => {
    expect(getByCode).toHaveBeenCalledWith(1, 'A', 5);
    expect(store.root()).toBe(tree);
    expect(store.trail().map(c => c.name)).toEqual(['N-A']);
    expect(store.isRecentered()).toBeFalse();
  });

  it('recenters, builds the trail and goes back to any crumb', () => {
    store.recenter(sire);
    expect(store.current()).toEqual({ codFinca: 1, codAnimal: 'S' });
    expect(store.trail().map(c => c.name)).toEqual(['N-A', 'N-S']);
    expect(store.isRecentered()).toBeTrue();
    store.backTo(0);
    expect(store.current()?.codAnimal).toBe('A');
    expect(store.isRecentered()).toBeFalse();
  });

  it('ignores external nodes when recentering', () => {
    getByCode.calls.reset();
    store.recenter(node('X', { cod_animal: null, cod_finca: null }));
    expect(getByCode).not.toHaveBeenCalled();
  });

  it('selects an ancestor, falls back to the root and clears the selection on load', () => {
    expect(store.focusNode()).toBe(tree);
    store.select('rootP');
    expect(store.focusNode()).toBe(sire);
    store.select('root');
    expect(store.selectedKey()).toBeNull();
    store.select('rootP');
    store.setGenerations(3);
    expect(store.selectedKey()).toBeNull();
  });

  it('reloads only when the generations change', () => {
    getByCode.calls.reset();
    store.setGenerations(5);
    expect(getByCode).not.toHaveBeenCalled();
    store.setGenerations(3);
    expect(getByCode).toHaveBeenCalledTimes(1);
  });

  it('reports a load failure', () => {
    getByCode.and.returnValue(throwError(() => ({ status: 403 })));
    store.load();
    expect(store.root()).toBeNull();
    expect(store.error()).toContain('permiso');
    expect(store.loading()).toBeFalse();
  });
});
