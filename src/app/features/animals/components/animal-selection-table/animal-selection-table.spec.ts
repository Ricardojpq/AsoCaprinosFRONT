import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { AnimalSelectionTable } from './animal-selection-table';
import { MessageService } from 'primeng/api';
import { AnimalsService } from '../../services/animals-service';
import { FarmsService } from '../../../farms/Services/farms-service';
import { PermissionsService } from '@core/services/permissions.service';
import { AuthService } from '@features/auth/services/auth.service';

describe('AnimalSelectionTable', () => {
  let component: AnimalSelectionTable;
  let fixture: ComponentFixture<AnimalSelectionTable>;
  let animalsServiceSpy: jasmine.SpyObj<AnimalsService>;
  let farmsServiceSpy: jasmine.SpyObj<FarmsService>;
  let isSuperAdminSignal: ReturnType<typeof signal<boolean>>;
  let canConsultSpy: jasmine.Spy;
  let userSignal: ReturnType<typeof signal<any>>;

  beforeEach(async () => {
    animalsServiceSpy = jasmine.createSpyObj('AnimalsService', ['getAnimals$']);
    animalsServiceSpy.getAnimals$.and.returnValue(of({
      current_page: 1,
      data: [],
      per_page: 10,
      total: 0,
      first_page_url: '',
      from: 0,
      last_page: 1,
      last_page_url: '',
      links: [],
      next_page_url: null,
      path: '',
      prev_page_url: null,
      to: 0
    }));

    farmsServiceSpy = jasmine.createSpyObj('FarmsService', ['getAllActiveFarms$']);
    farmsServiceSpy.getAllActiveFarms$.and.returnValue(of([
      { cod_finca: 1, nomb_finca: 'Finca Uno' } as any,
      { cod_finca: 2, nomb_finca: 'Finca Dos' } as any
    ]));

    isSuperAdminSignal = signal(true);
    canConsultSpy = jasmine.createSpy('canConsult').and.returnValue(false);
    userSignal = signal<any>({
      id: 1,
      fincas: [
        { cod_finca: 10, nomb_finca: 'Finca Asignada A' },
        { cod_finca: 20, nomb_finca: 'Finca Asignada B' }
      ]
    });

    await TestBed.configureTestingModule({
      imports: [AnimalSelectionTable, NoopAnimationsModule],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        MessageService,
        { provide: AnimalsService, useValue: animalsServiceSpy },
        { provide: FarmsService, useValue: farmsServiceSpy },
        {
          provide: PermissionsService,
          useValue: {
            isSuperAdmin: isSuperAdminSignal,
            canConsult: canConsultSpy
          }
        },
        {
          provide: AuthService,
          useValue: {
            user: userSignal
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AnimalSelectionTable);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load all active farms for SuperAdmin and query animals with allFarms=true', () => {
    isSuperAdminSignal.set(true);
    component.loadFarms();
    component.loadAnimals();

    expect(farmsServiceSpy.getAllActiveFarms$).toHaveBeenCalledWith(1000);
    expect(component.fincaOptions).toEqual([
      { label: 'Finca Uno', value: '1' },
      { label: 'Finca Dos', value: '2' }
    ]);
    expect(animalsServiceSpy.getAnimals$).toHaveBeenCalledWith(jasmine.any(Object), true);
  });

  it('should load only assigned user farms for non-SuperAdmin without calling FarmsService', () => {
    isSuperAdminSignal.set(false);
    component.loadFarms();

    expect(farmsServiceSpy.getAllActiveFarms$).not.toHaveBeenCalled();
    expect(component.fincaOptions).toEqual([
      { label: 'Finca Asignada A', value: '10' },
      { label: 'Finca Asignada B', value: '20' }
    ]);
  });

  it('should reload animals on clearFilters even when search term was already empty', () => {
    component.filters.cod_criador = '10';
    component.filters.cod_finca = '20';
    animalsServiceSpy.getAnimals$.calls.reset();

    component.clearFilters();

    expect(component.filters.cod_criador).toBeUndefined();
    expect(component.filters.cod_finca).toBeUndefined();
    expect(animalsServiceSpy.getAnimals$).toHaveBeenCalledWith(jasmine.any(Object), true);
  });

  it('should display Finca Propietaria and Tatuaje columns when dialog is visible', () => {
    component.visible = true;
    component.animals = [
      {
        cod_finca: 1,
        cod_animal: 'HLE-M1',
        tatuaje: 'TAT-009',
        nomb_animal: 'Apolo',
        sexo_animal: 'M',
        propietario: { cod_finca: 2, nomb_finca: 'Finca Propietaria X' },
        cod_color: 1,
        cod_tipo_pelo: 1,
        cod_raza: 1
      } as any
    ];
    fixture.detectChanges();

    const headers = Array.from(fixture.nativeElement.querySelectorAll('th')).map((th: any) =>
      th.textContent.trim()
    );
    expect(headers).toContain('Finca Propietaria');
    const codIndex = headers.indexOf('Código');
    expect(codIndex).toBeGreaterThan(-1);
    expect(headers[codIndex + 1]).toBe('Tatuaje');
    expect(fixture.nativeElement.textContent).toContain('Finca Propietaria X');
    expect(fixture.nativeElement.textContent).toContain('HLE-M1');
    expect(fixture.nativeElement.textContent).toContain('TAT-009');
  });

  it('should format birth date and show age in years and months below it', () => {
    const past = new Date();
    past.setHours(0, 0, 0, 0);
    past.setFullYear(past.getFullYear() - 2);
    past.setMonth(past.getMonth() - 3);
    const iso = `${past.getFullYear()}-${String(past.getMonth() + 1).padStart(2, '0')}-${String(past.getDate()).padStart(2, '0')}`;
    const expectedFormatted = `${String(past.getDate()).padStart(2, '0')}/${String(past.getMonth() + 1).padStart(2, '0')}/${past.getFullYear()}`;

    component.visible = true;
    component.animals = [
      {
        cod_finca: 1,
        cod_animal: 'HLE-M2',
        nomb_animal: 'Zeus',
        sexo_animal: 'M',
        fec_nacim: iso,
        cod_color: 1,
        cod_tipo_pelo: 1,
        cod_raza: 1
      } as any
    ];
    fixture.detectChanges();

    expect(component.formatBirthDate(iso)).toBe(expectedFormatted);
    expect(component.formatAge(iso)).toBe('2 años 3 meses');
    expect(fixture.nativeElement.textContent).toContain('Fecha Nacimiento');
    expect(fixture.nativeElement.textContent).toContain(expectedFormatted);
    expect(fixture.nativeElement.textContent).toContain('2 años 3 meses');
  });
});
