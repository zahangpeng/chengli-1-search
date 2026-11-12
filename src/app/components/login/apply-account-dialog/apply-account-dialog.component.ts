import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIcon } from '@angular/material/icon';
import { MatDialogRef } from '@angular/material/dialog';

import { NotificationService } from '../../../services';

@Component({
  selector: 'app-apply-account-dialog',
  templateUrl: './apply-account-dialog.component.html',
  styleUrls: ['./apply-account-dialog.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, MatIcon],
})
export class ApplyAccountDialogComponent {
  private readonly dialogRef = inject(
    MatDialogRef<ApplyAccountDialogComponent>,
  );
  private readonly notification = inject(NotificationService);

  public name = '';
  public organization = '';
  public email = '';
  public purpose = '';
  public agreed = false;
  public error = signal('');
  public submitting = signal(false);
  public submitted = signal(false);

  public close(): void {
    this.dialogRef.close(false);
  }

  public onSubmit(): void {
    if (this.submitting() || !this.agreed) {
      return;
    }

    if (
      !this.name.trim() ||
      !this.organization.trim() ||
      !this.email.trim() ||
      !this.purpose.trim()
    ) {
      this.error.set('请填写完整的申请信息');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email.trim())) {
      this.error.set('请输入有效的联系邮箱');
      return;
    }

    this.error.set('');
    this.submitting.set(true);
    this.submitted.set(true);
    this.notification.info('申请已提交，请等待管理员审核。');

    setTimeout(() => this.dialogRef.close(true), 600);
  }
}
