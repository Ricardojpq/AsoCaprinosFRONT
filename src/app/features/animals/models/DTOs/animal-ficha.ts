import { AnimalDto, FincaInfo } from './animal';

export interface FichaFincaDto {
  cod_finca: number;
  ide_finca: string | null;
  nomb_finca: string;
}

/** Padre o madre: registrado en el sistema, o solo lo anotado a mano en el animal. */
export interface FichaProgenitorDto {
  registrado: boolean;
  id: number | null;
  cod_finca: number | null;
  cod_animal: string | null;
  tatuaje: string | null;
  nomb_animal: string | null;
  nro_registro: string | null;
}

export interface FichaEstadoDto {
  tipo: string | null;
  estado: string | null;
  color: string | null;
  fecha_inicio: string | null;
}

export interface FichaPartosDto {
  total: number;
  crias_vivas: number;
  ultimo_parto: string | null;
}

/** Respuesta de GET /animals/{cod_finca}/{cod_animal}/ficha */
export interface AnimalFichaDto {
  animal: AnimalDto;
  edad_dias: number | null;
  raza: string | null;
  color: string | null;
  tipo_pelo: string | null;
  condicion_corporal: string | null;
  finca: FichaFincaDto | null;
  finca_actual: FichaFincaDto | null;
  criador: FincaInfo;
  corral: { id: number; nombre: string } | null;
  padre: FichaProgenitorDto | null;
  madre: FichaProgenitorDto | null;
  estados: FichaEstadoDto[];
  /** Solo para hembras. */
  partos: FichaPartosDto | null;
}
