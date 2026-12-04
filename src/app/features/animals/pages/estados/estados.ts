import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';

import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
import { CardModule } from 'primeng/card';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { MessageService, ConfirmationService } from 'primeng/api';
import { TooltipModule } from 'primeng/tooltip';
import { ToolbarModule } from 'primeng/toolbar';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TabsModule } from 'primeng/tabs';
import { BadgeModule } from 'primeng/badge';
import { LucideAngularModule, RefreshCw, History, Check, Filter, Search, ChevronRight } from 'lucide-angular';

import { AnimalStatusService } from '@core/services/animal-status.service';
import { AppError } from '@core/errors/app-errors';
import { FarmContextService } from '@core/services/farm-context.service';
import { PermissionsService } from '@core/services/permissions.service';
import { AuthService } from '@features/auth/services/auth.service';
import { bulkStatusMessage, statusesForAnimals } from '@core/utils/status-utils';

@Component({
  selector: 'app-estados',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    ButtonModule,
    DialogModule,
    SelectModule,
    ToastModule,
    TagModule,
    CardModule,
    ProgressSpinnerModule,
    TooltipModule,
    ToolbarModule,
    InputTextModule,
    TextareaModule,
    ConfirmDialogModule,
    TabsModule,
    BadgeModule,
    LucideAngularModule
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './estados.html'
})
export class EstadosComponent implements OnInit {
  private animalStatusService = inject(AnimalStatusService);
  private farmContext = inject(FarmContextService);
  private permissions = inject(PermissionsService);
  private authService = inject(AuthService);
  private messageService = inject(MessageService);
  private destroyRef = inject(DestroyRef);
  private search$ = new Subject<string>();

  readonly canCreate = computed(() => this.permissions.canCreate('Reproduccion/estados-reproductivos'));

  // Lucide icons
  readonly refreshIcon = RefreshCw;
  readonly historyIcon = History;
  readonly checkIcon = Check;
  readonly filterIcon = Filter;
  readonly searchIcon = Search;
  readonly chevronRightIcon = ChevronRight;

  // Data
  animales = signal<any[]>([]);
  totalRecords = signal(0);
  perPage = 25;
  currentPage = 1;
  private tableInitialized = false;
  statusType = signal<any[]>([]);
  availableStatus = signal<any[]>([]);
  fincas = signal<any[]>([]);
  loading = signal(false);

  // Filters
  selectedFarm = signal<number | null>(null);
  selectedGender = signal<string | null>(null);
  searchTerm = signal('');

  // Selection
  selectedAnimals = signal<any[]>([]);

  // Dialog
  savingEstado = signal(false);
  showChangeStatusDialog = signal(false);
  showHistoryDialog = signal(false);
  selectedAnimalForChange = signal<any | null>(null);
  animalHistory = signal<any[]>([]);
  loadingHistorial = signal(false);

  // Form
  selectedStatusType = signal<string | null>(null);
  selectedNewStatus = signal<string | null>(null);
  comments = '';

  // Active tab for tipo estado filter
  activeTipoEstadoTab = signal<string | null>(null);

  sexoOptions = [
    { label: 'Todos', value: null },
    { label: 'Machos', value: 'M' },
    { label: 'Hembras', value: 'H' }
  ];

  ngOnInit(): void {
    this.search$
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.currentPage = 1;
        this.loadAnimals();
      });
    this.loadFarms();
    this.loadTypeStatus();
  }

  private applyUserFarmsFallback(): boolean {
    const userFincas = this.authService.user()?.fincas ?? [];
    if (userFincas.length > 0) {
      this.fincas.set(userFincas);
      const active = this.farmContext.getSelectedFarm();
      const farm = userFincas.find((x: any) => x.cod_finca === active) ?? userFincas[0];
      this.selectedFarm.set(farm.cod_finca);
      this.currentPage = 1;
      this.loadAnimals();
      return true;
    }
    const active = this.farmContext.getSelectedFarm();
    if (active) {
      this.selectedFarm.set(active);
      this.currentPage = 1;
      this.loadAnimals();
      return true;
    }
    return false;
  }

  loadFarms(): void {
    if (this.permissions.canConsult?.('Farms') === false && this.applyUserFarmsFallback()) {
      return;
    }

    this.animalStatusService.getFarms().subscribe({
      next: (response) => {
        const data = response.data;
        if (Array.isArray(data)) {
          this.fincas.set(data);
        } else if (data && 'data' in data) {
          this.fincas.set((data as any).data);
        }
        if (this.fincas().length > 0) {
          const active = this.farmContext.getSelectedFarm();
          const farm = this.fincas().find(x => x.cod_finca === active) ?? this.fincas()[0];
          this.selectedFarm.set(farm.cod_finca);
          this.currentPage = 1;
          this.loadAnimals();
        }
      },
      error: () => {
        if (this.applyUserFarmsFallback()) {
          return;
        }
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al cargar fincas'
        });
      }
    });
  }

  loadTypeStatus(): void {
    this.animalStatusService.getStatusTypes().subscribe({
      next: (response) => {
        this.statusType.set(response.data);
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al cargar tipos de estado'
        });
      }
    });
  }

  onFilterChange(): void {
    this.currentPage = 1;
    this.loadAnimals();
  }

  onSearchChange(term: string): void {
    this.searchTerm.set(term);
    this.search$.next(term.trim());
  }

  onTableLazyLoad(event: any): void {
    const rows = event?.rows || this.perPage;
    this.currentPage = event?.first ? Math.floor(event.first / rows) + 1 : 1;
    this.perPage = rows;
    if (!this.tableInitialized) {
      this.tableInitialized = true;
      if (!this.selectedFarm()) return;
    }
    this.loadAnimals();
  }

  loadAnimals(): void {
    this.loading.set(true);
    const filters: any = {
      page: this.currentPage,
      per_page: this.perPage
    };
    if (this.selectedFarm()) {
      filters.cod_finca = this.selectedFarm();
    }
    if (this.selectedGender()) {
      filters.sexo = this.selectedGender();
    }
    if (this.searchTerm().trim()) {
      filters.search = this.searchTerm().trim();
    }
    if (this.activeTipoEstadoTab()) {
      filters.tipo_estado = this.activeTipoEstadoTab();
    }

    this.animalStatusService.getAnimalWithStatus(filters).subscribe({
      next: (response) => {
        const page = response.data;
        const rows = Array.isArray(page) ? page : (page?.data ?? []);
        const total = Array.isArray(page) ? page.length : (page?.total ?? rows.length);
        this.animales.set(rows);
        this.totalRecords.set(total);
        this.selectedAnimals.set([]);
        this.loading.set(false);
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al cargar animales'
        });
        this.loading.set(false);
      }
    });
  }

  get filteredAnimales(): any[] {
    let result = this.animales();
    
    // Filter by search term
    if (this.searchTerm()) {
      const term = this.searchTerm().toLowerCase();
      result = result.filter(a => 
        (a.nomb_animal?.toLowerCase().includes(term)) ||
        (a.cod_animal?.toLowerCase().includes(term))
      );
    }

    // Filter by tipo estado tab
    if (this.activeTipoEstadoTab()) {
      result = result.filter(a => {
        const estado = this.getCurrentStatus(a, this.activeTipoEstadoTab()!);
        return estado !== '-';
      });
    }

    return result;
  }

  onTypeStatusChange(): void {
    if (this.selectedStatusType()) {
      // Determinar el sexo para filtrar estados
      // Si hay un solo animal seleccionado, usar su sexo
      // Si hay múltiples, no filtrar (el backend validará cada uno)
      const sexo = this.selectedAnimals().length === 1 
        ? this.selectedAnimals()[0]?.sexo_animal 
        : undefined;

      this.animalStatusService.getStatusByType(this.selectedStatusType()!, sexo).subscribe({
        next: (response) => {
          this.availableStatus.set(statusesForAnimals(response.data, this.selectedAnimals()));
        }
      });
    } else {
      this.availableStatus.set([]);
    }
    this.selectedNewStatus.set(null);
  }

  openChangeStatusDialog(animal?: any): void {
    if (animal) {
      this.selectedAnimalForChange.set(animal);
      this.selectedAnimals.set([animal]);
    } else if (this.selectedAnimals().length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Seleccione al menos un animal'
      });
      return;
    }
    this.selectedStatusType.set(null);
    this.selectedNewStatus.set(null);
    this.availableStatus.set([]);
    this.comments = '';
    this.showChangeStatusDialog.set(true);
  }

  changeStatus(): void {
    if (!this.selectedStatusType() || !this.selectedNewStatus()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Seleccione tipo y nuevo estado'
      });
      return;
    }

    if (this.savingEstado()) return;
    this.savingEstado.set(true);
    const animalIds = [...new Set<number>(this.selectedAnimals().map(a => a.id))];

    if (animalIds.length === 1) {
      this.animalStatusService.changeStatus({
        animal_id: animalIds[0],
        tipo_estado: this.selectedStatusType()!,
        nuevo_estado: this.selectedNewStatus()!,
        observaciones: this.comments || undefined
      }).subscribe({
        next: () => {
          this.savingEstado.set(false);
          this.messageService.add({
            severity: 'success',
            summary: 'Éxito',
            detail: 'Estado cambiado exitosamente'
          });
          this.showChangeStatusDialog.set(false);
          this.loadAnimals();
        },
        error: (error) => {
          this.savingEstado.set(false);
          // errorInterceptor ya mostró el mensaje del API.
          if (error instanceof AppError) return;
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: error.error?.message || 'Error al cambiar estado'
          });
        }
      });
    } else {
      this.animalStatusService.bulkUpdateStatus({
        animal_ids: animalIds,
        tipo_estado: this.selectedStatusType()!,
        nuevo_estado: this.selectedNewStatus()!,
        observaciones: this.comments || undefined
      }).subscribe({
        next: (response) => {
          this.savingEstado.set(false);
          this.messageService.add(bulkStatusMessage(response.data));
          this.showChangeStatusDialog.set(false);
          this.loadAnimals();
        },
        error: (error) => {
          this.savingEstado.set(false);
          // errorInterceptor ya mostró el mensaje del API.
          if (error instanceof AppError) return;
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: error.error?.message || 'Error al cambiar estados'
          });
        }
      });
    }
  }

  openHistoryDialog(animal: any): void {
    this.selectedAnimalForChange.set(animal);
    this.animalHistory.set([]);
    this.loadingHistorial.set(true);
    this.showHistoryDialog.set(true);

    this.animalStatusService.getAnimalHistory(animal.id).subscribe({
      next: (response: any) => {
        this.animalHistory.set(response.data?.data || response.data || []);
        this.loadingHistorial.set(false);
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al cargar historial'
        });
        this.loadingHistorial.set(false);
      }
    });
  }

  getCurrentStatus(animal: any, tipoNombre: string): string {
    if (animal.estados_actuales && animal.estados_actuales[tipoNombre]) {
      return animal.estados_actuales[tipoNombre].estado?.nombre || '-';
    }
    return '-';
  }

  getStatusSeverity(estado: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast' {
    const severities: Record<string, 'success' | 'info' | 'warn' | 'danger' | 'secondary'> = {
      'ACTIVO': 'success',
      'DISPONIBLE': 'success',
      'DESCANSO': 'success',
      'CELO': 'warn',
      'EN_MONTA': 'warn',
      'PREÑADA': 'info',
      'LACTANDO': 'info',
      'PARIDA': 'info',
      'SECA': 'secondary',
      'VACIA': 'secondary',
      'INACTIVO': 'secondary',
      'VENDIDO': 'secondary',
      'MUERTO': 'danger',
      'FALLECIDO': 'danger',
      'ENFERMO': 'danger',
      'ABORTO': 'danger'
    };
    return severities[estado] || 'secondary';
  }

  humanizeTypeName(nombre: string): string {
    const nombres: Record<string, string> = {
      'ESTATUS_GENERAL': 'General',
      'ESTATUS_PRODUCTIVO': 'Productivo',
      'ESTATUS_REPRODUCTIVO': 'Reproductivo',
      'ETAPA_EVOLUTIVA': 'Etapa'
    };
    return nombres[nombre] || nombre.replace(/_/g, ' ').toLowerCase().replace(/^\w/, c => c.toUpperCase());
  }

  getStatusCount(tipoNombre: string): number {
    return this.animales().filter(a => this.getCurrentStatus(a, tipoNombre) !== '-').length;
  }

  setActiveTipoEstadoTab(tipo: string | null): void {
    this.activeTipoEstadoTab.set(tipo === this.activeTipoEstadoTab() ? null : tipo);
    this.currentPage = 1;
    this.loadAnimals();
  }
}
