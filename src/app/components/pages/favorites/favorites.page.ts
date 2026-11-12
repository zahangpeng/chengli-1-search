import { Component, EventEmitter, Input, Output, computed, signal } from '@angular/core';
import { MatIcon } from '@angular/material/icon';

type TabKey = 'favorites' | 'history';
type HistoryDay = 'today' | 'yesterday';

interface FavoriteItem {
  id: string;
  name: string;
  date: string;
  level: string;
  product: string;
  group: string;
}

interface HistoryItem {
  id: string;
  day: HistoryDay;
  region: string;
  dateStart: string;
  dateEnd: string;
  level: string;
  searchDate: string;
  searchTime: string;
  results: number;
  sensor: string;
  polarization: string;
  orbit: string;
  resolution: string;
  boundary: string;
}

const SEED_FAVORITES: FavoriteItem[] = [
  {
    id: 'fav-1',
    name: 'CL1_SAR_20240518_00123',
    date: '2024-05-18',
    level: 'L1C',
    product: 'SAR（单视复数）',
    group: '成都研究区',
  },
  {
    id: 'fav-2',
    name: 'CL1_SAR_20240602_00567',
    date: '2024-06-02',
    level: 'L1D',
    product: 'SAR（地距幅度）',
    group: '成都研究区',
  },
  {
    id: 'fav-3',
    name: 'CL1_SAR_20240610_00789',
    date: '2024-06-10',
    level: 'L2A',
    product: 'SAR（地形校正）',
    group: '成都研究区',
  },
  {
    id: 'fav-4',
    name: 'CL1_SAR_20240701_01156',
    date: '2024-07-01',
    level: 'L1C',
    product: 'SAR（单视复数）',
    group: '大渡河项目',
  },
  {
    id: 'fav-5',
    name: 'CL1_SAR_20240715_01324',
    date: '2024-07-15',
    level: 'L1D',
    product: 'SAR（地距幅度）',
    group: '大渡河项目',
  },
  {
    id: 'fav-6',
    name: 'CL1_SAR_20240803_01687',
    date: '2024-08-20',
    level: 'L2A',
    product: 'SAR（地形校正）',
    group: '大渡河项目',
  },
];

const SEED_HISTORY: HistoryItem[] = [
  {
    id: 'hist-1',
    day: 'today',
    region: '成都研究区',
    dateStart: '2024-05-01',
    dateEnd: '2024-05-31',
    level: 'L1C',
    searchDate: '2024-05-20',
    searchTime: '10:24:36',
    results: 128,
    sensor: '成理一号（SAR）',
    polarization: 'VV',
    orbit: '升轨',
    resolution: '10 m',
    boundary: '7,7 42,4 50,14 46,29 16,32 6,20',
  },
  {
    id: 'hist-2',
    day: 'today',
    region: '大渡河项目',
    dateStart: '2024-06-01',
    dateEnd: '2024-06-15',
    level: 'L2A',
    searchDate: '2024-05-20',
    searchTime: '15:47:09',
    results: 56,
    sensor: '成理一号（SAR）',
    polarization: 'VV',
    orbit: '升轨',
    resolution: '10 m',
    boundary: '8,8 40,5 49,16 45,30 14,31 5,19',
  },
  {
    id: 'hist-3',
    day: 'yesterday',
    region: '雅安山区',
    dateStart: '2024-04-01',
    dateEnd: '2024-04-30',
    level: 'L1D',
    searchDate: '2024-05-19',
    searchTime: '11:02:18',
    results: 203,
    sensor: '成理一号（SAR）',
    polarization: 'VV',
    orbit: '降轨',
    resolution: '10 m',
    boundary: '7,5 43,8 50,18 44,31 13,29 6,16',
  },
  {
    id: 'hist-4',
    day: 'yesterday',
    region: '川西高原',
    dateStart: '2024-03-01',
    dateEnd: '2024-03-15',
    level: 'L1C',
    searchDate: '2024-05-19',
    searchTime: '16:28:51',
    results: 87,
    sensor: '成理一号（SAR）',
    polarization: 'VV',
    orbit: '升轨',
    resolution: '10 m',
    boundary: '6,9 41,6 48,17 45,30 15,30 7,17',
  },
];

const GROUP_NAMES = ['全部收藏', '成都研究区', '大渡河项目'];

const DAY_GROUPS: { key: HistoryDay; label: string }[] = [
  { key: 'today', label: '今天' },
  { key: 'yesterday', label: '昨天' },
];

@Component({
  selector: 'app-favorites-page',
  templateUrl: './favorites.page.html',
  styleUrls: ['./favorites.page.scss'],
  imports: [MatIcon],
})
export class FavoritesPage {
  @Input() set tab(value: TabKey) {
    if (value) {
      this.activeTab.set(value);
    }
  }

  @Output() tabChange = new EventEmitter<TabKey>();

  public readonly activeTab = signal<TabKey>('favorites');
  public readonly favorites = signal<FavoriteItem[]>(SEED_FAVORITES);
  public readonly history = signal<HistoryItem[]>(SEED_HISTORY);

  public readonly selectedGroup = signal<string>('全部收藏');
  public readonly searchText = signal<string>('');
  public readonly sortKey = signal<'date' | 'name'>('date');
  public readonly viewMode = signal<'grid' | 'list'>('grid');
  public readonly selectedIds = signal<ReadonlySet<string>>(new Set<string>());
  public readonly toast = signal<string>('');

  public readonly noticeDismissed = signal<boolean>(false);
  public readonly collapsedDays = signal<ReadonlySet<string>>(new Set<string>());
  public readonly historyChecked = signal<ReadonlySet<string>>(new Set<string>());
  public readonly selectedHistoryId = signal<string | null>('hist-1');

  private toastTimer: number | null = null;

  public readonly groups = computed(() =>
    GROUP_NAMES.map((name) => ({
      name,
      count:
        name === '全部收藏'
          ? this.favorites().length
          : this.favorites().filter((item) => item.group === name).length,
    })),
  );

  public readonly visibleFavorites = computed(() => {
    const group = this.selectedGroup();
    const keyword = this.searchText().trim().toLowerCase();
    const sort = this.sortKey();

    let list = this.favorites();
    if (group !== '全部收藏') {
      list = list.filter((item) => item.group === group);
    }
    if (keyword) {
      list = list.filter((item) =>
        `${item.name} ${item.group} ${item.level} ${item.product}`.toLowerCase().includes(keyword),
      );
    }

    return [...list].sort((a, b) =>
      sort === 'name' ? a.name.localeCompare(b.name) : b.date.localeCompare(a.date),
    );
  });

  public readonly allSelected = computed(() => {
    const list = this.visibleFavorites();
    return list.length > 0 && list.every((item) => this.selectedIds().has(item.id));
  });

  public readonly groupedHistory = computed(() =>
    DAY_GROUPS.map((group) => ({
      key: group.key,
      label: group.label,
      items: this.history().filter((item) => item.day === group.key),
    })).filter((group) => group.items.length > 0),
  );

  public readonly allHistoryChecked = computed(() => {
    const list = this.history();
    return list.length > 0 && list.every((item) => this.historyChecked().has(item.id));
  });

  public readonly selectedHistory = computed(
    () => this.history().find((item) => item.id === this.selectedHistoryId()) ?? null,
  );

  public selectTab(tab: TabKey): void {
    if (this.activeTab() === tab) {
      return;
    }
    this.activeTab.set(tab);
    this.tabChange.emit(tab);
  }

  public selectGroup(name: string): void {
    this.selectedGroup.set(name);
    if (this.activeTab() !== 'favorites') {
      this.activeTab.set('favorites');
      this.tabChange.emit('favorites');
    }
  }

  public onSearch(event: Event): void {
    this.searchText.set((event.target as HTMLInputElement).value);
  }

  public onSortChange(event: Event): void {
    this.sortKey.set((event.target as HTMLSelectElement).value as 'date' | 'name');
  }

  public setView(mode: 'grid' | 'list'): void {
    this.viewMode.set(mode);
  }

  public isSelected(id: string): boolean {
    return this.selectedIds().has(id);
  }

  public toggleSelect(id: string): void {
    this.selectedIds.update((set) => {
      const next = new Set(set);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  public toggleAll(checked: boolean): void {
    const ids = this.visibleFavorites().map((item) => item.id);
    this.selectedIds.update((set) => {
      const next = new Set(set);
      ids.forEach((id) => (checked ? next.add(id) : next.delete(id)));
      return next;
    });
  }

  public batchDownload(): void {
    const count = this.selectedIds().size;
    if (count === 0) {
      this.showToast('请先选择需要下载的影像');
      return;
    }
    this.showToast(`已加入下载队列：${count} 张影像`);
  }

  public createGroup(): void {
    this.showToast('新建分组功能即将上线');
  }

  public moveGroup(): void {
    const count = this.selectedIds().size;
    if (count === 0) {
      this.showToast('请先选择需要移动的影像');
      return;
    }
    this.showToast(`已移动 ${count} 张影像`);
  }

  public locate(item: FavoriteItem): void {
    this.showToast(`已定位到 ${item.name}`);
  }

  public detail(item: FavoriteItem): void {
    this.showToast(`查看详情：${item.name}`);
  }

  public dismissNotice(): void {
    this.noticeDismissed.set(true);
  }

  public toggleGroup(day: string): void {
    this.collapsedDays.update((set) => {
      const next = new Set(set);
      if (next.has(day)) {
        next.delete(day);
      } else {
        next.add(day);
      }
      return next;
    });
  }

  public isCollapsed(day: string): boolean {
    return this.collapsedDays().has(day);
  }

  public toggleHistoryCheck(id: string): void {
    this.historyChecked.update((set) => {
      const next = new Set(set);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  public toggleAllHistory(checked: boolean): void {
    const ids = this.history().map((item) => item.id);
    this.historyChecked.update((set) => {
      const next = new Set(set);
      ids.forEach((id) => (checked ? next.add(id) : next.delete(id)));
      return next;
    });
  }

  public selectHistory(id: string): void {
    this.selectedHistoryId.set(id);
  }

  public reSearch(item: HistoryItem): void {
    this.selectedHistoryId.set(item.id);
    this.showToast(`已按「${item.region} · ${item.dateStart}～${item.dateEnd}」重新检索`);
  }

  public saveSubscription(item: HistoryItem): void {
    this.selectedHistoryId.set(item.id);
    this.showToast(`已保存为订阅：${item.region}`);
  }

  public removeHistory(id: string): void {
    this.history.update((list) => list.filter((item) => item.id !== id));
    if (this.selectedHistoryId() === id) {
      this.selectedHistoryId.set(this.history()[0]?.id ?? null);
    }
  }

  public clearHistory(): void {
    this.history.set([]);
    this.historyChecked.set(new Set<string>());
    this.selectedHistoryId.set(null);
    this.showToast('搜索历史已清空');
  }

  private showToast(message: string): void {
    this.toast.set(message);
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
    }
    this.toastTimer = window.setTimeout(() => this.toast.set(''), 2400);
  }
}
