import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { AnimalsService } from '@features/animals/services/animals-service';
import { BloodlinePurityLabels } from '@core/enums/bloodline-purity-enum';

/** Un porcentaje de rebaño se lee con un decimal; el resto es ruido. */
function toPercent(count: number, total: number): number {
  if (!total) return 0;
  return Math.round((count / total) * 1000) / 10;
}

export interface SexStats {
  label: string;
  value: string;
  count: number;
  percentage: number;
}

export interface BreedStats {
  label: string;
  value: string;
  count: number;
  percentage: number;
}

export interface PurityStats {
  label: string;
  value: string | number;
  count: number;
  percentage: number;
}

export interface DashboardStats {
  totalAnimals: number;
  sexStats: SexStats[];
  breedStats: BreedStats[];
  purityStats: PurityStats[];
}

@Injectable({
  providedIn: 'root'
})
export class DashboardService {
  
  constructor(private animalsService: AnimalsService) {}

  getDashboardStats(allFarms = false): Observable<DashboardStats> {
    return this.animalsService.getAnimalStats$(allFarms).pipe(
      map((response: any) => {
        const data = response.data;
        
        return {
          totalAnimals: data.total || 0,
          sexStats: this.processSexStatsFromObject(data.por_sexo),
          breedStats: this.processBreedStatsFromArray(data.por_raza),
          purityStats: this.processPurityStatsFromObject(data.por_pureza)
        };
      }),
      catchError(error => {
        console.error('Error fetching dashboard stats:', error);
        return of({
          totalAnimals: 0,
          sexStats: [],
          breedStats: [],
          purityStats: []
        });
      })
    );
  }

  // Métodos para procesar la estructura real del backend
  private processSexStatsFromObject(sexStats: any): SexStats[] {
    if (!sexStats || typeof sexStats !== 'object') {
      return [];
    }
    
    const total = Object.values(sexStats).reduce((sum: number, count: any) => sum + count, 0);
    
    return Object.entries(sexStats).map(([sexo, count]) => ({
      label: sexo === 'M' ? 'Machos' : sexo === 'H' ? 'Hembras' : `Sexo ${sexo}`,
      value: sexo,
      count: count as number,
      percentage: toPercent(count as number, total)
    }));
  }

  private processBreedStatsFromArray(breedStats: any[] | undefined | null): BreedStats[] {
    if (!breedStats || !Array.isArray(breedStats)) {
      return [];
    }
    
    const total = breedStats.reduce((sum, stat) => sum + stat.count, 0);
    
    return breedStats
      .map((stat) => ({
        label: stat.descripcion || `Raza ${stat.cod_raza}`,
        value: stat.cod_raza,
        count: stat.count,
        percentage: toPercent(stat.count, total)
      }))
      .sort((a, b) => b.count - a.count);
  }

  private processPurityStatsFromObject(purityStats: any): PurityStats[] {
    if (!purityStats || typeof purityStats !== 'object') {
      return [];
    }
    
    const total = Object.values(purityStats).reduce((sum: number, count: any) => sum + count, 0);
    
    return Object.entries(purityStats)
      .map(([pureza, count]) => ({
        label: BloodlinePurityLabels[pureza] || `Pureza ${pureza}`,
        value: pureza,
        count: count as number,
        percentage: toPercent(count as number, total)
      }))
      .sort((a, b) => b.count - a.count);
  }
}
