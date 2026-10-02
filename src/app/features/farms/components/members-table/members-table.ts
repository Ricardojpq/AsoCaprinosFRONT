import { Component, Input, Output, EventEmitter, OnInit, OnDestroy, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { LucideAngularModule, Search, X, Check, User, Users, Star } from 'lucide-angular';
import { ToolbarModule } from 'primeng/toolbar';
import { RadioButtonModule } from 'primeng/radiobutton';
import { PropietarioFincaDto } from '../../models/finca.dto';
import { MembersService, MemberPersonDto, MemberPersonQueryParams } from '../../../members/services/members-service';
import { Subject, BehaviorSubject } from 'rxjs';
import { takeUntil, debounceTime, distinctUntilChanged } from 'rxjs/operators';

export interface SocioSelectionDto {
  ced_socio: string;
  nom_persona: string;
  ape_persona: string;
  tlf_persona?: string;
  finca?: string;
}

export interface PropietarioSelectionResult {
  propietarios: PropietarioFincaDto[];
  ced_principal: string;
}

@Component({
  selector: 'app-members-table',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    ButtonModule,
    InputTextModule,
    DialogModule,
    IconFieldModule,
    InputIconModule,
    LucideAngularModule,
    ToolbarModule,
    RadioButtonModule
  ],
  templateUrl: './members-table.html',
  styleUrl: './members-table.css'
})
export class MembersTable implements OnInit, OnDestroy, OnChanges {
  @Input() visible: boolean = false;
  @Input() title: string = 'Seleccionar Propietarios';
  @Input() selectedOwners: PropietarioFincaDto[] = []; // Propietarios preseleccionados
  /** 'owners': varios propietarios con su principal. 'single': elegir una persona ya registrada. */
  @Input() mode: 'owners' | 'single' = 'owners';
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() socioSelected = new EventEmitter<SocioSelectionDto>();
  @Output() ownersConfirmed = new EventEmitter<PropietarioFincaDto[]>(); // Emite propietarios confirmados

  socios: SocioSelectionDto[] = [];
  selectedSocio: SocioSelectionDto | null = null;
  selectedSocios: SocioSelectionDto[] = []; // Selección múltiple
  cedPrincipal: string = ''; // Cédula del propietario principal
  showPrincipalDialog: boolean = false; // Diálogo para seleccionar principal
  globalFilterValue: string = '';
  totalRecords: number = 0;

  // Properties for real data
  loading: boolean = false;
  page: number = 1;
  perPage: number = 10;
  sortField: string = 'persona.ape_persona';
  sortOrder: string = 'asc';
  
  // Search functionality
  private searchSubject$ = new BehaviorSubject<string>('');
  private destroy$ = new Subject<void>();
  
  // Icons
  readonly searchIcon = Search;
  readonly xIcon = X;
  readonly checkIcon = Check;
  readonly userIcon = User;
  readonly usersIcon = Users;
  readonly starIcon = Star;

  constructor(private membersService: MembersService) {}

  ngOnInit() {
    this.setupSearchPipe();
    this.loadMembers();
  }

  ngOnChanges(changes: SimpleChanges) {
    // Al abrir el diálogo se parte de los propietarios que ya tiene la finca
    if (changes['visible'] && this.visible) {
      this.preselectOwners();
    }
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private setupSearchPipe() {
    this.searchSubject$
      .pipe(
        takeUntil(this.destroy$),
        debounceTime(300),
        distinctUntilChanged()
      )
      .subscribe((searchTerm) => {
        this.globalFilterValue = searchTerm;
        this.page = 1;
        this.loadMembers();
      });
  }

  loadMembers() {
    this.loading = true;
    
    // One row per person: the socios table has one row per farm, so listing it
    // directly repeats whoever is a member of several farms.
    const params: MemberPersonQueryParams = {
      page: this.page,
      per_page: this.perPage as 10 | 25 | 50 | 100,
      sort_by: this.mapSortField(this.sortField),
      sort_dir: this.sortOrder as 'asc' | 'desc',
      search: this.globalFilterValue || undefined
    };

    this.membersService.getMemberPersons$(params).subscribe({
      next: (response) => {
        this.totalRecords = response.total || 0;
        this.socios = this.mapPersonsToSocios(response.data || []);
        this.loading = false;
      },
      error: (error) => {
        console.error('Error loading members:', error);
        this.loading = false;
        this.socios = [];
        this.totalRecords = 0;
      }
    });
  }

  /**
   * Preselecciona los propietarios que ya están en selectedOwners.
   * Se arman desde selectedOwners y no desde la página cargada: la tabla marca
   * las filas por dataKey (ced_socio) en cualquier página, y así confirmar no
   * descarta a los propietarios que no aparecen en la página visible.
   */
  private preselectOwners() {
    this.selectedSocios = (this.selectedOwners ?? []).map(owner => ({
      ced_socio: owner.ced_propietario,
      nom_persona: owner.nom_persona ?? '',
      ape_persona: owner.ape_persona ?? '',
    }));
  }

  /**
   * A person who is a member of several farms comes back once per farm; the
   * selection must hold each cédula only once.
   */
  private uniqueSelectedSocios(): SocioSelectionDto[] {
    const seen = new Set<string>();
    return this.selectedSocios.filter(socio => {
      if (seen.has(socio.ced_socio)) {
        return false;
      }
      seen.add(socio.ced_socio);
      return true;
    });
  }

  private mapSortField(frontendField: string): 'ced_persona' | 'nom_persona' | 'ape_persona' {
    const fieldMapping: Record<string, 'ced_persona' | 'nom_persona' | 'ape_persona'> = {
      'ced_socio': 'ced_persona',
      'persona.nom_persona': 'nom_persona',
      'persona.ape_persona': 'ape_persona',
    };

    return fieldMapping[frontendField] || 'ape_persona';
  }

  private mapPersonsToSocios(persons: MemberPersonDto[]): SocioSelectionDto[] {
    return persons.map(person => ({
      ced_socio: person.ced_socio,
      nom_persona: person.nom_persona || '',
      ape_persona: person.ape_persona || '',
      tlf_persona: person.telefono || '',
      finca: person.fincas.map(f => f.nomb_finca).join(', ')
    }));
  }

  onGlobalFilter(event: any) {
    const searchTerm = (event.target as HTMLInputElement).value;
    this.searchSubject$.next(searchTerm);
  }

  clearSearch() {
    this.searchSubject$.next('');
  }

  onTableLazyLoad(event: any) {
    this.page = (event.first / event.rows) + 1;
    this.perPage = event.rows;
    
    if (event.sortField) {
      this.sortField = event.sortField;
      this.sortOrder = event.sortOrder === 1 ? 'asc' : 'desc';
    }
    
    this.loadMembers();
  }

  onSelectionChange(value: SocioSelectionDto | SocioSelectionDto[] | null) {
    if (this.mode === 'single') {
      this.selectedSocio = (value as SocioSelectionDto | null) ?? null;
    } else {
      this.selectedSocios = (value as SocioSelectionDto[] | null) ?? [];
    }
  }

  onRowSelect(event: any) {
    this.selectedSocio = event.data;
  }

  onRowUnselect(event: any) {
    this.selectedSocio = null;
  }

  selectSocio() {
    if (this.selectedSocio) {
      this.socioSelected.emit(this.selectedSocio);
      this.hideDialog();
    }
  }

  hideDialog() {
    this.visible = false;
    this.visibleChange.emit(false);
    this.selectedSocio = null;
    this.selectedSocios = [];
    this.cedPrincipal = '';
    this.showPrincipalDialog = false;
  }

  // Método para confirmar selección múltiple
  confirmSelection() {
    this.selectedSocios = this.uniqueSelectedSocios();

    if (this.selectedSocios.length === 0) {
      return;
    }

    // Si solo hay un propietario, es automáticamente el principal
    if (this.selectedSocios.length === 1) {
      const propietarios: PropietarioFincaDto[] = [{
        ced_propietario: this.selectedSocios[0].ced_socio,
        propietario_principal: true,
        nombre_completo: this.getFullName(this.selectedSocios[0]),
        nom_persona: this.selectedSocios[0].nom_persona,
        ape_persona: this.selectedSocios[0].ape_persona
      }];
      this.ownersConfirmed.emit(propietarios);
      this.hideDialog();
      return;
    }

    // Si hay múltiples, mostrar diálogo para seleccionar principal
    // Proponer el principal actual si sigue seleccionado; si no, el primero
    const currentPrincipal = this.selectedOwners.find(owner => owner.propietario_principal)?.ced_propietario;
    this.cedPrincipal = this.selectedSocios.some(socio => socio.ced_socio === currentPrincipal)
      ? currentPrincipal!
      : this.selectedSocios[0].ced_socio;
    this.showPrincipalDialog = true;
  }

  // Confirmar propietario principal
  confirmPrincipal() {
    if (!this.cedPrincipal) {
      return;
    }

    const propietarios: PropietarioFincaDto[] = this.selectedSocios.map(socio => ({
      ced_propietario: socio.ced_socio,
      propietario_principal: socio.ced_socio === this.cedPrincipal,
      nombre_completo: this.getFullName(socio), // Agregar nombre completo
      nom_persona: socio.nom_persona,
      ape_persona: socio.ape_persona
    }));

    this.ownersConfirmed.emit(propietarios);
    this.hideDialog();
  }

  // Cancelar selección de principal
  cancelPrincipal() {
    this.showPrincipalDialog = false;
    this.cedPrincipal = '';
  }

  // Obtener nombre completo
  getFullName(socio: SocioSelectionDto): string {
    return `${socio.nom_persona} ${socio.ape_persona}`;
  }
}
