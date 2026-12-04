import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Animals } from './animals';
import { AnimalsService } from './services/animals-service';
import { CatalogsService } from './catalogs/services/catalogs-service';
import { PermissionsService } from '@core/services/permissions.service';
import { MessageService, ConfirmationService } from 'primeng/api';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { AuthService } from '../auth/services/auth.service';

const mockAuthService = {
  user: signal({ id: 1, name: 'Test', email: 'test@test.com', perfil_id: 1 })
};

describe('Animals', () => {
  let component: Animals;
  let fixture: ComponentFixture<Animals>;
  let animalsService: jasmine.SpyObj<AnimalsService>;
  let permissionsMock: {
    canView: jasmine.Spy;
    canCreate: jasmine.Spy;
    canEdit: jasmine.Spy;
    canDelete: jasmine.Spy;
  };

  beforeEach(async () => {
    animalsService = jasmine.createSpyObj('AnimalsService', [
      'getAnimals$', 'addAnimal$', 'updateAnimal$', 'deleteAnimal$', 'getSexOptions', 'getOriginOptions',
      'getStatusOptions', 'getConceptionTypeOptions', 'getBirthTypeOptions'
    ]);
    animalsService.getAnimals$.and.returnValue(of({
      data: [{ cod_finca: 1, cod_animal: 'F1-H1', nomb_animal: 'Cabra 1', sexo_animal: 'H', estatus: 'A' }],
      total: 1
    } as any));

    const catalogsService = jasmine.createSpyObj('CatalogsService', ['getAllBreeds$', 'getAllColors$', 'getAllHairTypes$']);
    catalogsService.getAllBreeds$.and.returnValue(of([]));
    catalogsService.getAllColors$.and.returnValue(of([]));
    catalogsService.getAllHairTypes$.and.returnValue(of([]));

    permissionsMock = {
      canView: jasmine.createSpy('canView').and.returnValue(true),
      canCreate: jasmine.createSpy('canCreate').and.returnValue(true),
      canEdit: jasmine.createSpy('canEdit').and.returnValue(true),
      canDelete: jasmine.createSpy('canDelete').and.returnValue(true)
    };

    await TestBed.configureTestingModule({
      imports: [Animals, NoopAnimationsModule],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AnimalsService, useValue: animalsService },
        { provide: CatalogsService, useValue: catalogsService },
        { provide: AuthService, useValue: mockAuthService },
        { provide: PermissionsService, useValue: permissionsMock },
        MessageService,
        ConfirmationService
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Animals);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should hide create, edit and delete buttons when user has read-only permissions', () => {
    const htmlWithPerm = fixture.nativeElement as HTMLElement;
    expect(htmlWithPerm.querySelector('app-animal-toolbar')).not.toBeNull();
    expect(htmlWithPerm.querySelector('button.btn-action-edit')).not.toBeNull();
    expect(htmlWithPerm.querySelector('button.btn-action-delete')).not.toBeNull();
    expect(htmlWithPerm.querySelector('button.btn-action-view')).not.toBeNull();

    permissionsMock.canCreate.and.returnValue(false);
    permissionsMock.canEdit.and.returnValue(false);
    permissionsMock.canDelete.and.returnValue(false);
    const noPermFixture = TestBed.createComponent(Animals);
    noPermFixture.detectChanges();
    const htmlWithoutPerm = noPermFixture.nativeElement as HTMLElement;

    expect(htmlWithoutPerm.querySelector('app-animal-toolbar')).toBeNull();
    expect(htmlWithoutPerm.querySelector('button.btn-action-edit')).toBeNull();
    expect(htmlWithoutPerm.querySelector('button.btn-action-delete')).toBeNull();
    expect(htmlWithoutPerm.querySelector('button.btn-action-view')).not.toBeNull();
  });
});
