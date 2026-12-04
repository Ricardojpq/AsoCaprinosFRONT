import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Partos } from './parturitions';
import { ReproductionService } from '../../services/reproduction.service';
import { FarmContextService } from '@core/services/farm-context.service';
import { PermissionsService } from '@core/services/permissions.service';
import { MessageService, ConfirmationService } from 'primeng/api';
import { signal } from '@angular/core';
import { of, NEVER } from 'rxjs';
import { formatDateLocal } from '@core/utils/date-utils';

describe('Partos', () => {
  let component: Partos;
  let fixture: ComponentFixture<Partos>;
  let reproductionService: jasmine.SpyObj<ReproductionService>;
  let permissionsMock: { canCreate: jasmine.Spy; canEdit: jasmine.Spy };

  beforeEach(async () => {
    reproductionService = jasmine.createSpyObj('ReproductionService', [
      'getBirths', 'getPregnantFemales', 'createBirth', 'updateBirth', 'deleteBirth'
    ]);
    reproductionService.getBirths.and.returnValue(of({
      data: {
        data: [{
          id: 1,
          fecha: '2026-01-10',
          cod_finca: 1,
          detalles: [{ id: 11, hembra: { cod_animal: 'H1' }, crias: [{ id: 21, sexo: 'H' }] }]
        }],
        total: 1
      }
    } as any));
    reproductionService.getPregnantFemales.and.returnValue(of({ data: [] } as any));

    permissionsMock = {
      canCreate: jasmine.createSpy('canCreate').and.returnValue(true),
      canEdit: jasmine.createSpy('canEdit').and.returnValue(true)
    };

    const farmContextService = {
      getSelectedFarm: jasmine.createSpy('getSelectedFarm').and.returnValue(1),
      farmId: signal(1)
    };

    await TestBed.configureTestingModule({
      imports: [Partos, NoopAnimationsModule],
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

    fixture = TestBed.createComponent(Partos);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('birth date', () => {
    const female = (fecha: string) => ({ id: 1, hembra: { id: 1 }, fecha_parto_estimada: fecha });

    it('should fill it with the estimated date of the first female', () => {
      component.selectHembraParaParto(female('2026-01-10'));
      expect(component.newParto.fecha).toBe('2026-01-10');
      component.detallesPartoTemp.set([{ hembra_id: 1 }]);
      component.selectHembraParaParto(female('2026-02-20'));
      expect(component.newParto.fecha).toBe('2026-01-10');
    });

    it('should not use a future estimated date', () => {
      const before = component.newParto.fecha;
      component.selectHembraParaParto(female(`${new Date().getFullYear() + 1}-06-17`));
      expect(component.newParto.fecha).toBe(before);
    });

    it('should respect the date typed by the user', () => {
      const typed = new Date(2026, 2, 5);
      component.onBirthDateTyped(typed);
      component.selectHembraParaParto(female('2026-01-10'));
      expect(component.newParto.fecha).toBe(formatDateLocal(typed));
    });
  });

  it('should not send the edition twice', () => {
    reproductionService.updateBirth.and.returnValue(NEVER);
    component.editParto = { id: 3, fecha: '2026-01-10', observaciones: '' };
    component.updateBirthLocal();
    component.updateBirthLocal();
    expect(reproductionService.updateBirth).toHaveBeenCalledTimes(1);
  });

  it('should hide create and edit buttons according to Reproduccion/partos permissions', () => {
    const htmlWithPerm = fixture.nativeElement as HTMLElement;
    expect(htmlWithPerm.querySelector('p-button[label="Nuevo Parto"]')).not.toBeNull();
    expect(htmlWithPerm.querySelector('p-button[ptooltip="Ver Detalles"]')).not.toBeNull();

    permissionsMock.canCreate.and.returnValue(false);
    permissionsMock.canEdit.and.returnValue(false);
    const noPermFixture = TestBed.createComponent(Partos);
    noPermFixture.detectChanges();
    const htmlWithoutPerm = noPermFixture.nativeElement as HTMLElement;

    expect(htmlWithoutPerm.querySelector('p-button[label="Nuevo Parto"]')).toBeNull();
    expect(htmlWithoutPerm.querySelector('p-button[ptooltip="Ver Detalles"]')).not.toBeNull();
    expect(noPermFixture.componentInstance.canEdit()).toBeFalse();
  });
});
