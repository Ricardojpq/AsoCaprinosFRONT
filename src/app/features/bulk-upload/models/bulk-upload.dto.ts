export type BulkUploadStatus =
  | 'PENDIENTE'
  | 'EN_PROCESO'
  | 'COMPLETADO'
  | 'COMPLETADO_CON_ERRORES'
  | 'FALLIDO';

export interface BulkUploadOperationTypeDto {
  codigo: string;
  etiqueta: string;
  descripcion: string;
  habilitado: boolean;
}

export interface BulkUploadConfigDto {
  tipos_operacion: BulkUploadOperationTypeDto[];
  estados: BulkUploadStatus[];
  max_tamano_kb: number;
  max_filas: number;
  extensiones: string[];
}

export interface BulkUploadUserDto {
  id_usuario: number;
  nombre_completo: string;
  email: string | null;
}

export interface BulkUploadDto {
  id: number;
  nombre_archivo: string;
  tipo_operacion: string;
  tipo_operacion_etiqueta: string;
  estado: BulkUploadStatus;
  total_registros: number | null;
  registros_exitosos: number;
  registros_error: number;
  fecha_carga: string;
  fecha_inicio_proceso: string | null;
  fecha_fin_proceso: string | null;
  mensaje_error: string | null;
  intentos: number;
  max_intentos: number;
  usuario: BulkUploadUserDto | null;
}

export interface BulkUploadProcessResultDto {
  procesadas: BulkUploadDto[];
  pendientes_restantes: number;
}

export interface BulkUploadLabeledValueDto {
  columna: string;
  valor: string | number;
}

export interface BulkUploadRowErrorDto {
  id: number;
  numero_fila: number;
  mensaje_error: string;
  errores: string[];
  dato_original: Record<string, string | number | null>;
  dato_original_etiquetado: BulkUploadLabeledValueDto[];
}

export interface BulkUploadHistoryQuery {
  page?: number;
  per_page?: number;
  fecha_desde?: string;
  fecha_hasta?: string;
  usuario_id?: number;
  estado?: BulkUploadStatus;
  tipo_operacion?: string;
  search?: string;
  sort_by?: string;
  sort_dir?: 'asc' | 'desc';
}
