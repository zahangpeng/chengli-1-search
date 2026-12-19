import { DatePipe } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { PlatformAnnouncement } from '@services/notification.service';

@Component({
  selector: 'app-announcement-admin',
  templateUrl: './announcement-admin.html',
  styleUrls: ['./admin.page.scss'],
  imports: [DatePipe, FormsModule],
})
export class AnnouncementAdmin implements OnInit {
  private http = inject(HttpClient);
  title = '';
  content = '';
  readonly records = signal<PlatformAnnouncement[]>([]);
  readonly busy = signal(false);
  readonly loading = signal(true);
  readonly historyError = signal(false);
  readonly error = signal('');
  readonly notice = signal('');

  ngOnInit(): void {
    this.refresh();
  }

  refresh(): void {
    this.loading.set(true);
    this.historyError.set(false);
    this.http
      .get<{ results: PlatformAnnouncement[] }>('/api/chengli/announcements')
      .subscribe({
        next: ({ results }) => {
          this.records.set(results);
          this.loading.set(false);
        },
        error: () => {
          this.historyError.set(true);
          this.loading.set(false);
        },
      });
  }

  publish(): void {
    const title = this.title.trim();
    const content = this.content.trim();
    if (this.busy() || !title || !content) {
      return;
    }

    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    this.http
      .post<PlatformAnnouncement>('/api/chengli/admin/announcements', {
        title,
        content,
      })
      .subscribe({
        next: (record) => {
          this.records.update((items) => [record, ...items]);
          this.title = '';
          this.content = '';
          this.notice.set('公告已发布至用户消息中心。');
          this.busy.set(false);
        },
        error: (error: HttpErrorResponse) => {
          this.error.set(
            error.status === 403
              ? '管理员会话已失效，请重新登录。'
              : '公告发布失败，请重试。',
          );
          this.busy.set(false);
        },
      });
  }
}
