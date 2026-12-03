import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { PedigreeNode } from '../../models/interfaces/pedigree.interface';
import { buildNodeDetail } from './pedigree-node-detail';

@Component({
  selector: 'app-pedigree-node-detail',
  imports: [ButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pedigree-node-detail.component.html',
})
export class PedigreeNodeDetailComponent {
  readonly node = input<PedigreeNode | null>(null);
  readonly canCenter = input(false);

  readonly center = output<PedigreeNode>();
  readonly openRecord = output<PedigreeNode>();

  readonly detail = computed(() => {
    const node = this.node();
    return node ? buildNodeDetail(node) : null;
  });
}
