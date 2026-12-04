import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { finalize } from 'rxjs/operators';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ReproductionService } from '@features/reproduction/services/reproduction.service';
import { FarmContextService } from '@core/services/farm-context.service';
import { PermissionsService } from '@core/services/permissions.service';
import { AppError } from '@core/errors/app-errors';
import { environment } from '../../../../../environments/environment';

import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TagModule } from 'primeng/tag';
import { ToolbarModule } from 'primeng/toolbar';
import { TooltipModule } from 'primeng/tooltip';
import { TextareaModule } from 'primeng/textarea';
import { MessageService, ConfirmationService } from 'primeng/api';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideAngularModule, Plus, Search, Pencil, Trash2, RotateCcw } from 'lucide-angular';

const CORRAL_TYPES = ['HEMBRAS', 'MACHOS', 'CRIAS', 'GENERAL', 'MIXTO_TEMPORADA'] as const;
type CorralType = (typeof CORRAL_TYPES)[number];

interface Corral {
  id: number;
  cod_finca: number;
  nombre: string;
  tipo?: CorralType;
  observaciones?: string | null;
  capacidad?: number;
  is_active?: boolean;
  finca?: any;
}

interface ApiResponse<T> {
  data: T;
  message?: string;
}

@Component({
  selector: 'app-corral-management',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    SelectModule,
    CheckboxModule,
    ToastModule,
    ConfirmDialogModule,
    TagModule,
    ToolbarModule,
    TooltipModule,
    TextareaModule,
    TranslocoPipe,
    LucideAngularModule,
  ],
  providers: [MessageService, ConfirmationService],
  template: `
    <p-toast></p-toast>
    <p-confirmDialog></p-confirmDialog>

    <div class="p-4">
      <div class="flex justify-between items-center mb-4">
        <div>
          <h2 class="text-2xl font-bold text-color m-0">Corrales</h2>
          <p class="text-muted-color mt-1">Gestión de corrales de la finca</p>
        </div>
        @if (canCreate()) {
          <p-button label="Nuevo Corral" icon="pi pi-plus" (onClick)="openCreateDialog()"></p-button>
        }
      </div>

      <div class="flex items-center gap-2 mb-4">
        <p-checkbox inputId="show-inactive" [binary]="true" [(ngModel)]="showInactive" (onChange)="loadCorrales()"></p-checkbox>
        <label for="show-inactive" class="text-sm text-muted-color">{{ 'corral.showInactive' | transloco }}</label>
      </div>

      <p-table
        [value]="corrales()"
        [loading]="loading()"
        [paginator]="true"
        [rows]="10"
        [rowsPerPageOptions]="[5, 10, 20]"
        styleClass="p-datatable-sm">
        <ng-template pTemplate="header">
          <tr>
            <th>ID</th>
            <th>Nombre</th>
            <th>{{ 'corral.type' | transloco }}</th>
            <th>{{ 'corral.observations' | transloco }}</th>
            <th>Capacidad</th>
            <th>Estado</th>
            <th>Acciones</th>
          </tr>
        </ng-template>
        <ng-template pTemplate="body" let-corral>
          <tr>
            <td>{{ corral.id }}</td>
            <td class="font-semibold">{{ corral.nombre }}</td>
            <td>{{ 'corral.types.' + (corral.tipo || 'GENERAL') | transloco }}</td>
            <td>{{ corral.observaciones || '-' }}</td>
            <td>{{ corral.capacidad || '-' }}</td>
            <td>
              <p-tag
                [value]="corral.is_active ? 'Activo' : 'Inactivo'"
                [severity]="corral.is_active ? 'success' : 'secondary'">
              </p-tag>
            </td>
            <td>
              <div class="flex gap-1">
                @if (corral.is_active === false && canEdit()) {
                  <p-button
                    [rounded]="true"
                    [text]="true"
                    severity="success"
                    [pTooltip]="'corral.reactivate' | transloco"
                    [loading]="saving()"
                    (onClick)="reactivate(corral)">
                    <lucide-icon [img]="reactivateIcon" size="16"></lucide-icon>
                  </p-button>
                }
                @if (canEdit()) {
                  <p-button [rounded]="true" [text]="true" pTooltip="Editar" (onClick)="openEditDialog(corral)">
                    <lucide-icon [img]="pencilIcon" size="16"></lucide-icon>
                  </p-button>
                }
                @if (canDelete()) {
                  <p-button [rounded]="true" [text]="true" severity="danger" pTooltip="Eliminar" (onClick)="confirmDelete(corral)">
                    <lucide-icon [img]="trashIcon" size="16"></lucide-icon>
                  </p-button>
                }
              </div>
            </td>
          </tr>
        </ng-template>
        <ng-template pTemplate="emptymessage">
          <tr><td colspan="7" class="text-center text-muted-color">No hay corrales registrados</td></tr>
        </ng-template>
      </p-table>
    </div>

    <!-- Create/Edit Dialog -->
    <p-dialog
      [(visible)]="showDialog"
      [modal]="true"
      [style]="{width: '500px'}"
      [header]="editingCorral() ? 'Editar Corral' : 'Nuevo Corral'"
      [closable]="true">
      <ng-template pTemplate="content">
        <div class="flex flex-col gap-4">
          <div>
            <label class="block text-sm font-medium text-muted-color mb-1">Nombre *</label>
            <input type="text" pInputText [(ngModel)]="form.nombre" placeholder="Nombre del corral" class="w-full">
          </div>
          <div>
            <label for="corral-type" class="block text-sm font-medium text-muted-color mb-1">{{ 'corral.type' | transloco }} *</label>
            <p-select inputId="corral-type" [options]="corralTypes" [(ngModel)]="form.tipo" appendTo="body" class="w-full">
              <ng-template pTemplate="selectedItem" let-tipo>{{ 'corral.types.' + tipo | transloco }}</ng-template>
              <ng-template pTemplate="item" let-tipo>{{ 'corral.types.' + tipo | transloco }}</ng-template>
            </p-select>
          </div>
          <div>
            <label class="block text-sm font-medium text-muted-color mb-1">{{ 'corral.observations' | transloco }}</label>
            <textarea pTextarea [(ngModel)]="form.observaciones" rows="2" [placeholder]="'corral.observationsPlaceholder' | transloco" class="w-full"></textarea>
          </div>
          <div>
            <label class="block text-sm font-medium text-muted-color mb-1">Capacidad</label>
            <input type="number" pInputText [(ngModel)]="form.capacidad" placeholder="Número de animales" class="w-full">
          </div>
        </div>
      </ng-template>
      <ng-template pTemplate="footer">
        <p-button label="Cancelar" [text]="true" (onClick)="showDialog.set(false)"></p-button>
        <p-button label="Guardar" [loading]="saving()" (onClick)="save()" [disabled]="!form.nombre.trim()"></p-button>
      </ng-template>
    </p-dialog>
  `,
})
export class CorralManagement implements OnInit {
  private http = inject(HttpClient);
  private reproductionService = inject(ReproductionService);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private farmContext = inject(FarmContextService);
  private permissions = inject(PermissionsService);
  private destroyRef = inject(DestroyRef);

  readonly canCreate = computed(() => this.permissions.canCreate('Corrales'));
  readonly canEdit = computed(() => this.permissions.canEdit('Corrales'));
  readonly canDelete = computed(() => this.permissions.canDelete('Corrales'));

  private apiUrl = `${environment.apiUrl}/api/v1`;

  readonly plusIcon = Plus;
  readonly searchIcon = Search;
  readonly pencilIcon = Pencil;
  readonly trashIcon = Trash2;
  readonly reactivateIcon = RotateCcw;

  corrales = signal<Corral[]>([]);
  loading = signal(false);
  readonly saving = signal(false);
  showDialog = signal(false);
  showInactive = signal(false);
  editingCorral = signal<Corral | null>(null);

  readonly corralTypes = [...CORRAL_TYPES];

  form = { nombre: '', tipo: 'GENERAL' as CorralType, observaciones: '', capacidad: undefined as number | undefined };

  ngOnInit(): void {
    this.loadCorrales();
  }

  get selectedFarm(): number | null {
    return this.farmContext.getSelectedFarm();
  }

  loadCorrales(): void {
    const farmId = this.selectedFarm;
    if (!farmId) {
      this.corrales.set([]);
      return;
    }
    this.loading.set(true);
    const request: Observable<ApiResponse<Corral[]>> = this.showInactive()
      ? this.reproductionService.getAllCorrales(farmId)
      : this.reproductionService.getCorrales(farmId);
    request
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.corrales.set(res.data || []);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  openCreateDialog(): void {
    this.editingCorral.set(null);
    this.form = { nombre: '', tipo: 'GENERAL', observaciones: '', capacidad: undefined };
    this.showDialog.set(true);
  }

  openEditDialog(corral: Corral): void {
    this.editingCorral.set(corral);
    this.form = {
      nombre: corral.nombre,
      tipo: corral.tipo || 'GENERAL',
      observaciones: corral.observaciones || '',
      capacidad: corral.capacidad,
    };
    this.showDialog.set(true);
  }

  save(): void {
    const farmId = this.selectedFarm;
    if (!farmId || !this.form.nombre.trim()) return;

    if (this.saving()) return;
    this.saving.set(true);

    const body = {
      cod_finca: farmId,
      nombre: this.form.nombre.trim(),
      tipo: this.form.tipo,
      observaciones: this.form.observaciones.trim() || null,
      capacidad: this.form.capacidad ?? null,
    };

    const editing = this.editingCorral();
    const request = editing
      ? this.http.put<ApiResponse<Corral>>(`${this.apiUrl}/corrales/${editing.id}`, body)
      : this.http.post<ApiResponse<Corral>>(`${this.apiUrl}/corrales`, body);

    request.pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.messageService.add({ severity: 'success', summary: 'Éxito', detail: editing ? 'Corral actualizado' : 'Corral creado' });
        this.showDialog.set(false);
        this.loadCorrales();
      },
      error: (err) => {
        // errorInterceptor ya mostró el mensaje del API.
        if (err instanceof AppError) return;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err.error?.message || 'Error al guardar' });
      },
    });
  }

  reactivate(corral: Corral): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.http.put<ApiResponse<Corral>>(`${this.apiUrl}/corrales/${corral.id}`, { is_active: true })
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.messageService.add({ severity: 'success', summary: 'Éxito', detail: 'Corral reactivado' });
          this.loadCorrales();
        },
        error: (err) => {
          // errorInterceptor ya mostró el mensaje del API.
          if (err instanceof AppError) return;
          this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Error al reactivar' });
        },
      });
  }

  confirmDelete(corral: Corral): void {
    this.confirmationService.confirm({
      message: `¿Eliminar el corral "${corral.nombre}"?`,
      header: 'Confirmar Eliminación',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.http.delete(`${this.apiUrl}/corrales/${corral.id}`)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              this.messageService.add({ severity: 'success', summary: 'Éxito', detail: 'Corral eliminado' });
              this.loadCorrales();
            },
            error: (err) => {
              // errorInterceptor ya mostró el mensaje del API.
              if (err instanceof AppError) return;
              this.messageService.add({ severity: 'error', summary: 'Error', detail: err.error?.message || 'Error al eliminar' });
            },
          });
      },
    });
  }
}
