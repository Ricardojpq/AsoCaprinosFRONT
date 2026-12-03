import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { PedigreeNode } from '../../models/interfaces/pedigree.interface';
import { PedigreeService } from '../../services/pedigree.service';
import { pedigreeErrorMessage } from '../../utils/pedigree-error';
import { resolveNodeAt } from '../pedigree-tree/pedigree-layout';
import {
  PedigreeCrumb,
  PedigreeRef,
  crumbFromNode,
  pushCrumb,
  renameCurrent,
  startTrail,
  truncateTrail,
} from './pedigree-trail';

export type { PedigreeRef } from './pedigree-trail';

export const DEFAULT_PEDIGREE_GENERATIONS = 4;
export const ROOT_NODE_KEY = 'root';

@Injectable()
export class PedigreeViewerStore {
  private readonly service = inject(PedigreeService);
  private readonly destroyRef = inject(DestroyRef);

  readonly root = signal<PedigreeNode | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly generations = signal(DEFAULT_PEDIGREE_GENERATIONS);
  readonly view = signal<'tree' | 'list'>('tree');
  readonly trail = signal<PedigreeCrumb[]>([]);
  readonly selectedKey = signal<string | null>(null);

  private request: Subscription | null = null;

  readonly current = computed<PedigreeRef | null>(() => this.trail().at(-1)?.ref ?? null);
  readonly isRecentered = computed(() => this.trail().length > 1);
  readonly isEmpty = computed(() => {
    const root = this.root();
    return !!root && !root.padre && !root.madre;
  });
  readonly focusKey = computed(() => this.selectedKey() ?? ROOT_NODE_KEY);
  readonly focusNode = computed(() => {
    const root = this.root();
    return root ? resolveNodeAt(root, this.focusKey()) : null;
  });

  open(ref: PedigreeRef, generations: number): void {
    this.trail.set(startTrail(ref));
    this.generations.set(generations);
    this.load();
  }

  setGenerations(generations: number): void {
    if (generations !== this.generations()) {
      this.generations.set(generations);
      this.load();
    }
  }

  select(key: string): void {
    this.selectedKey.set(key === ROOT_NODE_KEY ? null : key);
  }

  recenter(node: PedigreeNode): void {
    const crumb = crumbFromNode(node);
    if (crumb) {
      this.trail.update(trail => pushCrumb(trail, crumb));
      this.load();
    }
  }

  backTo(index: number): void {
    this.trail.update(trail => truncateTrail(trail, index));
    this.load();
  }

  backToOrigin(): void {
    this.backTo(0);
  }

  load(): void {
    const ref = this.current();
    if (!ref) {
      return;
    }
    this.request?.unsubscribe();
    this.error.set(null);
    this.selectedKey.set(null);
    this.loading.set(true);
    this.request = this.service
      .getByCode$(ref.codFinca, ref.codAnimal, this.generations())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: root => this.onLoaded(root),
        error: (err: unknown) => this.onFailed(err),
      });
  }

  private onLoaded(root: PedigreeNode): void {
    this.root.set(root);
    this.trail.update(trail => renameCurrent(trail, root.nomb_animal || root.cod_animal || ''));
    this.loading.set(false);
  }

  private onFailed(err: unknown): void {
    this.root.set(null);
    this.error.set(pedigreeErrorMessage(err));
    this.loading.set(false);
  }
}
