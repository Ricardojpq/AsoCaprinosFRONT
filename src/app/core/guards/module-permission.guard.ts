import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { PermissionsService } from '@core/services/permissions.service';
import { JwtAuthService } from '@core/services/jwt-auth.service';

/**
 * Evalúa el permiso de un módulo cuando el perfil del usuario ya está cargado.
 * Tras un F5 los permisos llegan con /auth/me; sin esperar, el guard vería
 * permisos vacíos y mandaría al Dashboard.
 */
function verificarPermiso(moduleVista: string): Observable<boolean | UrlTree> {
  const permissionsService = inject(PermissionsService);
  const jwtAuthService = inject(JwtAuthService);
  const router = inject(Router);

  return jwtAuthService.ensureUserLoaded().pipe(
    map((user) => {
      if (!user) {
        return router.createUrlTree(['/Auth/Login']);
      }

      if (!moduleVista || permissionsService.canView(moduleVista)) {
        return true;
      }

      return router.createUrlTree(['/Dashboard']);
    })
  );
}

export function modulePermissionGuard(moduleVista: string): CanActivateFn {
  return () => verificarPermiso(moduleVista);
}

export const dynamicModulePermissionGuard: CanActivateFn = (route) => {
  const moduleVista = route.data?.['moduleVista'] || route.routeConfig?.path || '';

  return verificarPermiso(moduleVista);
};
