import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { HttpEventType } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { ProgressBarModule } from 'primeng/progressbar';
import { SkeletonModule } from 'primeng/skeleton';
import {
  LucideAngularModule,
  CloudUpload,
  Download,
  FileSpreadsheet,
  X,
  CircleCheck,
  ListChecks,
} from 'lucide-angular';
import { BaseComponent } from '@core/components/base.component';
import { AppError, ValidationError } from '@core/errors/app-errors';
import { NotificationService } from '@core/services/notification.service';
import { PermissionsService } from '@core/services/permissions.service';
import { BulkUploadService } from '../../services/bulk-upload.service';
import { BulkUploadConfigDto, BulkUploadDto } from '../../models/bulk-upload.dto';
import { BULK_UPLOAD_MODULE_VIEW } from '../../models/bulk-upload-status';

const DEFAULT_MAX_SIZE_KB = 5120;

@Component({
  selector: 'app-new-upload',
  imports: [FormsModule, SelectModule, ButtonModule, MessageModule, ProgressBarModule, SkeletonModule, LucideAngularModule],
  templateUrl: './new-upload.html',
})
export class NewUpload extends BaseComponent {
  private readonly bulkUploadService = inject(BulkUploadService);
  private readonly permissions = inject(PermissionsService);
  private readonly notifications = inject(NotificationService);

  readonly config = input<BulkUploadConfigDto | null>(null);
  readonly configError = input(false);
  readonly retryConfig = output<void>();
  readonly uploaded = output<BulkUploadDto>();
  readonly viewHistory = output<void>();

  readonly cloudUploadIcon = CloudUpload;
  readonly downloadIcon = Download;
  readonly fileSpreadsheetIcon = FileSpreadsheet;
  readonly closeIcon = X;
  readonly successIcon = CircleCheck;
  readonly checklistIcon = ListChecks;

  readonly selectedOperation = signal<string | null>(null);
  readonly selectedFile = signal<File | null>(null);
  readonly fileError = signal<string | null>(null);
  readonly serverError = signal<string | null>(null);
  readonly isDragging = signal(false);
  readonly uploading = signal(false);
  readonly uploadProgress = signal(0);
  readonly downloadingTemplate = signal(false);
  readonly lastUpload = signal<BulkUploadDto | null>(null);

  readonly operationTypes = computed(() => this.config()?.tipos_operacion ?? []);
  readonly operationOptions = computed(() =>
    this.operationTypes().map((type) => ({ ...type, disabled: !type.habilitado }))
  );
  readonly dropzoneClass = computed(() => {
    if (this.uploading()) {
      return 'border-gray-300 dark:border-gray-600 opacity-60 cursor-not-allowed';
    }
    return this.isDragging()
      ? 'border-primary-500 bg-primary-50 dark:bg-primary-950/30 cursor-copy'
      : 'border-gray-300 dark:border-gray-600 cursor-pointer hover:border-primary-400 hover:bg-gray-50 dark:hover:bg-gray-900/40';
  });
  readonly selectedOperationType = computed(
    () => this.operationTypes().find((type) => type.codigo === this.selectedOperation()) ?? null
  );
  readonly maxSizeBytes = computed(() => (this.config()?.max_tamano_kb ?? DEFAULT_MAX_SIZE_KB) * 1024);
  readonly maxRows = computed(() => this.config()?.max_filas ?? null);
  readonly acceptedExtensions = computed(() => (this.config()?.extensiones ?? ['xlsx']).map((ext) => `.${ext}`));
  readonly canSubmit = computed(
    () => !!this.selectedOperationType()?.habilitado && !!this.selectedFile() && !this.fileError() && !this.uploading()
  );

  constructor() {
    super();
    effect(() => {
      const firstEnabled = this.operationTypes().find((type) => type.habilitado);
      if (firstEnabled && untracked(() => this.selectedOperation()) === null) {
        this.selectedOperation.set(firstEnabled.codigo);
      }
    });
  }

  get canUpload(): boolean {
    return this.permissions.canCreate(BULK_UPLOAD_MODULE_VIEW);
  }

  formatBytes(bytes: number): string {
    if (bytes < 1024) {
      return `${bytes} B`;
    }
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(0)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.0', '')} MB`;
  }

  onOperationChange(operation: string | null): void {
    this.selectedOperation.set(operation);
    this.lastUpload.set(null);
  }

  openFilePicker(input: HTMLInputElement): void {
    if (!this.uploading()) {
      input.click();
    }
  }

  onFileInputChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.item(0) ?? null;
    input.value = '';
    if (file) {
      this.setFile(file);
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    if (!this.uploading()) {
      this.isDragging.set(true);
    }
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.isDragging.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragging.set(false);
    const files = event.dataTransfer?.files;
    if (this.uploading() || !files || files.length === 0) {
      return;
    }
    this.setFile(files[0]);
    if (files.length > 1) {
      this.fileError.set('Suelte un solo archivo a la vez.');
    }
  }

  removeFile(): void {
    this.selectedFile.set(null);
    this.fileError.set(null);
    this.serverError.set(null);
  }

  downloadTemplate(): void {
    const operation = this.selectedOperationType();
    if (!operation) {
      return;
    }

    this.downloadingTemplate.set(true);
    this.bulkUploadService
      .downloadTemplate$(operation.codigo)
      .pipe(
        finalize(() => this.downloadingTemplate.set(false)),
        this.untilDestroyed()
      )
      .subscribe({
        next: (blob) => this.bulkUploadService.saveBlob(blob, `plantilla_${operation.codigo.toLowerCase()}.xlsx`),
        error: () => undefined,
      });
  }

  upload(): void {
    const file = this.selectedFile();
    const operation = this.selectedOperationType();
    if (!file || !operation || !this.canSubmit() || !this.canUpload) {
      return;
    }

    this.uploading.set(true);
    this.uploadProgress.set(0);
    this.serverError.set(null);
    this.lastUpload.set(null);

    this.bulkUploadService
      .upload$(file, operation.codigo)
      .pipe(
        finalize(() => this.uploading.set(false)),
        this.untilDestroyed()
      )
      .subscribe({
        next: (event) => {
          if (event.type === HttpEventType.UploadProgress && event.total) {
            this.uploadProgress.set(Math.round((100 * event.loaded) / event.total));
          }
          if (event.type === HttpEventType.Response && event.body) {
            this.lastUpload.set(event.body.data);
            this.selectedFile.set(null);
            this.uploaded.emit(event.body.data);
            this.notifications.success('Archivo recibido', event.body.message);
          }
        },
        error: (error: unknown) => this.serverError.set(this.uploadErrorMessage(error)),
      });
  }

  private setFile(file: File): void {
    this.serverError.set(null);
    this.lastUpload.set(null);
    this.selectedFile.set(file);
    this.fileError.set(this.validateFile(file));
  }

  private validateFile(file: File): string | null {
    const extension = `.${file.name.split('.').pop()?.toLowerCase() ?? ''}`;
    const accepted = this.acceptedExtensions();

    if (!accepted.includes(extension)) {
      return `Formato no permitido. Solo se aceptan archivos ${accepted.join(', ')}.`;
    }
    if (file.size === 0) {
      return 'El archivo está vacío.';
    }
    if (file.size > this.maxSizeBytes()) {
      return `El archivo pesa ${this.formatBytes(file.size)} y el máximo permitido es ${this.formatBytes(this.maxSizeBytes())}.`;
    }
    return null;
  }

  private uploadErrorMessage(error: unknown): string {
    if (error instanceof ValidationError) {
      return Object.values(error.fieldErrors).flat()[0] ?? error.message;
    }
    if (error instanceof AppError) {
      return error.message;
    }
    return 'No se pudo subir el archivo. Intente nuevamente.';
  }
}
