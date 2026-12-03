import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { PedigreeNode } from '../../models/interfaces/pedigree.interface';
import { pedigreeSnapshot } from '../../components/pedigree-tree/pedigree-pdf';
import { PedigreePdfService } from '../../components/pedigree-tree/pedigree-pdf.service';
import { PedigreeExplorerActions } from './pedigree-explorer-actions';

const root: PedigreeNode = {
  id: 1, cod_finca: 2, cod_animal: 'HLE-H1', nomb_animal: 'Canela', sexo: 'H', fec_nacim: '2023-03-14',
  nomb_raza: 'Nubia', estado: 'EN_FINCA', coef_consanguinidad: null, cod_padre: null, cod_finca_padre: null,
  cod_madre: null, cod_finca_madre: null, es_externo: false, has_more: false, metricas: [],
};

describe('PedigreeExplorerActions', () => {
  const ref = { codFinca: 2, codAnimal: 'HLE-H1' };
  let actions: PedigreeExplorerActions;
  let messages: jasmine.SpyObj<MessageService>;
  let pdf: jasmine.SpyObj<PedigreePdfService>;

  beforeEach(() => {
    messages = jasmine.createSpyObj('MessageService', ['add']);
    pdf = jasmine.createSpyObj('PedigreePdfService', ['download']);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: MessageService, useValue: messages },
        { provide: PedigreePdfService, useValue: pdf },
        PedigreeExplorerActions,
      ],
    });
    actions = TestBed.inject(PedigreeExplorerActions);
  });

  it('builds a link with finca and animal', () => {
    const url = actions.shareUrl(ref);
    expect(url).toContain('/Animals/Pedigree?finca=2&animal=HLE-H1');
  });

  it('copies the link and confirms with a toast', async () => {
    const writeText = spyOn(navigator.clipboard, 'writeText').and.resolveTo();
    await actions.copyLink(ref);
    expect(writeText).toHaveBeenCalledWith(actions.shareUrl(ref));
    expect(messages.add.calls.mostRecent().args[0].severity).toBe('success');
  });

  it('shows an error toast when the clipboard fails', async () => {
    spyOn(navigator.clipboard, 'writeText').and.rejectWith(new Error('denied'));
    await actions.copyLink(ref);
    expect(messages.add.calls.mostRecent().args[0].severity).toBe('error');
  });

  it('downloads the PDF named after the animal', () => {
    const snapshot = pedigreeSnapshot(root, 4);
    actions.exportPdf(snapshot, ref);
    expect(pdf.download).toHaveBeenCalledWith(snapshot, 'pedigree-HLE-H1.pdf');
  });

  it('reports a PDF failure and ignores a missing snapshot', () => {
    pdf.download.and.throwError('disk');
    actions.exportPdf(pedigreeSnapshot(root, 4), ref);
    expect(messages.add.calls.mostRecent().args[0].severity).toBe('error');
    pdf.download.calls.reset();
    actions.exportPdf(null, ref);
    expect(pdf.download).not.toHaveBeenCalled();
  });
});
