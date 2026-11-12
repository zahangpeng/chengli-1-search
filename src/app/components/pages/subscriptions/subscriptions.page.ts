import { Component, computed, signal } from '@angular/core';
import { MatIcon } from '@angular/material/icon';

type SubscriptionStatus = 'active' | 'paused';
type AcquireMode = 'notify' | 'fetch';

interface Subscription {
  id: string;
  name: string;
  status: SubscriptionStatus;
  dataSource: string;
  productLevel: string;
  valid: string;
  latestDate: string;
  latestCount: number;
  regionName: string;
  regionArea: string;
  orbit: string;
  notify: boolean;
  autoFetch: boolean;
  workspace: string;
}

interface SubscriptionForm {
  name: string;
  dataSource: string;
  productLevel: string;
  effective: string;
  acquireMode: AcquireMode;
  workspace: string;
  includeHistory: boolean;
}

interface StatCard {
  label: string;
  value: string;
  unit: string;
  icon: string;
  tone: 'primary' | 'success' | 'warning';
}

interface RuleRow {
  icon: string;
  label: string;
  value: string;
}

interface AoiTool {
  icon: string;
  label: string;
  active: boolean;
}

const EMPTY_FORM: SubscriptionForm = {
  name: '大渡河流域监测',
  dataSource: '成理一号',
  productLevel: '全部',
  effective: '长期有效',
  acquireMode: 'fetch',
  workspace: '平台工作空间',
  includeHistory: false,
};

const SEED_SUBSCRIPTIONS: Subscription[] = [
  {
    id: 'sub-1',
    name: '大渡河流域监测',
    status: 'active',
    dataSource: '成理一号',
    productLevel: '全部',
    valid: '长期有效',
    latestDate: '2026-11-12',
    latestCount: 2,
    regionName: '大渡河流域',
    regionArea: '约 2.86 万 km²',
    orbit: '全部',
    notify: true,
    autoFetch: true,
    workspace: '平台工作空间',
  },
  {
    id: 'sub-2',
    name: '成都平原形变',
    status: 'paused',
    dataSource: '成理一号',
    productLevel: '全部',
    valid: '长期有效',
    latestDate: '2026-11-12',
    latestCount: 1,
    regionName: '成都平原',
    regionArea: '约 1.42 万 km²',
    orbit: '降轨',
    notify: true,
    autoFetch: false,
    workspace: '平台工作空间',
  },
  {
    id: 'sub-3',
    name: '川西试验区',
    status: 'active',
    dataSource: '成理一号',
    productLevel: 'L1C',
    valid: '2026-11-01 至 2026-12-31',
    latestDate: '2026-11-11',
    latestCount: 3,
    regionName: '川西高原试验区',
    regionArea: '约 3.10 万 km²',
    orbit: '全部',
    notify: true,
    autoFetch: true,
    workspace: '个人收藏夹',
  },
];

const ACQUIRE_MODES: { value: AcquireMode; title: string; desc: string }[] = [
  {
    value: 'notify',
    title: '仅通知',
    desc: '匹配到新影像后，仅通过平台消息通知我。',
  },
  {
    value: 'fetch',
    title: '通知并获取到平台',
    desc: '匹配到新影像后，通知我，并自动获取到平台指定位置。',
  },
];

const AOI_TOOLS: AoiTool[] = [
  { icon: 'polyline', label: '绘制多边形', active: true },
  { icon: 'crop_square', label: '绘制矩形', active: false },
  { icon: 'circle', label: '绘制圆形', active: false },
  { icon: 'format_shapes', label: '编辑顶点', active: false },
  { icon: 'open_with', label: '移动范围', active: false },
  { icon: 'layers_clear', label: '清空范围', active: false },
];

@Component({
  selector: 'app-subscriptions-page',
  templateUrl: './subscriptions.page.html',
  styleUrls: ['./subscriptions.page.scss'],
  imports: [MatIcon],
})
export class SubscriptionsPage {
  public readonly subscriptions = signal<Subscription[]>(SEED_SUBSCRIPTIONS);
  public readonly selectedId = signal<string | null>('sub-1');
  public readonly formOpen = signal<boolean>(false);
  public readonly form = signal<SubscriptionForm>({ ...EMPTY_FORM });

  public readonly acquireModes = ACQUIRE_MODES;
  public readonly aoiTools = AOI_TOOLS;
  public readonly dataSourceOptions = ['成理一号'];
  public readonly productLevelOptions = ['全部', 'L1C', 'L1D', 'L2A'];
  public readonly effectiveOptions = ['长期有效', '自定义'];
  public readonly workspaceOptions = ['平台工作空间', '个人收藏夹'];

  public readonly selected = computed(
    () => this.subscriptions().find((item) => item.id === this.selectedId()) ?? null,
  );

  public readonly stats = computed<StatCard[]>(() => {
    const list = this.subscriptions();
    const active = list.filter((item) => item.status === 'active').length;
    return [
      { label: '全部订阅', value: String(list.length), unit: '', icon: 'layers', tone: 'primary' },
      { label: '运行中', value: String(active), unit: '', icon: 'play_arrow', tone: 'success' },
      {
        label: '已暂停',
        value: String(list.length - active),
        unit: '',
        icon: 'pause',
        tone: 'warning',
      },
      { label: '累计匹配影像', value: '48', unit: '景', icon: 'image', tone: 'primary' },
      { label: '近7天新增', value: '6', unit: '景', icon: 'calendar_today', tone: 'primary' },
    ];
  });

  public readonly ruleRows = computed<RuleRow[]>(() => {
    const sub = this.selected();
    if (!sub) {
      return [];
    }
    return [
      { icon: 'bookmark', label: '订阅名称', value: sub.name },
      { icon: 'storage', label: '数据来源', value: sub.dataSource },
      { icon: 'layers', label: '产品级别', value: sub.productLevel },
      { icon: 'event', label: '生效时间', value: sub.valid },
      { icon: 'place', label: '监测范围', value: `${sub.regionName}（${sub.regionArea}）` },
      { icon: 'tune', label: '数据条件', value: this.conditionOf(sub) },
    ];
  });

  public conditionOf(sub: Subscription): string {
    return `产品级别：${sub.productLevel} · 轨道方向：${sub.orbit}`;
  }

  public latestText(sub: Subscription): string {
    return sub.latestCount > 0
      ? `最新匹配影像：${sub.latestDate}（${sub.latestCount} 景）`
      : '最新匹配影像：暂无匹配';
  }

  public select(id: string): void {
    this.selectedId.set(id);
  }

  public openCreate(): void {
    this.form.set({ ...EMPTY_FORM });
    this.formOpen.set(true);
  }

  public closeForm(): void {
    this.formOpen.set(false);
  }

  public setField(key: keyof SubscriptionForm, value: string): void {
    this.form.update((form) => ({ ...form, [key]: value }));
  }

  public setAcquireMode(mode: AcquireMode): void {
    this.form.update((form) => ({ ...form, acquireMode: mode }));
  }

  public toggleHistory(): void {
    this.form.update((form) => ({ ...form, includeHistory: !form.includeHistory }));
  }

  public toggleFlag(sub: Subscription, key: 'notify' | 'autoFetch'): void {
    this.subscriptions.update((list) =>
      list.map((item) => (item.id === sub.id ? { ...item, [key]: !item[key] } : item)),
    );
  }

  public toggleStatus(sub: Subscription): void {
    this.subscriptions.update((list) =>
      list.map((item) =>
        item.id === sub.id
          ? { ...item, status: item.status === 'active' ? 'paused' : 'active' }
          : item,
      ),
    );
  }

  public createSubscription(): void {
    const data = this.form();
    const id = `sub-${Date.now()}`;
    const sub: Subscription = {
      id,
      name: data.name.trim() || '未命名订阅',
      status: 'active',
      dataSource: data.dataSource,
      productLevel: data.productLevel,
      valid: data.effective,
      latestDate: '',
      latestCount: 0,
      regionName: '大渡河流域',
      regionArea: '约 2.86 万 km²',
      orbit: '全部',
      notify: true,
      autoFetch: data.acquireMode === 'fetch',
      workspace: data.workspace,
    };
    this.subscriptions.update((list) => [sub, ...list]);
    this.selectedId.set(id);
    this.formOpen.set(false);
  }
}
