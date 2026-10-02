# AsoCaprinos FRONT

Panel web de gestión de la Asociación de Criadores de Caprinos de Venezuela (ASOCABRA):
fincas, socios, animales, pedigrí, certificados, carga masiva desde Excel, módulo
reproductivo, usuarios y perfiles. Consume el API **AsoCaprinosAPI**.

## Stack

- Angular 20 (componentes standalone, signals)
- PrimeNG 20 con tema propio sobre Aura, modo claro y oscuro
- Tailwind CSS 4 · PrimeIcons · Lucide
- Transloco (español por defecto, inglés)
- Karma/Jasmine para pruebas unitarias y Playwright para e2e

## Requisitos

- Node.js 20+ y **pnpm** (la versión está fijada en `packageManager` de `package.json`)
- AsoCaprinosAPI corriendo en `http://localhost:8000` para desarrollo

## Comandos

```bash
pnpm install
pnpm start            # http://localhost:4200
pnpm run build:prod   # build de producción en dist/management-system-asocaprinos-2/
pnpm test             # pruebas unitarias
pnpm run e2e          # pruebas e2e con Playwright
pnpm run lint
```

## Configuración

- `src/environments/environment.development.ts`: API local (`http://localhost:8000`).
- `src/environments/environment.ts`: API de producción.
- La sesión viaja en una cookie HttpOnly emitida por el API; abre la app en `localhost` (no
  `127.0.0.1`) para que el navegador la envíe.

## Estructura

```text
src/app/
  core/       servicios, guards, interceptores, estado y utilidades
  features/   una carpeta por módulo (animals, farms, members, certificates, reproduction, ...)
  shared/     componentes reutilizables
  layout/     navbar, menú, selector de finca
public/i18n/  traducciones (es, en)
```

## Despliegue

`pnpm run build:prod` y subir el contenido de `dist/management-system-asocaprinos-2/browser/` al
servidor. El `.htaccess` incluido redirige las rutas al `index.html` y evita cachear ese archivo.
