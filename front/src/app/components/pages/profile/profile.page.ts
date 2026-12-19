import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  Input,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIcon } from '@angular/material/icon';

import {
  AUTH_STORAGE_KEY,
  getLocalPassword,
  setLocalPassword,
} from '@components/login/auth.constants';
import {
  readLocalProfile,
  updateLocalProfile,
} from '@components/login/local-profile';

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

const QUICK_NOTIFY_DEFAULTS: ReadonlyArray<QuickNotifyItem> = [
  { key: 'new-data', icon: 'storage', title: '新数据入库', enabled: true },
  { key: 'task-done', icon: 'download_done', title: '任务完成', enabled: true },
  {
    key: 'task-failed',
    icon: 'error_outline',
    title: '任务失败',
    enabled: true,
  },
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
  imports: [FormsModule, MatIcon, DatePipe],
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

  nickname = '';
  organization = '';
  email = '';
  accountName = '';
  sessionExpiry: number | null = null;
  passwordChangedAt: number | null = null;
  loginHistory = readLocalProfile('').logins;
  basicError = signal('');
  passwordMessage = signal('');
  passwordUpdated = signal(false);

  @Input() set account(value: string | null) {
    this.accountName = value ?? '';
    const profile = readLocalProfile(this.accountName);
    this.nickname = profile.nickname;
    this.organization = profile.organization;
    this.email = profile.email;
    this.loginHistory = profile.logins;
    this.passwordChangedAt = profile.passwordChangedAt ?? null;
    try {
      this.sessionExpiry =
        JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) ?? '{}').expiresAt ??
        null;
    } catch {
      this.sessionExpiry = null;
    }
  }

  currentPassword = '';
  newPassword = '';
  confirmPassword = '';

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
    this.basicSaved.set(false);
    this.basicError.set('');
    const nickname = this.nickname.trim();
    if (!nickname) {
      this.basicError.set('请输入昵称。');
      return;
    }
    const email = this.email.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.basicError.set('请输入有效的联系邮箱。');
      return;
    }
    try {
      updateLocalProfile(this.accountName, {
        nickname,
        email,
        organization: this.organization.trim(),
      });
      this.nickname = nickname;
      this.email = email;
      this.organization = this.organization.trim();
      this.basicSaved.set(true);
    } catch {
      this.basicError.set('浏览器无法保存资料，请检查存储设置后重试。');
    }
  }

  cancelPassword(): void {
    this.passwordMessage.set('');
    this.passwordUpdated.set(false);
    this.currentPassword = '';
    this.newPassword = '';
    this.confirmPassword = '';
    this.showCurrent.set(false);
    this.showNew.set(false);
    this.showConfirm.set(false);
  }

  savePassword(): void {
    if (this.accountName === 'supadmin') {
      this.passwordMessage.set('管理员密码由后端配置管理。');
      return;
    }
    this.passwordUpdated.set(false);
    if (
      this.newPassword.length < 6 ||
      this.newPassword !== this.confirmPassword
    ) {
      this.passwordMessage.set('请输入至少 6 位的新密码，并确认两次输入一致。');
      return;
    }
    try {
      if (this.currentPassword !== getLocalPassword()) {
        this.passwordMessage.set('当前密码不正确。');
        return;
      }
      setLocalPassword(this.newPassword);
    } catch {
      this.passwordMessage.set('无法保存新密码，请检查浏览器存储设置。');
      return;
    }
    this.passwordChangedAt = Date.now();
    try {
      updateLocalProfile(this.accountName, {
        passwordChangedAt: this.passwordChangedAt,
      });
    } catch {
      // The password was saved even if the optional timestamp could not be stored.
    }
    this.cancelPassword();
    this.passwordUpdated.set(true);
    this.passwordMessage.set('密码已更新，下次登录请使用新密码。');
  }

  restoreDefaults(): void {
    this.notifyRules.set(NOTIFY_RULE_DEFAULTS.map((item) => ({ ...item })));
    this.notificationSaved.set(false);
  }

  saveNotifications(): void {
    this.notificationSaved.set(true);
  }
}
