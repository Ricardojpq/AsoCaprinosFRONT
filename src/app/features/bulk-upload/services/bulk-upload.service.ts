import { HttpClient, HttpEvent, HttpHeaders, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '@environments/environment';
import { Observable, from, map, catchError, switchMap, throwError } from 'rxjs';
import { ApiBulkUpload } from '@core/infrastructure/Apis/api-bulk-upload';
import { AppError } from '@core/errors/app-errors';
import { NotificationService } from '@core/services/notification.service';
import {
  LaravelApiResponse,
  LaravelPaginationResponse,
  LaravelSingleItemResponse,
} from '@core/models/DTOs/laravel-response';
import {
  BulkUploadConfigDto,
  BulkUploadDto,
  BulkUploadHistoryQuery,
  BulkUploadProcessResultDto,
  BulkUploadRowErrorDto,
  BulkUploadUserDto,
} from '../models/bulk-upload.dto';

const LONG_REQUEST_TIMEOUT_MS = '120000';
const PROCESS_NOW_TIMEOUT_MS = '300000';

@Injectable({ providedIn: 'root' })
export class BulkUploadService {
  private readonly http = inject(HttpClient);
  private readonly notifications = inject(NotificationService);
  private readonly baseUrl = environment.apiUrl;

  getConfig$(): Observable<BulkUploadConfigDto> {
    return this.http
      .get<LaravelSingleItemResponse<BulkUploadConfigDto>>(ApiBulkUpload.GetConfig(this.baseUrl))
      .pipe(map((res) => res.data));
  }

  getHistory$(query: BulkUploadHistoryQuery): Observable<LaravelPaginationResponse<BulkUploadDto>> {
    return this.http
      .get<LaravelApiResponse<BulkUploadDto>>(ApiBulkUpload.GetHistory(this.baseUrl), {
        params: this.toParams(query),
      })
      .pipe(map((res) => res.data));
  }

  getById$(id: number): Observable<BulkUploadDto> {
    return this.http
      .get<LaravelSingleItemResponse<BulkUploadDto>>(ApiBulkUpload.GetById(this.baseUrl, id))
      .pipe(map((res) => res.data));
  }

  getRowErrors$(id: number, page: number, perPage: number): Observable<LaravelPaginationResponse<BulkUploadRowErrorDto>> {
    return this.http
      .get<LaravelApiResponse<BulkUploadRowErrorDto>>(ApiBulkUpload.GetRowErrors(this.baseUrl, id), {
        params: this.toParams({ page, per_page: perPage }),
      })
      .pipe(map((res) => res.data));
  }

  getUsers$(): Observable<BulkUploadUserDto[]> {
    return this.http
      .get<LaravelSingleItemResponse<BulkUploadUserDto[]>>(ApiBulkUpload.GetUsers(this.baseUrl))
      .pipe(map((res) => res.data));
  }

  upload$(file: File, operationType: string): Observable<HttpEvent<LaravelSingleItemResponse<BulkUploadDto>>> {
    const body = new FormData();
    body.append('archivo', file, file.name);
    body.append('tipo_operacion', operationType);

    return this.http.post<LaravelSingleItemResponse<BulkUploadDto>>(ApiBulkUpload.Upload(this.baseUrl), body, {
      headers: new HttpHeaders({ 'X-Timeout-Ms': LONG_REQUEST_TIMEOUT_MS, 'X-Skip-Error-Toast': 'true' }),
      reportProgress: true,
      observe: 'events',
    });
  }

  processPendingNow$(): Observable<LaravelSingleItemResponse<BulkUploadProcessResultDto>> {
    return this.http.post<LaravelSingleItemResponse<BulkUploadProcessResultDto>>(
      ApiBulkUpload.ProcessPendingNow(this.baseUrl),
      {},
      { headers: new HttpHeaders({ 'X-Timeout-Ms': PROCESS_NOW_TIMEOUT_MS, 'X-Skip-Error-Toast': 'true' }) }
    );
  }

  downloadTemplate$(operationType: string): Observable<Blob> {
    return this.getBlob$(ApiBulkUpload.DownloadTemplate(this.baseUrl), { tipo_operacion: operationType });
  }

  downloadOriginal$(id: number): Observable<Blob> {
    return this.getBlob$(ApiBulkUpload.DownloadOriginal(this.baseUrl, id));
  }

  downloadErrorReport$(id: number): Observable<Blob> {
    return this.getBlob$(ApiBulkUpload.DownloadErrorReport(this.baseUrl, id));
  }

  exportHistory$(query: BulkUploadHistoryQuery): Observable<Blob> {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return this.getBlob$(ApiBulkUpload.ExportHistory(this.baseUrl), { ...query, zona_horaria: timeZone });
  }

  saveBlob(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private getBlob$(url: string, query: object = {}): Observable<Blob> {
    return this.http
      .get(url, {
        params: this.toParams(query),
        responseType: 'blob',
        headers: new HttpHeaders({ 'X-Timeout-Ms': LONG_REQUEST_TIMEOUT_MS, 'X-Skip-Error-Toast': 'true' }),
      })
      .pipe(catchError((error: unknown) => this.notifyBlobError$(error)));
  }

  /**
   * En descargas el cuerpo del error llega como Blob: se lee el JSON del backend para mostrar su mensaje real.
   */
  private notifyBlobError$(error: unknown): Observable<never> {
    const body = error instanceof AppError ? error.original?.error : null;
    const fallback = error instanceof Error ? error.message : 'No se pudo descargar el archivo';

    const message$: Observable<string> =
      body instanceof Blob
        ? from(body.text()).pipe(
            map((text) => {
              try {
                return (JSON.parse(text) as { message?: string }).message || fallback;
              } catch {
                return fallback;
              }
            })
          )
        : from(Promise.resolve(fallback));

    return message$.pipe(
      switchMap((message) => {
        this.notifications.error('No se pudo descargar', message);
        return throwError(() => error);
      })
    );
  }

  private toParams(query: object): HttpParams {
    let params = new HttpParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') {
        params = params.set(key, String(value));
      }
    });
    return params;
  }
}
