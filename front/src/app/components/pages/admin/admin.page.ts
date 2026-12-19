import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

interface Scene {
  pid: string;
  st: string;
  s: number;
  b: string;
  freeDownload: boolean;
}

@Component({
  selector: 'app-admin-page',
  templateUrl: './admin.page.html',
  styleUrls: ['./admin.page.scss'],
  imports: [FormsModule],
})
export class AdminPage {
  private http = inject(HttpClient);
  readonly scenes = signal<Scene[]>([]);
  readonly loading = signal(false);
  readonly saving = signal('');
  readonly error = signal('');
  readonly notice = signal('');

  readonly uploadOpen = signal(false);
  readonly uploading = signal(false);
  uploadId = '';
  uploadDate = '';
  uploadPublic = false;
  uploadFile: File | null = null;

  chooseFile(event: Event): void {
    this.uploadFile = (event.target as HTMLInputElement).files?.[0] ?? null;
    if (this.uploadFile && !this.uploadId) {
      this.uploadId = this.uploadFile.name.replace(/\.tiff?$/i, '');
    }
  }

  upload(): void {
    const file = this.uploadFile;
    if (!file || this.uploading() || !this.uploadId.trim() || !this.uploadDate)
      return;
    this.error.set('');
    this.notice.set('');
    if (file.size > 512 * 1024 * 1024) {
      this.error.set('文件超过 512 MB。');
      return;
    }
    this.uploading.set(true);
    this.http
      .post('/api/chengli/admin/upload', file, {
        headers: { 'Content-Type': 'application/octet-stream' },
        params: {
          id: this.uploadId.trim(),
          date: this.uploadDate,
          public: this.uploadPublic ? '1' : '0',
        },
      })
      .subscribe({
        next: () => {
          this.uploading.set(false);
          this.uploadOpen.set(false);
          this.uploadFile = null;
          this.uploadId = '';
          this.uploadDate = '';
          this.uploadPublic = false;
          this.reload();
          this.notice.set('影像已入库，可在用户端检索。');
        },
        error: (error: HttpErrorResponse) => {
          this.uploading.set(false);
          this.error.set(
            error.error?.error === 'Database account lacks INSERT permission'
              ? '数据库账号未获影像目录的 INSERT 权限，请执行上传授权脚本。'
              : error.status === 409
                ? '该影像编号已存在。'
                : error.status === 403
                  ? '管理员会话已失效，请重新登录。'
                  : '上传失败。请检查影像编号、日期及 GeoTIFF 地理定位。',
          );
        },
      });
  }

  constructor() {
    this.reload();
  }

  reload(): void {
    this.loading.set(true);
    this.error.set('');
    this.http.get<{ results: Scene[] }>('/api/chengli/scenes').subscribe({
      next: ({ results }) => {
        this.scenes.set(results);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('无法读取影像目录，请重试。');
        this.loading.set(false);
      },
    });
  }

  change(scene: Scene): void {
    this.saving.set(scene.pid);
    this.error.set('');
    this.notice.set('');
    this.http
      .post<{ freeDownload: boolean }>(
        '/api/chengli/admin/download-permission',
        {
          id: scene.pid,
          freeDownload: !scene.freeDownload,
        },
      )
      .subscribe({
        next: ({ freeDownload }) => {
          this.scenes.update((items) =>
            items.map((item) =>
              item.pid === scene.pid ? { ...item, freeDownload } : item,
            ),
          );
          this.notice.set(
            freeDownload ? '已开放该景免费下载。' : '该景现需提交下载申请。',
          );
          this.saving.set('');
        },
        error: (error: HttpErrorResponse) => {
          this.saving.set('');
          this.error.set(
            error.status === 403
              ? '管理员会话已失效，请重新登录。'
              : error.error?.error ===
                  'Database account lacks UPDATE permission'
                ? '数据库账号目前只读。请由数据库管理员授予 free_download 字段的更新权限。'
                : '未能保存下载权限，请稍后重试。',
          );
        },
      });
  }
}
