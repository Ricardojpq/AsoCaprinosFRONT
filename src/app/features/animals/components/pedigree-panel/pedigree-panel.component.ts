import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, untracked } from '@angular/core';
import { NgClass } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { SkeletonModule } from 'primeng/skeleton';
import { PedigreeBreadcrumbComponent } from '../pedigree-breadcrumb/pedigree-breadcrumb.component';
import { visibleGenerations } from '../pedigree-tree/pedigree-layout';
import { PedigreeDensity } from '../pedigree-tree/pedigree-geometry';
import { PedigreeSnapshot, pedigreeSnapshot } from '../pedigree-tree/pedigree-pdf';
import { PedigreeActivation, PedigreeTreeComponent } from '../pedigree-tree/pedigree-tree.component';
import { PedigreeToolbarComponent } from '../pedigree-toolbar/pedigree-toolbar.component';
import { DEFAULT_PEDIGREE_GENERATIONS, PedigreeViewerStore } from './pedigree-viewer.store';

@Component({
  selector: 'app-pedigree-panel',
  imports: [
    NgClass,
    RouterLink,
    ButtonModule,
    SkeletonModule,
    PedigreeTreeComponent,
    PedigreeToolbarComponent,
    PedigreeBreadcrumbComponent,
  ],
  providers: [PedigreeViewerStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pedigree-panel.component.html',
})
export class PedigreePanelComponent {
  readonly store = inject(PedigreeViewerStore);

  readonly codFinca = input.required<number | string>();
  readonly codAnimal = input.required<string>();
  readonly generations = input(DEFAULT_PEDIGREE_GENERATIONS);
  readonly density = input<PedigreeDensity>('normal');
  readonly showControls = input(true);
  readonly showExplorerLink = input(true);
  readonly showLegend = input(true);
  readonly selectOnActivate = input(false);
  readonly withAside = input(false);

  readonly explorerOpen = output<void>();

  readonly shownGenerations = computed(() => {
    const root = this.store.root();
    return root ? visibleGenerations(root, this.store.generations()) : this.store.generations();
  });
  readonly isTrimmed = computed(() => this.shownGenerations() < this.store.generations());

  constructor() {
    effect(() => {
      const ref = { codFinca: Number(this.codFinca()), codAnimal: this.codAnimal() };
      const generations = this.generations();
      untracked(() => this.store.open(ref, generations));
    });
  }

  exportSnapshot(): PedigreeSnapshot | null {
    const root = this.store.root();
    return root ? pedigreeSnapshot(root, this.store.generations()) : null;
  }

  onActivate({ node, path }: PedigreeActivation): void {
    if (this.selectOnActivate()) {
      this.store.select(path);
    } else {
      this.store.recenter(node);
    }
  }
}
