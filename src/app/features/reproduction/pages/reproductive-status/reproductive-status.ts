import { Component, DestroyRef, OnInit, inject, signal, computed } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged, finalize } from 'rxjs/operators';
import { FormsModule } from '@angular/forms';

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
import { BadgeModule } from 'primeng/badge';
import { LucideAngularModule, RefreshCw, History, Check, Filter, Search, ChevronRight, ArrowRight, Info } from 'lucide-angular';

import { AnimalStatusService } from '@core/services/animal-status.service';
import { AppError } from '@core/errors/app-errors';
import { FarmContextService } from '@core/services/farm-context.service';
import { PermissionsService } from '@core/services/permissions.service';
import { AuthService } from '@features/auth/services/auth.service';
import { bulkStatusMessage, statusesForAnimals } from '@core/utils/status-utils';

@Component({
  selector: 'app-estados-reproductivos',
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
    BadgeModule,
    LucideAngularModule
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './reproductive-status.html'
})
export class EstadosReproductivosComponent implements OnInit {
  private animalStatusService = inject(AnimalStatusService);
  private farmContext = inject(FarmContextService);
  private permissions = inject(PermissionsService);
  private authService = inject(AuthService);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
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
  readonly arrowRightIcon = ArrowRight;
  readonly infoIcon = Info;

  // Data
  animales = signal<any[]>([]);
  totalRecords = signal(0);
  perPage = 25;
  currentPage = 1;
  private tableInitialized = false;
  reproductiveStatuses = signal<any[]>([]);
  fincas = signal<any[]>([]);
  loading = signal(false);
  saving = signal(false);

  // Filters
  selectedFarm = signal<number | null>(null);
  selectedGender = signal<string | null>(null);
  selectedStatusFilter = signal<string | null>(null);
  searchTerm = signal('');

  // Selection
  selectedAnimals = signal<any[]>([]);

  // Dialog
  showChangeStatusDialog = signal(false);
  showHistoryDialog = signal(false);
  showTransicionesDialog = signal(false);
  selectedAnimalForChange = signal<any | null>(null);
  animalHistory = signal<any[]>([]);
  loadingHistorial = signal(false);

  // Form
  selectedNewStatus = signal<string | null>(null);
  observaciones = '';

  sexoOptions = [
    { label: 'Todos', value: null },
    { label: 'Machos', value: 'M' },
    { label: 'Hembras', value: 'H' }
  ];

  // Transiciones válidas del ciclo reproductivo
  // Hembras tienen ciclo completo, machos solo DESCANSO <-> EN_MONTA
  femaleTransitions: Record<string, string[]> = {
    'CELO': ['EN_MONTA'],
    'EN_MONTA': ['PREÑADA', 'VACIA'],
    'PREÑADA': ['LACTANDO', 'PARIDA', 'ABORTO'],
    'PARIDA': ['LACTANDO', 'DESCANSO'],
    'LACTANDO': ['SECA'],
    'SECA': ['DESCANSO'],
    'DESCANSO': ['CELO'],
    'VACIA': ['DESCANSO', 'CELO'],
    'ABORTO': ['DESCANSO']
  };

  maleTransitions: Record<string, string[]> = {
    'DESCANSO': ['EN_MONTA'],
    'EN_MONTA': ['DESCANSO']
  };

  // Computed: estados disponibles según el estado actual y sexo del animal
  availableTransitionStatuses = computed(() => {
    const animales = this.selectedAnimals();
    if (animales.length === 0) return this.reproductiveStatuses();

    // Si hay múltiples animales, los estados que aplican a su sexo (el backend validará)
    if (animales.length > 1) return statusesForAnimals(this.reproductiveStatuses(), animales);

    const animal = animales[0];
    const sexoAnimal = animal?.sexo_animal;
    const esMacho = sexoAnimal === 'M';

    // Filtrar por sexo del animal
    let filteredStatuses = this.reproductiveStatuses().filter(e => 
      !e.sexo || e.sexo === sexoAnimal
    );

    // Para un solo animal, filtrar según transiciones válidas
    const estadoActual = this.getReproductiveStatus(animal);
    const transiciones = esMacho ? this.maleTransitions : this.femaleTransitions;
    const allowedTransitions = transiciones[estadoActual] || [];
    
    if (allowedTransitions.length === 0) {
      return filteredStatuses;
    }

    return filteredStatuses.filter(e => 
      allowedTransitions.includes(e.nombre)
    );
  });

  ngOnInit(): void {
    this.search$
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.currentPage = 1;
        this.loadAnimals();
      });
    this.loadFarms();
    this.loadReproductiveStatuses();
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

  loadReproductiveStatuses(sexo?: string): void {
    this.animalStatusService.getStatusByType('ESTATUS_REPRODUCTIVO', sexo).subscribe({
      next: (response) => {
        this.reproductiveStatuses.set(response.data);
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al cargar estados reproductivos'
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
    if (this.selectedStatusFilter()) {
      filters.tipo_estado = 'ESTATUS_REPRODUCTIVO';
      filters.estado = this.selectedStatusFilter();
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

    // Filter by estado reproductivo
    if (this.selectedStatusFilter()) {
      result = result.filter(a => 
        this.getReproductiveStatus(a) === this.selectedStatusFilter()
      );
    }

    return result;
  }

  getReproductiveStatus(animal: any): string {
    if (animal.estados_actuales && animal.estados_actuales['ESTATUS_REPRODUCTIVO']) {
      return animal.estados_actuales['ESTATUS_REPRODUCTIVO'].estado?.nombre || '-';
    }
    return '-';
  }

  getStatusCount(estadoNombre: string): number {
    return this.animales().filter(a => this.getReproductiveStatus(a) === estadoNombre).length;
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
    this.selectedNewStatus.set(null);
    this.observaciones = '';
    this.showChangeStatusDialog.set(true);
  }

  changeStatus(): void {
    if (!this.selectedNewStatus()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Seleccione el nuevo estado'
      });
      return;
    }

    if (this.saving()) return;
    this.saving.set(true);
    const animalIds = [...new Set<number>(this.selectedAnimals().map(a => a.id))];

    if (animalIds.length === 1) {
      this.animalStatusService.changeStatus({
        animal_id: animalIds[0],
        tipo_estado: 'ESTATUS_REPRODUCTIVO',
        nuevo_estado: this.selectedNewStatus()!,
        observaciones: this.observaciones || undefined
      }).pipe(finalize(() => this.saving.set(false))).subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: 'Éxito',
            detail: 'Estado reproductivo cambiado exitosamente'
          });
          this.showChangeStatusDialog.set(false);
          this.loadAnimals();
        },
        error: (error) => {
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
        tipo_estado: 'ESTATUS_REPRODUCTIVO',
        nuevo_estado: this.selectedNewStatus()!,
        observaciones: this.observaciones || undefined
      }).pipe(finalize(() => this.saving.set(false))).subscribe({
        next: (response) => {
          this.messageService.add(bulkStatusMessage(response.data));
          this.showChangeStatusDialog.set(false);
          this.loadAnimals();
        },
        error: (error) => {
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

  // Cambio rápido de estado (un clic)
  quickChange(animal: any, nuevoEstado: string): void {
    this.confirmationService.confirm({
      message: `¿Cambiar estado de "${animal.nomb_animal || animal.cod_animal}" a ${nuevoEstado}?`,
      header: 'Confirmar Cambio',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Sí, cambiar',
      rejectLabel: 'Cancelar',
      accept: () => {
        if (this.saving()) return;
        this.saving.set(true);
        this.animalStatusService.changeStatus({
          animal_id: animal.id,
          tipo_estado: 'ESTATUS_REPRODUCTIVO',
          nuevo_estado: nuevoEstado,
          observaciones: `Cambio rápido: ${this.getReproductiveStatus(animal)} → ${nuevoEstado}`
        }).pipe(finalize(() => this.saving.set(false))).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Éxito',
              detail: `Estado cambiado a ${nuevoEstado}`
            });
            this.loadAnimals();
          },
          error: (error) => {
            // errorInterceptor ya mostró el mensaje del API.
            if (error instanceof AppError) return;
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: error.error?.message || 'Error al cambiar estado'
            });
          }
        });
      }
    });
  }

  getAvailableTransitions(animal: any): string[] {
    const estadoActual = this.getReproductiveStatus(animal);
    const esMacho = animal?.sexo_animal === 'M';
    const transiciones = esMacho ? this.maleTransitions : this.femaleTransitions;
    return transiciones[estadoActual] || [];
  }

  openHistoryDialog(animal: any): void {
    this.selectedAnimalForChange.set(animal);
    this.animalHistory.set([]);
    this.loadingHistorial.set(true);
    this.showHistoryDialog.set(true);

    this.animalStatusService.getAnimalHistory(animal.id, 'ESTATUS_REPRODUCTIVO').subscribe({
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

  openTransicionesDialog(): void {
    this.showTransicionesDialog.set(true);
  }

  getStatusSeverity(estado: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast' {
    const severities: Record<string, 'success' | 'info' | 'warn' | 'danger' | 'secondary'> = {
      'DESCANSO': 'success',
      'CELO': 'warn',
      'EN_MONTA': 'warn',
      'PREÑADA': 'info',
      'LACTANDO': 'info',
      'PARIDA': 'info',
      'SECA': 'secondary',
      'VACIA': 'secondary',
      'ABORTO': 'danger'
    };
    return severities[estado] || 'secondary';
  }

  setStatusFilter(estado: string | null): void {
    this.selectedStatusFilter.set(estado === this.selectedStatusFilter() ? null : estado);
    this.currentPage = 1;
    this.loadAnimals();
  }
}
