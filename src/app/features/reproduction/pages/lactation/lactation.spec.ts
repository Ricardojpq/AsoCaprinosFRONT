import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Lactation } from './lactation';
import { ReproductionService } from '../../services/reproduction.service';
import { FarmContextService } from '@core/services/farm-context.service';
import { PermissionsService } from '@core/services/permissions.service';
import { MessageService, ConfirmationService } from 'primeng/api';
import { signal } from '@angular/core';
import { of } from 'rxjs';

describe('Lactation', () => {
  let component: Lactation;
  let fixture: ComponentFixture<Lactation>;
  let reproductionService: jasmine.SpyObj<ReproductionService>;
  let permissionsMock: { canCreate: jasmine.Spy };

  beforeEach(async () => {
    reproductionService = jasmine.createSpyObj('ReproductionService', [
      'getLactationControls', 'getLactationStats', 'getNursingOffspring'
    ]);
    reproductionService.getLactationControls.and.returnValue(of({
      data: {
        data: [
          { id: 1, cria_id: 10, estado: 'CALOSTRO', fecha_inicio: '2026-01-01' },
          { id: 2, cria_id: 11, estado: 'LACTANDO', fecha_inicio: '2026-01-01' }
        ],
        total: 2
      }
    } as any));
    reproductionService.getLactationStats.and.returnValue(of({ data: {} } as any));

    permissionsMock = {
      canCreate: jasmine.createSpy('canCreate').and.returnValue(true)
    };

    const farmContextService = {
      getSelectedFarm: jasmine.createSpy('getSelectedFarm').and.returnValue(1),
      farmId: signal(1)
    };

    await TestBed.configureTestingModule({
      imports: [Lactation, NoopAnimationsModule],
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

    fixture = TestBed.createComponent(Lactation);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should hide start lactation and weaning buttons when user lacks create permission', () => {
    const htmlWithPerm = fixture.nativeElement as HTMLElement;
    expect(htmlWithPerm.querySelector('p-button[ptooltip="Pasar a Lactancia"]')).not.toBeNull();
    expect(htmlWithPerm.querySelector('p-button[ptooltip="Registrar Destete"]')).not.toBeNull();

    permissionsMock.canCreate.and.returnValue(false);
    const noPermFixture = TestBed.createComponent(Lactation);
    noPermFixture.detectChanges();
    const htmlWithoutPerm = noPermFixture.nativeElement as HTMLElement;

    expect(htmlWithoutPerm.querySelector('p-button[ptooltip="Pasar a Lactancia"]')).toBeNull();
    expect(htmlWithoutPerm.querySelector('p-button[ptooltip="Registrar Destete"]')).toBeNull();
  });
});
