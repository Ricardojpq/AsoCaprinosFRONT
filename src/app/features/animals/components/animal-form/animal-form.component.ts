import { Component, DestroyRef, effect, input, output, OnInit, inject, computed, signal, untracked, Signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { TabsModule } from 'primeng/tabs';
import { DatePickerModule } from 'primeng/datepicker';
import { TextareaModule } from 'primeng/textarea';
import { MessageService } from 'primeng/api';

import { AnimalDto } from '../../models/DTOs/animal';
import { AnimalCreateDto } from '../../models/DTOs/animal-create';
import { AnimalUpdateDto } from '../../models/DTOs/animal-update';
import { CatalogOptions } from '../../models/interfaces/catalog-options.interface';
import { FincaDto } from '../../../farms/models/finca.dto';
import { FarmsService } from '../../../farms/Services/farms-service';
import { FarmContextService } from '../../../../core/services/farm-context.service';
import { parseDateLocal } from '../../../../core/utils/date-utils';
import { AnimalsService } from '../../services/animals-service';
import { ParentLinks } from './parent-links';
import { buildParentPayload, withoutNulls } from '../../utils/parent-payload';
import { PARENT_ROLES, ParentRole } from '../../utils/parent-roles';
import { ParentPickerCardComponent } from '../parent-picker-card/parent-picker-card.component';
import { GenealogyPreviewComponent } from '../genealogy-preview/genealogy-preview.component';
import { PreviewChild } from '../genealogy-preview/preview-tree';
import { previewChildSignal } from './preview-child';

@Component({
  selector: 'app-animal-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    SelectModule,
    DatePickerModule,
    TextareaModule,
    TabsModule,
    ParentPickerCardComponent,
    GenealogyPreviewComponent,
  ],
  templateUrl: './animal-form.component.html',
  styleUrl: './animal-form.component.css'
})
export class AnimalFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private fincaContextService = inject(FarmContextService);
  private farmsService = inject(FarmsService);
  private animalsService = inject(AnimalsService);

  readonly parentRoles = PARENT_ROLES;
  parents!: ParentLinks;
  previewChild!: Signal<PreviewChild>;

  // Inputs
  readonly animal = input<AnimalDto | null>(null);
  readonly isEditMode = input<boolean>(false);
  readonly catalogOptions = input<CatalogOptions | null>(null);
  readonly selectedPadre = input<AnimalDto | null>(null);
  readonly selectedMadre = input<AnimalDto | null>(null);
  readonly selectedBreederFarm = input<FincaDto | null>(null);

  // Outputs
  readonly onSave = output<AnimalCreateDto | AnimalUpdateDto>();
  readonly onCancel = output<void>();
  readonly onSelectCriador = output<void>();
  readonly onSelectPropietario = output<void>();
  readonly onSelectPadre = output<void>();
  readonly onSelectMadre = output<void>();
  readonly onClearPadre = output<void>();
  readonly onClearMadre = output<void>();

  animalForm!: FormGroup;
  private readonly sexo = signal<string | null>('M');
  submitted = false;

  // Fincas seleccionadas (vendrán del componente padre)
  selectedCriadorFinca: FincaDto | null = null;
  selectedPropietarioFinca: FincaDto | null = null;

  private messageService = inject(MessageService);
  private destroyRef = inject(DestroyRef);

  constructor() {
    this.initializeForm();
    this.parents = new ParentLinks(this.animalForm, this.animalsService, this.destroyRef, role => this.emitParentCleared(role));
    this.previewChild = previewChildSignal(this.animalForm);

    // Effect para cargar datos cuando se edita
    effect(() => {
      const animalData = this.animal();
      if (animalData && this.isEditMode()) {
        untracked(() => this.loadAnimalData(animalData));
      }
    });

    // Effect para actualizar padre seleccionado
    effect(() => {
      const padre = this.selectedPadre();
      if (padre) {
        untracked(() => this.parents.assign('padre', padre));
      }
    });

    // Effect para actualizar madre seleccionada
    effect(() => {
      const madre = this.selectedMadre();
      if (madre) {
        untracked(() => this.parents.assign('madre', madre));
      }
    });

    // Effect para actualizar la finca criadora seleccionada
    effect(() => {
      const breederFarm = this.selectedBreederFarm();
      if (breederFarm) {
        this.animalForm.patchValue({
          cod_criador: breederFarm.cod_finca,
          nombre_criador: breederFarm.nomb_finca,
          criador_externo: '',
          nomb_criador_externo: ''
        });
      }
    });

    // Sincronizar cod_finca_actual con cod_finca.
    // takeUntilDestroyed evita memory leak al destruir el componente.
    // emitEvent: false evita disparar valueChanges del campo sincronizado (flujos circulares).
    this.animalForm.get('cod_finca')?.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(codFinca => {
        if (codFinca && !this.animalForm.get('cod_finca_actual')?.value) {
          this.animalForm.patchValue({ cod_finca_actual: codFinca }, { emitEvent: false });
        }
      });

    this.animalForm.get('sexo_animal')?.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(sexo => this.sexo.set(sexo));

    // El nombre de la finca criadora es obligatorio cuando se escriben las siglas de un criador externo.
    this.animalForm.get('criador_externo')?.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(siglas => {
        const nombre = this.animalForm.get('nomb_criador_externo');
        nombre?.setValidators(siglas?.trim() ? [Validators.required] : []);
        nombre?.updateValueAndValidity({ emitEvent: false });
      });
  }

  ngOnInit(): void {
    // Inicialización adicional si es necesaria
  }

  /**
   * Corrales filtrados por sexo (P2-02: validación M+H en frontend).
   * Macho → MACHOS, CRIAS, GENERAL. Hembra → HEMBRAS, CRIAS, GENERAL.
   */
  readonly filteredCorrales = computed(() => {
    const corrales = this.catalogOptions()?.corrales || [];
    const sexo = this.sexo();
    if (!sexo) return corrales;
    if (sexo === 'M') {
      return corrales.filter(c => c.tipo === 'MACHOS' || c.tipo === 'CRIAS' || c.tipo === 'GENERAL');
    }
    return corrales.filter(c => c.tipo === 'HEMBRAS' || c.tipo === 'CRIAS' || c.tipo === 'GENERAL');
  });

  /**
   * Inicializa el formulario con todas las validaciones
   */
  private initializeForm(): void {
    this.animalForm = this.fb.group({
      // === INFORMACIÓN BÁSICA ===
      cod_finca: [{ value: this.fincaContextService.getSelectedFarm(), disabled: true }, [Validators.required]],
      cod_animal: ['', [Validators.required, Validators.maxLength(10)]],
      nomb_animal: ['', [Validators.required, Validators.maxLength(50)]],
      sexo_animal: ['M', [Validators.required]],
      fec_nacim: ['', [Validators.required]],
      fec_ingreso: ['', [Validators.required]],
      estatus: ['A'],
      imagen: [''],

      // === CATÁLOGOS ===
      cod_raza: [null, [Validators.required]],
      cod_color: [null],
      cod_tipo_pelo: [null],
      cod_corral: [null],
      origen: ['N', [Validators.required]],

      // === FINCAS ===
      cod_finca_actual: [this.fincaContextService.getSelectedFarm(), [Validators.required]],
      cod_criador: [null],
      criador_externo: [''],
      nomb_criador_externo: ['', [Validators.maxLength(100)]],
      siglas_criador: [''],
      nombre_criador: [''],
      siglas_propietario: [''],
      nombre_propietario: [''],

      // === GENEALOGÍA ===
      cod_finca_padre: [null],
      cod_padre: [''],
      nombre_padre: ['', [Validators.maxLength(100)]],
      tatuaje_padre: ['', [Validators.maxLength(50)]],
      cri_padre: [''],
      nro_reg_padre: [''],
      cod_aso_padre: [''],
      padre_aso: [''],
      pru_aso_padre: [''],

      cod_finca_madre: [null],
      cod_madre: [''],
      nombre_madre: ['', [Validators.maxLength(100)]],
      tatuaje_madre: ['', [Validators.maxLength(50)]],
      cri_madre: [''],
      nro_reg_madre: [''],
      cod_aso_madre: [''],
      madre_aso: [''],
      pru_aso_madre: [''],

      // === PESOS Y MEDIDAS ===
      peso_actual: [0, [Validators.min(0)]],
      peso_al_nacer: [0, [Validators.min(0)]],
      peso_destete: [0, [Validators.min(0)]],
      fec_destete: [''],

      // === TATUAJES E IDENTIFICACIÓN ===
      tatuaje: [''],
      tatuaje_oreja_izq: ['', [Validators.maxLength(11)]],
      tatuaje_oreja_der: ['', [Validators.maxLength(11)]],
      tatuaje_cola: ['', [Validators.maxLength(11)]],

      // === REPRODUCCIÓN ===
      tipo_concepcion: ['M'],
      tipo_parto: ['S'],
      material_genetico: ['A'],
      protocolo_importacion: ['S'],

      // === COMPOSICIÓN RACIAL ===
      codigo_aso: [''],
      p_sangre: [''],
      porcen_sangre: [0, [Validators.min(0), Validators.max(100)]],
      nomb_sangre: ['', [Validators.maxLength(100)]],
      nro_registro_cla: ['', [Validators.maxLength(20)]],

      // === INFORMACIÓN ADICIONAL ===
      info_orejas: ['', [Validators.maxLength(200)]],
      info_cuernos: ['', [Validators.maxLength(200)]],
      tipo_registro: ['', [Validators.maxLength(200)]],
      aretes: ['', [Validators.maxLength(200)]],
      reg_intl: ['', [Validators.maxLength(200)]],
      observac: ['', [Validators.maxLength(100)]],

      // === OTROS ===
      precio_con_igv: [0, [Validators.min(0)]],
      stock_minimo: [0, [Validators.min(0)]]
    });
  }

  /**
   * Carga los datos del animal en el formulario para edición
   */
  private loadAnimalData(animal: AnimalDto): void {
    this.animalForm.patchValue({
      cod_finca: animal.cod_finca,
      cod_animal: animal.cod_animal,
      nomb_animal: animal.nomb_animal,
      sexo_animal: animal.sexo_animal,
      fec_nacim: this.formatDateForInput(animal.fec_nacim),
      fec_ingreso: this.formatDateForInput(animal.fec_ingreso),
      estatus: animal.estatus,
      imagen: animal.imagen,
      cod_raza: animal.cod_raza,
      cod_color: animal.cod_color,
      cod_tipo_pelo: animal.cod_tipo_pelo,
      cod_corral: animal.cod_corral,
      origen: animal.origen,
      cod_finca_actual: animal.cod_finca_actual,
      cod_criador: animal.cod_criador,
      cod_finca_padre: animal.cod_finca_padre,
      cod_padre: animal.cod_padre,
      cod_finca_madre: animal.cod_finca_madre,
      cod_madre: animal.cod_madre,
      peso_actual: animal.peso_actual,
      peso_al_nacer: animal.peso_al_nacer,
      peso_destete: animal.peso_destete,
      fec_destete: this.formatDateForInput(animal.fec_destete),
      tatuaje: animal.tatuaje,
      tatuaje_oreja_izq: animal.tatuaje_oreja_izq,
      tatuaje_oreja_der: animal.tatuaje_oreja_der,
      tatuaje_cola: animal.tatuaje_cola,
      tipo_concepcion: animal.tipo_concepcion,
      tipo_parto: animal.tipo_parto,
      material_genetico: animal.material_genetico,
      codigo_aso: animal.codigo_aso,
      p_sangre: animal.p_sangre,
      porcen_sangre: animal.porcen_sangre,
      nomb_sangre: animal.nomb_sangre,
      nro_registro_cla: animal.nro_registro_cla,
      info_orejas: animal.info_orejas,
      info_cuernos: animal.info_cuernos,
      tipo_registro: animal.tipo_registro,
      aretes: animal.aretes,
      reg_intl: animal.reg_intl,
      observac: animal.observac
    });

    this.loadBreederFarmName(animal);
    this.parents.load(animal);

    // Deshabilitar campos que no se pueden editar
    this.animalForm.get('cod_finca')?.disable();
    this.animalForm.get('cod_animal')?.disable();
  }

  /**
   * Resuelve el criador para mostrarlo en el formulario: la finca enlazada en cod_criador
   * o, cuando el criador es externo, sus siglas (criador_externo) y el nombre de su finca.
   */
  private loadBreederFarmName(animal: AnimalDto): void {
    const breederFarmId = animal.cod_criador;

    if (!breederFarmId) {
      this.animalForm.patchValue({
        nombre_criador: '',
        criador_externo: animal.criador_externo ?? '',
        nomb_criador_externo: animal.nomb_criador_externo ?? ''
      });
      return;
    }

    const criador = animal.criador;
    if (criador?.nomb_finca && Number(criador.cod_finca) === Number(breederFarmId)) {
      this.animalForm.patchValue({ nombre_criador: criador.nomb_finca });
      return;
    }

    this.farmsService
      .getFarm$(breederFarmId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (finca) => this.animalForm.patchValue({ nombre_criador: finca.nomb_finca }),
        error: () => this.animalForm.patchValue({ nombre_criador: `Finca ${breederFarmId}` })
      });
  }

  /**
   * Convierte la fecha del API (YYYY-MM-DD) al Date local que muestra p-datepicker
   */
  private formatDateForInput(dateString: string | null | undefined): Date | null {
    return dateString && /^\d{4}-\d{2}-\d{2}/.test(dateString) ? parseDateLocal(dateString) : null;
  }

  /**
   * Maneja el envío del formulario
   */
  onSubmit(): void {
    this.submitted = true;

    if (this.animalForm.invalid) {
      console.error('Formulario inválido. Errores:');
      const invalidFields: string[] = [];
      Object.keys(this.animalForm.controls).forEach(key => {
        const control = this.animalForm.get(key);
        if (control?.invalid) {
          console.error(`- ${key}:`, control.errors);
          invalidFields.push(key);
        }
      });
      
      this.messageService.add({
        severity: 'error',
        summary: 'Formulario incompleto',
        detail: `Por favor complete los campos requeridos. Campos faltantes: ${invalidFields.length}`,
        life: 5000
      });
      
      this.markFormGroupTouched();
      return;
    }

    const formValue = this.animalForm.getRawValue();

    if (this.isEditMode()) {
      const updateDto: AnimalUpdateDto = this.buildUpdateDto(formValue);
      this.onSave.emit(updateDto);
    } else {
      const createDto: AnimalCreateDto = this.buildCreateDto(formValue);
      this.onSave.emit(createDto);
    }
  }

  /**
   * Convierte un objeto Date a string YYYY-MM-DD
   */
  private formatDateToString(date: Date | string | null | undefined): string | undefined {
    if (!date) return undefined;
    
    // Si ya es string, retornarlo
    if (typeof date === 'string') return date;
    
    // Si es Date, convertir a YYYY-MM-DD
    if (date instanceof Date) {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
    
    return undefined;
  }

  /**
   * Construye el DTO para crear un animal
   */
  private buildCreateDto(formValue: any): AnimalCreateDto {
    const dto: any = {
      cod_finca: formValue.cod_finca,
      cod_animal: formValue.cod_animal,
      nomb_animal: formValue.nomb_animal,
      sexo_animal: formValue.sexo_animal,
      cod_raza: formValue.cod_raza,
      cod_color: formValue.cod_color || 1, // Valor por defecto si está vacío
      cod_tipo_pelo: formValue.cod_tipo_pelo || 1, // Valor por defecto si está vacío
      fec_nacim: this.formatDateToString(formValue.fec_nacim),
      estatus: formValue.estatus,
      origen: formValue.origen
    };

    // Agregar campos opcionales solo si tienen valor
    if (formValue.fec_ingreso) dto.fec_ingreso = this.formatDateToString(formValue.fec_ingreso);
    if (formValue.cod_finca_actual) dto.cod_finca_actual = formValue.cod_finca_actual;
    if (formValue.cod_finca_padre) dto.cod_finca_padre = formValue.cod_finca_padre;
    if (formValue.cod_padre) dto.cod_padre = formValue.cod_padre;
    if (formValue.cod_finca_madre) dto.cod_finca_madre = formValue.cod_finca_madre;
    if (formValue.cod_madre) dto.cod_madre = formValue.cod_madre;
    for (const role of PARENT_ROLES) {
      Object.assign(dto, withoutNulls(buildParentPayload(formValue, role)));
    }
    if (formValue.cod_corral) dto.cod_corral = formValue.cod_corral;
    if (formValue.tatuaje?.trim()) dto.tatuaje = formValue.tatuaje.trim();
    for (const field of ['tatuaje_oreja_izq', 'tatuaje_oreja_der', 'tatuaje_cola', 'info_orejas', 'info_cuernos', 'tipo_registro', 'aretes']) {
      const value = formValue[field]?.trim();
      if (value) dto[field] = value;
    }
    if (formValue.observac?.trim()) dto.observac = formValue.observac.trim();
    for (const field of ['peso_actual', 'peso_al_nacer', 'peso_destete']) {
      if (formValue[field]) dto[field] = formValue[field];
    }
    if (formValue.fec_destete) dto.fec_destete = this.formatDateToString(formValue.fec_destete);
    if (formValue.origen) dto.origen = formValue.origen;
    if (formValue.cod_criador) {
      dto.cod_criador = formValue.cod_criador;
    } else if (formValue.criador_externo?.trim()) {
      dto.es_criador_externo = true;
      dto.criador_externo = formValue.criador_externo.trim().toUpperCase();
      dto.nomb_criador_externo = formValue.nomb_criador_externo?.trim() || undefined;
    }
    if (formValue.nro_registro_cla) dto.nro_registro_cla = formValue.nro_registro_cla;
    if (formValue.reg_intl?.trim()) dto.reg_intl = formValue.reg_intl.trim();
    if (formValue.nomb_sangre) dto.nomb_sangre = formValue.nomb_sangre;
    if (formValue.porcen_sangre !== null && formValue.porcen_sangre !== undefined) {
      dto.porcen_sangre = formValue.porcen_sangre;
    }
    return dto;
  }

  /**
   * Construye el DTO para actualizar un animal
   */
  private buildUpdateDto(formValue: any): AnimalUpdateDto {
    const createDto = this.buildCreateDto(formValue);
    const { cod_finca, cod_animal, ...rest } = createDto;
    const updateData: any = rest;

    // Van explícitos aunque estén vacíos: es la única forma de corregir o quitar el criador.
    const externalBreeder = formValue.cod_criador ? '' : formValue.criador_externo?.trim();
    updateData.cod_criador = formValue.cod_criador || null;
    updateData.es_criador_externo = !!externalBreeder;
    updateData.criador_externo = externalBreeder ? externalBreeder.toUpperCase() : null;
    updateData.nomb_criador_externo = externalBreeder ? formValue.nomb_criador_externo?.trim() || null : null;
    updateData.reg_intl = formValue.reg_intl?.trim() || null;
    // Solo viaja lo que el usuario cambió; lo que vació va como null.
    for (const field of ['cod_corral', 'tatuaje', 'tatuaje_oreja_izq', 'tatuaje_oreja_der', 'tatuaje_cola', 'info_orejas', 'info_cuernos', 'tipo_registro', 'aretes', 'observac', 'peso_actual', 'peso_al_nacer', 'peso_destete', 'fec_destete']) {
      if (this.animalForm.get(field)?.dirty) updateData[field] ??= null;
      else delete updateData[field];
    }
    for (const role of PARENT_ROLES) {
      const parent = buildParentPayload(formValue, role);
      if (this.parents.isTouched(role)) Object.assign(updateData, parent);
      else Object.keys(parent).forEach(field => delete updateData[field]);
    }
    // El sexo decide si el corral es compatible: si cambió, el API debe revalidarlo.
    if (this.animalForm.get('sexo_animal')?.dirty) updateData.cod_corral = formValue.cod_corral || null;

    return updateData as AnimalUpdateDto;
  }

  /**
   * Marca todos los campos como touched para mostrar errores
   */
  private markFormGroupTouched(): void {
    Object.keys(this.animalForm.controls).forEach(key => {
      const control = this.animalForm.get(key);
      control?.markAsTouched();
    });
  }

  /**
   * Cancela la edición/creación
   */
  cancel(): void {
    this.onCancel.emit();
  }

  /**
   * Verifica si un campo tiene error
   */
  hasError(fieldName: string): boolean {
    const field = this.animalForm.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched || this.submitted));
  }

  /**
   * Obtiene el mensaje de error de un campo
   */
  getErrorMessage(fieldName: string): string {
    const field = this.animalForm.get(fieldName);
    if (!field || !field.errors) return '';

    if (field.errors['required']) return 'Este campo es requerido';
    if (field.errors['maxlength']) return `Máximo ${field.errors['maxlength'].requiredLength} caracteres`;
    if (field.errors['min']) return `Valor mínimo: ${field.errors['min'].min}`;
    if (field.errors['max']) return `Valor máximo: ${field.errors['max'].max}`;

    return 'Campo inválido';
  }

  /**
   * Quita el vínculo con la finca para poder corregir el criador: el campo queda
   * como texto libre y se puede escribir o volver a seleccionar otra finca.
   */
  clearCriador(): void {
    this.animalForm.patchValue({
      cod_criador: null,
      nombre_criador: '',
      criador_externo: '',
      nomb_criador_externo: ''
    });
    this.animalForm.get('criador_externo')?.markAsDirty();
  }

  /**
   * Abre el diálogo de selección de finca criadora
   */
  selectCriador(): void {
    this.onSelectCriador.emit();
  }

  /**
   * Abre el diálogo de selección de finca propietaria
   */
  selectPropietario(): void {
    this.onSelectPropietario.emit();
  }

  selectParent(role: ParentRole): void {
    if (role === 'padre') this.selectPadre();
    else this.selectMadre();
  }

  clearParent(role: ParentRole): void {
    this.parents.clear(role);
  }

  private emitParentCleared(role: ParentRole): void {
    if (role === 'padre') this.onClearPadre.emit();
    else this.onClearMadre.emit();
  }

  /**
   * Abre el diálogo de selección de padre
   */
  selectPadre(): void {
    this.onSelectPadre.emit();
  }

  /**
   * Abre el diálogo de selección de madre
   */
  selectMadre(): void {
    this.onSelectMadre.emit();
  }
}
