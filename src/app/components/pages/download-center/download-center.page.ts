import { NgClass } from '@angular/common';
import { Component, computed, signal } from '@angular/core';
import { MatIcon } from '@angular/material/icon';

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
  imports: [NgClass, MatIcon],
})
export class DownloadCenterPage {
  public readonly statusFilters: StatusFilterItem[] = [
    { key: 'all', label: '全部' },
    { key: 'running', label: '获取中' },
    { key: 'queued', label: '排队中' },
    { key: 'completed', label: '已完成' },
    { key: 'failed', label: '失败' },
  ];

  public readonly tasks = signal<DownloadTask[]>([
    {
      id: 'CL1-20250106-0001',
      source: '手动检索',
      name: '成都中心城区影像（2025-01-05）',
      region: '四川省成都市',
      status: 'running',
      progress: 68,
      createdAt: '2025-01-06 10:24:17',
      size: '5.36 GB',
      downloaded: '4.08 GB',
      remain: '1.28 GB',
      speed: '132.6 MB/s',
      eta: '00:09:48',
      target: '/workspace/影像数据/成都_20250105',
      checksum: 'pending',
      tab: 'platform',
      events: [
        { time: '2025-01-06 10:24:17', title: '任务创建', desc: '创建获取任务，任务ID：CL1-20250106-0001', tone: 'ok' },
        { time: '2025-01-06 10:24:21', title: '链接获取', desc: '已获取数据下载链接', tone: 'ok' },
        { time: '2025-01-06 10:24:26', title: '开始获取', desc: '数据正在获取中', tone: 'ok' },
      ],
    },
    {
      id: 'CL1-20250106-0002',
      source: '区域订阅',
      name: '眉山市耕地监测（第12期）',
      region: '四川省眉山市',
      status: 'running',
      progress: 32,
      createdAt: '2025-01-06 10:28:03',
      size: '3.82 GB',
      downloaded: '1.22 GB',
      remain: '2.60 GB',
      speed: '86.4 MB/s',
      eta: '00:31:12',
      target: '/workspace/影像数据/眉山_20250106',
      checksum: 'pending',
      tab: 'platform',
      events: [
        { time: '2025-01-06 10:28:03', title: '任务创建', desc: '订阅自动触发获取任务', tone: 'ok' },
        { time: '2025-01-06 10:28:09', title: '链接获取', desc: '已获取数据下载链接', tone: 'ok' },
      ],
    },
    {
      id: 'CL1-20250106-0003',
      source: '手动检索',
      name: '西藏那曲地区影像',
      region: '西藏自治区那曲市',
      status: 'queued',
      progress: 0,
      queuePosition: 1,
      createdAt: '2025-01-06 10:31:20',
      size: '6.14 GB',
      downloaded: '0 B',
      remain: '6.14 GB',
      speed: '—',
      eta: '—',
      target: '/workspace/影像数据/那曲_20250106',
      checksum: 'pending',
      tab: 'platform',
      events: [
        { time: '2025-01-06 10:31:20', title: '任务创建', desc: '创建获取任务，当前排队第 1 位', tone: 'ok' },
      ],
    },
    {
      id: 'CL1-20250106-0004',
      source: '区域订阅',
      name: '长江上游水库区监测（2025-01）',
      region: '重庆市、四川省',
      status: 'completed',
      progress: 100,
      createdAt: '2025-01-06 09:47:55',
      size: '7.75 GB',
      downloaded: '7.75 GB',
      remain: '0 B',
      speed: '—',
      eta: '—',
      target: '/workspace/影像数据/长江上游_202501',
      checksum: 'verified',
      tab: 'platform',
      events: [
        { time: '2025-01-06 09:47:55', title: '任务创建', desc: '订阅自动触发获取任务', tone: 'ok' },
        { time: '2025-01-06 09:58:31', title: '获取完成', desc: '数据已获取至平台工作空间', tone: 'ok' },
        { time: '2025-01-06 09:58:42', title: '数据校验', desc: 'MD5 校验通过', tone: 'ok' },
      ],
    },
    {
      id: 'CL1-20250105-0098',
      source: '手动检索',
      name: '重庆主城区影像（2025-01-04）',
      region: '重庆市',
      status: 'failed',
      progress: 46,
      failReason: '下载链接已过期',
      createdAt: '2025-01-05 16:22:11',
      size: '5.36 GB',
      downloaded: '2.47 GB',
      remain: '2.89 GB',
      speed: '—',
      eta: '—',
      target: '/workspace/影像数据/重庆_20250104',
      checksum: 'pending',
      tab: 'platform',
      events: [
        { time: '2025-01-05 16:22:11', title: '任务创建', desc: '创建获取任务，任务ID：CL1-20250105-0098', tone: 'ok' },
        { time: '2025-01-05 16:22:19', title: '链接获取', desc: '已获取数据下载链接', tone: 'ok' },
        { time: '2025-01-05 16:27:03', title: '下载中断', desc: '服务器连接中断；下载链接已过期', tone: 'fail' },
        { time: '2025-01-05 16:27:03', title: '等待重试', desc: '请重新获取链接并重试', tone: 'warn' },
      ],
    },
    {
      id: 'CL1-20250104-0071',
      source: '手动检索',
      name: '天府新区影像（2025-01-03）',
      region: '四川省成都市',
      status: 'completed',
      progress: 100,
      createdAt: '2025-01-04 14:02:18',
      size: '2.64 GB',
      downloaded: '2.64 GB',
      remain: '0 B',
      speed: '—',
      eta: '—',
      target: 'D:\\Downloads\\chengli',
      checksum: 'verified',
      tab: 'local',
      events: [
        { time: '2025-01-04 14:02:18', title: '开始下载', desc: '浏览器下载已开始', tone: 'ok' },
        { time: '2025-01-04 14:09:52', title: '下载完成', desc: '文件已保存至本机', tone: 'ok' },
      ],
    },
    {
      id: 'CL1-20250103-0064',
      source: '区域订阅',
      name: '岷江流域监测（2024-12）',
      region: '四川省乐山市',
      status: 'running',
      progress: 24,
      createdAt: '2025-01-03 09:12:44',
      size: '3.10 GB',
      downloaded: '744 MB',
      remain: '2.38 GB',
      speed: '42.8 MB/s',
      eta: '00:57:20',
      target: 'D:\\Downloads\\minjiang',
      checksum: 'pending',
      tab: 'local',
      events: [
        { time: '2025-01-03 09:12:44', title: '开始下载', desc: '浏览器下载已开始', tone: 'ok' },
      ],
    },
  ]);

  public readonly activeTab = signal<DownloadTab>('platform');
  public readonly statusFilter = signal<StatusFilter>('all');
  public readonly selectedId = signal('CL1-20250106-0001');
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
    return filter === 'all' ? rows : rows.filter((task) => task.status === filter);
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
    return key === 'all' ? rows.length : rows.filter((task) => task.status === key).length;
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
    this.selectedIds.set(ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]);
  }

  public toggleSelectAll(): void {
    const rows = this.filteredTasks();
    const ids = this.selectedIds();
    const all = rows.length > 0 && rows.every((task) => ids.includes(task.id));
    this.selectedIds.set(
      all ? ids.filter((id) => !rows.some((task) => task.id === id)) : [...new Set([...ids, ...rows.map((task) => task.id)])],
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
                { time: '刚刚', title: '重新获取链接', desc: '已重新提交获取任务，进入排队', tone: 'ok' as const },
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
    const targets = ids.length > 0 ? rows.filter((task) => ids.includes(task.id)) : rows;
    targets.forEach((task) => {
      if (action === 'pause' && (task.status === 'running' || task.status === 'queued')) {
        this.togglePause(task.id);
      }
      if (action === 'resume' && (task.status === 'paused' || task.status === 'queued')) {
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
