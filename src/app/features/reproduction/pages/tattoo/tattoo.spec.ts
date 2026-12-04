import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { TatuarCriasComponent } from './tattoo';
import { FarmContextService } from '@core/services/farm-context.service';
import { PermissionsService } from '@core/services/permissions.service';
import { translocoTesting } from '../../../../../testing/transloco-testing';

describe('TatuarCriasComponent', () => {
  let component: TatuarCriasComponent;
  let fixture: ComponentFixture<TatuarCriasComponent>;
  let httpMock: HttpTestingController;
  let permissionsMock: { canCreate: jasmine.Spy };

  const paginatedResponse = {
    data: {
      data: [{ id: 10, codigo_provisional: 'CR-1', sexo: 'H', estado_nacimiento: 'VIVO' }],
      total: 28,
      current_page: 1,
      per_page: 25,
      last_page: 2
    }
  };

  beforeEach(async () => {
    permissionsMock = {
      canCreate: jasmine.createSpy('canCreate').and.returnValue(true)
    };

    await TestBed.configureTestingModule({
      imports: [TatuarCriasComponent, NoopAnimationsModule, translocoTesting()],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: FarmContextService, useValue: { getSelectedFarm: () => 1 } },
        { provide: PermissionsService, useValue: permissionsMock }
      ]
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TatuarCriasComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    httpMock
      .expectOne(r => r.url.endsWith('/reproduccion/crias/pendientes-tatuar') && r.params.get('page') === '1' && r.params.get('per_page') === '25')
      .flush(paginatedResponse);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  it('should load paginated pending crias and fetch page 2 on lazy load', () => {
    expect(component.crias().length).toBe(1);
    expect(component.totalRecords()).toBe(28);

    component.onTableLazyLoad({ first: 25, rows: 25 });
    httpMock
      .expectOne(r => r.url.endsWith('/reproduccion/crias/pendientes-tatuar') && r.params.get('page') === '2' && r.params.get('per_page') === '25')
      .flush({ data: { data: [], total: 28, current_page: 2, per_page: 25, last_page: 2 } });
  });

  it('should show Tatuar button with permission and hide it without permission', () => {
    const htmlWithPerm = fixture.nativeElement as HTMLElement;
    expect(htmlWithPerm.querySelector('p-button[label="Tatuar"]')).not.toBeNull();

    permissionsMock.canCreate.and.returnValue(false);
    const noPermFixture = TestBed.createComponent(TatuarCriasComponent);
    noPermFixture.detectChanges();
    httpMock
      .expectOne(r => r.url.endsWith('/reproduccion/crias/pendientes-tatuar'))
      .flush(paginatedResponse);
    noPermFixture.detectChanges();

    const htmlWithoutPerm = noPermFixture.nativeElement as HTMLElement;
    expect(htmlWithoutPerm.querySelector('p-button[label="Tatuar"]')).toBeNull();
  });
});
