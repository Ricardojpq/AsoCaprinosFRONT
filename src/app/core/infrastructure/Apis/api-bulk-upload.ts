import { environment } from '@environments/environment';

export class ApiBulkUpload {
  private static base(baseUrl: string): string {
    return `${baseUrl}${environment.apiPrefix}/${environment.apiVersion}/carga-masiva`;
  }

  static GetConfig(baseUrl: string) {
    return `${ApiBulkUpload.base(baseUrl)}/configuracion`;
  }

  static GetHistory(baseUrl: string) {
    return ApiBulkUpload.base(baseUrl);
  }

  static Upload(baseUrl: string) {
    return ApiBulkUpload.base(baseUrl);
  }

  static GetById(baseUrl: string, id: number) {
    return `${ApiBulkUpload.base(baseUrl)}/${id}`;
  }

  static GetRowErrors(baseUrl: string, id: number) {
    return `${ApiBulkUpload.base(baseUrl)}/${id}/errores`;
  }

  static DownloadTemplate(baseUrl: string) {
    return `${ApiBulkUpload.base(baseUrl)}/plantilla`;
  }

  static DownloadOriginal(baseUrl: string, id: number) {
    return `${ApiBulkUpload.base(baseUrl)}/${id}/archivo`;
  }

  static DownloadErrorReport(baseUrl: string, id: number) {
    return `${ApiBulkUpload.base(baseUrl)}/${id}/reporte-errores`;
  }

  static ExportHistory(baseUrl: string) {
    return `${ApiBulkUpload.base(baseUrl)}/exportar`;
  }

  static GetUsers(baseUrl: string) {
    return `${ApiBulkUpload.base(baseUrl)}/usuarios`;
  }

  static ProcessPendingNow(baseUrl: string) {
    return `${ApiBulkUpload.base(baseUrl)}/procesar-ahora`;
  }
}
