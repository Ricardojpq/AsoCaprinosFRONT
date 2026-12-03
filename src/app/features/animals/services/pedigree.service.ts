import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '@environments/environment';
import { ApiAnimals } from '@core/infrastructure/Apis/api-animals';
import { PedigreeNode } from '../models/interfaces/pedigree.interface';

@Injectable({ providedIn: 'root' })
export class PedigreeService {
  private http = inject(HttpClient);
  private base = environment.apiUrl;

  getByCode$(codFinca: number, codAnimal: string, depth = 3): Observable<PedigreeNode> {
    return this.http
      .get<{ data: PedigreeNode }>(ApiAnimals.GetPedigreeByCode(this.base, codFinca, codAnimal, depth))
      .pipe(map(r => r.data));
  }
}
