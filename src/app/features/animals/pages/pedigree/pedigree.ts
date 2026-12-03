import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { map } from 'rxjs';
import {
  AnimalDetailDialogComponent,
  AnimalDetailRef,
} from '../../components/animal-detail-dialog/animal-detail-dialog.component';
import { PedigreeNodeDetailComponent } from '../../components/pedigree-node-detail/pedigree-node-detail.component';
import { PedigreePanelComponent } from '../../components/pedigree-panel/pedigree-panel.component';
import { PedigreeRef } from '../../components/pedigree-panel/pedigree-trail';
import { PedigreeSearchComponent } from '../../components/pedigree-search/pedigree-search.component';
import { PedigreeNode } from '../../models/interfaces/pedigree.interface';
import { PedigreeExplorerActions } from './pedigree-explorer-actions';
import { parsePedigreeParams } from './pedigree-route-params';

const EXPLORER_GENERATIONS = 5;

@Component({
  selector: 'app-pedigree',
  imports: [
    ButtonModule,
    ToastModule,
    AnimalDetailDialogComponent,
    PedigreeNodeDetailComponent,
    PedigreePanelComponent,
    PedigreeSearchComponent,
  ],
  providers: [MessageService, PedigreeExplorerActions],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pedigree.html',
})
export class PedigreePage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly actions = inject(PedigreeExplorerActions);

  readonly generations = EXPLORER_GENERATIONS;
  readonly target = toSignal(this.route.queryParamMap.pipe(map(parsePedigreeParams)), { initialValue: null });
  readonly fichaRef = signal<AnimalDetailRef | null>(null);
  readonly fichaVisible = signal(false);

  open(ref: PedigreeRef): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { finca: ref.codFinca, animal: ref.codAnimal },
      replaceUrl: true,
    });
  }

  openFicha(node: PedigreeNode): void {
    if (node.cod_finca != null && node.cod_animal != null) {
      this.fichaRef.set({ cod_finca: node.cod_finca, cod_animal: node.cod_animal });
      this.fichaVisible.set(true);
    }
  }
}
