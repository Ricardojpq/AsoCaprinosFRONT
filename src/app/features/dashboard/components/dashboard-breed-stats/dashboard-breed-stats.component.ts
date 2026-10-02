import { Component, Input, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SkeletonModule } from 'primeng/skeleton';
import { BreedStats } from '../../services/dashboard-service';
import { ChartThemeService } from '../../services/chart-theme';

/** Más allá de esto la lista deja de compararse y empieza a enumerarse. */
const VISIBLE_BREEDS = 8;

@Component({
  selector: 'app-dashboard-breed-stats',
  standalone: true,
  imports: [CommonModule, SkeletonModule],
  template: `
    <section class="stat-panel">
      <header class="stat-panel-head">
        <h2 class="stat-panel-title">Animales por raza</h2>
        <p class="stat-panel-sub">
          {{ totalBreeds() }} {{ totalBreeds() === 1 ? 'raza registrada' : 'razas registradas' }}
          @if (topBreed(); as top) {
            · mayoritaria: {{ top.label }}
          }
        </p>
      </header>

      @if (!loading) {
        <div class="stat-panel-body">
          @if (rows().length) {
            <ul class="rank-list">
              @for (breed of rows(); track breed.value) {
                <li class="rank-row">
                  <span class="rank-label" [title]="breed.label">{{ breed.label }}</span>
                  <span class="rank-track">
                    <span
                      class="rank-fill"
                      [style.width.%]="widthOf(breed.count)"
                      [style.background-color]="accent()"
                    ></span>
                  </span>
                  <span class="flex items-baseline gap-2">
                    <span class="rank-value">{{ breed.count }}</span>
                    <span class="rank-share">{{ breed.percentage }}%</span>
                  </span>
                </li>
              }
            </ul>

            @if (hiddenCount() > 0) {
              <p class="stat-panel-sub mt-4">
                y {{ hiddenCount() }} raza{{ hiddenCount() === 1 ? '' : 's' }} más con menos
                animales.
              </p>
            }
          } @else {
            <p class="stat-empty">Aún no hay razas registradas en esta finca.</p>
          }
        </div>
      } @else {
        <div class="stat-panel-body">
          <div class="space-y-4">
            @for (i of [1, 2, 3, 4, 5, 6]; track $index) {
              <p-skeleton width="100%" height="1.25rem"></p-skeleton>
            }
          </div>
        </div>
      }
    </section>
  `,
  styleUrls: ['../../dashboard-panels.css'],
})
export class DashboardBreedStatsComponent {
  private readonly chartTheme = inject(ChartThemeService);
  private readonly stats = signal<BreedStats[]>([]);

  @Input() set breedStats(value: BreedStats[]) {
    this.stats.set(value ?? []);
  }
  @Input() loading = false;

  readonly accent = computed(() => this.chartTheme.theme().accent);
  readonly rows = computed(() => this.stats().slice(0, VISIBLE_BREEDS));
  readonly totalBreeds = computed(() => this.stats().length);
  readonly hiddenCount = computed(() => Math.max(0, this.stats().length - VISIBLE_BREEDS));
  readonly topBreed = computed(() => this.stats()[0] ?? null);

  private readonly maxCount = computed(() =>
    this.stats().reduce((max, stat) => Math.max(max, stat.count), 0)
  );

  /** La barra se escala contra la raza mayoritaria, no contra el total. */
  widthOf(count: number): number {
    const max = this.maxCount();
    return max > 0 ? (count / max) * 100 : 0;
  }
}
