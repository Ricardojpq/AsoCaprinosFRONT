import { Component, computed, effect, inject, input, OnInit, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize, interval } from 'rxjs';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import {
  LucideAngularModule,
  Eye,
  FileDown,
  FileWarning,
  RefreshCw,
  Sheet,
  Inbox,
  Clock,
  Zap,
} from 'lucide-angular';
import { BaseComponent } from '@core/components/base.component';
import { AppError } from '@core/errors/app-errors';
import { NotificationService } from '@core/services/notification.service';
import { PermissionsService } from '@core/services/permissions.service';
import { formatDateLocal } from '@core/utils/date-utils';
import { BulkUploadService } from '../../services/bulk-upload.service';
import {
  BulkUploadConfigDto,
  BulkUploadDto,
  BulkUploadHistoryQuery,
  BulkUploadStatus,
  BulkUploadUserDto,
} from '../../models/bulk-upload.dto';
import { ACTIVE_BULK_UPLOAD_STATUSES, BULK_UPLOAD_STATUS_VIEW, TagSeverity } from '../../models/bulk-upload-status';
import { UploadDetailDialog } from '../upload-detail-dialog/upload-detail-dialog';

const AUTO_REFRESH_MS = 60_000;
const DEFAULT_PAGE_SIZE = 25;

@Component({
  selector: 'app-upload-history',
  imports: [
    DatePipe,
    FormsModule,
    TableModule,
    ButtonModule,
    SelectModule,
    DatePickerModule,
    InputTextModule,
    TagModule,
    TooltipModule,
    LucideAngularModule,
    UploadDetailDialog,
  ],
  templateUrl: './upload-history.html',
})
export class UploadHistory extends BaseComponent implements OnInit {
  private readonly bulkUploadService = inject(BulkUploadService);
  private readonly permissions = inject(PermissionsService);
  private readonly notifications = inject(NotificationService);

  readonly config = input<BulkUploadConfigDto | null>(null);
  readonly refreshKey = input(0);
  readonly active = input(false);

  readonly eyeIcon = Eye;
  readonly fileDownIcon = FileDown;
  readonly fileWarningIcon = FileWarning;
  readonly refreshIcon = RefreshCw;
  readonly sheetIcon = Sheet;
  readonly inboxIcon = Inbox;
  readonly clockIcon = Clock;
  readonly zapIcon = Zap;

  readonly rowsPerPageOptions = [10, 25, 50, 100];

  readonly uploads = signal<BulkUploadDto[]>([]);
  readonly totalRecords = signal(0);
  readonly loading = signal(false);
  readonly exporting = signal(false);
  readonly processingNow = signal(false);
  readonly users = signal<BulkUploadUserDto[]>([]);
  readonly downloadingKey = signal<string | null>(null);
  readonly first = signal(0);
  readonly rows = signal(DEFAULT_PAGE_SIZE);
  readonly lastUpdated = signal<Date | null>(null);
  readonly selectedUpload = signal<BulkUploadDto | null>(null);
  readonly detailVisible = signal(false);

  dateFrom: Date | null = null;
  dateTo: Date | null = null;
  userId: number | null = null;
  status: BulkUploadStatus | null = null;
  operationType: string | null = null;
  search = '';

  private sortField = 'fecha_carga';
  private sortOrder: 'asc' | 'desc' = 'desc';
  private loadedRefreshKey: number | null = null;

  readonly statusOptions = computed(() =>
    (this.config()?.estados ?? []).map((estado) => ({ label: BULK_UPLOAD_STATUS_VIEW[estado].label, value: estado }))
  );
  readonly operationOptions = computed(() =>
    (this.config()?.tipos_operacion ?? []).map((tipo) => ({ label: tipo.etiqueta, value: tipo.codigo }))
  );
  readonly hasActiveUploads = computed(() =>
    this.uploads().some((upload) => ACTIVE_BULK_UPLOAD_STATUSES.includes(upload.estado))
  );

  constructor() {
    super();
    effect(() => {
      const key = this.refreshKey();
      const active = this.active();
      untracked(() => {
        if (active && this.loadedRefreshKey !== key) {
          this.loadedRefreshKey = key;
          this.first.set(0);
          this.fetch();
          this.loadUsers();
        }
      });
    });
  }

  ngOnInit(): void {
    interval(AUTO_REFRESH_MS)
      .pipe(this.untilDestroyed())
      .subscribe(() => {
        if (this.active() && this.hasActiveUploads() && !this.loading() && document.visibilityState === 'visible') {
          this.fetch(true);
        }
      });
  }

  get isSuperAdmin(): boolean {
    return this.permissions.isSuperAdmin();
  }

  onLazyLoad(event: TableLazyLoadEvent): void {
    const rows = event.rows ?? this.rows();
    this.first.set(event.first ?? 0);
    this.rows.set(rows);
    if (typeof event.sortField === 'string') {
      this.sortField = event.sortField;
      this.sortOrder = event.sortOrder === 1 ? 'asc' : 'desc';
    }
    if (this.loadedRefreshKey !== null) {
      this.fetch();
    }
  }

  applyFilters(): void {
    this.first.set(0);
    this.fetch();
  }

  clearFilters(): void {
    this.dateFrom = null;
    this.dateTo = null;
    this.userId = null;
    this.status = null;
    this.operationType = null;
    this.search = '';
    this.applyFilters();
  }

  refresh(): void {
    this.fetch();
  }

  openDetail(upload: BulkUploadDto): void {
    this.selectedUpload.set(upload);
    this.detailVisible.set(true);
  }

  downloadOriginal(upload: BulkUploadDto, event?: Event): void {
    event?.stopPropagation();
    this.download(`${upload.id}-original`, this.bulkUploadService.downloadOriginal$(upload.id), upload.nombre_archivo);
  }

  downloadErrorReport(upload: BulkUploadDto, event?: Event): void {
    event?.stopPropagation();
    const baseName = upload.nombre_archivo.replace(/\.[^.]+$/, '');
    this.download(`${upload.id}-errors`, this.bulkUploadService.downloadErrorReport$(upload.id), `errores_${baseName}_${upload.id}.xlsx`);
  }

  processPendingNow(): void {
    if (this.processingNow()) {
      return;
    }

    this.processingNow.set(true);
    this.bulkUploadService
      .processPendingNow$()
      .pipe(
        finalize(() => {
          this.processingNow.set(false);
          this.fetch(true);
        }),
        this.untilDestroyed()
      )
      .subscribe({
        next: (response) => {
          const detail = response.data.procesadas
            .map((upload) => `#${upload.id} ${upload.nombre_archivo}: ${this.statusLabel(upload)} (${upload.registros_exitosos} exitosos, ${upload.registros_error} con error)`)
            .join(' · ');
          const summary = response.message;
          if (response.data.procesadas.length === 0) {
            this.notifications.info('Procesamiento manual', summary);
          } else {
            this.notifications.success(summary, detail);
          }
        },
        error: (error: unknown) => {
          const message = error instanceof AppError ? error.message : 'No se pudo ejecutar el procesamiento';
          this.notifications.warn('Procesamiento manual', message);
        },
      });
  }

  exportHistory(): void {
    this.exporting.set(true);
    this.bulkUploadService
      .exportHistory$(this.buildQuery())
      .pipe(
        finalize(() => this.exporting.set(false)),
        this.untilDestroyed()
      )
      .subscribe({
        next: (blob) => {
          const stamp = formatDateLocal(new Date());
          this.bulkUploadService.saveBlob(blob, `historial_cargas_masivas_${stamp}.xlsx`);
        },
        error: () => undefined,
      });
  }

  statusLabel(upload: BulkUploadDto): string {
    return BULK_UPLOAD_STATUS_VIEW[upload.estado]?.label ?? upload.estado;
  }

  statusSeverity(upload: BulkUploadDto): TagSeverity {
    return BULK_UPLOAD_STATUS_VIEW[upload.estado]?.severity ?? 'secondary';
  }

  isActiveStatus(upload: BulkUploadDto): boolean {
    return ACTIVE_BULK_UPLOAD_STATUSES.includes(upload.estado);
  }

  statusTooltip(upload: BulkUploadDto): string {
    if (upload.mensaje_error) {
      return upload.mensaje_error;
    }
    if (upload.estado === 'PENDIENTE') {
      return 'En cola: los archivos se procesan automáticamente cada 15 minutos';
    }
    if (upload.estado === 'EN_PROCESO') {
      return 'El archivo se está procesando';
    }
    return '';
  }

  private download(key: string, request$: ReturnType<BulkUploadService['downloadOriginal$']>, fileName: string): void {
    this.downloadingKey.set(key);
    request$
      .pipe(
        finalize(() => this.downloadingKey.set(null)),
        this.untilDestroyed()
      )
      .subscribe({
        next: (blob) => this.bulkUploadService.saveBlob(blob, fileName),
        error: () => undefined,
      });
  }

  private fetch(silent = false): void {
    if (!silent) {
      this.loading.set(true);
    }

    this.bulkUploadService
      .getHistory$({
        ...this.buildQuery(),
        page: Math.floor(this.first() / this.rows()) + 1,
        per_page: this.rows(),
      })
      .pipe(
        finalize(() => this.loading.set(false)),
        this.untilDestroyed()
      )
      .subscribe({
        next: (page) => {
          this.uploads.set(page.data);
          this.totalRecords.set(page.total);
          this.lastUpdated.set(new Date());
          this.syncSelectedUpload(page.data);
        },
        error: () => undefined,
      });
  }

  private loadUsers(): void {
    if (!this.isSuperAdmin) {
      return;
    }
    this.bulkUploadService
      .getUsers$()
      .pipe(this.untilDestroyed())
      .subscribe({
        next: (users) => this.users.set(users),
        error: () => undefined,
      });
  }

  private buildQuery(): BulkUploadHistoryQuery {
    return {
      fecha_desde: this.dateFrom ? this.startOfDay(this.dateFrom).toISOString() : undefined,
      fecha_hasta: this.dateTo ? this.endOfDay(this.dateTo).toISOString() : undefined,
      usuario_id: this.userId ?? undefined,
      estado: this.status ?? undefined,
      tipo_operacion: this.operationType ?? undefined,
      search: this.search.trim() || undefined,
      sort_by: this.sortField,
      sort_dir: this.sortOrder,
    };
  }

  private syncSelectedUpload(uploads: BulkUploadDto[]): void {
    const selected = this.selectedUpload();
    if (!selected) {
      return;
    }
    const updated = uploads.find((upload) => upload.id === selected.id);
    if (updated) {
      this.selectedUpload.set(updated);
    }
  }

  private startOfDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
  }

  private endOfDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
  }
}
