import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { EMPTY, Observable } from 'rxjs';
import { expand, map, reduce } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import {
  TemporadaMonta,
  CreateBreedingSeasonRequest,
  AgregarHembrasRequest,
  TemporadaMontaHembra,
  TemporadaMontaEstadisticas
} from '../models/temporada-monta.interface';
import {
  Parto,
  CreatePartoRequest,
  Cria,
  CreateCriaRequest,
  ControlLactancia,
  PartoEstadisticas,
  LactanciaEstadisticas
} from '../models/parto.interface';
import { Parameter } from '../models/estado-animal.interface';
import {
  LaravelPaginationResponse as PaginatedResponse,
  LaravelSingleItemResponse as ApiResponse
} from '@core/models/DTOs/laravel-response';

export interface DiagnosticoResponse {
  hembras: TemporadaMontaHembra[];
  diasEspera: number;
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
}

@Injectable({
  providedIn: 'root'
})
export class ReproductionService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}${environment.apiPrefix}/${environment.apiVersion}`;

  // =====================================================
  // PAGINACIÓN
  // =====================================================

  /** Walks every page of a paginated endpoint and returns a single response with all the rows. */
  private getAllPages<T>(url: string, params = new HttpParams()): Observable<ApiResponse<PaginatedResponse<T>>> {
    const base = params.has('per_page') ? params : params.set('per_page', '100');
    const getPage = (page: number) =>
      this.http.get<ApiResponse<PaginatedResponse<T>>>(url, { params: base.set('page', page.toString()) });

    return getPage(1).pipe(
      expand(({ data }) => data?.current_page < data?.last_page ? getPage(data.current_page + 1) : EMPTY),
      reduce((all, page) => ({ ...all, data: { ...all.data, data: [...all.data.data, ...page.data.data] } }))
    );
  }

  private getAllRows<T>(url: string): Observable<ApiResponse<T[]>> {
    return this.getAllPages<T>(url).pipe(map(response => ({ ...response, data: response.data.data })));
  }

  /** Same as getAllPages, for the diagnosis endpoints, whose rows come in `hembras`. */
  private getAllDiagnosis(url: string, params: HttpParams): Observable<ApiResponse<DiagnosticoResponse>> {
    const base = params.has('per_page') ? params : params.set('per_page', '100');
    const getPage = (page: number) =>
      this.http.get<ApiResponse<DiagnosticoResponse>>(url, { params: base.set('page', page.toString()) });

    return getPage(1).pipe(
      expand(({ data }) => data?.current_page < data?.last_page ? getPage(data.current_page + 1) : EMPTY),
      reduce((all, page) => ({ ...all, data: { ...all.data, hembras: [...all.data.hembras, ...page.data.hembras] } }))
    );
  }

  // =====================================================
  // FINCAS
  // =====================================================

  getFarms(): Observable<ApiResponse<any[]>> {
    return this.getAllRows<any>(`${this.apiUrl}/fincas`);
  }

  // =====================================================
  // PARÁMETROS
  // =====================================================

  getParameters(filters?: { 
    categoria?: string; 
    search?: string;
    page?: number;
    per_page?: number;
    sort_by?: string;
    sort_dir?: string;
  }): Observable<ApiResponse<PaginatedResponse<Parameter>>> {
    let params = new HttpParams();
    if (filters?.categoria) params = params.set('categoria', filters.categoria);
    if (filters?.search) params = params.set('search', filters.search);
    if (filters?.page) params = params.set('page', filters.page.toString());
    if (filters?.per_page) params = params.set('per_page', filters.per_page.toString());
    if (filters?.sort_by) params = params.set('sort_by', filters.sort_by);
    if (filters?.sort_dir) params = params.set('sort_dir', filters.sort_dir);
    return this.http.get<ApiResponse<PaginatedResponse<Parameter>>>(`${this.apiUrl}/parametros`, { params });
  }

  getParameterByName(nombre: string): Observable<ApiResponse<Parameter>> {
    return this.http.get<ApiResponse<Parameter>>(`${this.apiUrl}/parametros/nombre/${nombre}`);
  }

  getParametersByCategory(categoria: string): Observable<ApiResponse<Parameter[]>> {
    return this.http.get<ApiResponse<Parameter[]>>(`${this.apiUrl}/parametros/categoria/${categoria}`);
  }

  getParameter(id: number): Observable<ApiResponse<Parameter>> {
    return this.http.get<ApiResponse<Parameter>>(`${this.apiUrl}/parametros/${id}`);
  }

  createParameter(data: Partial<Parameter>): Observable<ApiResponse<Parameter>> {
    return this.http.post<ApiResponse<Parameter>>(`${this.apiUrl}/parametros`, data);
  }

  updateParameter(id: number, data: Partial<Parameter>): Observable<ApiResponse<Parameter>> {
    return this.http.put<ApiResponse<Parameter>>(`${this.apiUrl}/parametros/${id}`, data);
  }

  deleteParameter(id: number): Observable<ApiResponse<void>> {
    return this.http.delete<ApiResponse<void>>(`${this.apiUrl}/parametros/${id}`);
  }

  // =====================================================
  // TEMPORADAS DE MONTA
  // =====================================================

  getBreedingSeasons(filters?: {
    cod_finca?: number;
    estado?: string;
    buscar?: string;
    fecha_inicio?: string;
    fecha_fin?: string;
    per_page?: number;
    page?: number;
  }): Observable<ApiResponse<PaginatedResponse<TemporadaMonta>>> {
    let params = new HttpParams();
    if (filters?.cod_finca) params = params.set('cod_finca', filters.cod_finca.toString());
    if (filters?.estado) params = params.set('estado', filters.estado);
    if (filters?.buscar) params = params.set('buscar', filters.buscar);
    if (filters?.fecha_inicio) params = params.set('fecha_inicio', filters.fecha_inicio);
    if (filters?.fecha_fin) params = params.set('fecha_fin', filters.fecha_fin);
    if (filters?.per_page) params = params.set('per_page', filters.per_page.toString());
    if (!filters?.page) return this.getAllPages<TemporadaMonta>(`${this.apiUrl}/reproduccion/temporadas-monta`, params);
    params = params.set('page', filters.page.toString());
    return this.http.get<ApiResponse<PaginatedResponse<TemporadaMonta>>>(`${this.apiUrl}/reproduccion/temporadas-monta`, { params });
  }

  getActiveMatingSeasons(codFinca?: number): Observable<ApiResponse<TemporadaMonta[]>> {
    let params = new HttpParams();
    if (codFinca) params = params.set('cod_finca', codFinca.toString());
    return this.http.get<ApiResponse<TemporadaMonta[]>>(`${this.apiUrl}/reproduccion/temporadas-monta/activas`, { params });
  }

  getMatingSeason(id: number): Observable<ApiResponse<TemporadaMonta>> {
    return this.http.get<ApiResponse<TemporadaMonta>>(`${this.apiUrl}/reproduccion/temporadas-monta/${id}`);
  }

  getSeasonStatistics(id: number): Observable<ApiResponse<TemporadaMontaEstadisticas>> {
    return this.http.get<ApiResponse<TemporadaMontaEstadisticas>>(`${this.apiUrl}/reproduccion/temporadas-monta/${id}/estadisticas`);
  }

  createBreedingSeasons(data: CreateBreedingSeasonRequest): Observable<ApiResponse<TemporadaMonta>> {
    return this.http.post<ApiResponse<TemporadaMonta>>(`${this.apiUrl}/reproduccion/temporadas-monta`, data);
  }

  updateBreedingSeason(id: number, data: Partial<TemporadaMonta>): Observable<ApiResponse<TemporadaMonta>> {
    return this.http.put<ApiResponse<TemporadaMonta>>(`${this.apiUrl}/reproduccion/temporadas-monta/${id}`, data);
  }

  endMatingSeason(id: number, body?: { corral_destino_hembras_id: number; corral_destino_macho_id: number }): Observable<ApiResponse<TemporadaMonta>> {
    return this.http.post<ApiResponse<TemporadaMonta>>(`${this.apiUrl}/reproduccion/temporadas-monta/${id}/finalizar`, body || {});
  }

  cancelMatingSeason(id: number, body?: { corral_destino_hembras_id: number; corral_destino_macho_id: number }): Observable<ApiResponse<TemporadaMonta>> {
    return this.http.post<ApiResponse<TemporadaMonta>>(`${this.apiUrl}/reproduccion/temporadas-monta/${id}/cancelar`, body || {});
  }

  addFemalesToSeason(temporadaId: number, data: AgregarHembrasRequest): Observable<ApiResponse<TemporadaMontaHembra[]>> {
    return this.http.post<ApiResponse<TemporadaMontaHembra[]>>(`${this.apiUrl}/reproduccion/temporadas-monta/${temporadaId}/hembras`, data);
  }

  confirmPregnancy(hembraId: number): Observable<ApiResponse<TemporadaMontaHembra>> {
    return this.http.post<ApiResponse<TemporadaMontaHembra>>(`${this.apiUrl}/reproduccion/temporadas-monta/hembras/${hembraId}/confirmar-prenez`, {});
  }

  markEmpty(hembraId: number): Observable<ApiResponse<TemporadaMontaHembra>> {
    return this.http.post<ApiResponse<TemporadaMontaHembra>>(`${this.apiUrl}/reproduccion/temporadas-monta/hembras/${hembraId}/marcar-vacia`, {});
  }

  // =====================================================
  // CORRALES
  // =====================================================

  getCorrales(codFinca: number): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.apiUrl}/corrales/finca/${codFinca}`);
  }

  /** All the corrals of a farm, inactive ones included. */
  getAllCorrales(codFinca: number): Observable<ApiResponse<any[]>> {
    return this.getAllRows<any>(`${this.apiUrl}/corrales?cod_finca=${codFinca}&incluir_inactivos=1`);
  }

  // =====================================================
  // RAZAS
  // =====================================================

  getRazas(): Observable<ApiResponse<any[]>> {
    return this.getAllRows<any>(`${this.apiUrl}/raza`);
  }

  // =====================================================
  // ANIMALES DISPONIBLES
  // =====================================================

  getAvailableFemales(codFinca: number): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.apiUrl}/reproduccion/hembras-disponibles/${codFinca}`);
  }

  getBreedingMales(codFinca: number): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.apiUrl}/reproduccion/machos-reproductores/${codFinca}`);
  }

  // =====================================================
  // PARTOS
  // =====================================================

  getBirths(filters?: {
    cod_finca?: number;
    fecha_inicio?: string;
    fecha_fin?: string;
    per_page?: number;
    page?: number;
  }): Observable<ApiResponse<PaginatedResponse<Parto>>> {
    let params = new HttpParams();
    if (filters?.cod_finca) params = params.set('cod_finca', filters.cod_finca.toString());
    if (filters?.fecha_inicio) params = params.set('fecha_inicio', filters.fecha_inicio);
    if (filters?.fecha_fin) params = params.set('fecha_fin', filters.fecha_fin);
    if (filters?.per_page) params = params.set('per_page', filters.per_page.toString());
    if (!filters?.page) return this.getAllPages<Parto>(`${this.apiUrl}/reproduccion/partos`, params);
    params = params.set('page', filters.page.toString());
    return this.http.get<ApiResponse<PaginatedResponse<Parto>>>(`${this.apiUrl}/reproduccion/partos`, { params });
  }

  getBirth(id: number): Observable<ApiResponse<Parto>> {
    return this.http.get<ApiResponse<Parto>>(`${this.apiUrl}/reproduccion/partos/${id}`);
  }

  getBirthOffspring(id: number): Observable<ApiResponse<Cria[]>> {
    return this.http.get<ApiResponse<Cria[]>>(`${this.apiUrl}/reproduccion/partos/${id}/crias`);
  }

  getBirthStatistics(codFinca: number, fechaInicio?: string, fechaFin?: string): Observable<ApiResponse<PartoEstadisticas>> {
    let params = new HttpParams();
    if (fechaInicio) params = params.set('fecha_inicio', fechaInicio);
    if (fechaFin) params = params.set('fecha_fin', fechaFin);
    return this.http.get<ApiResponse<PartoEstadisticas>>(`${this.apiUrl}/reproduccion/partos/estadisticas/${codFinca}`, { params });
  }

  getUpcomingBirths(codFinca: number, dias?: number): Observable<ApiResponse<TemporadaMontaHembra[]>> {
    let params = new HttpParams();
    if (dias) params = params.set('dias', dias.toString());
    return this.http.get<ApiResponse<TemporadaMontaHembra[]>>(`${this.apiUrl}/reproduccion/partos/proximos/${codFinca}`, { params });
  }

  getPregnantFemales(codFinca: number): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.apiUrl}/reproduccion/partos/hembras-prenadas/${codFinca}`);
  }

  getPersons(): Observable<ApiResponse<any[]>> {
    return this.getAllRows<any>(`${this.apiUrl}/personas`);
  }

  createBirth(data: CreatePartoRequest): Observable<ApiResponse<Parto>> {
    return this.http.post<ApiResponse<Parto>>(`${this.apiUrl}/reproduccion/partos`, data);
  }

  updateBirth(id: number, data: Partial<Parto>): Observable<ApiResponse<Parto>> {
    return this.http.put<ApiResponse<Parto>>(`${this.apiUrl}/reproduccion/partos/${id}`, data);
  }

  updateBirthDetail(detalleId: number, data: any): Observable<ApiResponse<any>> {
    return this.http.put<ApiResponse<any>>(`${this.apiUrl}/reproduccion/partos/detalles/${detalleId}`, data);
  }

  deleteBirth(id: number): Observable<ApiResponse<void>> {
    return this.http.delete<ApiResponse<void>>(`${this.apiUrl}/reproduccion/partos/${id}`);
  }

  registerOffspring(partoDetalleId: number, data: CreateCriaRequest): Observable<ApiResponse<Cria>> {
    return this.http.post<ApiResponse<Cria>>(`${this.apiUrl}/reproduccion/partos/${partoDetalleId}/crias`, data);
  }

  updateOffspring(criaId: number, data: Partial<Cria>): Observable<ApiResponse<Cria>> {
    return this.http.put<ApiResponse<Cria>>(`${this.apiUrl}/reproduccion/partos/crias/${criaId}`, data);
  }

  deleteOffspring(criaId: number): Observable<ApiResponse<void>> {
    return this.http.delete<ApiResponse<void>>(`${this.apiUrl}/reproduccion/partos/crias/${criaId}`);
  }

  // =====================================================
  // LACTANCIA
  // =====================================================

  getLactationControls(filters?: {
    cod_finca?: number;
    estado?: string;
    cria?: string;
    madre?: string;
    fecha_inicio?: string;
    fecha_fin?: string;
    per_page?: number;
    page?: number;
  }): Observable<ApiResponse<PaginatedResponse<ControlLactancia>>> {
    let params = new HttpParams();
    if (filters?.cod_finca) params = params.set('cod_finca', filters.cod_finca.toString());
    if (filters?.estado) params = params.set('estado', filters.estado);
    if (filters?.cria) params = params.set('cria', filters.cria);
    if (filters?.madre) params = params.set('madre', filters.madre);
    if (filters?.fecha_inicio) params = params.set('fecha_inicio', filters.fecha_inicio);
    if (filters?.fecha_fin) params = params.set('fecha_fin', filters.fecha_fin);
    if (filters?.per_page) params = params.set('per_page', filters.per_page.toString());
    if (!filters?.page) return this.getAllPages<ControlLactancia>(`${this.apiUrl}/reproduccion/lactancia`, params);
    params = params.set('page', filters.page.toString());
    return this.http.get<ApiResponse<PaginatedResponse<ControlLactancia>>>(`${this.apiUrl}/reproduccion/lactancia`, { params });
  }

  getLactationControl(id: number): Observable<ApiResponse<ControlLactancia>> {
    return this.http.get<ApiResponse<ControlLactancia>>(`${this.apiUrl}/reproduccion/lactancia/${id}`);
  }

  getColostrumOffspring(codFinca?: number): Observable<ApiResponse<ControlLactancia[]>> {
    let params = new HttpParams();
    if (codFinca) params = params.set('cod_finca', codFinca.toString());
    return this.http.get<ApiResponse<ControlLactancia[]>>(`${this.apiUrl}/reproduccion/lactancia/calostro`, { params });
  }

  getNursingOffspring(codFinca?: number): Observable<ApiResponse<ControlLactancia[]>> {
    let params = new HttpParams();
    if (codFinca) params = params.set('cod_finca', codFinca.toString());
    return this.http.get<ApiResponse<ControlLactancia[]>>(`${this.apiUrl}/reproduccion/lactancia/lactando`, { params });
  }

  getLactationStats(codFinca?: number): Observable<ApiResponse<LactanciaEstadisticas>> {
    let params = new HttpParams();
    if (codFinca) params = params.set('cod_finca', codFinca.toString());
    return this.http.get<ApiResponse<LactanciaEstadisticas>>(`${this.apiUrl}/reproduccion/lactancia/estadisticas`, { params });
  }

  getUpcomingWeanings(codFinca: number, dias?: number): Observable<ApiResponse<ControlLactancia[]>> {
    let params = new HttpParams();
    if (dias) params = params.set('dias', dias.toString());
    return this.http.get<ApiResponse<ControlLactancia[]>>(`${this.apiUrl}/reproduccion/lactancia/proximos-destetes/${codFinca}`, { params });
  }

  startLactation(id: number): Observable<ApiResponse<ControlLactancia>> {
    return this.http.post<ApiResponse<ControlLactancia>>(`${this.apiUrl}/reproduccion/lactancia/${id}/iniciar-lactancia`, {});
  }

  registerWeaning(id: number, peso?: number): Observable<ApiResponse<ControlLactancia>> {
    return this.http.post<ApiResponse<ControlLactancia>>(`${this.apiUrl}/reproduccion/lactancia/${id}/destete`, { peso });
  }

  // =====================================================
  // ESTADOS DE ANIMALES
  // =====================================================

  getStatusTypes(): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.apiUrl}/reproduccion/estados-animal/tipos`);
  }

  getStatusByType(tipoNombre: string): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.apiUrl}/reproduccion/estados-animal/tipos/${tipoNombre}/estados`);
  }

  getAnimalWithStatus(filters?: {
    cod_finca?: number;
    sexo?: string;
    page?: number;
    per_page?: number;
    search?: string;
    tipo_estado?: string;
    estado?: string;
  }): Observable<ApiResponse<PaginatedResponse<any>>> {
    let params = new HttpParams();
    if (filters?.cod_finca) params = params.set('cod_finca', filters.cod_finca.toString());
    if (filters?.sexo) params = params.set('sexo', filters.sexo);
    if (filters?.page) params = params.set('page', filters.page.toString());
    if (filters?.per_page) params = params.set('per_page', filters.per_page.toString());
    if (filters?.search) params = params.set('search', filters.search);
    if (filters?.tipo_estado) params = params.set('tipo_estado', filters.tipo_estado);
    if (filters?.estado) params = params.set('estado', filters.estado);
    return this.http.get<ApiResponse<PaginatedResponse<any>>>(`${this.apiUrl}/reproduccion/estados-animal/animales`, { params });
  }

  getAnimalStatuses(animalId: number): Observable<ApiResponse<any>> {
    return this.http.get<ApiResponse<any>>(`${this.apiUrl}/reproduccion/estados-animal/animal/${animalId}`);
  }

  getAnimalHistory(animalId: number, tipo?: string): Observable<ApiResponse<any>> {
    let params = new HttpParams().set('per_page', '100');
    if (tipo) params = params.set('tipo', tipo);
    return this.http.get<ApiResponse<any>>(`${this.apiUrl}/reproduccion/estados-animal/animal/${animalId}/historial`, { params });
  }

  changeAnimalStatus(data: { animal_id: number; tipo_estado: string; nuevo_estado: string; observaciones?: string }): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.apiUrl}/reproduccion/estados-animal/cambiar`, data);
  }

  bulkUpdateStatus(data: { animal_ids: number[]; tipo_estado: string; nuevo_estado: string; observaciones?: string }): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.apiUrl}/reproduccion/estados-animal/cambiar-masivo`, data);
  }

  // =====================================================
  // DIAGNÓSTICO DE PREÑEZ
  // =====================================================

  getFemalesForDiagnosis(filters?: {
    cod_finca?: number;
    temporada_id?: number;
    busqueda?: string;
    fecha_inicio?: string;
    fecha_fin?: string;
    per_page?: number;
  }): Observable<ApiResponse<DiagnosticoResponse>> {
    let params = new HttpParams();
    if (filters?.cod_finca) params = params.set('cod_finca', filters.cod_finca.toString());
    if (filters?.temporada_id) params = params.set('temporada_id', filters.temporada_id.toString());
    if (filters?.busqueda) params = params.set('busqueda', filters.busqueda);
    if (filters?.fecha_inicio) params = params.set('fecha_inicio', filters.fecha_inicio);
    if (filters?.fecha_fin) params = params.set('fecha_fin', filters.fecha_fin);
    if (filters?.per_page) params = params.set('per_page', filters.per_page.toString());
    return this.getAllDiagnosis(`${this.apiUrl}/reproduccion/diagnostico-prenez`, params);
  }

  getFemalesPendingDiagnosis(filters?: {
    cod_finca?: number;
    temporada_id?: number;
    busqueda?: string;
    fecha_inicio?: string;
    fecha_fin?: string;
    per_page?: number;
  }): Observable<ApiResponse<DiagnosticoResponse>> {
    let params = new HttpParams();
    if (filters?.cod_finca) params = params.set('cod_finca', filters.cod_finca.toString());
    if (filters?.temporada_id) params = params.set('temporada_id', filters.temporada_id.toString());
    if (filters?.busqueda) params = params.set('busqueda', filters.busqueda);
    if (filters?.fecha_inicio) params = params.set('fecha_inicio', filters.fecha_inicio);
    if (filters?.fecha_fin) params = params.set('fecha_fin', filters.fecha_fin);
    if (filters?.per_page) params = params.set('per_page', filters.per_page.toString());
    return this.getAllDiagnosis(`${this.apiUrl}/reproduccion/diagnostico-prenez/pendientes`, params);
  }

  registerPregnancyDiagnosis(data: { temporada_monta_hembra_id: number; resultado: 'PREÑADA' | 'VACIA' }): Observable<ApiResponse<TemporadaMontaHembra>> {
    return this.http.post<ApiResponse<TemporadaMontaHembra>>(`${this.apiUrl}/reproduccion/diagnostico-prenez`, data);
  }

  registerBulkDiagnosis(diagnosticos: { temporada_monta_hembra_id: number; resultado: 'PREÑADA' | 'VACIA' }[]): Observable<ApiResponse<TemporadaMontaHembra[]>> {
    return this.http.post<ApiResponse<TemporadaMontaHembra[]>>(`${this.apiUrl}/reproduccion/diagnostico-prenez/masivo`, { diagnosticos });
  }
}
