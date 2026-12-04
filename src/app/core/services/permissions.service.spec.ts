import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '@features/auth/services/auth.service';
import { User } from '@features/auth/models/user';
import { PermissionsService } from './permissions.service';

describe('PermissionsService', () => {
  let service: PermissionsService;
  let userSignal: ReturnType<typeof signal<User | null>>;

  beforeEach(() => {
    userSignal = signal<User | null>(null);

    TestBed.configureTestingModule({
      providers: [
        PermissionsService,
        { provide: AuthService, useValue: { user: userSignal } }
      ]
    });

    service = TestBed.inject(PermissionsService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should combine permissions with boolean OR when multiple modules share the same vista', () => {
    userSignal.set({
      id: 10,
      name: 'Test User',
      email: 'test@example.com',
      perfil_id: 2,
      id_perfil_usuario: 2,
      perfil: {
        id_perfil: 2,
        descripcion: 'Administrador',
        perfil_modulos: [
          {
            id_modulo: 4,
            puede_ver: true,
            puede_consultar: false,
            puede_crear: false,
            puede_editar: false,
            puede_eliminar: false,
            vista_inicio: 0,
            modulo: {
              id: 4,
              modulo: 'Listado de Animales',
              vista: 'Animals',
              padre_id: null
            }
          },
          {
            id_modulo: 5,
            puede_ver: false,
            puede_consultar: true,
            puede_crear: true,
            puede_editar: false,
            puede_eliminar: false,
            vista_inicio: 0,
            modulo: {
              id: 5,
              modulo: 'Registro de Animales',
              vista: 'Animals',
              padre_id: null
            }
          }
        ]
      }
    });

    expect(service.canView('Animals')).toBeTrue();
    expect(service.canConsult('Animals')).toBeTrue();
    expect(service.canCreate('Animals')).toBeTrue();
    expect(service.canEdit('Animals')).toBeFalse();
    expect(service.canDelete('Animals')).toBeFalse();
  });
});
