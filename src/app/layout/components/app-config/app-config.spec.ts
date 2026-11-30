import { ComponentFixture, TestBed } from '@angular/core/testing';

import { providePrimeNG } from 'primeng/config';
import Aura from '@primeuix/themes/aura';
import { AppConfig } from './app-config';

describe('AppConfig', () => {
  let component: AppConfig;
  let fixture: ComponentFixture<AppConfig>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppConfig],
      providers: [providePrimeNG({ theme: { preset: Aura } })]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AppConfig);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
