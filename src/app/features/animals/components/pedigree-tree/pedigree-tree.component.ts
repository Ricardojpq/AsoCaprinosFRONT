import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { PedigreeNode } from '../../models/interfaces/pedigree.interface';
import { PedigreeCell, buildCells, buildListTree, clampGenerations, visibleGenerations } from './pedigree-layout';
import { NODE_SIZES, PedigreeDensity, buildLinks, canvasSize, columnLayout } from './pedigree-geometry';
import { PedigreeNodeCardComponent } from './pedigree-node-card.component';
import { PedigreeListComponent } from './pedigree-list.component';

export interface PedigreeActivation {
  node: PedigreeNode;
  path: string;
}

@Component({
  selector: 'app-pedigree-tree',
  imports: [PedigreeNodeCardComponent, PedigreeListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pedigree-tree.component.html',
  styleUrl: './pedigree-tree.component.css',
})
export class PedigreeTreeComponent {
  readonly root = input<PedigreeNode | null>(null);
  readonly generations = input(4);
  readonly density = input<PedigreeDensity>('normal');
  readonly view = input<'tree' | 'list'>('tree');
  readonly showLegend = input(false);
  readonly selectedKey = input<string | null>(null);

  readonly nodeActivate = output<PedigreeActivation>();

  private readonly gens = computed(() => {
    const root = this.root();
    const requested = clampGenerations(this.generations());
    return root ? visibleGenerations(root, requested) : requested;
  });
  readonly cells = computed(() => {
    const root = this.root();
    return root ? buildCells(root, this.gens(), this.density()) : [];
  });
  readonly links = computed(() => buildLinks(this.cells(), this.density()));
  readonly columns = computed(() => columnLayout(this.gens(), this.density()));
  readonly canvas = computed(() => canvasSize(this.cells(), this.gens(), this.density()));
  readonly listTree = computed(() => buildListTree(this.cells()));
  readonly nodeWidth = computed(() => NODE_SIZES[this.density()].width);

  activate(cell: PedigreeCell): void {
    if (cell.node && cell.interactive) {
      this.nodeActivate.emit({ node: cell.node, path: cell.key });
    }
  }
}
