import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { DiagnosticoPrenezComponent } from './pregnancy-diagnosis';
import { ReproductionService } from '../../services/reproduction.service';
import { FarmContextService } from '@core/services/farm-context.service';
import { PermissionsService } from '@core/services/permissions.service';
import { MessageService, ConfirmationService } from 'primeng/api';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { translocoTesting } from '../../../../../testing/transloco-testing';

describe('DiagnosticoPrenezComponent', () => {
  let component: DiagnosticoPrenezComponent;
  let fixture: ComponentFixture<DiagnosticoPrenezComponent>;
  let reproductionService: jasmine.SpyObj<ReproductionService>;
  let permissionsMock: { canCreate: jasmine.Spy };

  beforeEach(async () => {
    reproductionService = jasmine.createSpyObj('ReproductionService', [
      'getFemalesForDiagnosis', 'getFemalesPendingDiagnosis', 'getBreedingSeasons'
    ]);
    reproductionService.getFemalesForDiagnosis.and.returnValue(of({
      data: { hembras: [{ id: 1, selected: true, hembra: { cod_animal: 'H1', nomb_animal: 'Cabra' } }], diasEspera: 30 }
    } as any));
    reproductionService.getFemalesPendingDiagnosis.and.returnValue(of({ data: { hembras: [], diasEspera: 30 } } as any));
    reproductionService.getBreedingSeasons.and.returnValue(of({ data: { data: [], total: 0 } } as any));

    permissionsMock = {
      canCreate: jasmine.createSpy('canCreate').and.returnValue(true)
    };

    const farmContextService = {
      getSelectedFarm: jasmine.createSpy('getSelectedFarm').and.returnValue(1),
      farmId: signal(1)
    };

    await TestBed.configureTestingModule({
      imports: [DiagnosticoPrenezComponent, NoopAnimationsModule, translocoTesting()],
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

    fixture = TestBed.createComponent(DiagnosticoPrenezComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should track the selection row by row', () => {
    component.hembrasElegibles.set([{ id: 1 }, { id: 2 }, { id: 3 }] as any);
    component.toggleSeleccion(component.hembrasElegibles()[1], true);
    expect(component.algunaSeleccionada()).toBeTrue();
    expect(component.hembrasSeleccionadas().map(h => h.id)).toEqual([2]);
    component.toggleSeleccionTodas();
    component.toggleSeleccion(component.hembrasElegibles()[0], false);
    expect(component.hembrasSeleccionadas().map(h => h.id)).toEqual([2, 3]);
    expect(component.todasSeleccionadas()).toBeFalse();
  });

  it('should hide diagnosis action buttons when user lacks create permission', () => {
    component.toggleSeleccion(component.hembrasElegibles()[0], true);
    fixture.detectChanges();
    const htmlWithPerm = fixture.nativeElement as HTMLElement;
    expect(htmlWithPerm.querySelector('p-button[label="Marcar PREÑADAS"]')).not.toBeNull();
    expect(htmlWithPerm.querySelector('p-button[ptooltip="Registrar diagnóstico"]')).not.toBeNull();

    permissionsMock.canCreate.and.returnValue(false);
    const noPermFixture = TestBed.createComponent(DiagnosticoPrenezComponent);
    noPermFixture.detectChanges();
    noPermFixture.componentInstance.toggleSeleccion(noPermFixture.componentInstance.hembrasElegibles()[0], true);
    noPermFixture.detectChanges();
    const htmlWithoutPerm = noPermFixture.nativeElement as HTMLElement;

    expect(htmlWithoutPerm.querySelector('p-button[label="Marcar PREÑADAS"]')).toBeNull();
    expect(htmlWithoutPerm.querySelector('p-button[ptooltip="Registrar diagnóstico"]')).toBeNull();
  });
});
