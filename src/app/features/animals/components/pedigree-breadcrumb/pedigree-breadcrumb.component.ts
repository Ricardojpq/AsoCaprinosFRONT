import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { PedigreeCrumb } from '../pedigree-panel/pedigree-trail';

@Component({
  selector: 'app-pedigree-breadcrumb',
  imports: [ButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pedigree-breadcrumb.component.html',
})
export class PedigreeBreadcrumbComponent {
  readonly trail = input.required<PedigreeCrumb[]>();

  readonly crumbSelect = output<number>();
}
