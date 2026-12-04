import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { EstadosComponent } from './estados';
import { AnimalStatusService } from '@core/services/animal-status.service';
import { FarmContextService } from '@core/services/farm-context.service';
import { PermissionsService } from '@core/services/permissions.service';
import { MessageService, ConfirmationService } from 'primeng/api';
import { signal } from '@angular/core';
import { of } from 'rxjs';

describe('EstadosComponent', () => {
  let component: EstadosComponent;
  let fixture: ComponentFixture<EstadosComponent>;
  let animalStatusService: jasmine.SpyObj<AnimalStatusService>;
  let permissionsMock: { canCreate: jasmine.Spy };

  const paginatedPayload = {
    data: {
      data: [{ id: 1, cod_animal: 'F1-H1', nomb_animal: 'Cabra 1', sexo_animal: 'H', estados_actuales: {} }],
      total: 32,
      current_page: 1,
      per_page: 25,
      last_page: 2
    }
  };

  beforeEach(async () => {
    animalStatusService = jasmine.createSpyObj('AnimalStatusService', [
      'getFarms', 'getStatusTypes', 'getAnimalWithStatus', 'getStatusByType',
      'changeStatus', 'bulkUpdateStatus', 'getAnimalHistory'
    ]);
    animalStatusService.getFarms.and.returnValue(of({ data: [{ cod_finca: 1, nomb_finca: 'Finca 1' }] } as any));
    animalStatusService.getStatusTypes.and.returnValue(of({ data: [] } as any));
    animalStatusService.getAnimalWithStatus.and.returnValue(of(paginatedPayload as any));

    permissionsMock = {
      canCreate: jasmine.createSpy('canCreate').and.returnValue(true)
    };

    const farmContextService = {
      getSelectedFarm: jasmine.createSpy('getSelectedFarm').and.returnValue(1),
      farmId: signal(1)
    };

    await TestBed.configureTestingModule({
      imports: [EstadosComponent, NoopAnimationsModule],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AnimalStatusService, useValue: animalStatusService },
        { provide: FarmContextService, useValue: farmContextService },
        { provide: PermissionsService, useValue: permissionsMock },
        MessageService,
        ConfirmationService
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(EstadosComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create and paginate animals with status on the server', () => {
    expect(component).toBeTruthy();
    expect(component.animales().length).toBe(1);
    expect(component.totalRecords()).toBe(32);

    component.onTableLazyLoad({ first: 25, rows: 25 });
    expect(animalStatusService.getAnimalWithStatus).toHaveBeenCalledWith(
      jasmine.objectContaining({ cod_finca: 1, page: 2, per_page: 25 })
    );
  });

  it('should hide status change buttons when user lacks create permission', () => {
    const htmlWithPerm = fixture.nativeElement as HTMLElement;
    expect(htmlWithPerm.querySelector('p-button[label="Cambiar Estado"]')).not.toBeNull();
    expect(htmlWithPerm.querySelector('p-button[ptooltip="Cambiar Estado"]')).not.toBeNull();

    permissionsMock.canCreate.and.returnValue(false);
    const noPermFixture = TestBed.createComponent(EstadosComponent);
    noPermFixture.detectChanges();
    const htmlWithoutPerm = noPermFixture.nativeElement as HTMLElement;

    expect(htmlWithoutPerm.querySelector('p-button[label="Cambiar Estado"]')).toBeNull();
    expect(htmlWithoutPerm.querySelector('p-button[ptooltip="Cambiar Estado"]')).toBeNull();
    expect(htmlWithoutPerm.querySelector('p-button[ptooltip="Ver Historial"]')).not.toBeNull();
  });
});
