import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { PedigreeCell, PedigreeListItem, stateChipClass } from './pedigree-layout';

@Component({
  selector: 'app-pedigree-list',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pedigree-list.component.html',
  styleUrl: './pedigree-list.component.css',
})
export class PedigreeListComponent {
  readonly tree = input.required<PedigreeListItem>();
  readonly selectedKey = input<string | null>(null);

  readonly activate = output<PedigreeCell>();

  readonly chipClass = stateChipClass;

  badgeClass(cell: PedigreeCell): string {
    if (!cell.node) {
      return 'ped-badge-unknown';
    }
    if (cell.line === 'root') {
      return 'ped-badge-root';
    }
    return cell.isMale ? 'ped-badge-male' : 'ped-badge-female';
  }

  detailParts(cell: PedigreeCell): string[] {
    return [cell.code, cell.detail, cell.lineage].filter(Boolean);
  }
}
