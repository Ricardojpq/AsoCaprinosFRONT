export function pedigreeErrorStatus(err: unknown): number {
  const status = (err as { status?: number } | null)?.status;
  return typeof status === 'number' ? status : 0;
}

export function pedigreeErrorMessage(err: unknown): string {
  return pedigreeErrorStatus(err) === 403
    ? 'No tienes permiso para ver este pedigree.'
    : 'No se pudo cargar el pedigree. Reintenta.';
}
