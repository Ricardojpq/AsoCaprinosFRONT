import { Injectable } from '@angular/core';
import { PedigreeSnapshot, createPedigreePdf } from './pedigree-pdf';

@Injectable({ providedIn: 'root' })
export class PedigreePdfService {
  download(snapshot: PedigreeSnapshot, filename: string): void {
    createPedigreePdf(snapshot).save(filename);
  }
}
