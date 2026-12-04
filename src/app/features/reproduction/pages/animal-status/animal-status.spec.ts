import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { AnimalStatus } from './animal-status';
import { ReproductionService } from '../../services/reproduction.service';
import { FarmContextService } from '@core/services/farm-context.service';
import { PermissionsService } from '@core/services/permissions.service';
import { MessageService, ConfirmationService } from 'primeng/api';
import { signal } from '@angular/core';
import { of } from 'rxjs';

describe('AnimalStatus', () => {
  let component: AnimalStatus;
  let fixture: ComponentFixture<AnimalStatus>;
  let reproductionService: jasmine.SpyObj<ReproductionService>;
  let permissionsMock: { canCreate: jasmine.Spy };

  const paginatedPayload = {
    data: {
      data: [{ id: 1, cod_animal: 'F1-H1', nomb_animal: 'Cabra 1', sexo_animal: 'H', estados_actuales: {} }],
      total: 40,
      current_page: 1,
      per_page: 25,
      last_page: 2
    }
  };

  beforeEach(async () => {
    reproductionService = jasmine.createSpyObj('ReproductionService', [
      'getFarms', 'getStatusTypes', 'getAnimalWithStatus', 'getStatusByType',
      'changeAnimalStatus', 'bulkUpdateStatus', 'getAnimalHistory'
    ]);
    reproductionService.getFarms.and.returnValue(of({ data: [{ cod_finca: 1, nomb_finca: 'Finca 1' }] } as any));
    reproductionService.getStatusTypes.and.returnValue(of({ data: [] } as any));
    reproductionService.getAnimalWithStatus.and.returnValue(of(paginatedPayload as any));

    permissionsMock = {
      canCreate: jasmine.createSpy('canCreate').and.returnValue(true)
    };

    const farmContextService = {
      getSelectedFarm: jasmine.createSpy('getSelectedFarm').and.returnValue(1),
      farmId: signal(1)
    };

    await TestBed.configureTestingModule({
      imports: [AnimalStatus, NoopAnimationsModule],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ReproductionService, useValue: reproductionService },
        { provide: FarmContextService, useValue: farmContextService },
        { provide: PermissionsService, useValue: permissionsMock },
        MessageService,
        ConfirmationService
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AnimalStatus);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load paginated animals and request next page on lazy load', () => {
    expect(component.animals().length).toBe(1);
    expect(component.totalRecords()).toBe(40);
    expect(reproductionService.getAnimalWithStatus).toHaveBeenCalledWith(
      jasmine.objectContaining({ cod_finca: 1, page: 1, per_page: 25 })
    );

    component.onTableLazyLoad({ first: 25, rows: 25 });
    expect(reproductionService.getAnimalWithStatus).toHaveBeenCalledWith(
      jasmine.objectContaining({ cod_finca: 1, page: 2, per_page: 25 })
    );
  });

  it('should show status change buttons with permission and hide them without permission', () => {
    const htmlWithPerm = fixture.nativeElement as HTMLElement;
    expect(htmlWithPerm.querySelector('p-button[label="Cambiar Estado"]')).not.toBeNull();
    expect(htmlWithPerm.querySelector('p-button[ptooltip="Cambiar Estado"]')).not.toBeNull();
    expect(htmlWithPerm.querySelector('p-button[ptooltip="Ver Historial"]')).not.toBeNull();

    permissionsMock.canCreate.and.returnValue(false);
    const noPermFixture = TestBed.createComponent(AnimalStatus);
    noPermFixture.detectChanges();
    const htmlWithoutPerm = noPermFixture.nativeElement as HTMLElement;

    expect(htmlWithoutPerm.querySelector('p-button[label="Cambiar Estado"]')).toBeNull();
    expect(htmlWithoutPerm.querySelector('p-button[ptooltip="Cambiar Estado"]')).toBeNull();
    expect(htmlWithoutPerm.querySelector('p-button[ptooltip="Ver Historial"]')).not.toBeNull();
  });
});
