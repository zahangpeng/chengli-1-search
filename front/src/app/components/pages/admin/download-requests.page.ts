import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, inject, input, OnInit, signal } from '@angular/core';

interface RequestRow {
  id: number;
  username: string;
  scene_id: string;
  reason: string;
  attachment_name?: string | null;
  created_at: string;
  status: 'pending' | 'approved' | 'rejected';
}

@Component({
  selector: 'app-download-requests',
  imports: [DatePipe],
  styleUrls: ['./admin.page.scss'],
  template: `
    <main class="admin-page">
      <header>
        <h1>{{ admin() ? '下载审批' : '我的下载申请' }}</h1>
        <button type="button" (click)="reload()">刷新</button>
      </header>
      @if (message()) {
        <p role="status">{{ message() }}</p>
      }
      <section>
        @for (row of rows(); track row.id) {
          <article>
            <div>
              <h2>{{ row.scene_id }}</h2>
              <p>
                {{ row.username }} ·
                {{ row.created_at | date: 'yyyy-MM-dd HH:mm' }}
              </p>
              <p class="request-reason">{{ row.reason }}</p>
              @if (row.attachment_name) {
                <a
                  [href]="
                    '/api/chengli/' +
                    (admin() ? 'admin/' : '') +
                    'requests/' +
                    row.id +
                    '/attachment'
                  "
                  download
                >
                  附件 · {{ row.attachment_name }}
                </a>
              }
            </div>
            <span class="badge">{{ labels[row.status] }}</span>
            @if (!admin() && row.status === 'approved') {
              <a
                [href]="'/api/chengli/scenes/' + row.scene_id + '/download'"
                download
                >下载影像</a
              >
            }
            @if (admin() && row.status === 'pending') {
              <button
                type="button"
                [disabled]="busy()"
                (click)="decide(row, 'approved')"
              >
                允许该用户下载
              </button>
              <button
                type="button"
                [disabled]="busy()"
                (click)="decide(row, 'rejected')"
              >
                驳回
              </button>
            }
          </article>
        } @empty {
          <p class="empty">暂无下载申请</p>
        }
      </section>
    </main>
  `,
})
export class DownloadRequestsPage implements OnInit {
  private http = inject(HttpClient);
  admin = input(false);
  readonly rows = signal<RequestRow[]>([]);
  readonly busy = signal(false);
  readonly message = signal('');
  readonly labels = {
    pending: '待审批',
    approved: '已通过',
    rejected: '已驳回',
  };

  ngOnInit(): void {
    this.reload();
  }

  reload(): void {
    const path = this.admin() ? 'admin/requests' : 'requests';
    this.http.get<{ results: RequestRow[] }>('/api/chengli/' + path).subscribe({
      next: ({ results }) => this.rows.set(results),
      error: () => this.message.set('无法读取申请，请检查登录状态。'),
    });
  }

  decide(row: RequestRow, status: 'approved' | 'rejected'): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.message.set('');
    this.http
      .post('/api/chengli/admin/request-decision', { id: row.id, status })
      .subscribe({
        next: () => {
          this.rows.update((items) =>
            items.map((item) =>
              item.id === row.id ? { ...item, status } : item,
            ),
          );
          this.busy.set(false);
        },
        error: () => {
          this.message.set('无法处理申请。请刷新列表并检查管理员会话。');
          this.busy.set(false);
        },
      });
  }
}
