import { DestroyRef, signal, WritableSignal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroup } from '@angular/forms';
import { AnimalDto } from '../../models/DTOs/animal';
import { FichaProgenitorDto } from '../../models/DTOs/animal-ficha';
import { AnimalsService } from '../../services/animals-service';
import { PARENT_ROLES, ParentCard, ParentRole, allParentFields, parentFieldNames } from '../../utils/parent-roles';
import { ParentReference } from '../genealogy-preview/preview-tree';

interface StoredParent {
  farmCode: number | null | undefined;
  code: string | number | null | undefined;
  name: string | null | undefined;
  tattoo: string | null | undefined;
  registry: string | null | undefined;
}

export class ParentLinks {
  private readonly cards: Record<ParentRole, WritableSignal<ParentCard | null>> = {
    padre: signal<ParentCard | null>(null),
    madre: signal<ParentCard | null>(null)
  };
  private readonly externalOpenState: Record<ParentRole, WritableSignal<boolean>> = {
    padre: signal(false),
    madre: signal(false)
  };
  private readonly externalTextVersion = signal(0);

  constructor(
    private readonly form: FormGroup,
    private readonly animalsService: AnimalsService,
    private readonly destroyRef: DestroyRef,
    private readonly onCleared: (role: ParentRole) => void
  ) {
    this.watchExternalTyping();
  }

  card(role: ParentRole): ParentCard | null {
    return this.cards[role]();
  }

  isExternalOpen(role: ParentRole): boolean {
    return this.externalOpenState[role]();
  }

  toggleExternal(role: ParentRole): void {
    this.externalOpenState[role].update(open => !open);
  }

  hasParent(role: ParentRole): boolean {
    const { name, tattoo, registry } = parentFieldNames(role);
    return !!this.card(role) || [name, tattoo, registry].some(field => this.hasText(field));
  }

  reference(role: ParentRole): ParentReference | null {
    const card = this.card(role);
    this.externalTextVersion();
    const fields = parentFieldNames(role);
    if (card) {
      const codFinca = Number(this.form.get(fields.farmCode)?.value);
      const codAnimal = String(this.form.get(fields.code)?.value ?? '');
      return codFinca && codAnimal ? { kind: 'linked', codFinca, codAnimal, card } : null;
    }
    const [name, tattoo, registry] = [fields.name, fields.tattoo, fields.registry].map(field => this.text(field));
    return name || tattoo || registry ? { kind: 'external', name, tattoo, registry } : null;
  }

  isTouched(role: ParentRole): boolean {
    return allParentFields(role).some(field => !!this.form.get(field)?.dirty);
  }

  assign(role: ParentRole, animal: AnimalDto): void {
    this.patchRole(role, { farmCode: animal.cod_finca, code: animal.cod_animal });
    this.cards[role].set({
      name: animal.nomb_animal,
      code: animal.cod_animal,
      tattoo: animal.tatuaje || null,
      farm: animal.finca?.nomb_finca || `Finca ${animal.cod_finca}`
    });
    this.externalOpenState[role].set(false);
  }

  clear(role: ParentRole): void {
    this.patchRole(role, { farmCode: null, code: '' });
    this.cards[role].set(null);
    this.externalOpenState[role].set(false);
    this.onCleared(role);
  }

  load(animal: AnimalDto): void {
    const stored = this.storedParents(animal);
    for (const role of PARENT_ROLES) {
      this.loadRole(role, stored[role]);
    }
    this.externalTextVersion.update(version => version + 1);
    if (PARENT_ROLES.some(role => this.card(role))) {
      this.refreshFromFicha(animal);
    }
  }

  private loadRole(role: ParentRole, stored: StoredParent): void {
    const linked = !!(stored.farmCode && stored.code);
    const fields = parentFieldNames(role);
    this.form.patchValue({
      [fields.name]: linked ? '' : stored.name ?? '',
      [fields.tattoo]: linked ? '' : stored.tattoo ?? '',
      [fields.registry]: linked ? '' : stored.registry ?? ''
    }, { emitEvent: false });

    const hasText = !linked && !!(stored.name || stored.tattoo || stored.registry);
    this.externalOpenState[role].set(hasText);
    this.cards[role].set(linked ? this.fallbackCard(stored) : null);
  }

  private fallbackCard(stored: StoredParent): ParentCard {
    return { name: String(stored.code), code: String(stored.code), tattoo: null, farm: `Finca ${stored.farmCode}` };
  }

  private storedParents(animal: AnimalDto): Record<ParentRole, StoredParent> {
    return {
      padre: {
        farmCode: animal.cod_finca_padre, code: animal.cod_padre, name: animal.nombre_padre,
        tattoo: animal.tatuaje_padre, registry: animal.nro_reg_padre
      },
      madre: {
        farmCode: animal.cod_finca_madre, code: animal.cod_madre, name: animal.nombre_madre,
        tattoo: animal.tatuaje_madre, registry: animal.nro_reg_madre
      }
    };
  }

  private refreshFromFicha(animal: AnimalDto): void {
    this.animalsService
      .getAnimalFicha$(animal.cod_finca, animal.cod_animal)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ficha => {
          this.applyFicha('padre', ficha.padre);
          this.applyFicha('madre', ficha.madre);
        },
        error: () => undefined
      });
  }

  private applyFicha(role: ParentRole, parent: FichaProgenitorDto | null): void {
    if (!parent?.registrado || !this.card(role)) return;
    this.cards[role].set({
      name: parent.nomb_animal || parent.cod_animal || '',
      code: parent.cod_animal || '',
      tattoo: parent.tatuaje || null,
      farm: `Finca ${parent.cod_finca}`
    });
  }

  private patchRole(role: ParentRole, link: { farmCode: number | null; code: string }): void {
    const fields = parentFieldNames(role);
    this.form.patchValue({
      [fields.farmCode]: link.farmCode,
      [fields.code]: link.code,
      [fields.name]: '',
      [fields.tattoo]: '',
      [fields.registry]: ''
    }, { emitEvent: false });
    this.markDirty(role);
  }

  private markDirty(role: ParentRole): void {
    allParentFields(role).forEach(field => this.form.get(field)?.markAsDirty());
  }

  private hasText(field: string): boolean {
    return !!this.text(field);
  }

  private text(field: string): string {
    return String(this.form.get(field)?.value ?? '').trim();
  }

  private watchExternalTyping(): void {
    for (const role of PARENT_ROLES) {
      const { name, tattoo, registry } = parentFieldNames(role);
      for (const field of [name, tattoo, registry]) {
        this.form.get(field)?.valueChanges
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe(() => {
            this.unlinkWhenTyping(role, field);
            this.externalTextVersion.update(version => version + 1);
          });
      }
    }
  }

  private unlinkWhenTyping(role: ParentRole, field: string): void {
    if (!this.card(role) || !this.hasText(field)) return;
    const { farmCode, code } = parentFieldNames(role);
    this.form.patchValue({ [farmCode]: null, [code]: '' }, { emitEvent: false });
    this.markDirty(role);
    this.cards[role].set(null);
    this.onCleared(role);
  }
}
