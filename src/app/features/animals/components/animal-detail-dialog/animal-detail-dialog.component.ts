import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { Subscription } from 'rxjs';
import { NgTemplateOutlet } from '@angular/common';
import { TabsModule } from 'primeng/tabs';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { SkeletonModule } from 'primeng/skeleton';
import { LucideAngularModule, Pencil, RotateCw } from 'lucide-angular';
import { BaseComponent } from '@core/components/base.component';
import { PermissionsService } from '@core/services/permissions.service';
import { formatEdad, parseDateLocal } from '@core/utils/date-utils';
import { AnimalsService } from '../../services/animals-service';
import { AnimalDto } from '../../models/DTOs/animal';
import { PedigreePanelComponent } from '../pedigree-panel/pedigree-panel.component';
import { AnimalFichaDto, FichaProgenitorDto } from '../../models/DTOs/animal-ficha';

/** Lo mínimo para ubicar un animal: sirve igual desde una tabla que desde una búsqueda por tatuaje. */
export interface AnimalDetailRef {
  cod_finca: number | string;
  cod_animal: string;
}

interface DetailItem {
  label: string;
  value: string;
}

interface ParentView {
  role: string;
  title: string;
  subtitle: string;
  registered: boolean;
  missing: boolean;
}

type TagSeverity = 'success' | 'danger' | 'info';

const STATE_TYPE_LABELS: Record<string, string> = {
  ETAPA_EVOLUTIVA: 'Etapa',
  ESTATUS_REPRODUCTIVO: 'Reproductivo',
  ESTATUS_PRODUCTIVO: 'Productivo',
  ESTATUS_GENERAL: 'General',
};

const EMPTY = '—';

@Component({
  selector: 'app-animal-detail-dialog',
  imports: [
    DialogModule,
    ButtonModule,
    TagModule,
    SkeletonModule,
    LucideAngularModule,
    TabsModule,
    NgTemplateOutlet,
    PedigreePanelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './animal-detail-dialog.component.html',
})
export class AnimalDetailDialogComponent extends BaseComponent {
  private readonly animalsService = inject(AnimalsService);
  private readonly permissions = inject(PermissionsService);

  readonly visible = model(false);
  readonly animalRef = input<AnimalDetailRef | null>(null);
  /** Muestra el botón "Editar" en el pie; quien lo use decide qué hacer con el animal. */
  readonly allowEdit = input(false);
  readonly edit = output<AnimalDto>();

  readonly pencilIcon = Pencil;
  readonly retryIcon = RotateCw;

  readonly canViewPedigree = computed(() => this.permissions.canView('Animals/Pedigree'));
  readonly activeTab = signal<string>('ficha');

  readonly ficha = signal<AnimalFichaDto | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  private readonly sexOptions = this.animalsService.getSexOptions();
  private readonly originOptions = this.animalsService.getOriginOptions();
  private readonly statusOptions = this.animalsService.getStatusOptions();
  private readonly conceptionOptions = this.animalsService.getConceptionTypeOptions();
  private readonly birthTypeOptions = this.animalsService.getBirthTypeOptions();

  readonly view = computed(() => {
    const ficha = this.ficha();
    if (!ficha) {
      return null;
    }
    const a = ficha.animal;
    const isFemale = a.sexo_animal === 'H';

    return {
      name: a.nomb_animal || 'Sin nombre',
      subtitle: [a.cod_animal, a.tatuaje ? `Tat. ${a.tatuaje}` : null, a.nro_registro_cla ? `Reg. ${a.nro_registro_cla}` : a.reg_intl ? `Reg. otra asoc. ${a.reg_intl}` : null]
        .filter(Boolean)
        .join(' · '),
      sexLabel: this.label(this.sexOptions, a.sexo_animal),
      sexClass: isFemale
        ? 'bg-pink-500/15 text-pink-700 dark:text-pink-300'
        : 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
      statusLabel: this.label(this.statusOptions, a.estatus),
      statusSeverity: this.statusSeverity(a.estatus),
      states: ficha.estados
        .filter(e => !!e.estado)
        .map(e => ({
          type: STATE_TYPE_LABELS[e.tipo ?? ''] ?? e.tipo ?? '',
          name: this.humanize(e.estado!),
          color: e.color,
          since: e.fecha_inicio ? `Desde ${this.formatDate(e.fecha_inicio)}` : '',
        })),
      identification: this.compact([
        { label: 'Código', value: a.cod_animal },
        { label: 'Tatuaje', value: a.tatuaje },
        { label: 'Nº registro', value: a.nro_registro_cla },
        { label: 'Nº registro otra asociación', value: a.reg_intl },
        { label: 'ID electrónico', value: a.id_electronico },
        { label: 'Aretes', value: a.aretes },
        { label: 'Tatuaje oreja izq.', value: a.tatuaje_oreja_izq },
        { label: 'Tatuaje oreja der.', value: a.tatuaje_oreja_der },
        { label: 'Tatuaje cola', value: a.tatuaje_cola },
      ], 3),
      traits: this.compact([
        { label: 'Raza', value: ficha.raza },
        { label: 'Tipo racial', value: this.breedType(a) },
        { label: 'Color', value: ficha.color },
        { label: 'Tipo de pelo', value: ficha.tipo_pelo },
        { label: 'Condición corporal', value: ficha.condicion_corporal },
        { label: 'Reproductor', value: a.reproductor === 'S' ? 'Sí' : a.reproductor === 'N' ? 'No' : null },
        { label: 'Orejas', value: a.info_orejas },
        { label: 'Cuernos', value: a.info_cuernos },
      ], 4),
      birth: this.compact([
        { label: 'Fecha de nacimiento', value: this.formatDate(a.fec_nacim) },
        { label: 'Edad', value: a.fec_nacim ? formatEdad(a.fec_nacim) : null },
        { label: 'Origen', value: this.label(this.originOptions, a.origen) },
        { label: 'Criador', value: ficha.criador?.nomb_finca },
        { label: 'Concepción', value: this.label(this.conceptionOptions, a.tipo_concepcion) },
        { label: 'Tipo de parto', value: this.label(this.birthTypeOptions, a.tipo_parto) },
        { label: 'Peso al nacer', value: this.weight(a.peso_al_nacer) },
        { label: 'Destete', value: this.dated(this.weight(a.peso_destete), a.fec_destete) },
        { label: 'Peso actual', value: this.dated(this.weight(a.peso_actual), a.fec_ult_peso) },
      ], 3),
      parents: [this.parentView('Padre', ficha.padre), this.parentView('Madre', ficha.madre)],
      location: this.compact([
        { label: 'Finca (propietario)', value: (ficha.finca_actual ?? ficha.finca)?.nomb_finca },
        { label: 'Corral', value: ficha.corral?.nombre },
        { label: 'Fecha de ingreso', value: this.formatDate(a.fec_ingreso) },
        { label: 'Finca de registro', value: ficha.finca_actual ? ficha.finca?.nomb_finca : null },
        { label: 'Fecha de egreso', value: a.fec_egreso ? this.formatDate(a.fec_egreso) : null },
      ], 3),
      births: ficha.partos
        ? [
            { label: 'Partos', value: String(ficha.partos.total) },
            { label: 'Crías vivas', value: String(ficha.partos.crias_vivas) },
            { label: 'Último parto', value: this.formatDate(ficha.partos.ultimo_parto) },
          ]
        : null,
      notes: [a.caracteristicas, a.observac].filter((n): n is string => !!n?.trim()),
    };
  });

  private loadedKey: string | null = null;
  private request: Subscription | null = null;

  constructor() {
    super();
    effect(() => {
      const ref = this.animalRef();
      const open = this.visible();
      untracked(() => {
        if (!open || !ref) {
          return;
        }
        const key = `${ref.cod_finca}/${ref.cod_animal}`;
        if (key !== this.loadedKey) {
          this.load(ref);
        }
      });
    });
  }

  retry(): void {
    const ref = this.animalRef();
    if (ref) {
      this.load(ref);
    }
  }

  onTabChange(value: string | number | undefined): void {
    this.activeTab.set(String(value ?? 'ficha'));
  }

  closeDialog(): void {
    this.visible.set(false);
  }

  onEdit(): void {
    const ficha = this.ficha();
    if (ficha) {
      this.visible.set(false);
      this.edit.emit(ficha.animal);
    }
  }

  private load(ref: AnimalDetailRef): void {
    this.request?.unsubscribe();
    this.loadedKey = `${ref.cod_finca}/${ref.cod_animal}`;
    this.activeTab.set('ficha');
    this.ficha.set(null);
    this.error.set(null);
    this.loading.set(true);

    this.request = this.animalsService
      .getAnimalFicha$(ref.cod_finca, ref.cod_animal)
      .pipe(this.untilDestroyed())
      .subscribe({
        next: ficha => {
          this.ficha.set(ficha);
          this.loading.set(false);
        },
        error: err => {
          this.loadedKey = null;
          this.error.set(err?.message || 'No se pudo cargar la ficha del animal');
          this.loading.set(false);
        },
      });
  }

  /** Los campos de identificación y rasgos que vengan vacíos se ocultan, salvo los primeros `keep`. */
  private compact(items: { label: string; value: string | null | undefined }[], keep: number): DetailItem[] {
    return items
      .filter((item, index) => index < keep || (item.value !== null && item.value !== undefined && item.value !== ''))
      .map(item => ({ label: item.label, value: item.value || EMPTY }));
  }

  private label(options: { label: string; value: string }[], value?: string | null): string | null {
    if (!value) {
      return null;
    }
    return options.find(o => o.value === value)?.label ?? value;
  }

  private statusSeverity(status?: string): TagSeverity {
    return status === 'A' ? 'success' : status === 'I' ? 'danger' : 'info';
  }

  private breedType(animal: AnimalDto): string | null {
    const parts = [animal.nomb_sangre, animal.porcen_sangre != null ? `${animal.porcen_sangre}%` : null].filter(Boolean);
    return parts.length ? parts.join(' · ') : null;
  }

  private parentView(role: string, parent: FichaProgenitorDto | null): ParentView {
    if (!parent) {
      return { role, title: 'Sin datos', subtitle: '', registered: false, missing: true };
    }
    const title = parent.nomb_animal || 'Sin nombre';
    const subtitle = [
      parent.cod_animal,
      parent.tatuaje ? `Tat. ${parent.tatuaje}` : null,
      parent.nro_registro ? `Reg. ${parent.nro_registro}` : null,
    ]
      .filter(Boolean)
      .join(' · ');
    return { role, title, subtitle, registered: parent.registrado, missing: false };
  }

  private weight(value?: number | string | null): string | null {
    return value !== null && value !== undefined && value !== '' ? `${Number(value)} kg` : null;
  }

  private dated(value: string | null, date?: string | null): string | null {
    if (!value) {
      return null;
    }
    return date ? `${value} · ${this.formatDate(date)}` : value;
  }

  private humanize(value: string): string {
    const text = value.replace(/_/g, ' ').toLowerCase();
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  /** Las fechas del backend son 'YYYY-MM-DD': se parsean en local para no restar un día. */
  private formatDate(date?: string | null): string {
    if (!date) {
      return EMPTY;
    }
    const parsed = parseDateLocal(date);
    const day = String(parsed.getDate()).padStart(2, '0');
    const month = String(parsed.getMonth() + 1).padStart(2, '0');
    return `${day}/${month}/${parsed.getFullYear()}`;
  }
}
