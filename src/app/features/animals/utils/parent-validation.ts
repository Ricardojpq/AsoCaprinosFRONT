import { parseDateLocal } from '../../../core/utils/date-utils';
import { ParentRole } from './parent-roles';

export interface AnimalIdentity {
  cod_finca: number | string | null | undefined;
  cod_animal: string | null | undefined;
}

export interface ParentCandidate extends AnimalIdentity {
  fec_nacim?: string | null;
}

export interface ParentValidationContext {
  role: ParentRole;
  candidate: ParentCandidate;
  ownCode: string | null | undefined;
  ownBirth: Date | string | null | undefined;
  otherParent: AnimalIdentity;
}

const DATE_PREFIX = /^\d{4}-\d{2}-\d{2}/;

export function toLocalDay(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  return DATE_PREFIX.test(value) ? parseDateLocal(value) : null;
}

export function isSameAnimal(a: AnimalIdentity, b: AnimalIdentity): boolean {
  return !!a.cod_animal && a.cod_animal === b.cod_animal && Number(a.cod_finca) === Number(b.cod_finca);
}

export function validateParentCandidate(context: ParentValidationContext): string | null {
  const { role, candidate, ownCode, ownBirth, otherParent } = context;

  if (ownCode && candidate.cod_animal === ownCode) {
    return `Un animal no puede ser su propio ${role}`;
  }
  if (isSameAnimal(candidate, otherParent)) {
    return 'El padre y la madre no pueden ser el mismo animal';
  }

  const own = toLocalDay(ownBirth);
  const parent = toLocalDay(candidate.fec_nacim);
  if (own && parent && parent.getTime() >= own.getTime()) {
    return `El ${role} debe haber nacido antes que el animal`;
  }
  return null;
}
