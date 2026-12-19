import { DatePipe, NgClass } from '@angular/common';
import { Component, computed, inject, output, signal } from '@angular/core';
import { MatIcon } from '@angular/material/icon';

import { ReadableSizeFromBytesPipe } from '@pipes/readable-size-from-bytes.pipe';
import { LocalSarDownloadService } from '@services/local-sar-download.service';

type DownloadStatus = 'running' | 'queued' | 'paused' | 'completed' | 'failed';
type DownloadTab = 'platform' | 'local';
type StatusFilter = 'all' | 'running' | 'queued' | 'completed' | 'failed';

interface TaskEvent {
  time: string;
  title: string;
  desc: string;
  tone: 'ok' | 'warn' | 'fail';
}

interface DownloadTask {
  id: string;
  source: '手动检索' | '区域订阅';
  name: string;
  region: string;
  status: DownloadStatus;
  progress: number;
  queuePosition?: number;
  failReason?: string;
  createdAt: string;
  size: string;
  downloaded: string;
  remain: string;
  speed: string;
  eta: string;
  target: string;
  checksum: 'pending' | 'verified';
  events: TaskEvent[];
  tab: DownloadTab;
}

interface StatusFilterItem {
  key: StatusFilter;
  label: string;
}

@Component({
  selector: 'app-download-center-page',
  templateUrl: './download-center.page.html',
  styleUrls: ['./download-center.page.scss'],
  imports: [NgClass, DatePipe, MatIcon, ReadableSizeFromBytesPipe],
})
export class DownloadCenterPage {
  public localDownloads = inject(LocalSarDownloadService);
  public openCart = output<void>();

  public readonly statusFilters: StatusFilterItem[] = [
    { key: 'all', label: '全部' },
    { key: 'running', label: '获取中' },
    { key: 'queued', label: '排队中' },
    { key: 'completed', label: '已完成' },
    { key: 'failed', label: '失败' },
  ];

  public readonly tasks = signal<DownloadTask[]>([]);

  public readonly activeTab = signal<DownloadTab>('local');
  public readonly statusFilter = signal<StatusFilter>('all');
  public readonly selectedId = signal('');
  public readonly selectedIds = signal<string[]>([]);
  public readonly showHandoffDialog = signal(false);
  public readonly showCancelDialog = signal(false);
  public readonly cancelTargetId = signal('');
  public readonly toast = signal('');

  private readonly statusLabels: Record<DownloadStatus, string> = {
    running: '获取中',
    queued: '排队中',
    paused: '已暂停',
    completed: '已完成',
    failed: '失败',
  };

  public readonly tabTasks = computed(() =>
    this.tasks().filter((task) => task.tab === this.activeTab()),
  );

  public readonly filteredTasks = computed(() => {
    const filter = this.statusFilter();
    const rows = this.tabTasks();
    return filter === 'all'
      ? rows
      : rows.filter((task) => task.status === filter);
  });

  public readonly selectedTask = computed<DownloadTask | undefined>(() => {
    const rows = this.filteredTasks();
    return rows.find((task) => task.id === this.selectedId()) ?? rows[0];
  });

  public readonly detailOpen = signal(true);

  public readonly visibleTask = computed<DownloadTask | undefined>(() =>
    this.detailOpen() ? this.selectedTask() : undefined,
  );

  public readonly allSelected = computed(() => {
    const rows = this.filteredTasks();
    const ids = this.selectedIds();
    return rows.length > 0 && rows.every((task) => ids.includes(task.id));
  });

  public readonly selectedCount = computed(() => this.selectedIds().length);

  public filterCount(key: StatusFilter): number {
    const rows = this.tabTasks();
    return key === 'all'
      ? rows.length
      : rows.filter((task) => task.status === key).length;
  }

  public setTab(tab: DownloadTab): void {
    this.activeTab.set(tab);
    this.statusFilter.set('all');
    this.selectedIds.set([]);
    this.selectedId.set('');
  }

  public setStatusFilter(key: StatusFilter): void {
    this.statusFilter.set(key);
  }

  public select(id: string): void {
    this.selectedId.set(id);
    this.detailOpen.set(true);
  }

  public closeDetail(): void {
    this.detailOpen.set(false);
  }

  public isSelected(id: string): boolean {
    return this.selectedIds().includes(id);
  }

  public toggleSelect(id: string): void {
    const ids = this.selectedIds();
    this.selectedIds.set(
      ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id],
    );
  }

  public toggleSelectAll(): void {
    const rows = this.filteredTasks();
    const ids = this.selectedIds();
    const all = rows.length > 0 && rows.every((task) => ids.includes(task.id));
    this.selectedIds.set(
      all
        ? ids.filter((id) => !rows.some((task) => task.id === id))
        : [...new Set([...ids, ...rows.map((task) => task.id)])],
    );
  }

  public togglePause(id: string): void {
    this.tasks.update((tasks) =>
      tasks.map((task) => {
        if (task.id !== id) {
          return task;
        }
        if (task.status === 'running' || task.status === 'queued') {
          return { ...task, status: 'paused' as DownloadStatus };
        }
        if (task.status === 'paused') {
          return { ...task, status: 'running' as DownloadStatus };
        }
        return task;
      }),
    );
  }

  public retry(id: string): void {
    this.tasks.update((tasks) =>
      tasks.map((task) =>
        task.id === id
          ? {
              ...task,
              status: 'queued' as DownloadStatus,
              progress: 0,
              downloaded: '0 B',
              speed: '—',
              eta: '—',
              failReason: undefined,
              queuePosition: 1,
              events: [
                ...task.events,
                {
                  time: '刚刚',
                  title: '重新获取链接',
                  desc: '已重新提交获取任务，进入排队',
                  tone: 'ok' as const,
                },
              ],
            }
          : task,
      ),
    );
    this.selectedId.set(id);
    this.notify('已重新提交任务「' + id + '」');
  }

  public pauseSelected(): void {
    this.applyToSelected('pause');
  }

  public resumeSelected(): void {
    this.applyToSelected('resume');
  }

  public retrySelected(): void {
    this.applyToSelected('retry');
  }

  private applyToSelected(action: 'pause' | 'resume' | 'retry'): void {
    const rows = this.filteredTasks();
    const ids = this.selectedIds();
    const targets =
      ids.length > 0 ? rows.filter((task) => ids.includes(task.id)) : rows;
    targets.forEach((task) => {
      if (
        action === 'pause' &&
        (task.status === 'running' || task.status === 'queued')
      ) {
        this.togglePause(task.id);
      }
      if (
        action === 'resume' &&
        (task.status === 'paused' || task.status === 'queued')
      ) {
        this.togglePause(task.id);
      }
      if (action === 'retry' && task.status === 'failed') {
        this.retry(task.id);
      }
    });
  }

  public startLocalDownload(): void {
    this.showHandoffDialog.set(true);
  }

  public cancelLocalDownload(): void {
    this.showHandoffDialog.set(false);
  }

  public confirmLocalDownload(): void {
    this.showHandoffDialog.set(false);
    this.notify('已交由浏览器下载，请前往浏览器下载列表查看进度');
  }

  public requestCancel(id: string): void {
    this.cancelTargetId.set(id);
    this.showCancelDialog.set(true);
  }

  public dismissCancel(): void {
    this.showCancelDialog.set(false);
  }

  public confirmCancel(): void {
    const id = this.cancelTargetId();
    this.tasks.update((list) => list.filter((t) => t.id !== id));
    if (this.selectedId() === id) {
      this.selectedId.set('');
      this.detailOpen.set(false);
    }
    this.showCancelDialog.set(false);
    this.notify('已取消任务「' + id + '」');
  }

  private notify(message: string): void {
    this.toast.set(message);
    setTimeout(() => this.toast.set(''), 2400);
  }

  public statusLabel(task: DownloadTask): string {
    if (task.status === 'queued' && task.queuePosition) {
      return `排队中（第${task.queuePosition}位）`;
    }
    return this.statusLabels[task.status];
  }

  public statusClass(status: DownloadStatus): string {
    return `dl-status--${status}`;
  }

  public sourceClass(source: DownloadTask['source']): string {
    return source === '区域订阅' ? 'dl-source--subscribe' : 'dl-source--manual';
  }
}
