import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Store } from '@ngrx/store';
import { TranslateService } from '@ngx-translate/core';
import { ActiveToast, IndividualConfig, ToastrService } from 'ngx-toastr';
import { BehaviorSubject } from 'rxjs';
import { take } from 'rxjs/operators';

import { SearchRedirect } from '@models';
import { AppState } from '@store';
import * as uiStore from '@store/ui';

import { SearchService } from './search.service';

export interface PlatformAnnouncement {
  id: number;
  title: string;
  content: string;
  date: string;
}

export interface AppNotification {
  id: number;
  title: string;
  content: string;
  date: Date;
  read: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class NotificationService {
  private toastr = inject(ToastrService);
  private document = inject(DOCUMENT);
  private store$ = inject<Store<AppState>>(Store);
  private translateService = inject(TranslateService);
  private searchService = inject(SearchService);
  private shownSignupMessage = false;

  private readonly toastOptions: Partial<IndividualConfig> = {
    closeButton: true,
  };

  public demandQueue(
    added = true,
    count = 0,
    job_type: string,
    duplicates = 0,
    application_status = '',
  ) {
    let headerText: string;
    let infoText = '';
    count -= duplicates;
    if (count <= 0) {
      if (duplicates > 1) {
        this.error(
          this.translateService.instant('JOBS_WERE_DUPLICATES'),
          this.translateService.instant('DUPLICATE_JOBS'),
        );
      } else {
        this.error(
          this.translateService.instant('JOB_WAS_DUPLICATE'),
          this.translateService.instant('DUPLICATE_JOB'),
        );
      }
      return;
    }
    if (count > 1) {
      headerText = added
        ? this.translateService.instant('JOBS_ADDED_TO_QUEUE')
        : this.translateService.instant('JOBS_REMOVED_FROM_QUEUE');
      infoText = this.translateService.instant(
        'JOBS_ADDED_TO_ON_DEMAND_QUEUE',
        {
          count,
          jobType: job_type === '' ? '' : job_type + ' ',
        },
      );
      if (duplicates && added) {
        infoText +=
          ' ' +
          this.translateService.instant('DUPLICATE_JOBS_NOT_ADDED', {
            count: duplicates,
            jobWord:
              duplicates > 1
                ? this.translateService.instant('JOBS').toLowerCase()
                : this.translateService.instant('JOB'),
          });
      }

      this.info(infoText, headerText);
    } else {
      infoText = this.translateService.instant('JOB_ADDED_TO_ON_DEMAND_QUEUE', {
        jobType: job_type === '' ? '' : job_type + ' ',
      });

      this.info(
        infoText,
        added
          ? this.translateService.instant('JOB_ADDED_TO_QUEUE')
          : this.translateService.instant('JOB_REMOVED_FROM_QUEUE'),
      );
    }
    if (application_status === 'NOT_STARTED' && !this.shownSignupMessage) {
      this.shownSignupMessage = true;
      this.error(
        this.translateService.instant('CLICK_TO_OPEN_REGISTRATION'),
        this.translateService.instant('NOT_REGISTERED_WITH_ON_DEMAND'),
        {
          disableTimeOut: true,
          closeButton: true,
        },
      ).onTap.subscribe(() => {
        this.store$.dispatch(new uiStore.SetIsOnDemandQueueOpen(true));
      });
    }
  }

  public downloadQueue(added = true, count = 0) {
    let headerText: string;
    let infoText = '';

    if (count > 1) {
      headerText = this.translateService.instant('SCENES_ADDED');
      infoText = added
        ? this.translateService.instant('SCENES_ADDED_TO_DOWNLOAD_QUEUE', {
            count,
          })
        : this.translateService.instant('SCENES_REMOVED_FROM_DOWNLOAD_QUEUE', {
            count,
          });
      this.info(infoText, headerText);
    } else {
      infoText = added
        ? this.translateService.instant('SCENE_ADDED_TO_DOWNLOAD_QUEUE')
        : this.translateService.instant('SCENE_REMOVED_FROM_DOWNLOAD_QUEUE');
      this.info(infoText);
    }
  }

  public clipboardSearchLink() {
    this.info(this.translateService.instant('SEARCH_LINK_COPIED'));
  }

  public clipboardAPIURL() {
    this.info(this.translateService.instant('API_URL_COPIED'));
  }

  public clipboardCopyQueue(lineCount: number, isFileIDs: boolean) {
    const contentType = isFileIDs
      ? this.translateService.instant('FILE_ID')
      : this.translateService.instant('URL');
    const copied = this.translateService.instant('COPIED');

    this.info(
      `${lineCount} ${contentType}${lineCount > 1 ? 's' : ''} ${copied}`,
      this.translateService.instant('CLIPBOARD_UPDATED'),
    );
  }

  public clipboardCopyIcon(prompt: string, count: number) {
    let contentType = prompt.includes('ID')
      ? this.translateService.instant('FILE_ID')
      : this.translateService.instant('SCENE_NAME');
    if (prompt.toLocaleLowerCase().includes('event')) {
      contentType = contentType.replace(
        this.translateService.instant('FILE'),
        this.translateService.instant('EVENT'),
      );
    }
    const copied = this.translateService.instant('COPIED');

    let headerText: string;
    let infoText: string;

    if (count > 1) {
      headerText = `${contentType}s ${copied}`;
      infoText = `${count} ${contentType}s ${copied.toLowerCase()}`;

      this.info(infoText, headerText);
    } else {
      infoText = `${contentType} ${copied}`;

      this.info(infoText);
    }
  }

  public linkCopyIcon(prompt: string, count: number) {
    const contentType = prompt.includes('S3')
      ? this.translateService.instant('S3_URL')
      : this.translateService.instant('DOWNLOAD_URL');
    const copied = this.translateService.instant('COPIED');

    let headerText: string;
    let infoText: string;

    if (count > 1) {
      headerText = `${contentType}s ${copied}`;
      infoText = `${count} ${contentType}s ${copied.toLowerCase()}`;

      this.info(infoText, headerText);
    } else {
      infoText = `${contentType} ${copied}`;

      this.info(infoText);
    }
  }

  public closeFiltersPanel() {
    this.info(this.translateService.instant('FILTERS_DISMISSED_NOT_APPLIED'));
  }

  public rawDataHidden() {
    const title = this.translateService.instant('HIDING_RAW_RESULTS');
    const message = this.translateService.instant('CLICK_TO_SHOW_RAW_RESULTS');

    const toast = this.info(message, title);
    toast.onTap
      .pipe(take(1))
      .subscribe((_) => this.store$.dispatch(new uiStore.ShowS1RawData()));
  }

  public listImportFailed(fileExtension: string) {
    const title = this.translateService.instant('LIST_IMPORT_FAILED', {
      extension: fileExtension,
    });
    const message = this.translateService.instant('CHENGLI_1_DOCS_BUILDING');
    this.error(message, title);
  }

  public redirectTo(message_key: string, searchRedirectInfo: SearchRedirect) {
    const title = this.translateService.instant('SEARCH_TYPE_NOTICE');
    const message = this.translateService.instant(message_key);
    const errorToast = this.error(message, title, {
      disableTimeOut: true,
      closeButton: true,
    });
    errorToast.onTap.pipe(take(1)).subscribe((_) => {
      this.searchService.redirectSearch(searchRedirectInfo);
    });
  }

  public info(
    message: string,
    title = '',
    options: Partial<IndividualConfig> = {},
  ): ActiveToast<any> {
    return this.toastr.info(message, title, {
      ...this.toastOptions,
      ...options,
    });
  }

  public rangeImport(message: string, success: boolean): void {
    const options = {
      ...this.toastOptions,
      positionClass: 'range-import-toasts',
    };
    const toast = success
      ? this.toastr.success(message, '范围导入成功', options)
      : this.toastr.warning(message, '范围导入失败', options);
    const pane = this.document.querySelector<HTMLElement>(
      '.range-import-toasts',
    );
    // Place import notices above the browser's top-layer upload dialog.
    if (pane?.showPopover) {
      pane.setAttribute('popover', 'manual');
      if (pane.matches(':popover-open')) {
        pane.hidePopover();
      }
      pane.showPopover();
      toast.onHidden.pipe(take(1)).subscribe(() => {
        if (!pane.querySelector('.ngx-toastr')) {
          pane.hidePopover();
        }
      });
    }
  }

  public error(
    message: string,
    title = '',
    options: Partial<IndividualConfig> = {},
  ): ActiveToast<any> {
    // Intentionally uses warning() instead of error() to avoid bright red toast
    // which was deemed too visually jarring for the UX
    return this.toastr.warning(message, title, {
      ...this.toastOptions,
      ...options,
    });
  }

  /** 消息中心：平台公告（来自运营方发布，非系统运行提示） */
  private announcementHttp = inject(HttpClient);
  private announcementAccount: string | null = null;
  private readIds = new Set<number>();
  private notifications = new BehaviorSubject<AppNotification[]>([]);
  public notifications$ = this.notifications.asObservable();

  public setAnnouncementAccount(account: string | null): void {
    if (this.announcementAccount === account) {
      return;
    }
    this.announcementAccount = account;
    this.readIds = new Set();
    this.notifications.next([]);
    if (!account) {
      return;
    }
    try {
      const ids = JSON.parse(
        localStorage.getItem(this.readKey(account)) ?? '[]',
      );
      if (Array.isArray(ids)) {
        this.readIds = new Set(ids.filter(Number.isSafeInteger));
      }
    } catch {
      // Read state remains available in memory.
    }
    this.refreshAnnouncements();
  }

  public refreshAnnouncements(): void {
    const account = this.announcementAccount;
    if (!account) {
      return;
    }
    this.announcementHttp
      .get<{ results: PlatformAnnouncement[] }>('/api/chengli/announcements')
      .subscribe({
        next: ({ results }) => {
          if (this.announcementAccount === account) {
            this.notifications.next(
              results.map((item) => ({
                ...item,
                date: new Date(item.date),
                read: this.readIds.has(item.id),
              })),
            );
          }
        },
        error: () => {
          // Retain the last good list if the connection drops.
        },
      });
  }

  public markNotificationRead(id: number): void {
    this.saveReadIds([id]);
  }

  public markAllNotificationsRead(): void {
    this.saveReadIds(this.notifications.value.map((item) => item.id));
  }

  private readKey(account: string): string {
    return 'chengli-announcement-read:' + encodeURIComponent(account);
  }

  private saveReadIds(ids: number[]): void {
    ids.forEach((id) => this.readIds.add(id));
    this.notifications.next(
      this.notifications.value.map((item) => ({
        ...item,
        read: this.readIds.has(item.id),
      })),
    );
    if (this.announcementAccount) {
      try {
        localStorage.setItem(
          this.readKey(this.announcementAccount),
          JSON.stringify([...this.readIds]),
        );
      } catch {
        // Read state remains available in memory.
      }
    }
  }
}
