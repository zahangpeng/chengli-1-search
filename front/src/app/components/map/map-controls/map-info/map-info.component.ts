import { DecimalPipe } from '@angular/common';
import {
  Component,
  input,
  ViewChild,
  AfterViewInit,
  inject,
} from '@angular/core';

import { LonLat } from '@models';
import * as services from '@services';

@Component({
  selector: 'app-map-info',
  templateUrl: './map-info.component.html',
  styleUrls: ['./map-info.component.scss'],
  imports: [DecimalPipe],
})
export class MapInfoComponent implements AfterViewInit {
  private mapService = inject(services.MapService);

  @ViewChild('mapScaleComp', { static: true }) mapScale;
  public reserveScaleLineWidth = input(false);
  public mousePos = input<LonLat>();

  ngAfterViewInit() {
    this.mapService.addScaleLine(this.mapScale.nativeElement);
  }
}
