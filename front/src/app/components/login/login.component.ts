import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Output,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIcon } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';

import { ApplyAccountDialogComponent } from './apply-account-dialog/apply-account-dialog.component';
import { rememberLocalLogin } from './local-profile';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, MatIcon],
})
export class LoginComponent {
  @Output() public onSuccess = new EventEmitter<string>();

  private http = inject(HttpClient);
  private dialog = inject(MatDialog);

  public email = '';
  public password = '';
  public showPassword = false;
  public rememberMe = true;
  public error = signal('');
  public info = signal('');
  public submitting = signal(false);

  public togglePassword(): void {
    this.showPassword = !this.showPassword;
  }

  public onResetPassword(): void {
    this.info.set('请联系平台管理员重置账号密码。');
  }

  public openApplyAccount(): void {
    this.dialog.open(ApplyAccountDialogComponent, {
      width: '520px',
      maxWidth: '92vw',
      panelClass: 'apply-account-dialog',
      autoFocus: false,
      restoreFocus: false,
    });
  }

  public onSubmit(): void {
    const email = this.email.trim().toLowerCase();
    const password = this.password.trim();

    if (!email || !password) {
      this.error.set('请输入账号和密码');
      return;
    }

    this.error.set('');
    this.info.set('');
    this.submitting.set(true);

    const role = email === 'supadmin' ? 'admin' : 'user';
    this.http
      .post('/api/chengli/' + role + '/login', { username: email, password })
      .subscribe({
        next: () => {
          this.submitting.set(false);
          rememberLocalLogin(email);
          this.onSuccess.emit(email);
        },
        error: (error) => {
          this.submitting.set(false);
          this.error.set(
            error.status === 401
              ? '账号或密码不正确，请重新输入'
              : '无法连接登录服务，请检查 SAR 后端',
          );
        },
      });
  }
}
