import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { Store } from '@ngrx/store';
import { saveAs } from 'file-saver';

import * as models from '@models';
import { ReadableSizeFromBytesPipe } from '@pipes/readable-size-from-bytes.pipe';
import { FullDatePipe } from '@pipes/short-date.pipe';
import { DatasetForProductService, NotificationService } from '@services';
import { AppState } from '@store';
import * as queueStore from '@store/queue';

export interface SceneInfoDialogData {
  scene: models.CMRProduct;
}

type SceneInfoTab = 'preview' | 'coverage';

@Component({
  selector: 'app-scene-info-dialog',
  templateUrl: './scene-info-dialog.component.html',
  styleUrls: ['./scene-info-dialog.component.scss'],
  imports: [MatIcon, FullDatePipe, ReadableSizeFromBytesPipe],
})
export class SceneInfoDialogComponent {
  private store$ = inject<Store<AppState>>(Store);
  private dialogRef = inject(MatDialogRef<SceneInfoDialogComponent>);
  private datasetForProduct = inject(DatasetForProductService);
  private notificationService = inject(NotificationService);

  public data = inject<SceneInfoDialogData>(MAT_DIALOG_DATA);

  public tab: SceneInfoTab = 'preview';
  public favorited = false;

  public get scene(): models.CMRProduct {
    return this.data.scene;
  }

  public get dataset(): models.Dataset {
    return this.datasetForProduct.match(this.scene);
  }

  public get preview(): string {
    return this.scene?.browses?.[0] || this.scene?.thumbnail || '';
  }

  public get flightDirectionLabel(): string {
    const direction = this.scene?.metadata?.flightDirection;

    if (direction === models.FlightDirection.ASCENDING) {
      return '升轨';
    }

    if (direction === models.FlightDirection.DESCENDING) {
      return '降轨';
    }

    return '—';
  }

  public onTabChange(tab: SceneInfoTab): void {
    this.tab = tab;
  }

  public onFavorite(): void {
    this.favorited = !this.favorited;
    this.notificationService.info(
      this.favorited ? '已加入我的收藏' : '已取消收藏',
    );
  }

  public onDownloadMetadata(): void {
    const payload = {
      name: this.scene.name,
      dataset: this.dataset?.name,
      metadata: this.scene.metadata,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });

    saveAs(blob, `${this.scene.name}-metadata.json`);
  }

  public onAddToQueue(): void {
    this.store$.dispatch(new queueStore.AddItems([this.scene]));
    this.notificationService.info('已加入下载队列');
    this.close();
  }

  public close(): void {
    this.dialogRef.close();
  }
}
