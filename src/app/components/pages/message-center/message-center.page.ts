import { Component, computed, signal } from '@angular/core';
import { MatIcon } from '@angular/material/icon';

type MessageCategory = '数据更新' | '下载任务' | '系统通知';
type MessageFilter = 'all' | 'unread' | MessageCategory;

interface MessageFact {
  label: string;
  value: string;
}

interface MessageItem {
  id: number;
  title: string;
  summary: string;
  time: string;
  category: MessageCategory;
  icon: string;
  read: boolean;
  content: string[];
  facts: MessageFact[];
}

interface MessageTab {
  key: MessageFilter;
  label: string;
}

@Component({
  selector: 'app-message-center-page',
  templateUrl: './message-center.page.html',
  styleUrls: ['./message-center.page.scss'],
  imports: [MatIcon],
})
export class MessageCenterPage {
  public readonly messages = signal<MessageItem[]>([
    {
      id: 1,
      title: '新增3景影像',
      summary: '订阅区域"川西地区"有 3 景新影像入库，已可检索与下载。',
      time: '2025-01-15 10:24',
      category: '数据更新',
      icon: 'storage',
      read: false,
      content: [
        '您订阅的区域"川西地区"已新增 3 景影像入库，成像时间为 2025-01-14，云量均低于 10%，影像质量良好。',
        '数据已完成几何精校正与辐射校正处理，可直接在检索结果中预览，或加入下载队列获取原始影像。',
      ],
      facts: [
        { label: '订阅区域', value: '川西地区' },
        { label: '入库时间', value: '2025-01-15 10:20' },
        { label: '新增影像', value: '3 景' },
      ],
    },
    {
      id: 2,
      title: '下载任务完成',
      summary: '您的下载任务（任务ID：D20250114001）已完成，可前往下...',
      time: '2025-01-14 16:08',
      category: '下载任务',
      icon: 'download',
      read: false,
      content: [
        '您的下载任务（任务ID：D20250114001）已处理完成，共 12 个文件已完成打包，可前往下载中心查看任务详情。',
        '下载链接有效期为 7 天，请及时完成下载；若链接过期，可在下载中心重新生成下载地址。',
      ],
      facts: [
        { label: '任务ID', value: 'D20250114001' },
        { label: '完成时间', value: '2025-01-14 16:05' },
        { label: '文件数量', value: '12 个' },
      ],
    },
    {
      id: 3,
      title: '下载链接已过期',
      summary: '下载任务（任务ID：D20250110003）的下载链接已过期，...',
      time: '2025-01-10 09:30',
      category: '下载任务',
      icon: 'link_off',
      read: true,
      content: [
        '您的下载任务（任务ID：D20250110003）的下载链接已于 2025-01-10 09:30 过期，原链接不再可用。',
        '如需继续获取数据，请前往下载中心重新生成下载链接，系统将重新打包并推送新的下载地址。',
      ],
      facts: [
        { label: '任务ID', value: 'D20250110003' },
        { label: '完成时间', value: '2025-01-03 18:42' },
        { label: '文件数量', value: '8 个' },
      ],
    },
    {
      id: 4,
      title: '系统通知',
      summary: '平台将于 2025-01-18 22:00 - 24:00 进行例行维护，期间...',
      time: '2025-01-08 14:12',
      category: '系统通知',
      icon: 'notifications',
      read: true,
      content: [
        '平台将于 2025-01-18 22:00 - 24:00 进行例行维护，期间数据检索、订制与下载服务将短时不可用。',
        '维护期间已提交的任务会自动保留，维护结束后按原顺序继续处理，如遇异常请联系平台管理员。',
      ],
      facts: [
        { label: '发布单位', value: '平台运维组' },
        { label: '发布时间', value: '2025-01-08 14:12' },
        { label: '影响范围', value: '检索与下载服务' },
      ],
    },
    {
      id: 5,
      title: '数据更新',
      summary: '"长江上游"区域新增 2 景影像，欢迎前往数据检索查看。',
      time: '2025-01-05 11:20',
      category: '数据更新',
      icon: 'storage',
      read: true,
      content: [
        '订阅区域"长江上游"新增 2 景影像，成像时间为 2025-01-03，覆盖范围与历史数据保持一致，可直接检索查看。',
        '订阅该区域的用户可在消息中心查看更新提醒，也可前往数据检索按区域名称快速定位影像。',
      ],
      facts: [
        { label: '订阅区域', value: '长江上游' },
        { label: '入库时间', value: '2025-01-05 11:15' },
        { label: '新增影像', value: '2 景' },
      ],
    },
  ]);

  public readonly filter = signal<MessageFilter>('all');
  public readonly selectedId = signal(1);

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
    return items.filter((item) => item.category === key);
  });

  public readonly selected = computed<MessageItem | undefined>(() => {
    const list = this.visibleMessages();
    return list.find((item) => item.id === this.selectedId()) ?? list[0];
  });

  public readonly primaryAction = computed(() =>
    this.selected()?.category === '数据更新' ? '查看影像' : '我知道了',
  );

  public setFilter(key: MessageFilter): void {
    this.filter.set(key);
    const list = this.messages();
    const visible =
      key === 'all'
        ? list
        : key === 'unread'
          ? list.filter((item) => !item.read)
          : list.filter((item) => item.category === key);
    if (visible.length > 0 && !visible.some((item) => item.id === this.selectedId())) {
      this.selectedId.set(visible[0].id);
    }
  }

  public select(id: number): void {
    this.selectedId.set(id);
  }

  public onPrimary(): void {
    const current = this.selected();
    if (!current || current.category !== '数据更新') {
      return;
    }
    this.messages.update((items) =>
      items.map((item) => (item.id === current.id ? { ...item, read: true } : item)),
    );
  }
}
