import { BulkUploadStatus } from './bulk-upload.dto';

export type TagSeverity = 'success' | 'secondary' | 'info' | 'warn' | 'danger' | 'contrast';

export interface BulkUploadStatusView {
  label: string;
  severity: TagSeverity;
}

export const BULK_UPLOAD_STATUS_VIEW: Record<BulkUploadStatus, BulkUploadStatusView> = {
  PENDIENTE: { label: 'Pendiente', severity: 'secondary' },
  EN_PROCESO: { label: 'En proceso', severity: 'info' },
  COMPLETADO: { label: 'Completado', severity: 'success' },
  COMPLETADO_CON_ERRORES: { label: 'Completado con errores', severity: 'warn' },
  FALLIDO: { label: 'Fallido', severity: 'danger' },
};

export const ACTIVE_BULK_UPLOAD_STATUSES: readonly BulkUploadStatus[] = ['PENDIENTE', 'EN_PROCESO'];

export const BULK_UPLOAD_MODULE_VIEW = 'BulkUpload';
