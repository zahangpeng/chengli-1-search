import { AsyncPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, ViewChild, OnInit, OnDestroy, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatButtonToggle } from '@angular/material/button-toggle';
import {
  MatFormField,
  MatInputModule,
  MatLabel,
} from '@angular/material/input';
import { MatIcon } from '@angular/material/icon';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatTooltip } from '@angular/material/tooltip';
import { Store } from '@ngrx/store';
import { TranslateModule } from '@ngx-translate/core';
import { Subject, of } from 'rxjs';
import { delay, tap, catchError } from 'rxjs/operators';
import { SubSink } from 'subsink';

import * as models from '@models';
import {
  AsfApiService,
  AsfLanguageService,
  NotificationService,
  MapService,
  WktService,
  ScreenSizeService,
} from '@services';
import { AppState } from '@store';
import { DrawNewPolygon } from '@store/map';

enum FileErrors {
  TOO_LARGE = 'Too large',
  INVALID_TYPE = 'Invalid Type',
}

@Component({
  selector: 'app-file-upload-dialog',
  templateUrl: 'file-upload-dialog.component.html',
  styleUrls: ['./file-upload-dialog.component.scss'],
  imports: [
    AsyncPipe,
    FormsModule,
    MatButton,
    MatButtonToggle,
    MatFormField,
    MatIcon,
    MatInputModule,
    MatLabel,
    MatProgressSpinner,
    MatTooltip,
    TranslateModule,
  ],
})
export class FileUploadDialogComponent implements OnInit, OnDestroy {
  private mapService = inject(MapService);
  private asfApiService = inject(AsfApiService);
  private notificationService = inject(NotificationService);
  private wktService = inject(WktService);
  private screenSize = inject(ScreenSizeService);
  private store$ = inject<Store<AppState>>(Store);
  private language = inject(AsfLanguageService);

  @ViewChild('file', { static: true }) file;

  public files = new Set<File>();
  public canBeClosed = true;
  public uploading = false;

  public fileError$ = new Subject<FileErrors>();
  public isFileError = false;
  private subs = new SubSink();

  public breakpoints = models.Breakpoints;
  public breakpoint$ = this.screenSize.breakpoint$;

  /** Tab mode: file upload or WKT paste */
  public mode: 'file' | 'wkt' = 'file';
  public wktText = '';
  public wktError = '';

  public ngOnInit(): void {
    this.subs.add(
      this.fileError$
        .pipe(
          tap((_) => (this.isFileError = true)),
          tap((error) => {
            if (error === FileErrors.INVALID_TYPE) {
              this.showImportError(
                this.language.translate.instant('INVALID_FILE_TYPE'),
              );
            } else if (error === FileErrors.TOO_LARGE) {
              this.showImportError(
                this.language.translate.instant('FILE_TOO_LARGE'),
              );
            }
          }),
          delay(820),
          tap((_) => (this.isFileError = false)),
        )
        .subscribe((_) => _),
    );
  }

  public setMode(m: 'file' | 'wkt'): void {
    this.mode = m;
    this.wktError = '';
  }

  public onFileDrop(ev): void {
    ev.preventDefault();
    if (this.uploading) {
      return;
    }
    if (ev.dataTransfer.items) {
      for (const item of ev.dataTransfer.items) {
        if (item.kind === 'file') {
          const file = item.getAsFile();
          this.addFile(file);
        }
      }
    } else {
      for (const file of ev.dataTransfer.files) {
        this.addFile(file);
      }
    }

    if (this.files.size > 0) {
      this.onUpload();
    }
  }

  public addFiles(): void {
    this.file.nativeElement.click();
  }

  public areNoFiles(files: Set<File>): boolean {
    return files.size === 0;
  }

  public onFilesAdded(): void {
    const files: Record<string, File> = this.file.nativeElement.files;

    for (const key in files) {
      if (!isNaN(parseInt(key, 10))) {
        this.addFile(files[key]);
      }
    }

    if (this.files.size > 0) {
      this.onUpload();
    }
  }

  public onRemoveFile(file): void {
    this.files.delete(file);
  }

  public onUpload(): void {
    this.uploading = true;
    this.canBeClosed = false;

    this.subs.add(
      this.asfApiService
        .upload(this.files)
        .pipe(
          catchError((error: HttpErrorResponse) => {
            if (error.status !== 0) {
              return of({
                errors: [
                  {
                    report: this.language.translate.instant(
                      'ERROR_LOADING_FILES',
                    ),
                    type: this.language.translate.instant('ERROR'),
                  },
                ],
              });
            } else {
              return of({
                errors: [
                  {
                    report: this.language.translate.instant(
                      'FILE_UPLOAD_TIMEOUT',
                    ),
                    type: this.language.translate.instant('ERROR'),
                  },
                ],
              });
            }
          }),
        )
        .subscribe(
          (resp) => {
            this.reset();

            if (resp.wkt) {
              if (!this.mapService.loadPolygonFrom(resp.wkt.unwrapped)) {
                this.showImportError(
                  this.language.translate.instant('INVALID_WKT'),
                );
                return;
              }
              this.zoomToAOI(resp.wkt.unwrapped);
              this.store$.dispatch(new DrawNewPolygon());
              this.notificationService.rangeImport(
                this.language.translate.instant('COORDINATE_IMPORTED'),
                true,
              );
            } else if (resp.errors && resp.errors.length > 0) {
              this.showImportError(resp.errors[0].report);
            }
          },
          (_) => {
            this.reset();
            this.showImportError(
              this.language.translate.instant('ERROR_LOADING_GEOSPATIAL_FILE'),
            );
          },
        ),
    );
  }

  /** Validate and apply pasted WKT */
  public onApplyWkt(): void {
    this.wktError = '';
    const wkt = this.wktText.trim();
    if (!wkt) {
      this.wktError = this.language.translate.instant('COORDINATES_REQUIRED');
      return;
    }
    const ok = this.mapService.loadPolygonFrom(wkt);
    if (!ok) {
      this.wktError = this.language.translate.instant('INVALID_WKT');
      return;
    }
    const feature = this.wktService.wktToFeature(wkt, this.mapService.epsg());
    if (feature) {
      this.mapService.zoomToFeature(feature);
    }
    this.store$.dispatch(new DrawNewPolygon());
    this.notificationService.info(
      this.language.translate.instant('COORDINATE_IMPORTED'),
    );
    this.wktText = '';
  }

  private showImportError(message: string): void {
    this.notificationService.rangeImport(message, false);
  }

  private reset() {
    this.uploading = false;
    this.canBeClosed = true;

    this.files.clear();
    this.file.nativeElement.value = '';
  }

  private zoomToAOI(wkt: string) {
    const feature = this.wktService.wktToFeature(wkt, this.mapService.epsg());
    this.mapService.zoomToFeature(feature);
  }
  private addFile(file): void {
    const fileName = file.name;
    const size_limit = 10e6;

    if (file.size > size_limit) {
      this.fileError$.next(FileErrors.TOO_LARGE);
      return;
    }

    if (this.isValidFileType(fileName)) {
      this.files.add(file);
    } else {
      this.fileError$.next(FileErrors.INVALID_TYPE);
    }
  }

  private isValidFileType(fileName: string): boolean {
    const validFileTypes = [
      'zip',
      'shp',
      'prj',
      'shx',
      'dbf',
      'cpg',
      'geojson',
      'kml',
    ];

    const fileExtension = this.getFileType(fileName);

    return validFileTypes.some((ext) => ext === fileExtension);
  }

  private getFileType(fileName: string): string {
    return fileName.split('.').pop().toLowerCase();
  }

  ngOnDestroy() {
    this.subs.unsubscribe();
  }
}
