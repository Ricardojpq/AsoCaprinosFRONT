import { TranslocoTestingModule } from '@jsverse/transloco';

/** Transloco para los tests: sin HTTP, en español y con las claves mínimas. */
export const translocoTesting = () =>
  TranslocoTestingModule.forRoot({
    langs: { es: { primeng: { accept: 'Sí', reject: 'No' } }, en: { primeng: { accept: 'Yes', reject: 'No' } } },
    translocoConfig: { availableLangs: ['es', 'en'], defaultLang: 'es' },
    preloadLangs: true,
  });
