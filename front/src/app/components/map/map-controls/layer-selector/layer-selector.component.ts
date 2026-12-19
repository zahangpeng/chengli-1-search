import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatIcon } from '@angular/material/icon';
import { MatDivider } from '@angular/material/list';
import { MatMenuTrigger, MatMenu, MatMenuItem } from '@angular/material/menu';
import { Store } from '@ngrx/store';
import { TranslateModule } from '@ngx-translate/core';

import * as models from '@models';
import { AppState } from '@store';
import * as mapStore from '@store/map';

@Component({
  selector: 'app-layer-selector',
  templateUrl: './layer-selector.component.html',
  styleUrls: ['./layer-selector.component.scss'],
  imports: [
    MatButton,
    MatMenuTrigger,

    MatIcon,
    MatMenu,
    MatMenuItem,
    MatDivider,
    MatCheckbox,
    TranslateModule,
  ],
})
export class LayerSelectorComponent {
  private store$ = inject<Store<AppState>>(Store);
  public overviewMapVisible = this.store$.selectSignal(
    mapStore.getIsOverviewMapOpen,
  );

  public layerTypes = models.MapLayerTypes;
  public layerType = this.store$.selectSignal(mapStore.getMapLayerType);

  public gridActive = this.store$.selectSignal(mapStore.getAreGridlinesActive);
  public onNewLayerType(newLayerType: models.MapLayerTypes): void {
    const action =
      newLayerType === models.MapLayerTypes.STREET
        ? new mapStore.SetStreetView()
        : new mapStore.SetSatelliteView();

    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: 'new-layer-type',
      'new-layer-type': action.type,
    });

    this.store$.dispatch(action);
  }

  public onToggleOverviewMap(isOpen: boolean): void {
    this.store$.dispatch(new mapStore.ToggleOverviewMap(!isOpen));
  }

  public onToggleGridlines() {
    this.store$.dispatch(new mapStore.SetGridlines(!this.gridActive()));
  }
}
