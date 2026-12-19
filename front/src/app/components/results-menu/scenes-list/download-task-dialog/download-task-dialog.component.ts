import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { Store } from '@ngrx/store';

import * as models from '@models';
import { ReadableSizeFromBytesPipe } from '@pipes/readable-size-from-bytes.pipe';
import { LocalSarDownloadService } from '@services/local-sar-download.service';
import { AppState } from '@store';
import * as queueStore from '@store/queue';

export interface DownloadTaskDialogData {
  scenes: models.CMRProduct[];
}

@Component({
  selector: 'app-download-task-dialog',
  templateUrl: './download-task-dialog.component.html',
  styleUrls: ['./download-task-dialog.component.scss'],
  imports: [MatIcon, ReadableSizeFromBytesPipe],
})
export class DownloadTaskDialogComponent {
  private store$ = inject<Store<AppState>>(Store);
  private dialogRef = inject(MatDialogRef<DownloadTaskDialogComponent>);
  private localDownload = inject(LocalSarDownloadService);

  public data = inject<DownloadTaskDialogData>(MAT_DIALOG_DATA);

  public get scenes(): models.CMRProduct[] {
    return this.data.scenes.filter(
      (scene) => scene.freeDownload && scene.downloadUrl,
    );
  }

  public get totalBytes(): number {
    return this.scenes.reduce((total, scene) => total + (+scene.bytes || 0), 0);
  }

  public download(): void {
    if (this.localDownload.start(this.scenes)) {
      this.dialogRef.close(true);
    }
  }

  public addToQueue(): void {
    if (this.scenes.length) {
      this.store$.dispatch(new queueStore.AddItems(this.scenes));
      this.dialogRef.close(true);
    }
  }

  public close(): void {
    this.dialogRef.close(false);
  }
}
