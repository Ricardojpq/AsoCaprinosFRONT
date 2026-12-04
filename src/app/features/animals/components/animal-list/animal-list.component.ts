import { Component, input, output, computed, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { LucideAngularModule, Eye, Pencil, Trash2, GitFork } from 'lucide-angular';
import { PermissionsService } from '@core/services/permissions.service';
import { AnimalDto } from '../../models/DTOs/animal';
import { LazyLoadEvent } from '../../models/interfaces/table-events.interface';
import { calcularEdad, parseDateLocal } from '@core/utils/date-utils';

type StatusSeverity = 'success' | 'danger' | 'info';

/** Fila ya formateada: se calcula una sola vez por cada lista recibida. */
interface AnimalRow {
  animal: AnimalDto;
  code: string;
  tattoo: string;
  registration: string;
  otherAssociation: boolean;
  name: string;
  sex: string;
  sexInitial: string;
  sexClass: string;
  birthDate: string;
  age: string;
  breed: string;
  breedDetail: string;
  statusLabel: string;
  statusSeverity: StatusSeverity;
}

@Component({
  selector: 'app-animal-list',
  standalone: true,
  imports: [
    CommonModule,
    TableModule,
    ButtonModule,
    TagModule,
    TooltipModule,
    LucideAngularModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './animal-list.component.html',
  styleUrl: './animal-list.component.css'
})
export class AnimalListComponent {
  readonly eyeIcon = Eye;
  readonly pencilIcon = Pencil;
  readonly trashIcon = Trash2;
  readonly pedigreeIcon = GitFork;

  private readonly permissions = inject(PermissionsService);
  readonly canViewPedigree = computed(() => this.permissions.canView('Animals/Pedigree'));
  readonly canEdit = computed(() => this.permissions.canEdit('Animals'));
  readonly canDelete = computed(() => this.permissions.canDelete('Animals'));

  // Inputs
  readonly animals = input.required<AnimalDto[]>();
  readonly loading = input<boolean>(false);
  readonly totalRecords = input<number>(0);
  readonly rows = input<number>(10);
  readonly sortField = input<string>('nomb_animal');
  readonly sortOrder = input<'asc' | 'desc'>('asc');

  // Outputs
  readonly onLazyLoad = output<LazyLoadEvent>();
  readonly onView = output<AnimalDto>();
  readonly onPedigree = output<AnimalDto>();
  readonly onEdit = output<AnimalDto>();
  readonly onDelete = output<AnimalDto>();

  readonly rowsData = computed<AnimalRow[]>(() =>
    this.animals().map(animal => ({
      animal,
      code: animal.cod_animal || '—',
      tattoo: animal.tatuaje || '',
      registration: animal.nro_registro_cla || animal.reg_intl || 'No posee',
      otherAssociation: !animal.nro_registro_cla && !!animal.reg_intl,
      name: animal.nomb_animal,
      sex: animal.sexo_animal === 'M' ? 'Macho' : 'Hembra',
      sexInitial: animal.sexo_animal === 'M' ? 'M' : 'H',
      sexClass: animal.sexo_animal === 'M'
        ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
        : 'bg-pink-500/15 text-pink-700 dark:text-pink-300',
      birthDate: this.formatDate(animal.fec_nacim),
      age: this.formatAge(animal.fec_nacim),
      breed: animal.raza?.descripcion || animal.raza?.nomb_raza || 'N/A',
      breedDetail: this.buildBreedDetail(animal),
      statusLabel: this.getStatusLabel(animal.estatus),
      statusSeverity: this.getSeverity(animal.estatus)
    }))
  );

  handleLazyLoad(event: any): void {
    this.onLazyLoad.emit(event);
  }

  viewAnimal(animal: AnimalDto): void {
    this.onView.emit(animal);
  }

  viewPedigree(animal: AnimalDto): void {
    this.onPedigree.emit(animal);
  }

  editAnimal(animal: AnimalDto): void {
    this.onEdit.emit(animal);
  }

  deleteAnimal(animal: AnimalDto): void {
    this.onDelete.emit(animal);
  }

  getSeverity(status?: string): StatusSeverity {
    switch (status) {
      case 'A':
        return 'success';
      case 'I':
        return 'danger';
      default:
        return 'info';
    }
  }

  getStatusLabel(status?: string): string {
    const labels: Record<string, string> = {
      'A': 'Activo',
      'R': 'Referencia',
      'I': 'Inactivo'
    };
    return status ? labels[status] || status : 'N/A';
  }

  getOriginLabel(origen: string): string {
    const labels: Record<string, string> = {
      'N': 'Nacido',
      'I': 'Importado',
      'C': 'Comprado'
    };
    return labels[origen] || origen;
  }

  getConceptionTypeLabel(tipo: string): string {
    const labels: Record<string, string> = {
      'M': 'Monta Natural',
      'I': 'Inseminación',
      'F': 'TE Fresco',
      'C': 'TE Congelado'
    };
    return labels[tipo] || tipo;
  }

  getBirthTypeLabel(tipo: string): string {
    const labels: Record<string, string> = {
      'S': 'Simple',
      'M': 'Múltiple',
      'T': 'Triple'
    };
    return labels[tipo] || tipo;
  }

  /** Las fechas del backend son 'YYYY-MM-DD': se parsean en local para no restar un día. */
  private formatDate(date?: string): string {
    if (!date) {
      return '—';
    }
    const parsed = parseDateLocal(date);
    const day = String(parsed.getDate()).padStart(2, '0');
    const month = String(parsed.getMonth() + 1).padStart(2, '0');
    return `${day}/${month}/${parsed.getFullYear()}`;
  }

  /** Edad para el listado: "12 años 2 meses", "7 meses" o "12 días". */
  private formatAge(birthDate?: string): string {
    if (!birthDate) {
      return '';
    }
    const { years, months, days } = calcularEdad(birthDate);
    if (years > 0) {
      const yearsText = `${years} ${years === 1 ? 'año' : 'años'}`;
      return months > 0 ? `${yearsText} ${months} ${months === 1 ? 'mes' : 'meses'}` : yearsText;
    }
    if (months > 0) {
      return `${months} ${months === 1 ? 'mes' : 'meses'}`;
    }
    return `${days} ${days === 1 ? 'día' : 'días'}`;
  }

  private buildBreedDetail(animal: AnimalDto): string {
    const parts: string[] = [];
    if (animal.nomb_sangre) {
      parts.push(animal.nomb_sangre);
    }
    if (animal.porcen_sangre !== null && animal.porcen_sangre !== undefined) {
      parts.push(`${animal.porcen_sangre}%`);
    }
    return parts.join(' · ');
  }
}
