import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ReproductionService } from './reproduction.service';
import { environment } from '../../../../environments/environment';

describe('ReproductionService', () => {
  let service: ReproductionService;
  let httpMock: HttpTestingController;
  const apiUrl = `${environment.apiUrl}${environment.apiPrefix}/${environment.apiVersion}`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });
    service = TestBed.inject(ReproductionService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('Breeding Seasons', () => {
    it('should GET breeding seasons', () => {
      const mockResponse = { success: true, message: 'OK', data: { data: [], total: 0 } };
      service.getBreedingSeasons({}).subscribe(res => expect(res.data.total).toBe(0));
      httpMock.expectOne(r => r.url.includes('/reproduccion/temporadas-monta')).flush(mockResponse);
    });

    it('should join every page of breeding seasons', () => {
      let ids: number[] = [];
      service.getBreedingSeasons({ cod_finca: 1 }).subscribe(res => (ids = res.data.data.map(s => s.id)));
      for (const page of [1, 2]) {
        httpMock
          .expectOne(`${apiUrl}/reproduccion/temporadas-monta?cod_finca=1&per_page=100&page=${page}`)
          .flush({ data: { data: [{ id: page }], current_page: page, last_page: 2, total: 2 } });
      }
      expect(ids).toEqual([1, 2]);
    });

    it('should GET the corrals of a farm and the breeds as plain lists', () => {
      let corrals: any[] = [];
      let breeds: any[] = [];
      service.getCorrales(2).subscribe(res => (corrals = res.data));
      service.getRazas().subscribe(res => (breeds = res.data));
      httpMock.expectOne(`${apiUrl}/corrales/finca/2`).flush({ data: [{ id: 7 }] });
      httpMock.expectOne(`${apiUrl}/raza?per_page=100&page=1`).flush({ data: { data: [{ cod_raza: 3 }], current_page: 1, last_page: 1 } });
      expect(corrals).toEqual([{ id: 7 }]);
      expect(breeds).toEqual([{ cod_raza: 3 }]);
    });

    it('should filter the diagnosis by season and join its pages', () => {
      let ids: number[] = [];
      service.getFemalesForDiagnosis({ temporada_id: 5 }).subscribe(res => (ids = res.data.hembras.map(h => h.id)));
      for (const page of [1, 2]) {
        httpMock
          .expectOne(`${apiUrl}/reproduccion/diagnostico-prenez?temporada_id=5&per_page=100&page=${page}`)
          .flush({ data: { hembras: [{ id: page }], diasEspera: 45, current_page: page, last_page: 2 } });
      }
      expect(ids).toEqual([1, 2]);
    });

    it('should POST new breeding season', () => {
      const mockResponse = { success: true, message: 'Created', data: { id: 1 } };
      service.createBreedingSeasons({ nombre: 'Test' } as any).subscribe(() => {});
      const req = httpMock.expectOne(`${apiUrl}/reproduccion/temporadas-monta`);
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });
  });

  describe('Births', () => {
    it('should GET births', () => {
      const mockResponse = { success: true, message: 'OK', data: { data: [], total: 0 } };
      service.getBirths({}).subscribe(res => expect(res.data.total).toBe(0));
      httpMock.expectOne(r => r.url.includes('/reproduccion/partos')).flush(mockResponse);
    });

    it('should POST new birth', () => {
      const mockResponse = { success: true, message: 'Created', data: { id: 1 } };
      service.createBirth({} as any).subscribe(() => {});
      const req = httpMock.expectOne(`${apiUrl}/reproduccion/partos`);
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });
  });

  describe('Lactation', () => {
    it('should GET lactation controls', () => {
      const mockResponse = { success: true, message: 'OK', data: { data: [], total: 0 } };
      service.getLactationControls({}).subscribe(res => expect(res.data.total).toBe(0));
      httpMock.expectOne(r => r.url.includes('/reproduccion/lactancia')).flush(mockResponse);
    });
  });
});
