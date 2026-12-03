import { ChangeDetectionStrategy, Component, Signal, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Observable, catchError, distinctUntilChanged, of, startWith, switchMap } from 'rxjs';
import { PermissionsService } from '@core/services/permissions.service';
import { PedigreeNode } from '../../models/interfaces/pedigree.interface';
import { PedigreeService } from '../../services/pedigree.service';
import { ParentRole } from '../../utils/parent-roles';
import { PedigreeTreeComponent } from '../pedigree-tree/pedigree-tree.component';
import {
  PARENT_SUBTREE_DEPTH,
  PREVIEW_GENERATIONS,
  ParentReference,
  PreviewChild,
  buildPreviewRoot,
  nodeFromCard,
  nodeFromExternal,
  sameReference,
} from './preview-tree';

@Component({
  selector: 'app-genealogy-preview',
  imports: [PedigreeTreeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="surface-sunken rounded-lg p-4 flex flex-col gap-3 min-w-0" aria-labelledby="genealogy-preview-title">
      <div>
        <h3 id="genealogy-preview-title" class="m-0 text-base! font-semibold text-color">Vista previa del pedigree</h3>
        <p class="m-0 text-sm text-muted-color">Así quedará el árbol con los progenitores elegidos.</p>
      </div>
      @if (root(); as tree) {
        <app-pedigree-tree [root]="tree" [generations]="generations" density="compact" />
      } @else {
        <p class="m-0 py-6 text-center text-sm text-muted-color">
          Selecciona el padre o la madre para ver el árbol.
        </p>
      }
    </section>
  `,
})
export class GenealogyPreviewComponent {
  private readonly pedigreeService = inject(PedigreeService);
  private readonly canFetchAncestors = inject(PermissionsService).canView('Animals/Pedigree');

  readonly child = input.required<PreviewChild>();
  readonly father = input<ParentReference | null>(null);
  readonly mother = input<ParentReference | null>(null);

  readonly generations = PREVIEW_GENERATIONS;

  private readonly fatherNode = this.resolvedNode(this.father, 'padre');
  private readonly motherNode = this.resolvedNode(this.mother, 'madre');

  readonly root = computed(() => {
    const father = this.fatherNode();
    const mother = this.motherNode();
    return father || mother ? buildPreviewRoot(this.child(), father, mother) : null;
  });

  private resolvedNode(reference: Signal<ParentReference | null>, role: ParentRole): Signal<PedigreeNode | null> {
    const node$ = toObservable(reference).pipe(
      distinctUntilChanged(sameReference),
      switchMap(ref => this.resolve(ref, role)),
    );
    return toSignal(node$, { initialValue: null });
  }

  private resolve(ref: ParentReference | null, role: ParentRole): Observable<PedigreeNode | null> {
    if (!ref) {
      return of(null);
    }
    if (ref.kind === 'external') {
      return of(nodeFromExternal(ref, role));
    }
    const fromCard = nodeFromCard(ref, role);
    if (!this.canFetchAncestors) {
      return of(fromCard);
    }
    return this.pedigreeService.getByCode$(ref.codFinca, ref.codAnimal, PARENT_SUBTREE_DEPTH).pipe(
      startWith(fromCard),
      catchError(() => of(fromCard)),
    );
  }
}
