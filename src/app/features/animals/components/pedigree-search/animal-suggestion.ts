import { AnimalDto } from '../../models/DTOs/animal';
import { PedigreeRef } from '../pedigree-panel/pedigree-trail';

export interface AnimalSuggestion {
  ref: PedigreeRef;
  label: string;
  code: string;
  isMale: boolean;
}

export function toAnimalSuggestion(animal: AnimalDto): AnimalSuggestion {
  return {
    ref: { codFinca: animal.cod_finca, codAnimal: animal.cod_animal },
    label: animal.nomb_animal || animal.cod_animal,
    code: [animal.cod_animal, animal.tatuaje].filter(Boolean).join(' · '),
    isMale: animal.sexo_animal === 'M',
  };
}
