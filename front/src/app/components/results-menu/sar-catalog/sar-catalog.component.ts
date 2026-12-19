import { DownloadRequestDialog } from './download-request.dialog';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { Store } from '@ngrx/store';

import { DownloadTaskDialogComponent } from '@components/results-menu/scenes-list/download-task-dialog/download-task-dialog.component';
import { CMRProduct } from '@models';
import { ReadableSizeFromBytesPipe } from '@pipes/readable-size-from-bytes.pipe';
import { MapService } from '@services';
import { LocalSarDownloadService } from '@services/local-sar-download.service';
import { AppState } from '@store';
import { AddItems, getQueuedProducts } from '@store/queue';
import { getProducts, getSelectedScene, SetSelectedScene } from '@store/scenes';
import { CloseResultsMenu } from '@store/ui';

@Component({
  selector: 'app-sar-catalog',
  templateUrl: './sar-catalog.component.html',
  styleUrls: ['./sar-catalog.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIcon, ReadableSizeFromBytesPipe],
  host: { '[style.height.%]': 'panelHeight()' },
})
export class SarCatalogComponent {
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private store = inject<Store<AppState>>(Store);
  private map = inject(MapService);
  private dialog = inject(MatDialog);
  private download = inject(LocalSarDownloadService);
  private productById = this.store.selectSignal(getProducts);
  private products = computed(() => Object.values(this.productById()));
  private cart = this.store.selectSignal(getQueuedProducts);
  public cartIds = computed(() => new Set(this.cart().map((item) => item.id)));
  public canAddSelected = computed(() =>
    this.selected().some((item) => !this.cartIds().has(item.id)),
  );
  private checked = signal(new Set<string>());
  private readonly catalogGrid =
    viewChild<ElementRef<HTMLElement>>('catalogGrid');
  private readonly currentScene = this.store.selectSignal(getSelectedScene);
  public readonly currentSceneId = computed(() => this.currentScene()?.id);
  public inspected = signal<CMRProduct | null>(null);
  public oldestFirst = signal(false);
  public readonly minPanelHeight = 26;
  public readonly maxPanelHeight = 88;
  public readonly panelHeight = signal(44);
  private panelDrag: {
    pointerId: number;
    startY: number;
    startHeight: number;
    areaHeight: number;
  } | null = null;

  public scenes = computed(() => {
    const direction = this.oldestFirst() ? 1 : -1;
    return this.products()
      .filter((scene) => scene.dataset === 'CHENGLI-1')
      .sort(
        (a, b) =>
          direction * (a.metadata.date.valueOf() - b.metadata.date.valueOf()) ||
          a.name.localeCompare(b.name),
      );
  });
  public selected = computed(() =>
    this.scenes().filter((scene) => this.checked().has(scene.id)),
  );
  public downloadable = computed(() =>
    this.scenes().filter((scene) => scene.freeDownload),
  );
  public allSelected = computed(
    () =>
      this.downloadable().length > 0 &&
      this.downloadable().every((scene) => this.checked().has(scene.id)),
  );

  constructor() {
    afterRenderEffect(() => {
      const sceneId = this.currentSceneId();
      const grid = this.catalogGrid()?.nativeElement;
      if (
        !sceneId ||
        !grid ||
        !this.scenes().some((scene) => scene.id === sceneId)
      ) {
        return;
      }
      const card = grid.querySelector<HTMLElement>('article.current-scene');
      if (!card) {
        return;
      }
      const viewport = grid.getBoundingClientRect();
      const bounds = card.getBoundingClientRect();
      if (
        bounds.top < viewport.top ||
        bounds.top >= viewport.bottom ||
        bounds.bottom > viewport.bottom
      ) {
        grid.scrollTop += bounds.top - viewport.top - 11;
      }
    });

    effect(() => {
      const products = this.products();
      this.checked.set(new Set());
      this.inspected.update((scene) =>
        scene ? (products.find((item) => item.id === scene.id) ?? null) : null,
      );
    });
  }

  public startPanelResize(event: PointerEvent): void {
    if (!event.isPrimary || event.button !== 0) {
      return;
    }
    const areaHeight = this.host.nativeElement.parentElement?.clientHeight ?? 0;
    if (!areaHeight) {
      return;
    }
    const handle = event.currentTarget as HTMLElement;
    handle.setPointerCapture(event.pointerId);
    this.panelDrag = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startHeight: this.panelHeight(),
      areaHeight,
    };
  }

  public resizePanel(event: PointerEvent): void {
    const drag = this.panelDrag;
    if (drag?.pointerId === event.pointerId) {
      const change = ((drag.startY - event.clientY) / drag.areaHeight) * 100;
      this.setPanelHeight(drag.startHeight + change);
    }
  }

  public endPanelResize(event: PointerEvent): void {
    if (this.panelDrag?.pointerId === event.pointerId) {
      this.panelDrag = null;
    }
  }

  public resizePanelWithKey(event: KeyboardEvent): void {
    const heights: Record<string, number> = {
      ArrowUp: this.panelHeight() + 4,
      ArrowDown: this.panelHeight() - 4,
      Home: this.minPanelHeight,
      End: this.maxPanelHeight,
    };
    if (Object.hasOwn(heights, event.key)) {
      event.preventDefault();
      this.setPanelHeight(heights[event.key]);
    }
  }

  private setPanelHeight(height: number): void {
    this.panelHeight.set(
      Math.round(
        Math.max(this.minPanelHeight, Math.min(this.maxPanelHeight, height)),
      ),
    );
  }

  public toggle(scene: CMRProduct, checked: boolean): void {
    this.checked.update((ids) => {
      const next = new Set(ids);
      if (checked) {
        next.add(scene.id);
      } else {
        next.delete(scene.id);
      }
      return next;
    });
  }

  public toggleAll(checked: boolean): void {
    this.checked.set(
      new Set(checked ? this.downloadable().map((scene) => scene.id) : []),
    );
  }

  public locateFromCard(event: MouseEvent, scene: CMRProduct): void {
    if (
      event.target instanceof Element &&
      !event.target.closest('button, input, label, a')
    ) {
      this.locate(scene);
    }
  }

  public locate(scene: CMRProduct): void {
    this.store.dispatch(new SetSelectedScene(scene.id));
    this.map.zoomToScene(scene);
  }

  public addToCart(items: CMRProduct[]): void {
    const additions = items.filter((item) => !this.cartIds().has(item.id));
    if (additions.length) {
      this.store.dispatch(new AddItems(additions));
    }
  }

  public requestDownload(scene: CMRProduct): void {
    this.dialog.open(DownloadRequestDialog, { data: scene.id, width: '440px' });
  }

  public downloadScene(scene: CMRProduct): void {
    this.download.start([scene]);
  }

  public downloadSelected(): void {
    this.dialog
      .open(DownloadTaskDialogComponent, {
        data: { scenes: this.selected() },
        width: '520px',
        maxWidth: '92vw',
      })
      .afterClosed()
      .subscribe((started) => {
        if (started) {
          this.checked.set(new Set());
        }
      });
  }

  public close(): void {
    this.store.dispatch(new CloseResultsMenu());
  }
}
