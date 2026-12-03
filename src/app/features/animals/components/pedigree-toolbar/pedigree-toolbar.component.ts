import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SelectButtonModule } from 'primeng/selectbutton';

export type PedigreeViewMode = 'tree' | 'list';

let nextToolbarId = 0;

@Component({
  selector: 'app-pedigree-toolbar',
  imports: [FormsModule, SelectButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pedigree-toolbar.component.html',
})
export class PedigreeToolbarComponent {
  readonly generations = input.required<number>();
  readonly view = input.required<PedigreeViewMode>();

  readonly generationsChange = output<number>();
  readonly viewChange = output<PedigreeViewMode>();

  readonly uid = `pedigree-toolbar-${nextToolbarId++}`;
  readonly generationOptions = [3, 4, 5].map(value => ({ label: String(value), value }));
  readonly viewOptions = [
    { label: 'Árbol', value: 'tree' },
    { label: 'Lista', value: 'list' },
  ];
}
