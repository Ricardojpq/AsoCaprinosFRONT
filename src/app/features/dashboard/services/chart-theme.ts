import { DestroyRef, Injectable, inject, signal } from '@angular/core';

export interface ChartTheme {
  dark: boolean;
  /** Serie única de magnitud (razas): un solo tono de marca. */
  accent: string;
  /** Categóricos validados para daltonismo en ambos temas. */
  categorical: string[];
  ink: string;
  inkMuted: string;
  grid: string;
  surface: string;
  tooltipBg: string;
  tooltipInk: string;
  tooltipBorder: string;
}

const LIGHT: ChartTheme = {
  dark: false,
  accent: '#e6890f',
  categorical: ['#2a78d6', '#eb6834', '#1baf7a', '#4a3aa7', '#e34948'],
  ink: '#334155',
  inkMuted: '#64748b',
  grid: '#e2e8f0',
  surface: '#ffffff',
  tooltipBg: '#0f172a',
  tooltipInk: '#f8fafc',
  tooltipBorder: '#334155',
};

const DARK: ChartTheme = {
  dark: true,
  accent: '#cc7a0d',
  categorical: ['#3987e5', '#d95926', '#199e70', '#9085e9', '#e66767'],
  ink: '#e4e4e7',
  inkMuted: '#a1a1aa',
  grid: '#3f3f46',
  surface: '#18181b',
  tooltipBg: '#fafafa',
  tooltipInk: '#18181b',
  tooltipBorder: '#d4d4d8',
};

/**
 * Un solo observador del tema para todo el dashboard. Cada gráfico lee esta
 * señal en lugar de consultar getComputedStyle una vez al arrancar, que es lo
 * que dejaba los ejes ilegibles al cambiar de tema.
 */
@Injectable({ providedIn: 'root' })
export class ChartThemeService {
  private readonly isDark = signal(this.readIsDark());

  readonly theme = signal<ChartTheme>(this.readIsDark() ? DARK : LIGHT);

  constructor() {
    const observer = new MutationObserver(() => {
      const dark = this.readIsDark();
      if (dark !== this.isDark()) {
        this.isDark.set(dark);
        this.theme.set(dark ? DARK : LIGHT);
      }
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    inject(DestroyRef).onDestroy(() => observer.disconnect());
  }

  private readIsDark(): boolean {
    return document.documentElement.classList.contains('dark');
  }
}
