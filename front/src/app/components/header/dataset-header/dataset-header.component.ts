import { AsyncPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { Store } from '@ngrx/store';
import { TranslateModule } from '@ngx-translate/core';

import { AdminRegionDialogComponent } from '@components/header/dataset-header/admin-region-dialog/admin-region-dialog.component';
import { AoiFilterDialogComponent } from '@components/header/dataset-header/aoi-filter-dialog/aoi-filter-dialog.component';
import { CoordinateInputDialogComponent } from '@components/header/dataset-header/coordinate-input-dialog/coordinate-input-dialog.component';
import { MyAoiDialogComponent } from '@components/header/dataset-header/my-aoi-dialog/my-aoi-dialog.component';
import { SearchButtonComponent } from '@components/shared/search-button/search-button.component';
import { DateSelectorComponent } from '@components/shared/selectors/date-selector/date-selector.component';
import * as models from '@models';
import * as services from '@services';
import { AppState } from '@store';
import * as filterStore from '@store/filters';
import * as mapStore from '@store/map';
import * as uiStore from '@store/ui';

type RangeMode = 'admin' | 'box' | 'polygon' | 'upload' | 'point';

@Component({
  selector: 'app-dataset-header',
  templateUrl: './dataset-header.component.html',
  styleUrls: ['./dataset-header.component.scss', '../header.component.scss'],
  imports: [
    AsyncPipe,
    TranslateModule,
    MatIcon,
    MatMenu,
    MatMenuItem,
    MatMenuTrigger,
    DateSelectorComponent,
    SearchButtonComponent,
  ],
})
export class DatasetHeaderComponent {
  private store$ = inject<Store<AppState>>(Store);
  private screenSize = inject(services.ScreenSizeService);
  private mapService = inject(services.MapService);
  private dialog = inject(MatDialog);
  private notificationService = inject(services.NotificationService);

  public datasets = models.datasetList;
  public breakpoint$ = this.screenSize.breakpoint$;
  public breakpoints = models.Breakpoints;
  public dataset = this.store$.selectSignal(filterStore.getSelectedDataset);
  public searchPolygon$ = this.mapService.searchPolygon$;
  public drawModes = models.MapDrawModeType;
  public sceneIds = this.store$.selectSignal(filterStore.getSearchList);
  public geocode = this.store$.selectSignal(filterStore.getGeocodeArea);

  public activeTab: 'condition' | 'precise' = 'condition';
  public activeQuickRange: number = null;

  // 本地界面状态（不参与检索 dispatch）
  public satellite = 'CHENGLI-1';
  public selectedRangeMode: RangeMode = 'admin';
  private readonly productTypes = this.store$.selectSignal(
    filterStore.getProductTypes,
  );
  private readonly beamModes = this.store$.selectSignal(
    filterStore.getBeamModes,
  );
  private readonly polarizations = this.store$.selectSignal(
    filterStore.getPolarizations,
  );
  private readonly directions = this.store$.selectSignal(
    filterStore.getFlightDirections,
  );
  public readonly productLevel = computed(
    () => this.productTypes()[0]?.apiValue ?? 'ALL',
  );
  public readonly sarBeamMode = computed(() => {
    const mode = this.beamModes()[0];
    return mode === 'SMMO' ? 'STRIP' : (mode ?? 'ALL');
  });
  public readonly sarPolarization = computed(
    () => this.polarizations()[0] ?? 'ALL',
  );
  public readonly sarDirection = computed(() => this.directions()[0] ?? 'ALL');
  public resolution = 'ALL';
  public incidenceAngle = 'ALL';
  public advancedFiltersOpen = false;

  public quickRanges = [
    { days: 7, key: 'PAST_WEEK', label: '近一周' },
    { days: 30, key: 'PAST_MONTH', label: '近一月' },
    { days: 90, key: 'PAST_3_MONTHS', label: '近三月' },
    { days: 182, key: 'PAST_6_MONTHS', label: '近六月' },
    { days: 365, key: 'PAST_YEAR', label: '近一年' },
  ];
  public visibleQuickRanges = this.quickRanges.slice(0, 3);

  public onDatasetChange(dataset: string): void {
    this.store$.dispatch(new filterStore.SetSelectedDataset(dataset));
  }

  public onSaveSubscription(): void {
    this.notificationService.info('请在「我的订阅」中创建订阅');
  }

  public onSatelliteChange(event: Event): void {
    this.satellite = (event.target as HTMLSelectElement).value;
  }

  public onToggleAoiOptions(): void {
    // 旧入口保留给 aoi-filter 内部的下箭头
    this.store$.dispatch(new uiStore.ToggleAOIOptions());
  }

  public onDrawMode(mode: models.MapDrawModeType): void {
    this.store$.dispatch(new mapStore.SetMapDrawMode(mode));
    this.store$.dispatch(
      new mapStore.SetMapInteractionMode(models.MapInteractionModeType.DRAW),
    );
    this.store$.dispatch(new uiStore.CloseAOIOptions());
  }

  public onAdminRegion(): void {
    this.selectedRangeMode = 'admin';
    this.onOpenAdminRegion();
  }

  public onDrawRectangle(): void {
    this.selectedRangeMode = 'box';
    this.onDrawMode(models.MapDrawModeType.BOX);
  }

  public onDrawPolygon(): void {
    this.selectedRangeMode = 'polygon';
    this.onDrawMode(models.MapDrawModeType.POLYGON);
  }

  public onUploadRange(): void {
    this.selectedRangeMode = 'upload';
    this.onUploadFile();
  }

  public onSelectPoint(): void {
    this.selectedRangeMode = 'point';
    this.onDrawMode(models.MapDrawModeType.POINT);
  }

  public onClearGeocode(): void {
    this.mapService.clearDrawLayer();
    this.store$.dispatch(new filterStore.SetGeocode(''));
    this.store$.dispatch(new filterStore.SetGeocodeCenter(null));
  }

  public onCoordinateInput(): void {
    this.dialog.open(CoordinateInputDialogComponent, {
      width: '520px',
      maxWidth: '92vw',
      maxHeight: '90vh',
      panelClass: 'coordinate-dialog',
    });
  }

  public onUploadFile(): void {
    this.dialog.open(AoiFilterDialogComponent, {
      width: '560px',
      maxWidth: '92vw',
      height: 'auto',
      maxHeight: '90vh',
      panelClass: 'aoi-filter-dialog',
    });
  }

  public onMyAOI(): void {
    this.dialog.open(MyAoiDialogComponent, {
      width: '520px',
      maxWidth: '92vw',
    });
  }

  public onOpenAdminRegion(): void {
    this.dialog.open(AdminRegionDialogComponent, {
      width: '520px',
      maxWidth: '92vw',
    });
  }

  public onQuickRange(days: number): void {
    const end = new Date();
    end.setHours(23, 59, 59, 999);

    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - days);

    this.store$.dispatch(new filterStore.SetEndDate(end));
    this.store$.dispatch(new filterStore.SetStartDate(start));
    this.activeQuickRange = days;
  }

  public onReset(): void {
    this.store$.dispatch(new filterStore.ClearDatasetFilters());
    this.store$.dispatch(new uiStore.CloseAOIOptions());
    this.store$.dispatch(new filterStore.SetGeocode(''));
    this.store$.dispatch(new filterStore.SetGeocodeCenter(null));
    this.store$.dispatch(new filterStore.SetSearchList([]));
    this.mapService.clearDrawLayer();
    this.activeQuickRange = null;

    this.satellite = 'CHENGLI-1';
    this.selectedRangeMode = 'admin';
    this.resolution = 'ALL';
    this.incidenceAngle = 'ALL';
    this.advancedFiltersOpen = false;
  }

  public onTabChange(tab: 'condition' | 'precise'): void {
    this.activeTab = tab;
  }

  public onSceneIdsChange(event: Event): void {
    const raw = (event.target as HTMLInputElement).value ?? '';
    const list = raw
      .split(/[,，\s\n;；]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    this.store$.dispatch(new filterStore.SetSearchList(list));
  }

  public onProductLevelChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.store$.dispatch(
      new filterStore.SetProductTypes(
        this.dataset().productTypes.filter(
          (product) => product.apiValue === value,
        ),
      ),
    );
  }

  public onBeamModeChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.store$.dispatch(
      new filterStore.SetBeamModes(value === 'ALL' ? [] : [value]),
    );
  }

  public onPolarizationChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.store$.dispatch(
      new filterStore.SetPolarizations(value === 'ALL' ? [] : [value]),
    );
  }

  public onDirectionChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.store$.dispatch(
      new filterStore.SetFlightDirections(
        value === 'ALL' ? [] : [value as models.FlightDirection],
      ),
    );
  }

  public onResolutionChange(event: Event): void {
    this.resolution = (event.target as HTMLSelectElement).value;
  }

  public onIncidenceAngleChange(event: Event): void {
    this.incidenceAngle = (event.target as HTMLSelectElement).value;
  }

  public toggleAdvancedFilters(): void {
    this.advancedFiltersOpen = !this.advancedFiltersOpen;
  }
}
