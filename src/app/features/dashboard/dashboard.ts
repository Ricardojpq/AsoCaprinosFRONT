import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SkeletonModule } from 'primeng/skeleton';
import { MessageModule } from 'primeng/message';
import { ButtonModule } from 'primeng/button';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { Subject, takeUntil } from 'rxjs';

import { PermissionsService } from '@core/services/permissions.service';
import { DashboardService, DashboardStats } from './services/dashboard-service';
import { DashboardSexStatsComponent } from './components/dashboard-sex-stats/dashboard-sex-stats.component';
import { DashboardBreedStatsComponent } from './components/dashboard-breed-stats/dashboard-breed-stats.component';
import { DashboardPurityStatsComponent } from './components/dashboard-purity-stats/dashboard-purity-stats.component';

const ALL_FARMS_KEY = 'dashboard_all_farms';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    SkeletonModule,
    MessageModule,
    ButtonModule,
    ToggleSwitchModule,
    DashboardSexStatsComponent,
    DashboardBreedStatsComponent,
    DashboardPurityStatsComponent
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  private permissions = inject(PermissionsService);

  dashboardStats: DashboardStats | null = null;
  loading = true;
  error: string | null = null;

  /** Solo el SuperAdmin puede consolidar todas las fincas. */
  readonly isSuperAdmin = this.permissions.isSuperAdmin;
  readonly allFarms = signal(false);

  constructor(private dashboardService: DashboardService) {}

  ngOnInit() {
    if (this.isSuperAdmin()) {
      this.allFarms.set(this.readStoredPreference());
    }
    this.loadDashboardData();
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onAllFarmsChange(value: boolean) {
    this.allFarms.set(value);
    try {
      localStorage.setItem(ALL_FARMS_KEY, value ? '1' : '0');
    } catch {
      // Modo privado o almacenamiento bloqueado: la preferencia no persiste.
    }
    this.loadDashboardData();
  }

  loadDashboardData() {
    this.loading = true;
    this.error = null;

    const allFarms = this.isSuperAdmin() && this.allFarms();

    this.dashboardService.getDashboardStats(allFarms)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (stats) => {
          this.dashboardStats = stats;
          this.loading = false;
        },
        error: (error) => {
          console.error('Error loading dashboard data:', error);
          this.error = 'Error al cargar los datos del dashboard. Por favor, intente nuevamente.';
          this.loading = false;
        }
      });
  }

  refreshData() {
    this.loadDashboardData();
  }

  private readStoredPreference(): boolean {
    try {
      return localStorage.getItem(ALL_FARMS_KEY) === '1';
    } catch {
      return false;
    }
  }
}
