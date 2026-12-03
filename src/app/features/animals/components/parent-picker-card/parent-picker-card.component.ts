import { Component, computed, input, output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import {
  PARENT_ROLE_LABELS,
  ParentCard,
  ParentFieldNames,
  ParentRole,
  parentFieldNames
} from '../../utils/parent-roles';

const NAME_MAX_LENGTH = 100;
const TATTOO_MAX_LENGTH = 50;

@Component({
  selector: 'app-parent-picker-card',
  standalone: true,
  imports: [ReactiveFormsModule, ButtonModule, InputTextModule],
  templateUrl: './parent-picker-card.component.html'
})
export class ParentPickerCardComponent {
  readonly role = input.required<ParentRole>();
  readonly form = input.required<FormGroup>();
  readonly card = input<ParentCard | null>(null);
  readonly hasParent = input(false);
  readonly externalOpen = input(false);

  readonly selectParent = output<void>();
  readonly clearParent = output<void>();
  readonly toggleExternal = output<void>();

  readonly nameMaxLength = NAME_MAX_LENGTH;
  readonly tattooMaxLength = TATTOO_MAX_LENGTH;

  readonly labels = computed(() => PARENT_ROLE_LABELS[this.role()]);
  readonly fields = computed<ParentFieldNames>(() => parentFieldNames(this.role()));
}
