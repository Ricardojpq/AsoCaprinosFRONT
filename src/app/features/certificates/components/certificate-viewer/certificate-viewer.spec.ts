import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideAngularSvgIcon } from 'angular-svg-icon';

import { CertificateViewer } from './certificate-viewer';

describe('CertificateViewer', () => {
  let component: CertificateViewer;
  let fixture: ComponentFixture<CertificateViewer>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CertificateViewer],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideAngularSvgIcon()]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CertificateViewer);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
