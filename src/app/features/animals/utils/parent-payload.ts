import { ParentRole, parentFieldNames } from './parent-roles';

export type ParentFormValue = Record<string, unknown>;
export type ParentPayload = Record<string, string | number | null>;

function textOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function codeOrNull(value: unknown): string | null {
  return typeof value === 'string' || typeof value === 'number' ? textOrNull(String(value)) : null;
}

function numberOrNull(value: unknown): number | null {
  const parsed = typeof value === 'string' && value.trim() ? Number(value) : value;
  return typeof parsed === 'number' && Number.isFinite(parsed) ? parsed : null;
}

export function buildParentPayload(formValue: ParentFormValue, role: ParentRole): ParentPayload {
  const fields = parentFieldNames(role);
  const code = codeOrNull(formValue[fields.code]);
  const farmCode = numberOrNull(formValue[fields.farmCode]);
  const linked = code !== null && farmCode !== null;

  return {
    [fields.farmCode]: linked ? farmCode : null,
    [fields.code]: linked ? code : null,
    [fields.name]: linked ? null : textOrNull(formValue[fields.name]),
    [fields.tattoo]: linked ? null : textOrNull(formValue[fields.tattoo]),
    [fields.registry]: linked ? null : textOrNull(formValue[fields.registry])
  };
}

export function withoutNulls(payload: ParentPayload): ParentPayload {
  return Object.fromEntries(Object.entries(payload).filter(([, value]) => value !== null));
}
