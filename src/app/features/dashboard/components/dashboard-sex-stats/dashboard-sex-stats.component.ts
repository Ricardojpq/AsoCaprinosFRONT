import { Component, Input, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SkeletonModule } from 'primeng/skeleton';
import { SexStats } from '../../services/dashboard-service';
import { ChartThemeService } from '../../services/chart-theme';

interface SexSlice extends SexStats {
  color: string;
}

@Component({
  selector: 'app-dashboard-sex-stats',
  standalone: true,
  imports: [CommonModule, SkeletonModule],
  template: `
    <section class="stat-panel">
      <header class="stat-panel-head">
        <h2 class="stat-panel-title">Distribución por sexo</h2>
        <p class="stat-panel-sub">{{ total() }} animales</p>
      </header>

      @if (!loading) {
        <div class="stat-panel-body">
          @if (slices().length) {
            <!-- Parte-todo: una sola barra apilada, con hueco de 2px entre segmentos -->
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

            <dl class="share-legend">
              @for (s of slices(); track s.value) {
                <div class="share-legend-row">
                  <dt>
                    <span class="share-dot" [style.background-color]="s.color"></span>
                    {{ s.label }}
                  </dt>
                  <dd>
                    <b>{{ s.percentage }}%</b>
                    <span>{{ s.count }}</span>
                  </dd>
                </div>
              }
            </dl>
          } @else {
            <p class="stat-empty">Aún no hay animales registrados en esta finca.</p>
          }
        </div>
      } @else {
        <div class="stat-panel-body">
          <p-skeleton width="100%" height="1.5rem" borderRadius="999px"></p-skeleton>
          <div class="mt-4 space-y-2">
            <p-skeleton width="100%" height="2rem"></p-skeleton>
            <p-skeleton width="100%" height="2rem"></p-skeleton>
          </div>
        </div>
      }
    </section>
  `,
  styleUrls: ['../../dashboard-panels.css'],
})
export class DashboardSexStatsComponent {
  private readonly chartTheme = inject(ChartThemeService);
  private readonly stats = signal<SexStats[]>([]);

  @Input() set sexStats(value: SexStats[]) {
    this.stats.set(value ?? []);
  }
  @Input() loading = false;

  readonly slices = computed<SexSlice[]>(() => {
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
