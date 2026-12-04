import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { FarmContextService } from '@core/services/farm-context.service';
import { PermissionsService } from '@core/services/permissions.service';
import { CorralManagement } from './corral-management';
import { translocoTesting } from '../../../../../testing/transloco-testing';

describe('CorralManagement', () => {
  let component: CorralManagement;
  let fixture: ComponentFixture<CorralManagement>;
  let httpMock: HttpTestingController;
  let permissionsMock: {
    canCreate: jasmine.Spy;
    canEdit: jasmine.Spy;
    canDelete: jasmine.Spy;
  };

  beforeEach(async () => {
    permissionsMock = {
      canCreate: jasmine.createSpy('canCreate').and.returnValue(true),
      canEdit: jasmine.createSpy('canEdit').and.returnValue(true),
      canDelete: jasmine.createSpy('canDelete').and.returnValue(true)
    };

    await TestBed.configureTestingModule({
      imports: [CorralManagement, NoopAnimationsModule, translocoTesting()],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: FarmContextService, useValue: { getSelectedFarm: () => 2 } },
        { provide: PermissionsService, useValue: permissionsMock }
      ]
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CorralManagement);
    component = fixture.componentInstance;
    fixture.detectChanges();
    httpMock.expectOne(r => r.url.endsWith('/corrales/finca/2')).flush({ data: [{ id: 1, nombre: 'A', capacidad: 5, is_active: true }] });
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  it('should send null when the capacity is emptied, only once on double click', () => {
    component.openEditDialog(component.corrales()[0]);
    component.form.capacidad = null as any;
    component.save();
    component.save();
    const req = httpMock.expectOne(r => r.method === 'PUT' && r.url.endsWith('/corrales/1'));
    expect(req.request.body).toEqual(jasmine.objectContaining({ nombre: 'A', tipo: 'GENERAL', observaciones: null, capacidad: null }));
    req.flush({ data: {} });
    httpMock.expectOne(r => r.url.endsWith('/corrales/finca/2')).flush({ data: [] });
  });

  it('should list the inactive corrals and reactivate one', () => {
    component.showInactive.set(true);
    component.loadCorrales();
    httpMock
      .expectOne(r => r.urlWithParams.includes('/corrales?cod_finca=2&incluir_inactivos=1&per_page=100&page=1'))
      .flush({ data: { data: [{ id: 9, nombre: 'B', is_active: false }], current_page: 1, last_page: 1 } });
    component.reactivate(component.corrales()[0]);
    const req = httpMock.expectOne(r => r.method === 'PUT' && r.url.endsWith('/corrales/9'));
    expect(req.request.body).toEqual({ is_active: true });
    req.flush({ data: {} });
    httpMock.expectOne(r => r.urlWithParams.includes('incluir_inactivos=1')).flush({ data: { data: [], current_page: 1, last_page: 1 } });
  });

  it('should hide create, edit, reactivate and delete buttons without permissions', () => {
    const htmlWithPerm = fixture.nativeElement as HTMLElement;
    expect(htmlWithPerm.querySelector('p-button[label="Nuevo Corral"]')).not.toBeNull();
    expect(htmlWithPerm.querySelector('p-button[pTooltip="Editar"]')).not.toBeNull();
    expect(htmlWithPerm.querySelector('p-button[pTooltip="Eliminar"]')).not.toBeNull();

    permissionsMock.canCreate.and.returnValue(false);
    permissionsMock.canEdit.and.returnValue(false);
    permissionsMock.canDelete.and.returnValue(false);
    const noPermFixture = TestBed.createComponent(CorralManagement);
    noPermFixture.detectChanges();
    httpMock.expectOne(r => r.url.endsWith('/corrales/finca/2')).flush({
      data: [{ id: 2, nombre: 'B', capacidad: 3, is_active: false }]
    });
    noPermFixture.detectChanges();

    const htmlWithoutPerm = noPermFixture.nativeElement as HTMLElement;
    expect(htmlWithoutPerm.querySelector('p-button[label="Nuevo Corral"]')).toBeNull();
    expect(htmlWithoutPerm.querySelector('p-button[pTooltip="Editar"]')).toBeNull();
    expect(htmlWithoutPerm.querySelector('p-button[pTooltip="Eliminar"]')).toBeNull();
    expect(htmlWithoutPerm.querySelector('p-button[severity="success"]')).toBeNull();
  });
});
