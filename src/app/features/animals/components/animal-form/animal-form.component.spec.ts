import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { AnimalFormComponent } from './animal-form.component';
import { FarmContextService } from '@core/services/farm-context.service';
import { MessageService } from 'primeng/api';
import { signal } from '@angular/core';
import { AnimalDto } from '../../models/DTOs/animal';

describe('AnimalFormComponent', () => {
  let component: AnimalFormComponent;
  let fixture: ComponentFixture<AnimalFormComponent>;

  beforeEach(async () => {
    const farmContextService = {
      getSelectedFarm: jasmine.createSpy('getSelectedFarm').and.returnValue(1),
      farmId: signal(1)
    };

    await TestBed.configureTestingModule({
      imports: [AnimalFormComponent, NoopAnimationsModule],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: FarmContextService, useValue: farmContextService },
        MessageService
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AnimalFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  const emitted = () => {
    let dto: any;
    component.onSave.subscribe(value => (dto = value));
    component.onSubmit();
    return dto;
  };
  const required = {
    cod_animal: 'HLE-H1', nomb_animal: 'Nube', sexo_animal: 'H', cod_raza: 1,
    fec_nacim: new Date(2026, 0, 2), fec_ingreso: new Date(2026, 0, 3)
  };

  it('should require the entry date and limit the code to 10 characters', () => {
    component.animalForm.patchValue({ ...required, fec_ingreso: null, cod_animal: 'HLE-H123456' });
    expect(component.hasError('fec_ingreso')).toBeFalse();
    component.onSubmit();
    expect(component.hasError('fec_ingreso')).toBeTrue();
    expect(component.getErrorMessage('cod_animal')).toBe('Máximo 10 caracteres');
  });

  it('should send the corral, weights, tattoo and notes when creating', () => {
    component.animalForm.patchValue({ ...required, cod_corral: 4, peso_actual: 30, tatuaje: ' T1 ', observac: 'nota' });
    const dto = emitted();
    expect(dto).toEqual(jasmine.objectContaining({ cod_corral: 4, peso_actual: 30, tatuaje: 'T1', observac: 'nota', fec_ingreso: '2026-01-03' }));
    expect('peso_destete' in dto).toBeFalse();
  });

  it('should send null for what was emptied and leave the rest alone when updating', () => {
    fixture.componentRef.setInput('isEditMode', true);
    component.animalForm.patchValue({ ...required, cod_corral: 4, tatuaje: 'T1', observac: 'nota' });
    const corral = component.animalForm.get('cod_corral')!;
    corral.setValue(null);
    corral.markAsDirty();
    const dto = emitted();
    expect(dto.cod_corral).toBeNull();
    expect('tatuaje' in dto).toBeFalse();
    expect('cod_animal' in dto).toBeFalse();
  });

  it('should send null for parents that were removed when updating', () => {
    fixture.componentRef.setInput('isEditMode', true);
    component.animalForm.patchValue({ ...required, cod_finca_padre: 3, cod_padre: 'HLE-M1' });
    component.clearParent('padre');
    const dto = emitted();
    expect(dto).toEqual(jasmine.objectContaining({
      cod_finca_padre: null, cod_padre: null, nombre_padre: null, tatuaje_padre: null, nro_reg_padre: null
    }));
    expect('cod_madre' in dto).toBeFalse();
  });

  it('should send the external parent as text and drop the link when typing', () => {
    component.animalForm.patchValue({ ...required, cod_finca_madre: 3, cod_madre: 'HLE-H2' });
    component.parents.assign('madre', { cod_finca: 3, cod_animal: 'HLE-H2', nomb_animal: 'Luna' } as AnimalDto);
    component.animalForm.get('nombre_madre')?.setValue('Estrella');
    component.animalForm.get('tatuaje_madre')?.setValue('E-12');
    const dto = emitted();
    expect(dto).toEqual(jasmine.objectContaining({ nombre_madre: 'Estrella', tatuaje_madre: 'E-12' }));
    expect('cod_madre' in dto).toBeFalse();
    expect(component.parents.card('madre')).toBeNull();
  });

  it('should load the linked parent name once when editing, without reloading in a loop', () => {
    const http = TestBed.inject(HttpTestingController);
    const isFicha = (req: HttpRequest<unknown>) => req.url.includes('/ficha');
    fixture.componentRef.setInput('isEditMode', true);
    fixture.componentRef.setInput('animal', {
      ...required, cod_finca: 1, cod_animal: 'HLE-H1', cod_finca_padre: 1, cod_padre: 'HLE-M3'
    } as unknown as AnimalDto);
    fixture.detectChanges();

    const [ficha, ...extra] = http.match(isFicha);
    expect(extra.length).toBe(0);
    ficha.flush({ status: 'success', data: { padre: { registrado: true, cod_finca: 1, cod_animal: 'HLE-M3', nomb_animal: 'Trueno', tatuaje: 'T-1' }, madre: null } });
    fixture.detectChanges();

    expect(http.match(isFicha).length).toBe(0);
    expect(component.parents.card('padre')?.name).toBe('Trueno');
  });

  it('should offer the corrals compatible with the sex', () => {
    const corrales = ['HEMBRAS', 'MACHOS', 'CRIAS', 'GENERAL'].map((tipo, value) => ({ label: tipo, value, tipo }));
    fixture.componentRef.setInput('catalogOptions', { corrales } as any);
    component.animalForm.patchValue({ sexo_animal: 'M' });
    expect(component.filteredCorrales().map(c => c.label)).toEqual(['MACHOS', 'CRIAS', 'GENERAL']);
    component.animalForm.patchValue({ sexo_animal: 'H' });
    expect(component.filteredCorrales().map(c => c.label)).toEqual(['HEMBRAS', 'CRIAS', 'GENERAL']);
  });

  it('should include the 7 additional identification fields when creating and clear them as null when emptied on update', () => {
    const extraFields = {
      tatuaje_oreja_izq: ' IZQ-1 ',
      tatuaje_oreja_der: ' DER-2 ',
      tatuaje_cola: ' COL-3 ',
      info_orejas: ' Pendulares ',
      info_cuernos: ' Descornado ',
      tipo_registro: ' Puro ',
      aretes: ' AR-10 ',
    };
    component.animalForm.patchValue({ ...required, ...extraFields });
    const createDto = emitted();
    expect(createDto).toEqual(jasmine.objectContaining({
      tatuaje_oreja_izq: 'IZQ-1',
      tatuaje_oreja_der: 'DER-2',
      tatuaje_cola: 'COL-3',
      info_orejas: 'Pendulares',
      info_cuernos: 'Descornado',
      tipo_registro: 'Puro',
      aretes: 'AR-10',
    }));

    fixture.componentRef.setInput('isEditMode', true);
    for (const field of ['tatuaje_oreja_izq', 'info_orejas', 'aretes']) {
      const control = component.animalForm.get(field)!;
      control.setValue('');
      control.markAsDirty();
    }
    const updateDto = emitted();
    expect(updateDto.tatuaje_oreja_izq).toBeNull();
    expect(updateDto.info_orejas).toBeNull();
    expect(updateDto.aretes).toBeNull();
    expect('tatuaje_oreja_der' in updateDto).toBeFalse();
  });

  it('should enforce maxLength 11 on ear/tail tattoos and 200 on info/aretes/tipo_registro', () => {
    component.animalForm.patchValue({
      ...required,
      tatuaje_oreja_izq: '123456789012',
      tatuaje_oreja_der: '123456789012',
      tatuaje_cola: '123456789012',
      info_orejas: 'a'.repeat(201),
      info_cuernos: 'b'.repeat(201),
      tipo_registro: 'c'.repeat(201),
      aretes: 'd'.repeat(201),
    });
    component.onSubmit();

    for (const field of ['tatuaje_oreja_izq', 'tatuaje_oreja_der', 'tatuaje_cola']) {
      expect(component.getErrorMessage(field)).toBe('Máximo 11 caracteres');
    }
    for (const field of ['info_orejas', 'info_cuernos', 'tipo_registro', 'aretes']) {
      expect(component.getErrorMessage(field)).toBe('Máximo 200 caracteres');
    }
  });
});
