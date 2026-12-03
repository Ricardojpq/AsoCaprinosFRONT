import { Location } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { PedigreeRef } from '../../components/pedigree-panel/pedigree-trail';
import { PedigreeSnapshot } from '../../components/pedigree-tree/pedigree-pdf';
import { PedigreePdfService } from '../../components/pedigree-tree/pedigree-pdf.service';

export const PEDIGREE_ROUTE = '/Animals/Pedigree';

@Injectable()
export class PedigreeExplorerActions {
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly messages = inject(MessageService);
  private readonly pdf = inject(PedigreePdfService);

  shareUrl(ref: PedigreeRef): string {
    const tree = this.router.createUrlTree([PEDIGREE_ROUTE], {
      queryParams: { finca: ref.codFinca, animal: ref.codAnimal },
    });
    return window.location.origin + this.location.prepareExternalUrl(this.router.serializeUrl(tree));
  }

  async copyLink(ref: PedigreeRef): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.shareUrl(ref));
      this.messages.add({ severity: 'success', summary: 'Enlace copiado', detail: 'El enlace está en el portapapeles.' });
    } catch {
      this.messages.add({ severity: 'error', summary: 'No se pudo copiar', detail: 'Copia el enlace desde la barra de direcciones.' });
    }
  }

  exportPdf(snapshot: PedigreeSnapshot | null, ref: PedigreeRef): void {
    if (!snapshot) {
      return;
    }
    try {
      this.pdf.download(snapshot, `pedigree-${ref.codAnimal}.pdf`);
    } catch {
      this.messages.add({ severity: 'error', summary: 'No se pudo exportar', detail: 'No se pudo generar el PDF. Reintenta.' });
    }
  }
}
