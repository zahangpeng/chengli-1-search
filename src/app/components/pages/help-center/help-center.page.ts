import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { MatIcon } from '@angular/material/icon';

type HelpSection =
  | 'start'
  | 'search'
  | 'subscription'
  | 'download'
  | 'product'
  | 'support';

type SupportTab = 'submit' | 'mine';

type DownloadStateTone = 'queued' | 'running' | 'done' | 'failed' | 'expired';

interface HelpNavItem {
  id: HelpSection;
  label: string;
  icon: string;
}

interface TableRow {
  name: string;
  description: string;
  value: string;
}

interface DownloadStateItem {
  name: string;
  tone: DownloadStateTone;
  description: string;
}

interface FeedbackItem {
  id: string;
  title: string;
  date: string;
  summary: string;
  status: '处理中' | '已回复' | '已关闭';
}

interface FaqSegment {
  text: string;
  hit: boolean;
}

@Component({
  selector: 'app-help-center-page',
  templateUrl: './help-center.page.html',
  styleUrls: ['./help-center.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIcon],
})
export class HelpCenterPage {
  readonly sections: ReadonlyArray<HelpNavItem> = [
    { id: 'start', label: '快速开始', icon: 'rocket_launch' },
    { id: 'search', label: '数据检索', icon: 'search' },
    { id: 'subscription', label: '订阅管理', icon: 'bookmark_border' },
    { id: 'download', label: '下载说明', icon: 'cloud_download' },
    { id: 'product', label: '产品说明', icon: 'layers' },
    { id: 'support', label: '联系支持', icon: 'headset' },
  ];

  readonly activeSection = signal<HelpSection>('start');
  readonly query = signal('');
  readonly supportTab = signal<SupportTab>('submit');
  readonly submitted = signal(false);
  readonly notifyOn = signal(true);
  readonly autoFetch = signal(false);
  readonly paused = signal(false);
  readonly progress = 68;

  readonly quickFaqs: ReadonlyArray<string> = [
    '查询不到影像怎么办？',
    '下载失败如何重试？',
    'SAR 产品如何选择？',
  ];

  readonly filteredQuickFaqs = computed(() => {
    const keyword = this.query().trim();
    if (!keyword) {
      return this.quickFaqs;
    }
    return this.quickFaqs.filter((question) => question.includes(keyword));
  });

  readonly searchConditions: ReadonlyArray<TableRow> = [
    {
      name: '区域范围',
      description: '在地图上框选、输入坐标或上传矢量文件确定检索范围',
      value: '矩形 / 多边形 / SHP',
    },
    {
      name: '时间范围',
      description: '影像成像时间区间，建议与监测任务周期保持一致',
      value: '2024-01-01 至 2024-12-31',
    },
    {
      name: '产品类型',
      description: '按传感器与产品级别筛选，可同时选择多类产品',
      value: '光学（多光谱）/ 光学（全色）',
    },
    {
      name: '成像模式',
      description: '决定幅宽、入射角与重访周期的成像方式',
      value: '条带成像 / 推扫成像',
    },
  ];

  readonly subscriptionNotes: ReadonlyArray<TableRow> = [
    {
      name: '新建订阅',
      description: '选择区域与数据集，设置通知方式后保存',
      value: '保存后立即生效',
    },
    {
      name: '仅通知',
      description: '命中条件时推送消息，不自动获取数据',
      value: '通知中心 + 邮件',
    },
    {
      name: '通知并获取到平台',
      description: '命中后自动创建获取任务，数据进入平台',
      value: '占用存储配额',
    },
    {
      name: '暂停 / 删除',
      description: '暂停后不再匹配新数据，删除后配置不可恢复',
      value: '随时可操作',
    },
  ];

  readonly downloadStates: ReadonlyArray<DownloadStateItem> = [
    { name: '排队中', tone: 'queued', description: '任务已创建，等待平台分配处理资源' },
    { name: '处理中', tone: 'running', description: '正在获取或生产数据，可查看实时进度' },
    { name: '已完成', tone: 'done', description: '数据已就绪，可下载到本机或在线查看' },
    { name: '已失败', tone: 'failed', description: '获取失败，查看原因后可重新提交' },
    { name: '已过期', tone: 'expired', description: '超过保留期，数据已从平台存储清理' },
  ];

  readonly metadataFields: ReadonlyArray<TableRow> = [
    { name: '产品名称', description: '唯一标识本次处理产物', value: '文本' },
    { name: '卫星与轨道', description: '来源卫星、轨道号与升降轨', value: '文本' },
    { name: '成像时间', description: '原始影像的成像时间（UTC+8）', value: '日期时间' },
    { name: '极化方式', description: 'SAR 影像的极化组合', value: 'VV / VH' },
    { name: '空间分辨率', description: '产品像元对应的地面尺寸', value: '米' },
    { name: '幅宽', description: '单景影像覆盖的地面宽度', value: '千米' },
    { name: '坐标系', description: '产品输出采用的空间参考', value: 'WGS84 / CGCS2000' },
  ];

  readonly feedbacks: ReadonlyArray<FeedbackItem> = [
    {
      id: 'FB-20261110-018',
      title: '订阅命中的影像未收到通知',
      date: '2026-11-10 14:32',
      summary: '已补充订阅区域与数据集信息，等待技术支持排查通知链路。',
      status: '处理中',
    },
    {
      id: 'FB-20261106-011',
      title: '检索结果中部分影像缺少缩略图',
      date: '2026-11-06 09:18',
      summary: '已回复：该批次影像正在重建金字塔，预计 24 小时内恢复。',
      status: '已回复',
    },
    {
      id: 'FB-20261028-004',
      title: '咨询下载配额的计算方式',
      date: '2026-10-28 16:45',
      summary: '已说明平台按实际下载数据量计费，问题已解决并关闭。',
      status: '已关闭',
    },
  ];

  readonly issueType = signal('');
  readonly taskId = signal('');
  readonly issueTitle = signal('');
  readonly issueDesc = signal('');
  readonly issueEmail = signal('');

  onQueryInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.query.set(value);
    this.activeSection.set('start');
  }

  searchFromHeader(): void {
    this.activeSection.set('start');
  }

  openSection(section: HelpSection): void {
    this.activeSection.set(section);
  }

  goSupport(): void {
    this.activeSection.set('support');
    this.supportTab.set('submit');
  }

  faqSegments(question: string): FaqSegment[] {
    const keyword = this.query().trim();
    if (!keyword) {
      return [{ text: question, hit: false }];
    }

    const segments: FaqSegment[] = [];
    const lowered = question.toLowerCase();
    const target = keyword.toLowerCase();
    let cursor = 0;
    let index = lowered.indexOf(target, cursor);

    while (index !== -1) {
      if (index > cursor) {
        segments.push({ text: question.slice(cursor, index), hit: false });
      }
      segments.push({
        text: question.slice(index, index + keyword.length),
        hit: true,
      });
      cursor = index + keyword.length;
      index = lowered.indexOf(target, cursor);
    }

    if (cursor < question.length) {
      segments.push({ text: question.slice(cursor), hit: false });
    }

    return segments;
  }

  setIssueType(event: Event): void {
    this.issueType.set((event.target as HTMLSelectElement).value);
    this.submitted.set(false);
  }

  setTaskId(event: Event): void {
    this.taskId.set((event.target as HTMLInputElement).value);
    this.submitted.set(false);
  }

  setIssueTitle(event: Event): void {
    this.issueTitle.set((event.target as HTMLInputElement).value);
    this.submitted.set(false);
  }

  setIssueDesc(event: Event): void {
    this.issueDesc.set((event.target as HTMLTextAreaElement).value);
    this.submitted.set(false);
  }

  setIssueEmail(event: Event): void {
    this.issueEmail.set((event.target as HTMLInputElement).value);
    this.submitted.set(false);
  }

  submitIssue(): void {
    this.issueType.set('');
    this.taskId.set('');
    this.issueTitle.set('');
    this.issueDesc.set('');
    this.issueEmail.set('');
    this.submitted.set(true);
  }
}
