import { ToastMessageOptions } from 'primeng/api';

/** Estados que aplican al sexo de alguno de los animales seleccionados (sexo nulo = ambos). */
export function statusesForAnimals<T extends { sexo?: string | null }>(
  statuses: T[],
  animals: { sexo_animal?: string }[]
): T[] {
  const sexes = new Set(animals.map(a => a.sexo_animal));
  return statuses.filter(s => !s.sexo || sexes.size === 0 || sexes.has(s.sexo));
}

/** Toast del cambio masivo: solo es éxito si el API cambió todos los animales. */
export function bulkStatusMessage(result: {
  exitosos: number;
  fallidos?: number;
  omitidos?: number;
  omitidos_detalle?: { animal_nombre?: string; razon?: string }[];
  errores?: unknown[];
}): ToastMessageOptions {
  const { exitosos, fallidos = 0, omitidos = 0 } = result;
  const parts = [`Estado cambiado en ${exitosos} animal(es)`];
  if (omitidos) {
    const reasons = [...new Set((result.omitidos_detalle ?? []).map(o => o.razon).filter(Boolean))];
    parts.push(`${omitidos} omitido(s)${reasons.length ? ': ' + reasons.join(', ') : ''}`);
  }
  if (fallidos) {
    const reasons = [...new Set(((result.errores ?? []) as { error?: string }[]).map(o => o?.error).filter(Boolean))];
    parts.push(`${fallidos} con error${reasons.length ? ': ' + reasons.join(', ') : ''}`);
  }
  return {
    severity: omitidos || fallidos ? (exitosos ? 'warn' : 'error') : 'success',
    summary: omitidos || fallidos ? 'Cambio incompleto' : 'Éxito',
    detail: parts.join('. '),
    life: omitidos || fallidos ? 8000 : 3000,
  };
}
