import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatingSeason } from './mating-season';
import { ReproductionService } from '../../services/reproduction.service';
import { FarmContextService } from '@core/services/farm-context.service';
import { MessageService, ConfirmationService } from 'primeng/api';
import { signal } from '@angular/core';
import { NEVER, of, Subject, throwError } from 'rxjs';
import { translocoTesting } from '../../../../../testing/transloco-testing';

describe('MatingSeason', () => {
  let component: MatingSeason;
  let fixture: ComponentFixture<MatingSeason>;
  let reproductionService: jasmine.SpyObj<ReproductionService>;

  beforeEach(async () => {
    reproductionService = jasmine.createSpyObj('ReproductionService', [
      'getBreedingSeasons', 'getActiveMatingSeasons', 'createBreedingSeasons', 'updateBreedingSeason',
      'getMatingSeason', 'cancelMatingSeason', 'endMatingSeason', 'getCorrales'
    ]);
    reproductionService.getBreedingSeasons.and.returnValue(of({ data: { data: [], total: 0 } } as any));
    reproductionService.getActiveMatingSeasons.and.returnValue(of({ data: [] } as any));

    const farmContextService = {
      getSelectedFarm: jasmine.createSpy('getSelectedFarm').and.returnValue(1),
      farmId: signal(1)
    };

    await TestBed.configureTestingModule({
      imports: [MatingSeason, NoopAnimationsModule, translocoTesting()],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ReproductionService, useValue: reproductionService },
        { provide: FarmContextService, useValue: farmContextService },
        MessageService,
        ConfirmationService
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(MatingSeason);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  const fillSeason = () => {
    component.openCreateDialog = () => {};
    component.newSeason = { cod_finca: 1, macho_id: 9, fecha_inicio: '2026-11-30', modalidad_corral: 'HEMBRAS_AL_MACHO' };
    component.selectedMacho.set({ id: 9, cod_corral: null });
    component.selectedFemales.set([{ id: 1 }, { id: 1 }, { id: 2 }]);
  };

  it('should send one request on double click, without repeated females', () => {
    fillSeason();
    const response$ = new Subject<any>();
    reproductionService.createBreedingSeasons.and.returnValue(response$);
    component.createSeason();
    component.createSeason();
    expect(reproductionService.createBreedingSeasons).toHaveBeenCalledTimes(1);
    expect((reproductionService.createBreedingSeasons.calls.mostRecent().args[0] as any).hembras_ids).toEqual([1, 2]);
    response$.complete();
    expect(component.mutating()).toBeFalse();
  });

  it('should require the corral only for TODOS_A_CORRAL_NUEVO and warn when the male has none', () => {
    fillSeason();
    expect(component.maleWithoutCorral).toBeTrue();
    component.newSeason.modalidad_corral = 'TODOS_A_CORRAL_NUEVO';
    expect(component.corralRequired).toBeTrue();
    component.createSeason();
    expect(reproductionService.createBreedingSeasons).not.toHaveBeenCalled();
    reproductionService.createBreedingSeasons.and.returnValue(NEVER);
    component.newSeason.corral_id = 4;
    component.createSeason();
    expect(reproductionService.createBreedingSeasons).toHaveBeenCalledTimes(1);
  });

  it('should cancel, not finish, when cancelling a season', () => {
    reproductionService.getCorrales.and.returnValue(of({ data: [] } as any));
    reproductionService.cancelMatingSeason.and.returnValue(of({} as any));
    component.cancelMatingSeason({ id: 7, cod_finca: 3 } as any);
    expect(reproductionService.getCorrales).toHaveBeenCalledWith(3);
    expect(component.cancellingSeason()).toBeTrue();
    component.corralDestinoHembrasId = 1;
    component.corralDestinoMachoId = 2;
    component.confirmCancelSeason();
    expect(reproductionService.cancelMatingSeason).toHaveBeenCalledWith(7, { corral_destino_hembras_id: 1, corral_destino_macho_id: 2 });
    expect(reproductionService.endMatingSeason).not.toHaveBeenCalled();
  });

  it('should keep loading details after a failed request', () => {
    reproductionService.getMatingSeason.and.returnValues(throwError(() => new Error('x')), of({ data: { id: 2 } } as any));
    component.openDetailsDialog({ id: 1 } as any);
    component.openDetailsDialog({ id: 2 } as any);
    expect(reproductionService.getMatingSeason).toHaveBeenCalledTimes(2);
    expect(component.selectedSeason()?.id).toBe(2);
  });

  it('should prefer the exact code and otherwise list every match when searching a female', () => {
    const female = (id: number, cod_animal: string) => ({ estado_reproduccion: 'EN_MONTA', hembra: { id, cod_animal } });
    reproductionService.getActiveMatingSeasons.and.returnValue(
      of({ data: [{ id: 1, hembras: [female(10, 'F2-H10'), female(11, 'F2-H11'), female(1, 'F2-H1')] }] } as any)
    );
    component.searchFemaleTerm = 'f2-h1';
    component.SearchFemale();
    expect(component.femalesFound().map(m => m.hembra.cod_animal)).toEqual(['F2-H1']);
    component.searchFemaleTerm = 'h1';
    component.SearchFemale();
    expect(component.femalesFound().length).toBe(3);
  });

  it('should count abortions in the summary', () => {
    const hembras = ['PREÑADA', 'VACIA', 'EN_MONTA', 'ABORTO'].map(estado_reproduccion => ({ estado_reproduccion }));
    component.selectedSeason.set({ hembras } as any);
    expect(component.getSummaryResults()).toEqual({ prenadas: 1, vacias: 1, enMonta: 1, abortos: 1, total: 4 });
  });
});
