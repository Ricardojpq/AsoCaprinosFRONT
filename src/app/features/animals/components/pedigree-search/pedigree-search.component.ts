import { ChangeDetectionStrategy, Component, DestroyRef, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { AutoCompleteCompleteEvent, AutoCompleteModule, AutoCompleteSelectEvent } from 'primeng/autocomplete';
import { Subscription } from 'rxjs';
import { AnimalsService } from '../../services/animals-service';
import { PedigreeRef } from '../pedigree-panel/pedigree-trail';
import { AnimalSuggestion, toAnimalSuggestion } from './animal-suggestion';

const SEARCH_DELAY_MS = 300;
const MIN_SEARCH_LENGTH = 2;
const MAX_SUGGESTIONS = 10;

@Component({
  selector: 'app-pedigree-search',
  imports: [FormsModule, AutoCompleteModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pedigree-search.component.html',
})
export class PedigreeSearchComponent {
  private readonly animals = inject(AnimalsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly pick = output<PedigreeRef>();

  readonly delay = SEARCH_DELAY_MS;
  readonly minLength = MIN_SEARCH_LENGTH;
  readonly suggestions = signal<AnimalSuggestion[]>([]);
  readonly query = signal<string | AnimalSuggestion>('');

  private request: Subscription | null = null;

  search({ query }: AutoCompleteCompleteEvent): void {
    this.request?.unsubscribe();
    this.request = this.animals
      .getAnimals$({ search: query.trim(), per_page: MAX_SUGGESTIONS })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: page => this.suggestions.set(page.data.map(toAnimalSuggestion)),
        error: () => this.suggestions.set([]),
      });
  }

  select({ value }: AutoCompleteSelectEvent): void {
    this.pick.emit((value as AnimalSuggestion).ref);
  }
}
