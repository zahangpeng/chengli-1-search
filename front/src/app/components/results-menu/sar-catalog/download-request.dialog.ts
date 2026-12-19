import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

import { NotificationService } from '@services/notification.service';

@Component({
  imports: [FormsModule],
  styles: [
    `
      .scene-id {
        overflow-wrap: anywhere;
      }
      .attachment {
        display: grid;
        gap: 8px;
        margin: 16px 0;
        padding: 12px;
        border: 1px solid #d6e3e7;
        border-radius: 8px;
      }
      .attachment input {
        max-width: 100%;
      }
      .attachment small {
        color: #40566b;
      }
    `,
  ],
  template: `
    <div style="padding: 24px">
      <h2>申请下载</h2>
      <p class="scene-id">{{ sceneId }}</p>
      <form (ngSubmit)="submit()">
        <label for="sar-reason">下载用途</label>
        <textarea
          id="sar-reason"
          name="reason"
          [(ngModel)]="reason"
          rows="4"
          required
          maxlength="500"
          style="display:block;width:100%;box-sizing:border-box;margin:8px 0"
        ></textarea>
        <div class="attachment">
          <label for="sar-attachment">申请附件</label>
          <input
            id="sar-attachment"
            type="file"
            accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
            aria-describedby="sar-attachment-hint"
            [disabled]="busy()"
            (change)="selectAttachment($event)"
          />
          <small id="sar-attachment-hint"
            >支持 PDF、Word、PNG、JPG，限 1 个文件，最大 5 MB。</small
          >
          @if (attachment) {
            <button
              class="ck-btn"
              type="button"
              [disabled]="busy()"
              (click)="removeAttachment()"
            >
              移除附件
            </button>
          }
        </div>
        @if (message()) {
          <p role="status">{{ message() }}</p>
        }
        <button
          class="ck-btn"
          type="button"
          [disabled]="busy()"
          (click)="dialog.close()"
        >
          关闭
        </button>
        <button
          class="ck-btn ck-btn--primary"
          type="submit"
          [disabled]="busy() || submitted() || !reason.trim()"
        >
          {{ busy() ? '正在提交…' : '提交申请' }}
        </button>
      </form>
    </div>
  `,
})
export class DownloadRequestDialog {
  sceneId = inject<string>(MAT_DIALOG_DATA);
  dialog = inject(MatDialogRef<DownloadRequestDialog>);
  private http = inject(HttpClient);
  private notifications = inject(NotificationService);
  reason = '';
  busy = signal(false);
  submitted = signal(false);
  message = signal('');

  attachment: File | null = null;
  private attachmentInput: HTMLInputElement | null = null;

  selectAttachment(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.attachmentInput = input;
    this.attachment = input.files?.item(0) ?? null;
    this.message.set('');
    if (
      this.attachment &&
      (!/\.(pdf|docx?|png|jpe?g)$/i.test(this.attachment.name) ||
        this.attachment.size > 5 * 1024 * 1024 ||
        this.attachment.size === 0 ||
        this.attachment.name.length > 200)
    ) {
      this.removeAttachment();
      this.message.set('附件为空、格式不支持、文件名过长或超过 5 MB。');
    }
  }

  removeAttachment(): void {
    this.attachment = null;
    if (this.attachmentInput) this.attachmentInput.value = '';
  }

  async submit(): Promise<void> {
    if (this.busy() || this.submitted() || !this.reason.trim()) return;
    this.busy.set(true);
    this.message.set('');
    let attachment: { name: string; content: string } | undefined;
    const file = this.attachment;
    if (file) {
      try {
        const encoded = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(',')[1]);
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(file);
        });
        attachment = { name: file.name, content: encoded };
      } catch {
        this.busy.set(false);
        this.message.set('无法读取附件，请重新选择文件。');
        return;
      }
    }
    this.http
      .post<{
        status: string;
      }>('/api/chengli/requests', {
        id: this.sceneId,
        reason: this.reason.trim(),
        attachment,
      })
      .subscribe({
        next: ({ status }) => {
          this.busy.set(false);
          this.submitted.set(true);
          this.dialog.close();
          this.notifications.info(
            status === 'approved'
              ? '该申请已通过。请重新查询后下载。'
              : '已提交申请，可在「我的申请」查看审批状态。',
          );
        },
        error: (error) => {
          this.busy.set(false);
          this.message.set(
            error.status === 401
              ? '登录已失效，请重新登录后申请。'
              : error.status === 409
                ? error.error?.status
                  ? '该影像已有申请，可在「我的申请」查看。'
                  : '此影像已开放，请刷新后下载。'
                : error.status === 413
                  ? '附件超过大小限制，请重新选择。'
                  : '申请提交失败，请检查附件后重试。',
          );
        },
      });
  }
}
