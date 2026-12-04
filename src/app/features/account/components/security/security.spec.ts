import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Security } from './security';
import { MessageService } from 'primeng/api';

const mockMessageService = {
  add: jasmine.createSpy('add'),
  clear: jasmine.createSpy('clear')
};

describe('Security', () => {
  let component: Security;
  let fixture: ComponentFixture<Security>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Security, NoopAnimationsModule],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MessageService, useValue: mockMessageService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Security);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('debe rechazar una nueva contraseña sin complejidad y aceptar una robusta', () => {
    component.passwordForm.patchValue({
      currentPassword: '123',
      newPassword: 'password123',
      confirmPassword: 'password123'
    });
    expect(component.f['newPassword'].hasError('pattern')).toBeTrue();
    expect(component.passwordForm.invalid).toBeTrue();

    component.passwordForm.patchValue({
      currentPassword: '123',
      newPassword: 'Password1!',
      confirmPassword: 'Password1!'
    });
    expect(component.f['newPassword'].valid).toBeTrue();
    expect(component.passwordForm.valid).toBeTrue();

    component.passwordForm.patchValue({ newPassword: 'Password2!' });
    expect(component.f['confirmPassword'].hasError('passwordMismatch')).toBeTrue();
    component.passwordForm.patchValue({ confirmPassword: 'Password2!' });
    expect(component.f['confirmPassword'].hasError('passwordMismatch')).toBeFalse();
    expect(component.passwordForm.valid).toBeTrue();
  });
});
