import { MatDialog } from '@angular/material/dialog';
import { DownloadRequestDialog } from '@components/results-menu/sar-catalog/download-request.dialog';
import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatIcon } from '@angular/material/icon';
import { Store } from '@ngrx/store';
import moment from 'moment';
import { catchError, forkJoin, map, of, startWith, switchMap } from 'rxjs';

import { CMRProduct } from '@models';
import { ReadableSizeFromBytesPipe } from '@pipes/readable-size-from-bytes.pipe';
import { LocalSarDownloadService } from '@services/local-sar-download.service';
import { getQueuedProducts, RemoveItem, RemoveItems } from '@store/queue';

@Component({
  selector: 'app-cart-page',
  templateUrl: './cart.page.html',
  styleUrls: ['./cart.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIcon, ReadableSizeFromBytesPipe],
})
export class CartPage {
  private dialog = inject(MatDialog);
  private http = inject(HttpClient);
  private store = inject(Store);
  private downloader = inject(LocalSarDownloadService);
  private queue = this.store.selectSignal(getQueuedProducts);
  private unselected = signal(new Set<string>());
  public returnToSearch = output<void>();

  public items = computed(() =>
    this.queue().filter((item) => item.dataset === 'CHENGLI-1'),
  );
  public imageDate(item: CMRProduct): string {
    const value = item.metadata?.date;
    const date = value ? moment.utc(value) : null;
    return date?.isValid() ? date.format('YYYY-MM-DD') : '日期未登记';
  }

  private refresh = signal(0);
  private permissionQuery = computed(() => ({
    ids: this.items().map((item) => item.id),
    revision: this.refresh(),
  }));

  public permissions = toSignal(
    toObservable(this.permissionQuery).pipe(
      switchMap(({ ids }) => {
        if (!ids.length) {
          return of({
            status: 'ready',
            entries: new Map<string, boolean>(),
          } as const);
        }
        const requests = [];
        for (let i = 0; i < ids.length; i += 50) {
          requests.push(
            this.http.get<{
              results: { pid: string; freeDownload: boolean }[];
            }>('/api/chengli/scenes', {
              params: { granule_list: ids.slice(i, i + 50).join(',') },
            }),
          );
        }
        return forkJoin(requests).pipe(
          map(
            (responses) =>
              ({
                status: 'ready',
                entries: new Map(
                  responses.flatMap(({ results }) =>
                    results.map(
                      (item) => [item.pid, item.freeDownload] as const,
                    ),
                  ),
                ),
              }) as const,
          ),
          catchError(() =>
            of({
              status: 'error',
              entries: new Map<string, boolean>(),
            } as const),
          ),
          startWith({
            status: 'loading',
            entries: new Map<string, boolean>(),
          } as const),
        );
      }),
    ),
    {
      initialValue: {
        status: 'loading',
        entries: new Map<string, boolean>(),
      } as const,
    },
  );

  public refreshPermissions(): void {
    this.refresh.update((value) => value + 1);
  }

  public canDownload(item: CMRProduct): boolean {
    return (
      this.permissions().entries.get(item.id) === true && !!item.downloadUrl
    );
  }

  public restrictedCount = computed(
    () =>
      this.items().filter(
        (item) => this.permissions().entries.get(item.id) === false,
      ).length,
  );

  public available = computed(() =>
    this.items().filter((item) => this.canDownload(item)),
  );
  public selected = computed(() =>
    this.available().filter((item) => !this.unselected().has(item.id)),
  );
  public selectedBytes = computed(() =>
    this.selected().reduce((sum, item) => sum + item.bytes, 0),
  );

  public setChecked(id: string, checked: boolean): void {
    const next = new Set(this.unselected());
    if (checked) {
      next.delete(id);
    } else {
      next.add(id);
    }
    this.unselected.set(next);
  }

  public selectAll(checked: boolean): void {
    this.unselected.set(
      new Set(checked ? [] : this.available().map((item) => item.id)),
    );
  }

  public remove(item: CMRProduct): void {
    this.store.dispatch(new RemoveItem(item));
    this.setChecked(item.id, true);
  }

  public removeSelected(): void {
    this.store.dispatch(new RemoveItems(this.selected()));
    this.selectAll(true);
  }

  public requestDownload(item: CMRProduct): void {
    this.dialog.open(DownloadRequestDialog, { data: item.id, width: '440px' });
  }

  public download(items: CMRProduct[]): void {
    this.downloader.start(
      items
        .filter((item) => this.canDownload(item))
        .map((item) => ({ ...item, freeDownload: true })),
    );
  }
}
