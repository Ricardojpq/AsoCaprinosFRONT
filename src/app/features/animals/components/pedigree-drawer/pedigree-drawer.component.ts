import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DrawerModule } from 'primeng/drawer';
import { ButtonModule } from 'primeng/button';
import { PedigreePanelComponent } from '../pedigree-panel/pedigree-panel.component';

export interface PedigreeDrawerRef {
  cod_finca: number | string;
  cod_animal: string;
  nomb_animal?: string | null;
}

const DRAWER_GENERATIONS = 3;

@Component({
  selector: 'app-pedigree-drawer',
  imports: [DrawerModule, ButtonModule, RouterLink, PedigreePanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pedigree-drawer.component.html',
})
export class PedigreeDrawerComponent {
  readonly animalRef = input<PedigreeDrawerRef | null>(null);
  readonly openRecord = output<void>();
  readonly closed = output<void>();

  readonly visible = signal(true);

  readonly generations = DRAWER_GENERATIONS;
  readonly title = computed(() => {
    const ref = this.animalRef();
    if (!ref) {
      return 'Pedigree';
    }
    return ref.nomb_animal ? `Pedigree · ${ref.nomb_animal} (${ref.cod_animal})` : `Pedigree · ${ref.cod_animal}`;
  });

  onVisibleChange(visible: boolean): void {
    this.visible.set(visible);
    if (!visible) {
      this.closed.emit();
    }
  }

  openRecordAndClose(): void {
    this.openRecord.emit();
    this.onVisibleChange(false);
  }
}
