import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { finalize } from 'rxjs/operators';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';
import { FarmContextService } from '@core/services/farm-context.service';
import { PermissionsService } from '@core/services/permissions.service';
import { LaravelPaginationResponse } from '@core/models/DTOs/laravel-response';
import { AppError } from '@core/errors/app-errors';
import { environment } from '../../../../../environments/environment';

import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService, ConfirmationService } from 'primeng/api';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideAngularModule, Check, RefreshCw, Sparkles } from 'lucide-angular';

interface CriaPendiente {
  id: number;
  codigo_provisional?: string;
  sexo: string;
  peso_nacimiento?: number;
  estado_nacimiento?: string;
  parto_detalle?: any;
  parto?: any;
  animal?: any;
}

interface ApiResponse<T> {
  data: T;
  message?: string;
}

@Component({
  selector: 'app-tatuar-crias',
  standalone: true,
  imports: [
    CommonModule, FormsModule, TableModule, ButtonModule, DialogModule,
    InputTextModule, SelectModule, ToastModule, ConfirmDialogModule,
    TagModule, TooltipModule, TranslocoPipe, LucideAngularModule,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './tattoo.html',
})
export class TatuarCriasComponent implements OnInit {
  private http = inject(HttpClient);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private farmContext = inject(FarmContextService);
  private permissions = inject(PermissionsService);
  private destroyRef = inject(DestroyRef);

  readonly canCreate = computed(() => this.permissions.canCreate('Reproduccion/partos'));

  private apiUrl = `${environment.apiUrl}/api/v1`;

  readonly checkIcon = Check;
  readonly refreshIcon = RefreshCw;
  readonly sparklesIcon = Sparkles;

  crias = signal<CriaPendiente[]>([]);
  totalRecords = signal(0);
  perPage = 25;
  currentPage = 1;
  loading = signal(false);
  readonly saving = signal(false);
  selectedCrias = signal<CriaPendiente[]>([]);
  showTattooDialog = signal(false);
  tattooingCria = signal<CriaPendiente | null>(null);
  codAnimal = '';

  ngOnInit(): void {}

  get selectedFarm(): number | null {
    return this.farmContext.getSelectedFarm();
  }

  onTableLazyLoad(event: any): void {
    const rows = event?.rows || this.perPage;
    this.currentPage = event?.first ? Math.floor(event.first / rows) + 1 : 1;
    this.perPage = rows;
    this.loadCrias();
  }

  loadCrias(): void {
    const farmId = this.selectedFarm;
    if (!farmId) {
      this.crias.set([]);
      this.totalRecords.set(0);
      return;
    }
    this.loading.set(true);
    const params = new HttpParams()
      .set('cod_finca', farmId.toString())
      .set('page', this.currentPage.toString())
      .set('per_page', this.perPage.toString());

    this.http.get<ApiResponse<LaravelPaginationResponse<CriaPendiente> | CriaPendiente[]>>(`${this.apiUrl}/reproduccion/crias/pendientes-tatuar`, { params })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          const page = res.data;
          const rows = Array.isArray(page) ? page : (page?.data ?? []);
          const total = Array.isArray(page) ? page.length : (page?.total ?? rows.length);
          this.crias.set(rows);
          this.totalRecords.set(total);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  onSelectionChange(crias: any): void {
    this.selectedCrias.set(crias);
  }

  openTattooDialog(cria: CriaPendiente): void {
    this.tattooingCria.set(cria);
    this.codAnimal = '';
    this.showTattooDialog.set(true);
    this.fetchSugeridoCodAnimal();
  }

  fetchSugeridoCodAnimal(): void {
    const farmId = this.selectedFarm;
    const cria = this.tattooingCria();
    if (!farmId || !cria) return;
    this.http.get<ApiResponse<{cod_animal: string}>>(`${this.apiUrl}/reproduccion/crias/siguiente-cod-animal?cod_finca=${farmId}&cria_id=${cria.id}`)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => { if (this.tattooingCria()?.id === cria.id && res.data?.cod_animal) this.codAnimal = res.data.cod_animal; },
        error: () => {},
      });
  }

  tatuarCria(): void {
    const cria = this.tattooingCria();
    if (!cria || !this.codAnimal.trim()) {
      this.messageService.add({ severity: 'warn', summary: 'Advertencia', detail: 'Ingrese el código del animal' });
      return;
    }

    if (this.saving()) return;
    this.saving.set(true);
    this.http.post<ApiResponse<any>>(`${this.apiUrl}/reproduccion/crias/${cria.id}/tatuar`, {
      cod_animal: this.codAnimal.trim(),
    }).pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.messageService.add({ severity: 'success', summary: 'Éxito', detail: 'Cría tatuada exitosamente' });
        this.showTattooDialog.set(false);
        this.loadCrias();
      },
      error: (err) => {
        // errorInterceptor ya mostró el mensaje del API.
        if (err instanceof AppError) return;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err.error?.message || 'Error al tatuar' });
      },
    });
  }
}
