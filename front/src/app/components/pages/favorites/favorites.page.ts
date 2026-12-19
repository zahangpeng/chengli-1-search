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





const GROUP_NAMES = ['全部收藏'];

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
  public readonly favorites = signal<FavoriteItem[]>([]);
  public readonly history = signal<HistoryItem[]>([]);

  public readonly selectedGroup = signal<string>('全部收藏');
  public readonly searchText = signal<string>('');
  public readonly sortKey = signal<'date' | 'name'>('date');
  public readonly viewMode = signal<'grid' | 'list'>('grid');
  public readonly selectedIds = signal<ReadonlySet<string>>(new Set<string>());
  public readonly toast = signal<string>('');

  public readonly noticeDismissed = signal<boolean>(false);
  public readonly collapsedDays = signal<ReadonlySet<string>>(new Set<string>());
  public readonly historyChecked = signal<ReadonlySet<string>>(new Set<string>());
  public readonly selectedHistoryId = signal<string | null>(null);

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
