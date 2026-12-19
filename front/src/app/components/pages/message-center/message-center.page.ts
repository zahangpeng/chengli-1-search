import { DatePipe } from '@angular/common';
import { Component, computed, inject, output, signal } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { toSignal } from '@angular/core/rxjs-interop';

import {
  AppNotification,
  NotificationService,
} from '@services/notification.service';

type MessageCategory = '数据更新' | '下载任务' | '系统通知';
type MessageFilter = 'all' | 'unread' | MessageCategory;

interface MessageTab {
  key: MessageFilter;
  label: string;
}

@Component({
  selector: 'app-message-center-page',
  templateUrl: './message-center.page.html',
  styleUrls: ['./message-center.page.scss'],
  imports: [DatePipe, MatIcon],
})
export class MessageCenterPage {
  private notifications = inject(NotificationService);
  public readonly messages = toSignal(this.notifications.notifications$, {
    initialValue: [],
  });
  public readonly goToSearch = output<void>();

  public readonly filter = signal<MessageFilter>('all');
  public readonly selectedId = signal<number | null>(null);

  public readonly unreadCount = computed(
    () => this.messages().filter((item) => !item.read).length,
  );

  public readonly tabs = computed<MessageTab[]>(() => [
    { key: 'all', label: '全部' },
    { key: 'unread', label: `未读（${this.unreadCount()}）` },
    { key: '数据更新', label: '数据更新' },
    { key: '下载任务', label: '下载任务' },
    { key: '系统通知', label: '系统通知' },
  ]);

  public readonly visibleMessages = computed(() => {
    const key = this.filter();
    const items = this.messages();
    if (key === 'all') {
      return items;
    }
    if (key === 'unread') {
      return items.filter((item) => !item.read);
    }
    return key === '系统通知' ? items : [];
  });

  public readonly selected = computed<AppNotification | undefined>(() => {
    const list = this.visibleMessages();
    return list.find((item) => item.id === this.selectedId()) ?? list[0];
  });

  public setFilter(key: MessageFilter): void {
    this.filter.set(key);
    this.selectedId.set(null);
  }

  public select(id: number): void {
    this.selectedId.set(id);
    this.notifications.markNotificationRead(id);
  }

  public onPrimary(): void {
    const current = this.selected();
    if (current) {
      this.notifications.markNotificationRead(current.id);
    }
  }
}
