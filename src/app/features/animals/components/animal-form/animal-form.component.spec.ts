import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { AnimalFormComponent } from './animal-form.component';
import { FarmContextService } from '@core/services/farm-context.service';
import { MessageService } from 'primeng/api';
import { signal } from '@angular/core';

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

  it('should offer the corrals compatible with the sex', () => {
    const corrales = ['HEMBRAS', 'MACHOS', 'CRIAS', 'GENERAL'].map((tipo, value) => ({ label: tipo, value, tipo }));
    fixture.componentRef.setInput('catalogOptions', { corrales } as any);
    component.animalForm.patchValue({ sexo_animal: 'M' });
    expect(component.filteredCorrales().map(c => c.label)).toEqual(['MACHOS', 'CRIAS', 'GENERAL']);
    component.animalForm.patchValue({ sexo_animal: 'H' });
    expect(component.filteredCorrales().map(c => c.label)).toEqual(['HEMBRAS', 'CRIAS', 'GENERAL']);
  });
});
