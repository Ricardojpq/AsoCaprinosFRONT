import { ComponentFixture, TestBed } from '@angular/core/testing';

import { provideRouter } from '@angular/router';
import { AppMenuItem } from './menu-item';

describe('AppMenuItem', () => {
  let component: AppMenuItem;
  let fixture: ComponentFixture<AppMenuItem>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppMenuItem],
      providers: [provideRouter([])]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AppMenuItem);
    component = fixture.componentInstance;
    component.item = { label: 'Animales', routerLink: ['/Animals'] };
    component.index = 0;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Animales');
  });
});
