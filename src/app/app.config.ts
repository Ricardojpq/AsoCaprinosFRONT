import { ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors, withFetch } from '@angular/common/http';
import { provideAngularSvgIcon } from 'angular-svg-icon';
import { provideTransloco } from '@jsverse/transloco';
import { TranslocoHttpLoader } from '@core/services/transloco-http-loader';

import { routes } from './app.routes';
import { providePrimeNG } from 'primeng/config';
import Aura from '@primeuix/themes/aura';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { definePreset, updatePreset } from '@primeuix/themes';
import { authInterceptor } from '@core/interceptors/auth-interceptor';
import { errorInterceptor } from '@core/interceptors/error-interceptor';
import { versionInterceptor } from '@core/interceptors/version-interceptor';

export const AsoPreset = definePreset(Aura, {
    semantic: {
        primary: {
            50: '#fffbf0',
            100: '#fff6e0',
            200: '#ffedcc',
            300: '#ffe0b3',
            400: '#ffcd80',
            500: '#ffb84d',
            600: '#ff9e1a',
            700: '#e6890f',
            800: '#cc7a0d',
            900: '#b36b0b',
            950: '#663d06',
        },
        secondary: {
            50: '#f8fafc',
            100: '#f1f5f9',
            200: '#e2e8f0',
            300: '#cbd5e1',
            400: '#94a3b8',
            500: '#64748b',
            600: '#475569',
            700: '#334155',
            800: '#1e293b',
            900: '#0f172a',
        },
        success: {
            50: '#f0fdf4',
            100: '#dcfce7',
            200: '#bbf7d0',
            300: '#86efac',
            400: '#4ade80',
            500: '#22c55e',
            600: '#16a34a',
            700: '#15803d',
            800: '#166534',
            900: '#14532d',
        },
        warning: {
            50: '#fffbeb',
            100: '#fef3c7',
            200: '#fde68a',
            300: '#fcd34d',
            400: '#fbbf24',
            500: '#f59e0b',
            600: '#d97706',
            700: '#b45309',
            800: '#92400e',
            900: '#78350f',
        },
        error: {
            50: '#fef2f2',
            100: '#fee2e2',
            200: '#fecaca',
            300: '#fca5a5',
            400: '#f87171',
            500: '#ef4444',
            600: '#dc2626',
            700: '#b91c1c',
            800: '#991b1b',
            900: '#7f1d1d',
        },
        info: {
            50: '#eff6ff',
            100: '#dbeafe',
            200: '#bfdbfe',
            300: '#93c5fd',
            400: '#60a5fa',
            500: '#3b82f6',
            600: '#2563eb',
            700: '#1d4ed8',
            800: '#1e40af',
            900: '#1e3a8a',
        },
        colorScheme: {
            // El dorado de marca es claro: el texto encima va oscuro, no blanco.
            light: {
                primary: {
                    color: '{primary.600}',
                    contrastColor: '#241603',
                    hoverColor: '{primary.700}',
                    activeColor: '{primary.800}',
                },
            },
            dark: {
                primary: {
                    color: '{primary.400}',
                    contrastColor: '#241603',
                    hoverColor: '{primary.300}',
                    activeColor: '{primary.200}',
                },
            },
        },
    },
});

export const appConfig: ApplicationConfig = {
  
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideHttpClient(
      // Orden: auth (adjunta token + maneja 401) -> version (If-Match / ETag) -> error (timeout/retry/categorización)
      withInterceptors([authInterceptor, versionInterceptor, errorInterceptor]),
      withFetch()
    ),
    provideAnimationsAsync(),
    providePrimeNG({
      theme: {
        preset: AsoPreset,
        options: {
          darkModeSelector: '.dark',
          cssLayer: {
            name: 'primeng',
            order: 'theme, base, primeng'
          }
        }
      }
    }),
    provideAngularSvgIcon(),
    provideTransloco({
      config: {
        availableLangs: ['es', 'en'],
        defaultLang: 'es',
        reRenderOnLangChange: true,
        prodMode: !isDevMode(),
      },
      loader: TranslocoHttpLoader,
    }),
  ]
};
