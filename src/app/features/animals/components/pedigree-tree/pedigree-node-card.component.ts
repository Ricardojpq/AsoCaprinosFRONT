import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { PedigreeCell, stateChipClass } from './pedigree-layout';
import { NODE_SIZES, PedigreeDensity } from './pedigree-geometry';

@Component({
  selector: 'app-pedigree-node-card',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pedigree-node-card.component.html',
  styleUrl: './pedigree-node-card.component.css',
})
export class PedigreeNodeCardComponent {
  readonly cell = input.required<PedigreeCell>();
  readonly density = input<PedigreeDensity>('normal');
  readonly selected = input(false);

  readonly activate = output<PedigreeCell>();

  readonly size = computed(() => NODE_SIZES[this.density()]);
  readonly compact = computed(() => this.density() === 'compact');
  readonly dashed = computed(() => !this.cell().node || this.cell().external);
  readonly chipClass = computed(() => stateChipClass(this.cell()));
  readonly lineClass = computed(() => {
    const { line, node, isMale } = this.cell();
    if (line === 'root') {
      return 'ped-line-root';
    }
    return node ? (isMale ? 'ped-line-father' : 'ped-line-mother') : '';
  });
}
