import { Component, Input, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SkeletonModule } from 'primeng/skeleton';
import { PurityStats } from '../../services/dashboard-service';
import { ChartThemeService } from '../../services/chart-theme';

interface PuritySlice extends PurityStats {
  color: string;
}

@Component({
  selector: 'app-dashboard-purity-stats',
  standalone: true,
  imports: [CommonModule, SkeletonModule],
  template: `
    <section class="stat-panel">
      <header class="stat-panel-head">
        <h2 class="stat-panel-title">Pureza de sangre</h2>
        <p class="stat-panel-sub">
          {{ total() }} animales en {{ slices().length }}
          {{ slices().length === 1 ? 'categoría' : 'categorías' }}
        </p>
      </header>

      @if (!loading) {
        <div class="stat-panel-body">
          @if (slices().length) {
            <div class="share-bar" role="img" [attr.aria-label]="ariaLabel()">
              @for (s of slices(); track s.value) {
                <span
                  class="share-bar-seg"
                  [style.flex-grow]="s.count"
                  [style.background-color]="s.color"
                  [title]="s.label + ': ' + s.count + ' (' + s.percentage + '%)'"
                ></span>
              }
            </div>

            <table class="purity-table">
              <caption class="sr-only">Distribución de animales por pureza de sangre</caption>
              <thead>
                <tr>
                  <th scope="col">Categoría</th>
                  <th scope="col">Animales</th>
                  <th scope="col">Rebaño</th>
                </tr>
              </thead>
              <tbody>
                @for (s of slices(); track s.value) {
                  <tr>
                    <th scope="row">
                      <span class="share-dot" [style.background-color]="s.color"></span>
                      {{ s.label }}
                    </th>
                    <td>{{ s.count }}</td>
                    <td>{{ s.percentage }}%</td>
                  </tr>
                }
              </tbody>
            </table>
          } @else {
            <p class="stat-empty">Aún no hay pureza de sangre registrada en esta finca.</p>
          }
        </div>
      } @else {
        <div class="stat-panel-body">
          <p-skeleton width="100%" height="1.5rem" borderRadius="999px"></p-skeleton>
          <div class="mt-4 space-y-2">
            <p-skeleton width="100%" height="2rem"></p-skeleton>
            <p-skeleton width="100%" height="2rem"></p-skeleton>
            <p-skeleton width="100%" height="2rem"></p-skeleton>
          </div>
        </div>
      }
    </section>
  `,
  styleUrls: ['../../dashboard-panels.css', './dashboard-purity-stats.component.css'],
})
export class DashboardPurityStatsComponent {
  private readonly chartTheme = inject(ChartThemeService);
  private readonly stats = signal<PurityStats[]>([]);

  @Input() set purityStats(value: PurityStats[]) {
    this.stats.set(value ?? []);
  }
  @Input() loading = false;

  readonly slices = computed<PuritySlice[]>(() => {
    const palette = this.chartTheme.theme().categorical;
    return this.stats().map((stat, i) => ({
      ...stat,
      color: palette[i % palette.length],
    }));
  });

  readonly total = computed(() =>
    this.stats().reduce((sum, stat) => sum + stat.count, 0)
  );

  readonly ariaLabel = computed(() =>
    this.stats()
      .map((s) => `${s.label}: ${s.count} (${s.percentage}%)`)
      .join(', ')
  );
}
