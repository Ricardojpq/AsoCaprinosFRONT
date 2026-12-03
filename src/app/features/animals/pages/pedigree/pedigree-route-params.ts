import { ParamMap } from '@angular/router';

export interface PedigreeRouteParams {
  finca: number;
  animal: string;
}

export function parsePedigreeParams(params: ParamMap): PedigreeRouteParams | null {
  const finca = Number(params.get('finca'));
  const animal = (params.get('animal') ?? '').trim();
  return animal && Number.isInteger(finca) && finca > 0 ? { finca, animal } : null;
}
