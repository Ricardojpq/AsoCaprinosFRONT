import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideAngularSvgIcon } from 'angular-svg-icon';

import { CertificatePage1 } from './certificate-page1';

describe('CertificatePage1', () => {
  let component: CertificatePage1;
  let fixture: ComponentFixture<CertificatePage1>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CertificatePage1],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideAngularSvgIcon()]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CertificatePage1);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
