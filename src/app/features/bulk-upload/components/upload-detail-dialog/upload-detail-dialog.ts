import { Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { finalize, Subscription } from 'rxjs';
import { DialogModule } from 'primeng/dialog';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { MessageModule } from 'primeng/message';
import { LucideAngularModule, ChevronDown, ChevronRight, FileDown, FileWarning, Clock } from 'lucide-angular';
import { BaseComponent } from '@core/components/base.component';
import { BulkUploadService } from '../../services/bulk-upload.service';
import { BulkUploadDto, BulkUploadRowErrorDto } from '../../models/bulk-upload.dto';
import { ACTIVE_BULK_UPLOAD_STATUSES, BULK_UPLOAD_STATUS_VIEW } from '../../models/bulk-upload-status';

const ERRORS_PAGE_SIZE = 10;

@Component({
  selector: 'app-upload-detail-dialog',
  imports: [DatePipe, DialogModule, TableModule, ButtonModule, TagModule, MessageModule, LucideAngularModule],
  templateUrl: './upload-detail-dialog.html',
})
export class UploadDetailDialog extends BaseComponent {
  private readonly bulkUploadService = inject(BulkUploadService);

  readonly visible = model(false);
  readonly upload = input<BulkUploadDto | null>(null);
  readonly downloadingKey = input<string | null>(null);
  readonly downloadOriginal = output<BulkUploadDto>();
  readonly downloadErrorReport = output<BulkUploadDto>();

  readonly chevronDownIcon = ChevronDown;
  readonly chevronRightIcon = ChevronRight;
  readonly fileDownIcon = FileDown;
  readonly fileWarningIcon = FileWarning;
  readonly clockIcon = Clock;

  readonly errorsPageSize = ERRORS_PAGE_SIZE;
  readonly rowErrors = signal<BulkUploadRowErrorDto[]>([]);
  readonly totalRowErrors = signal(0);
  readonly loadingErrors = signal(false);
  readonly errorsFirst = signal(0);
  expandedRows: Record<number, boolean> = {};

  readonly statusView = computed(() => {
    const current = this.upload();
    return current ? BULK_UPLOAD_STATUS_VIEW[current.estado] : null;
  });
  readonly isActive = computed(() => {
    const current = this.upload();
    return !!current && ACTIVE_BULK_UPLOAD_STATUSES.includes(current.estado);
  });
  readonly processingMessageSeverity = computed(() => (this.upload()?.estado === 'FALLIDO' ? 'error' : 'warn'));

  private loadedKey: string | null = null;
  private errorsSubscription: Subscription | null = null;

  constructor() {
    super();
    effect(() => {
      const current = this.upload();
      const open = this.visible();
      untracked(() => {
        if (!open || !current) {
          this.loadedKey = null;
          return;
        }
        const key = `${current.id}-${current.estado}-${current.registros_error}`;
        if (key !== this.loadedKey) {
          this.loadedKey = key;
          this.expandedRows = {};
          this.errorsFirst.set(0);
          this.rowErrors.set([]);
          this.totalRowErrors.set(0);
          if (current.registros_error > 0) {
            this.loadErrors(current.id, 1);
          }
        }
      });
    });
  }

  onErrorsLazyLoad(event: TableLazyLoadEvent): void {
    const current = this.upload();
    if (!current || current.registros_error === 0) {
      return;
    }
    const first = event.first ?? 0;
    this.errorsFirst.set(first);
    this.loadErrors(current.id, Math.floor(first / ERRORS_PAGE_SIZE) + 1);
  }

  rowSummary(rowError: BulkUploadRowErrorDto): string {
    return rowError.dato_original_etiquetado
      .slice(0, 3)
      .map((item) => item.valor)
      .join(' · ');
  }

  close(): void {
    this.visible.set(false);
  }

  private loadErrors(id: number, page: number): void {
    this.errorsSubscription?.unsubscribe();
    this.loadingErrors.set(true);
    this.errorsSubscription = this.bulkUploadService
      .getRowErrors$(id, page, ERRORS_PAGE_SIZE)
      .pipe(
        finalize(() => this.loadingErrors.set(false)),
        this.untilDestroyed()
      )
      .subscribe({
        next: (result) => {
          this.rowErrors.set(result.data);
          this.totalRowErrors.set(result.total);
        },
        error: () => undefined,
      });
  }
}
