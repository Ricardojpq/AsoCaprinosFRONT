import { AnimalDto } from '../../models/DTOs/animal';
import { toAnimalSuggestion } from './animal-suggestion';

function animal(extra: Partial<AnimalDto> = {}): AnimalDto {
  return { cod_finca: 3, cod_animal: 'HLE-H1', nomb_animal: 'Canela', sexo_animal: 'H', tatuaje: 'T9', ...extra } as AnimalDto;
}

describe('toAnimalSuggestion', () => {
  it('maps name, code and tattoo', () => {
    expect(toAnimalSuggestion(animal())).toEqual({
      ref: { codFinca: 3, codAnimal: 'HLE-H1' },
      label: 'Canela',
      code: 'HLE-H1 · T9',
      isMale: false,
    });
  });

  it('falls back to the code and omits a missing tattoo', () => {
    const suggestion = toAnimalSuggestion(animal({ nomb_animal: '', tatuaje: undefined, sexo_animal: 'M' }));
    expect(suggestion.label).toBe('HLE-H1');
    expect(suggestion.code).toBe('HLE-H1');
    expect(suggestion.isMale).toBeTrue();
  });
});
