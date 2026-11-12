import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIcon } from '@angular/material/icon';

type ProfileTab = 'basic' | 'security' | 'notifications';

interface ProfileTabItem {
  id: ProfileTab;
  label: string;
  icon: string;
}

interface QuickNotifyItem {
  key: string;
  icon: string;
  title: string;
  enabled: boolean;
}

interface NotifyRule {
  key: string;
  icon: string;
  title: string;
  description: string;
  enabled: boolean;
}

interface LoginRecord {
  time: string;
  location: string;
  method: string;
}

interface SecurityLoginRecord {
  time: string;
  ip: string;
  device: string;
  status: string;
}

const QUICK_NOTIFY_DEFAULTS: ReadonlyArray<QuickNotifyItem> = [
  { key: 'new-data', icon: 'storage', title: '新数据入库', enabled: true },
  { key: 'task-done', icon: 'download_done', title: '任务完成', enabled: true },
  { key: 'task-failed', icon: 'error_outline', title: '任务失败', enabled: true },
];

const NOTIFY_RULE_DEFAULTS: ReadonlyArray<NotifyRule> = [
  {
    key: 'data',
    icon: 'new_releases',
    title: '数据更新提醒',
    description: '订阅区域有新增影像或产品入库时提醒我',
    enabled: true,
  },
  {
    key: 'subscription',
    icon: 'notifications_active',
    title: '订阅推送',
    description: '订阅任务命中检索条件后推送通知',
    enabled: true,
  },
  {
    key: 'download',
    icon: 'download_done',
    title: '下载完成通知',
    description: '下载任务处理完成或链接将过期时提醒我',
    enabled: true,
  },
  {
    key: 'system',
    icon: 'campaign',
    title: '系统公告',
    description: '平台维护、停机与版本更新公告',
    enabled: true,
  },
  {
    key: 'digest',
    icon: 'mail_outline',
    title: '邮件摘要',
    description: '每周以邮件汇总订阅与下载情况',
    enabled: true,
  },
];

@Component({
  selector: 'app-profile-page',
  templateUrl: './profile.page.html',
  styleUrls: ['./profile.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, MatIcon],
})
export class ProfilePage {
  readonly tabs: ReadonlyArray<ProfileTabItem> = [
    { id: 'basic', label: '基本资料', icon: 'person' },
    { id: 'security', label: '账号安全', icon: 'shield' },
    { id: 'notifications', label: '通知偏好', icon: 'notifications' },
  ];

  readonly activeTab = signal<ProfileTab>('basic');
  readonly quickNotifications = signal<QuickNotifyItem[]>(
    QUICK_NOTIFY_DEFAULTS.map((item) => ({ ...item })),
  );
  readonly notifyRules = signal<NotifyRule[]>(
    NOTIFY_RULE_DEFAULTS.map((item) => ({ ...item })),
  );
  readonly basicSaved = signal(false);
  readonly notificationSaved = signal(false);
  readonly showCurrent = signal(false);
  readonly showNew = signal(false);
  readonly showConfirm = signal(false);

  nickname = '科研用户';
  organization = '成都理工大学';
  email = 'user@example.com';
  role = '普通用户';

  currentPassword = '';
  newPassword = '';
  confirmPassword = '';

  readonly loginRecords: ReadonlyArray<LoginRecord> = [
    {
      time: '2025-01-15 09:32',
      location: '成都（四川）',
      method: '账号密码登录',
    },
    {
      time: '2025-01-12 14:06',
      location: '成都（四川）',
      method: '账号密码登录',
    },
  ];

  readonly securityLoginRecords: ReadonlyArray<SecurityLoginRecord> = [
    {
      time: '2025-01-15 09:32',
      ip: '10.24.16.8',
      device: 'Chrome · Windows 11',
      status: '当前登录',
    },
    {
      time: '2025-01-14 16:20',
      ip: '10.24.16.23',
      device: 'Safari · macOS 14',
      status: '登录成功',
    },
    {
      time: '2025-01-12 14:06',
      ip: '172.18.4.61',
      device: 'Edge · Windows 10',
      status: '登录成功',
    },
  ];

  setTab(tab: ProfileTab): void {
    this.activeTab.set(tab);
  }

  toggleQuickNotify(index: number): void {
    this.quickNotifications.update((items) =>
      items.map((item, i) =>
        i === index ? { ...item, enabled: !item.enabled } : item,
      ),
    );
  }

  toggleRule(index: number): void {
    this.notifyRules.update((items) =>
      items.map((item, i) =>
        i === index ? { ...item, enabled: !item.enabled } : item,
      ),
    );
    this.notificationSaved.set(false);
  }

  saveBasic(): void {
    this.basicSaved.set(true);
  }

  cancelPassword(): void {
    this.currentPassword = '';
    this.newPassword = '';
    this.confirmPassword = '';
    this.showCurrent.set(false);
    this.showNew.set(false);
    this.showConfirm.set(false);
  }

  savePassword(): void {
    this.cancelPassword();
  }

  restoreDefaults(): void {
    this.notifyRules.set(NOTIFY_RULE_DEFAULTS.map((item) => ({ ...item })));
    this.notificationSaved.set(false);
  }

  saveNotifications(): void {
    this.notificationSaved.set(true);
  }
}
