import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { WKT } from 'ol/format';
import GeoJSON from 'ol/format/GeoJSON';
import KML from 'ol/format/KML';
import Geometry from 'ol/geom/Geometry';
import { Observable, defer, of } from 'rxjs';
import { readShapefile } from './read-shapefile';

import { MissionDataset } from '@models';

import { EnvironmentService } from './environment.service';

@Injectable({
  providedIn: 'root',
})
export class AsfApiService {
  private http = inject(HttpClient);
  private env = inject(EnvironmentService);

  public get apiUrl() {
    return this.env.currentEnv.api;
  }

  public health(): Observable<any> {
    return of({ ASFSearchAPI: { ok: true }, CMRSearchAPI: {} });
  }

  public collections(): string[] {
    return [];
  }

  public query<T>(
    stateParamsObj: Record<string, string | number | null>,
  ): Observable<T> {
    const params = Object.fromEntries(
      Object.entries(stateParamsObj)
        .filter(
          ([, value]) => value !== null && value !== undefined && value !== '',
        )
        .map(([key, value]) => [key, String(value)]),
    );
    if (params.intersectsWith?.length > 1200) {
      return this.http.post<T>('/api/chengli/scenes', params);
    }
    return this.http.get<T>('/api/chengli/scenes', { params });
  }

  public miniQuery(_queryParams): Observable<any[]> {
    return of([]);
  }

  public getNisarOrbitEphemera(): Observable<any[]> {
    return of([]);
  }

  public queryUrlFrom(_stateParamsObj, _options?: { apiUrl: string }): string {
    return '';
  }

  public loadMissions$: Observable<Record<string, string[]>> = of({});

  public missionSearch(
    _dataset: MissionDataset,
  ): Observable<{ result: string[] }> {
    return of({ result: [] });
  }

  public upload(files: Set<File>): Observable<any> {
    if (!files || files.size === 0) {
      return of({});
    }

    const file = Array.from(files)[0];
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';

    const selected = Array.from(files);
    const zip = selected.find((item) => /\.zip$/i.test(item.name));
    if (zip || selected.some((item) => /\.(shp|prj)$/i.test(item.name))) {
      return defer(async () => {
        try {
          if (zip && selected.length > 1) {
            throw new Error('请每次导入一个 ZIP，或一起选择 .shp 和同名 .prj');
          }
          return { wkt: { unwrapped: await readShapefile(zip, selected) } };
        } catch (error) {
          return {
            errors: [
              { report: `文件解析失败：${error.message}`, type: '导入提示' },
            ],
          };
        }
      });
    }

    const reader = new FileReader();

    return new Observable((subscriber) => {
      reader.onload = () => {
        try {
          const text = reader.result as string;
          const format =
            ext === 'kml'
              ? new KML()
              : ext === 'geojson' || ext === 'json'
                ? new GeoJSON()
                : null;

          if (!format) {
            subscriber.next({
              errors: [
                {
                  report: `不支持的文件格式: ${ext}`,
                  type: '导入提示',
                },
              ],
            });
            subscriber.complete();
            return;
          }

          const features = format.readFeatures(text, {
            featureProjection: 'EPSG:4326',
            dataProjection: 'EPSG:4326',
          });

          if (!features || features.length === 0) {
            subscriber.next({
              errors: [
                {
                  report: '文件中未解析到几何要素',
                  type: '导入提示',
                },
              ],
            });
            subscriber.complete();
            return;
          }

          // 取第一个 feature 的 geometry
          const geometry: Geometry = features[0].getGeometry();
          if (!geometry) {
            subscriber.next({
              errors: [
                {
                  report: '文件要素缺少几何信息',
                  type: '导入提示',
                },
              ],
            });
            subscriber.complete();
            return;
          }

          const wktFormat = new WKT();
          const wkt = wktFormat.writeGeometry(geometry, {
            dataProjection: 'EPSG:4326',
          });
          subscriber.next({ wkt: { unwrapped: wkt } });
        } catch (err) {
          subscriber.next({
            errors: [
              {
                report: `文件解析失败: ${err.message ?? err}`,
                type: '导入提示',
              },
            ],
          });
        }
        subscriber.complete();
      };
      reader.onerror = () => {
        subscriber.next({
          errors: [
            {
              report: '读取文件失败',
              type: '导入提示',
            },
          ],
        });
        subscriber.complete();
      };
      reader.readAsText(file);
    });
  }

  public validate(_wkt: string): Observable<any> {
    return of({ valid: true });
  }
}
