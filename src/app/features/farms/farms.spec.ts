import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Farms } from './farms';
import { FarmsService } from './Services/farms-service';
import { PoliticalDivisionService } from '../political-division/Services/political-division-service';
import { MessageService, ConfirmationService } from 'primeng/api';
import { of } from 'rxjs';
import { formatDateLocal } from '../../core/utils/date-utils';
import { FincaDto } from './models/finca.dto';

describe('Farms', () => {
  let component: Farms;
  let fixture: ComponentFixture<Farms>;
  let farmsService: jasmine.SpyObj<FarmsService>;
  let politicalDivisionService: jasmine.SpyObj<PoliticalDivisionService>;

  beforeEach(async () => {
    farmsService = jasmine.createSpyObj('FarmsService', [
      'getFarms$', 'getFarm$', 'createFarm$', 'updateFarm$', 'deleteFarm$', 'searchFarms$',
      'getStatusOptions', 'getBreederTypeOptions', 'buildSuggestedAdminEmail'
    ]);
    farmsService.getFarms$.and.returnValue(of({ data: [], total: 0 } as any));
    farmsService.searchFarms$.and.returnValue(of({ data: [], total: 0 } as any));
    farmsService.getStatusOptions.and.returnValue([]);
    farmsService.getBreederTypeOptions.and.returnValue([]);
    farmsService.buildSuggestedAdminEmail.and.returnValue('Admin-ABC@asocabra.com');

    politicalDivisionService = jasmine.createSpyObj('PoliticalDivisionService', [
      'getAllCountries', 'getStatesByCountry', 'getMunicipalitiesByState', 'getParishesByMunicipality', 'getCitiesByMunicipality'
    ]);
    politicalDivisionService.getAllCountries.and.returnValue(of([] as any));
    politicalDivisionService.getStatesByCountry.and.returnValue(of([] as any));
    politicalDivisionService.getMunicipalitiesByState.and.returnValue(of([] as any));
    politicalDivisionService.getCitiesByMunicipality.and.returnValue(of([] as any));

    await TestBed.configureTestingModule({
      imports: [Farms, NoopAnimationsModule],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: FarmsService, useValue: farmsService },
        { provide: PoliticalDivisionService, useValue: politicalDivisionService },
        MessageService,
        ConfirmationService
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Farms);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load farms on init', () => {
    expect(farmsService.getFarms$).toHaveBeenCalled();
  });

  it('should open new farm dialog and preload fec_actualizacion with today local date', () => {
    component.openNew();
    expect(component.fincaDialog).toBeTrue();
    expect(component.submitted).toBeFalse();
    const value = component.fincaForm.get('fec_actualizacion')?.value;
    expect(value instanceof Date).toBeTrue();
    expect(formatDateLocal(value)).toBe(formatDateLocal(new Date()));
  });

  it('should show abr_finca as readonly and label ide_finca with admin email help when editing', () => {
    component.editFarm({
      cod_finca: 1,
      cod_empresa: 1,
      cod_pais: 1,
      cod_estado: 1,
      cod_municipio: 1,
      cod_ciudad: 1,
      ide_finca: 'HLE',
      abr_finca: 'HLE',
      nomb_finca: 'Hacienda La Esperanza',
      direccion: 'Sector Centro',
      fec_inicio: '2025-01-10',
      fec_actualizacion: '2026-02-01',
      estatus_finca: 'A',
      propietarios: [],
    } as unknown as FincaDto);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Identificador de la finca');
    expect(text).toContain('Se usa para generar el correo del administrador');
    expect(text).toContain('Siglas del código de animales');
    const abrInput = (fixture.nativeElement as HTMLElement).querySelector('#abr_finca') as HTMLInputElement;
    expect(abrInput).toBeTruthy();
    expect(abrInput.readOnly).toBeTrue();
    expect(abrInput.value).toBe('HLE');
  });

  it('should send fec_actualizacion formatted with formatDateLocal when saving a new farm', () => {
    farmsService.createFarm$.and.returnValue(of({ finca: {} as any, usuario_admin: {} as any }));
    component.openNew();
    component.fincaForm.patchValue({
      nomb_finca: 'Finca Prueba',
      direccion: 'Sector Norte',
      cod_pais: 1,
      cod_estado: 1,
      ide_finca: 'FPR',
    });
    component.fincaForm.get('cod_estado')?.enable();
    component.selectedPropietarios = [{ ced_propietario: 'V123', propietario_principal: true }];
    component.saveFarm();

    expect(farmsService.createFarm$).toHaveBeenCalled();
    const payload = farmsService.createFarm$.calls.mostRecent().args[0];
    expect(payload.fec_actualizacion).toBe(formatDateLocal(new Date()));
    expect(payload.fec_inicio).toBe(formatDateLocal(new Date()));
  });

  it('should hide dialog', () => {
    component.fincaDialog = true;
    component.hideDialog();
    expect(component.fincaDialog).toBeFalse();
  });
});
