export type ParentRole = 'padre' | 'madre';

export const PARENT_ROLES: readonly ParentRole[] = ['padre', 'madre'];

export interface ParentCard {
  name: string;
  code: string;
  tattoo: string | null;
  farm: string;
}

export interface ParentRoleLabels {
  label: string;
  externalLabel: string;
  icon: string;
  badgeClass: string;
  emptyText: string;
  selectLabel: string;
  clearLabel: string;
}

export const PARENT_ROLE_LABELS: Record<ParentRole, ParentRoleLabels> = {
  padre: {
    label: 'Padre',
    externalLabel: 'Padre externo',
    icon: 'pi-mars',
    badgeClass: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
    emptyText: 'Ningún padre seleccionado',
    selectLabel: 'Seleccionar padre',
    clearLabel: 'Quitar padre'
  },
  madre: {
    label: 'Madre',
    externalLabel: 'Madre externa',
    icon: 'pi-venus',
    badgeClass: 'bg-pink-500/15 text-pink-700 dark:text-pink-300',
    emptyText: 'Ninguna madre seleccionada',
    selectLabel: 'Seleccionar madre',
    clearLabel: 'Quitar madre'
  }
};

export interface ParentFieldNames {
  farmCode: string;
  code: string;
  name: string;
  tattoo: string;
  registry: string;
}

export function parentFieldNames(role: ParentRole): ParentFieldNames {
  return {
    farmCode: `cod_finca_${role}`,
    code: `cod_${role}`,
    name: `nombre_${role}`,
    tattoo: `tatuaje_${role}`,
    registry: `nro_reg_${role}`
  };
}

export function allParentFields(role: ParentRole): string[] {
  return Object.values(parentFieldNames(role));
}
