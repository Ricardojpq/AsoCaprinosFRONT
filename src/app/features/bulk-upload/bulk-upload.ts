import { Component, inject, OnInit, signal } from '@angular/core';
import { TabsModule } from 'primeng/tabs';
import { LucideAngularModule, FileUp, History } from 'lucide-angular';
import { BaseComponent } from '@core/components/base.component';
import { BulkUploadService } from './services/bulk-upload.service';
import { BulkUploadConfigDto } from './models/bulk-upload.dto';
import { NewUpload } from './components/new-upload/new-upload';
import { UploadHistory } from './components/upload-history/upload-history';

type BulkUploadTab = 'new' | 'history';

@Component({
  selector: 'app-bulk-upload',
  imports: [TabsModule, LucideAngularModule, NewUpload, UploadHistory],
  templateUrl: './bulk-upload.html',
})
export class BulkUpload extends BaseComponent implements OnInit {
  private readonly bulkUploadService = inject(BulkUploadService);

  readonly fileUpIcon = FileUp;
  readonly historyIcon = History;

  readonly activeTab = signal<BulkUploadTab>('new');
  readonly config = signal<BulkUploadConfigDto | null>(null);
  readonly configError = signal(false);
  readonly historyRefreshKey = signal(0);

  ngOnInit(): void {
    this.loadConfig();
  }

  loadConfig(): void {
    this.configError.set(false);
    this.bulkUploadService
      .getConfig$()
      .pipe(this.untilDestroyed())
      .subscribe({
        next: (config) => this.config.set(config),
        error: () => this.configError.set(true),
      });
  }

  onTabChange(value: string | number | undefined): void {
    this.activeTab.set(value === 'history' ? 'history' : 'new');
  }

  onUploaded(): void {
    this.historyRefreshKey.update((key) => key + 1);
  }

  showHistory(): void {
    this.activeTab.set('history');
  }
}
