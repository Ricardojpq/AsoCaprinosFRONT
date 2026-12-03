import { Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormGroup } from '@angular/forms';
import { map, startWith } from 'rxjs';
import { PreviewChild } from '../genealogy-preview/preview-tree';

function childFromForm(form: FormGroup): PreviewChild {
  const { nomb_animal, cod_animal, sexo_animal } = form.getRawValue();
  return {
    name: String(nomb_animal ?? ''),
    code: String(cod_animal ?? ''),
    sex: sexo_animal === 'M' || sexo_animal === 'H' ? sexo_animal : null,
  };
}

export function previewChildSignal(form: FormGroup): Signal<PreviewChild> {
  return toSignal(
    form.valueChanges.pipe(
      startWith(null),
      map(() => childFromForm(form)),
    ),
    { initialValue: childFromForm(form) },
  );
}
