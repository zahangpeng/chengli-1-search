import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { Store } from '@ngrx/store';

import * as models from '@models';
import { ReadableSizeFromBytesPipe } from '@pipes/readable-size-from-bytes.pipe';
import { NotificationService } from '@services';
import { AppState } from '@store';
import * as queueStore from '@store/queue';

export type DownloadTarget = 'platform' | 'local';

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
  private notificationService = inject(NotificationService);

  public data = inject<DownloadTaskDialogData>(MAT_DIALOG_DATA);

  public target: DownloadTarget = 'platform';
  public saveLocation = '平台空间';

  public get scenes(): models.CMRProduct[] {
    return this.data.scenes || [];
  }

  public get totalBytes(): number {
    return this.scenes.reduce((total, scene) => total + (+scene.bytes || 0), 0);
  }

  public get locationOptions(): string[] {
    return this.target === 'local'
      ? ['D:\\Downloads\\chengli']
      : ['平台空间', '我的数据', '下载任务'];
  }

  public onTargetChange(target: DownloadTarget): void {
    this.target = target;
    this.saveLocation = this.locationOptions[0];
  }

  public onLocationChange(event: Event): void {
    this.saveLocation = (event.target as HTMLSelectElement).value;
  }

  public onCreate(): void {
    this.store$.dispatch(new queueStore.AddItems(this.scenes));
    this.notificationService.info('已创建下载任务');
    this.dialogRef.close(true);
  }

  public close(): void {
    this.dialogRef.close(false);
  }
}
