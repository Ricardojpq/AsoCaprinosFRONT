import { Component, OnInit, ViewChild, OnDestroy, inject } from '@angular/core';
import { FarmContextService } from '@core/services/farm-context.service';
import { formatDateLocal, parseDateLocal } from '@core/utils/date-utils';
import { firstValueFrom, BehaviorSubject, Subject } from 'rxjs';
import {
  takeUntil,
  debounceTime,
  distinctUntilChanged,
  filter,
} from 'rxjs/operators';
import { MembersService, MemberQueryParams } from './services/members-service';
import { MemberDto, MemberCreateDto, MemberUpdateDto, PaginatedMembersDto } from './models/DTOs';
import { LaravelPaginationResponse } from '../../shared/models/base-catalog-entity.interface';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Table, TableModule } from 'primeng/table';
import { ReactiveFormsModule, FormBuilder, FormGroup, ValidatorFn, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { FileUploadModule } from 'primeng/fileupload';
import { DialogModule } from 'primeng/dialog';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TagModule } from 'primeng/tag';
import { ToolbarModule } from 'primeng/toolbar';
import { ToastModule } from 'primeng/toast';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import {
  LucideAngularModule,
  Pencil,
  Trash2,
  Plus,
  Search,
  X,
} from 'lucide-angular';
import { TextareaModule } from 'primeng/textarea';
import { DatePipe } from '@angular/common';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { TooltipModule } from 'primeng/tooltip';
import { DatePickerModule } from 'primeng/datepicker';
import { FarmsTableComponent } from '../animals/components/farms-table/farms-table.component';
import { MembersTable, SocioSelectionDto } from '../farms/components/members-table/members-table';
import { FincaDto } from '../farms/models/finca.dto';

@Component({
  selector: 'app-members',
  templateUrl: './members.html', 
  styleUrl: './members.css',
  providers: [MessageService, ConfirmationService, DatePipe],
  imports: [
    ReactiveFormsModule,
    ButtonModule,
    FileUploadModule,
    DialogModule,
    ConfirmDialogModule,
    TableModule,
    TagModule,
    ToolbarModule,
    ToastModule,
    InputTextModule,
    SelectModule,
    LucideAngularModule,
    TextareaModule,
    IconFieldModule,
    InputIconModule,
    TooltipModule,
    DatePickerModule,
    FarmsTableComponent,
    MembersTable,
  ],
})
export class Members implements OnInit, OnDestroy {
  readonly trashIcon = Trash2;
  readonly pencilIcon = Pencil;
  readonly plusIcon = Plus;
  readonly searchIcon = Search;
  readonly xIcon = X;

  private destroy$ = new Subject<void>();
  private searchSubject = new Subject<string>();

  // Data
  members: MemberDto[] = [];
  
  // Forms
  memberForm!: FormGroup;
  
  // UI State
  memberDialog = false;
  isEditMode = false;
  cols: any[] = [];
  loading = false;
  saving = false;
  submitted = false;
  showFarmsTable = false;
  // Persona ya registrada elegida en la tabla de socios (en vez de escribir una nueva)
  showPersonTable = false;
  existingPerson: SocioSelectionDto | null = null;
  selectedFarmLabel = '';
  admissionDateLabel = '';
  readonly today = new Date();
  totalRecords = 0;
  page = 1;
  perPage = 10;
  sortField = 'ced_socio';
  sortOrder: 'asc' | 'desc' = 'asc';
  filters: Partial<MemberQueryParams> = {};
  globalFilterValue = '';
  @ViewChild('dt') dt!: Table;

  // Opciones para los selects
  statusOptions = [
    { label: 'Activo', value: 'A' },
    { label: 'Inactivo', value: 'I' },
  ];

  activeOptions = [
    { label: 'Activo', value: true },
    { label: 'Inactivo', value: false },
  ];

  sexoOptions = [
    { label: 'Masculino', value: 'M' },
    { label: 'Femenino', value: 'F' },
  ];

  // Current member for editing
  currentMember: MemberDto | null = null;

  // Servicio de contexto de finca
  private farmContext = inject(FarmContextService);

  constructor(
    private fb: FormBuilder,
    private membersService: MembersService,
    private messageService: MessageService,
    private confirmationService: ConfirmationService
  ) {
    this.initializeForm();
  }

  ngOnInit() {
    this.cols = [
      { field: 'ced_socio', header: 'Cédula' },
      { field: 'nom_persona', header: 'Nombre' },
      { field: 'ape_persona', header: 'Apellido' },
      { field: 'tel_persona', header: 'Teléfono' },
      { field: 'dir_persona', header: 'Dirección' },
      { field: 'email_persona', header: 'Email' },
      { field: 'estatus_socio', header: 'Estado' },
    ];

    // Configurar el debounce de búsqueda
    this.setupSearchDebounce();
    this.loadMembers();
  }

  private initializeForm() {
    this.memberForm = this.fb.group({
      // Campos requeridos según backend
      ced_socio: ['', [Validators.required, Validators.maxLength(10)]],
      cod_finca: [null as number | null, [Validators.required]],
      
      // Campos opcionales del socio
      estatus_socio: ['A'],
      observaciones: ['', [Validators.maxLength(500)]],
      
      // Campos obligatorios de persona
      nom_persona: ['', [Validators.required, Validators.maxLength(50)]],
      ape_persona: ['', [Validators.required, Validators.maxLength(50)]],
      tel_persona: ['', [Validators.required, Validators.maxLength(20)]],
      fec_nacim: ['', [Validators.required]],
      sexo_persona: ['', [Validators.required]],

      // Campos opcionales de persona
      email_persona: ['', [Validators.email, Validators.maxLength(80)]],
      dir_persona: ['', [Validators.maxLength(200)]],
      cod_pais: [null],
      cod_estado: [null],
      cod_municipio: [null],
      cod_ciudad: [null]
    });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private setupSearchDebounce() {
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      filter(searchTerm => searchTerm === '' || searchTerm.length >= 1),
      takeUntil(this.destroy$)
    ).subscribe(searchTerm => {
      this.performSearch(searchTerm);
    });
  }

  private performSearch(searchTerm: string) {
    if (searchTerm.trim()) {
      this.searchMembers();
    } else {
      this.loadMembers();
    }
  }

  searchMembers() {
    if (this.globalFilterValue.trim()) {
      this.loading = true;
      this.membersService.searchMembers(this.globalFilterValue, this.perPage)
        .subscribe({
          next: (response: LaravelPaginationResponse<MemberDto>) => {
            this.members = response.data;
            this.totalRecords = response.total;
            this.loading = false;
          },
          error: (error: any) => {
            console.error('Error searching members:', error);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Error en la búsqueda'
            });
            this.loading = false;
          }
        });
    }
  }

  clearSearch() {
    this.globalFilterValue = '';
    this.page = 1;
    this.searchSubject.next('');
  }

  loadMembers(event?: any) {
    this.loading = true;
    // Si viene evento de PrimeNG Table (paginación, sort, filtro)
    if (event) {
      this.page = Math.floor(event.first / event.rows) + 1;
      this.perPage = event.rows;
      if (event.sortField) {
        this.sortField = event.sortField;
        this.sortOrder = event.sortOrder === 1 ? 'asc' : 'desc';
      }
      // Filtros globales
      if (event.filters) {
        this.filters = {};
        Object.keys(event.filters).forEach((key) => {
          const val = event.filters[key]?.value;
          if (val) this.filters[key] = val;
        });
      }
    }
    const query: MemberQueryParams = {
      per_page: this.perPage as 10 | 25 | 50 | 100,
      sort_by: this.sortField as 'ced_socio' | 'cod_finca' | 'estatus_socio' | 'fec_ingreso' | 'created_at' | 'nom_persona' | 'ape_persona' | 'tel_persona' | 'email_persona',
      sort_dir: this.sortOrder,
      ...this.filters,
      // Filtrar por finca seleccionada
      ...this.farmContext.getFarmQueryParams(),
    };
    this.membersService.getMembers$(query).subscribe({
      next: (res) => {
        this.members = res.data || [];
        this.totalRecords = res.total;
        this.loading = false;
      },
      error: (error) => {
        console.error('Error loading members:', error);
        this.members = [];
        this.totalRecords = 0;
        this.loading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al cargar los socios',
          life: 3000,
        });
      },
    });
  }

  onTableLazyLoad(event: any) {
    this.loadMembers(event);
  }

  onGlobalFilter(event: any) {
    this.globalFilterValue = event.target.value;
    this.page = 1;
    this.searchSubject.next(this.globalFilterValue);
  }

  openNew() {
    this.memberForm.reset({
      ced_socio: '',
      cod_finca: null,
      estatus_socio: 'A',
      observaciones: '',
      nom_persona: '',
      ape_persona: '',
      tel_persona: '',
      email_persona: '',
      dir_persona: '',
      sexo_persona: '',
      fec_nacim: '',
      cod_pais: null,
      cod_estado: null,
      cod_municipio: null,
      cod_ciudad: null
    });
    this.selectedFarmLabel = '';
    this.admissionDateLabel = '';
    this.existingPerson = null;
    this.setPersonDataRequired(true);
    this.isEditMode = false;
    this.currentMember = null;
    this.memberDialog = true;
    this.submitted = false;
  }

  editMember(member: MemberDto) {
    this.currentMember = member;
    
    // Convertir fechas de string a Date para PrimeNG DatePicker
    const fecIngreso = member.fec_ingreso ? parseDateLocal(member.fec_ingreso) : null;
    const fecNacim = member.persona?.fnac_persona ? parseDateLocal(member.persona.fnac_persona) : null;
    
    this.memberForm.patchValue({
      ced_socio: member.ced_socio,
      cod_finca: member.cod_finca ?? null,
      estatus_socio: member.estatus_socio || 'A',
      observaciones: member.observaciones || '',
      nom_persona: member.persona?.nom_persona || '',
      ape_persona: member.persona?.ape_persona || '',
      tel_persona: member.persona?.tlf_persona || member.persona?.cel_persona || '',
      email_persona: member.persona?.email_persona || '',
      dir_persona: member.persona?.dir_persona || '',
      sexo_persona: member.persona?.sexo_persona || '',
      fec_nacim: fecNacim,
      cod_pais: null,
      cod_estado: null,
      cod_municipio: null,
      cod_ciudad: null
    });
    this.selectedFarmLabel = member.finca ? this.farmLabel(member.finca) : String(member.cod_finca ?? '');
    this.admissionDateLabel = fecIngreso
      ? fecIngreso.toLocaleDateString('es-VE', { day: '2-digit', month: '2-digit', year: 'numeric' })
      : 'Sin registrar';
    this.isEditMode = true;
    this.memberDialog = true;
    this.submitted = false;
  }

  deleteMember(member: MemberDto) {
    this.confirmationService.confirm({
      message: `¿Seguro que deseas eliminar el socio con cédula ${member.ced_socio}?`,
      header: 'Confirmar',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.loading = true;
        this.membersService
          .deleteMember$(member.ced_socio, member.cod_finca)
          .subscribe({
            next: () => {
              this.loadMembers();
              this.loading = false;
              this.messageService.add({
                severity: 'success',
                summary: 'Eliminado',
                detail: 'Socio eliminado',
                life: 3000,
              });
            },
            error: (error) => {
              console.error('Error deleting member:', error);
              this.loading = false;
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: 'Error al eliminar el socio',
                life: 3000,
              });
            },
          });
      },
    });
  }

  // Método eliminado - ya no se usa bulk delete

  /** La persona ya existe: sus datos no se escriben, se asocia tal cual a la finca. */
  onPersonSelected(person: SocioSelectionDto) {
    this.existingPerson = person;
    this.memberForm.patchValue({
      ced_socio: person.ced_socio,
      nom_persona: person.nom_persona,
      ape_persona: person.ape_persona,
      tel_persona: person.tlf_persona ?? '',
    });
    this.setPersonDataRequired(false);
  }

  clearExistingPerson() {
    this.existingPerson = null;
    this.memberForm.patchValue({ ced_socio: '', nom_persona: '', ape_persona: '', tel_persona: '' });
    this.setPersonDataRequired(true);
  }

  private setPersonDataRequired(required: boolean) {
    const validators: Record<string, ValidatorFn[]> = {
      tel_persona: [Validators.maxLength(20)],
      fec_nacim: [],
      sexo_persona: [],
    };
    Object.entries(validators).forEach(([name, rest]) => {
      const control = this.memberForm.get(name);
      control?.setValidators(required ? [Validators.required, ...rest] : rest);
      control?.updateValueAndValidity();
    });
  }

  onFarmSelected(farm: FincaDto) {
    this.memberForm.patchValue({ cod_finca: farm.cod_finca });
    this.selectedFarmLabel = this.farmLabel(farm);
  }

  private farmLabel(farm: { ide_finca?: string; nomb_finca: string }): string {
    return farm.ide_finca ? `${farm.ide_finca} · ${farm.nomb_finca}` : farm.nomb_finca;
  }

  hideDialog() {
    this.memberDialog = false;
    this.memberForm.reset();
    this.existingPerson = null;
    this.setPersonDataRequired(true);
    this.selectedFarmLabel = '';
    this.admissionDateLabel = '';
    this.isEditMode = false;
    this.currentMember = null;
    this.submitted = false;
  }

  // Helper para acceder a los controls del formulario
  get f() {
    return this.memberForm.controls;
  }

  private formatDateForBackend(date: Date | string | null | undefined): string | undefined {
    if (!date) {
      return undefined;
    }

    if (date instanceof Date) {
      return formatDateLocal(date);
    }

    return date.includes('T') ? formatDateLocal(new Date(date)) : date;
  }

  saveMember() {
    this.submitted = true;

    if (this.memberForm.invalid) {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Completa todos los campos obligatorios',
        life: 3000,
      });
      return;
    }

    this.saving = true;
    const formData = this.memberForm.value;

    if (this.isEditMode) {
      // Update - enviar campos que se pueden actualizar
      const updateData: MemberUpdateDto = {
        ced_socio: formData.ced_socio.trim(),
        estatus_socio: formData.estatus_socio,
        observaciones: formData.observaciones,
        // Campos de persona opcionales
        nom_persona: formData.nom_persona,
        ape_persona: formData.ape_persona,
        tel_persona: formData.tel_persona,
        email_persona: formData.email_persona,
        dir_persona: formData.dir_persona,
        sexo_persona: formData.sexo_persona,
        fec_nacim: this.formatDateForBackend(formData.fec_nacim)
      };

      if (!this.currentMember) {
        this.saving = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudo identificar el socio a actualizar',
          life: 3000,
        });
        return;
      }

      

      this.membersService
        .updateMember$(
          this.currentMember.ced_socio,
          updateData,
          this.currentMember.cod_finca!
        )
        .subscribe({
          next: () => {
            this.loadMembers();
            this.memberDialog = false;
            this.saving = false;
            this.messageService.add({
              severity: 'success',
              summary: 'Actualizado',
              detail: 'Socio actualizado',
              life: 3000,
            });
          },
          error: (error: any) => {
            console.error('Error updating member:', error);
            this.saving = false;

            let errorDetail = 'Error al actualizar el socio';
            if (error.error && error.error.message) {
              errorDetail = error.error.message;
            } else if (error.message) {
              errorDetail = error.message;
            }

            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: errorDetail,
              life: 5000,
            });
          },
        });
    } else {
      // Create - enviar todos los campos requeridos
      const createData: MemberCreateDto = {
        ced_socio: formData.ced_socio,
        persona_existente: !!this.existingPerson,
        cod_finca: formData.cod_finca,
        estatus_socio: 'A',
        observaciones: formData.observaciones,
        // Campos opcionales de persona para crear si no existe
        nom_persona: formData.nom_persona,
        ape_persona: formData.ape_persona,
        tel_persona: formData.tel_persona,
        email_persona: formData.email_persona,
        dir_persona: formData.dir_persona,
        sexo_persona: formData.sexo_persona,
        fec_nacim: this.formatDateForBackend(formData.fec_nacim),
        cod_pais: formData.cod_pais,
        cod_estado: formData.cod_estado,
        cod_municipio: formData.cod_municipio,
        cod_ciudad: formData.cod_ciudad
      };

      this.membersService.addMember$(createData).subscribe({
        next: () => {
          this.loadMembers();
          this.memberDialog = false;
          this.saving = false;
          this.messageService.add({
            severity: 'success',
            summary: 'Creado',
            detail: 'Socio creado',
            life: 3000,
          });
        },
        error: (error: any) => {
          console.error('Error creating member:', error);
          this.saving = false;

          let errorDetail = 'Error al crear el socio';
          if (error.error && error.error.message) {
            errorDetail = error.error.message;
          } else if (error.message) {
            errorDetail = error.message;
          }

          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: errorDetail,
            life: 5000,
          });
        },
      });
    }
  }
}
