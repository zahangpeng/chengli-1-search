import { Injectable, signal } from '@angular/core';

import { CMRProduct } from '@models';

export interface LocalSarDownload {
  id: string;
  sceneIds: string[];
  filename: string;
  thumbnail: string;
  bytes: number;
  requestedAt: number;
}

const historyKey = 'chengli-local-sar-downloads-v1';
const historyLimit = 100;

@Injectable({ providedIn: 'root' })
export class LocalSarDownloadService {
  private history = signal(this.readHistory());
  public records = this.history.asReadonly();

  public start(products: CMRProduct[]): boolean {
    const available = products.filter(
      (product) =>
        product.dataset === 'CHENGLI-1' &&
        product.freeDownload &&
        product.downloadUrl,
    );
    const unique = [
      ...new Map(available.map((product) => [product.id, product])).values(),
    ];
    if (!unique.length) {
      return false;
    }

    this.submit({
      sceneIds: unique.map((product) => product.id),
      filename: unique.length === 1 ? unique[0].id + '.tif' : 'chengli-sar.zip',
      thumbnail: unique[0].thumbnail || '/assets/no-thumb.png',
      bytes: unique.reduce((sum, product) => sum + product.bytes, 0),
    });
    return true;
  }

  public downloadAgain(record: LocalSarDownload): void {
    this.submit(record);
  }

  private submit(details: Omit<LocalSarDownload, 'id' | 'requestedAt'>): void {
    const query = new URLSearchParams();
    details.sceneIds.forEach((id) => query.append('id', id));
    const link = document.createElement('a');
    link.href =
      details.sceneIds.length === 1
        ? '/api/chengli/scenes/' +
          encodeURIComponent(details.sceneIds[0]) +
          '/download'
        : '/api/chengli/download?' + query.toString();
    link.download = '';
    document.body.appendChild(link);
    link.click();
    link.remove();

    const record = {
      ...details,
      id:
        globalThis.crypto.randomUUID?.() ?? Math.random().toString(36).slice(2),
      requestedAt: Date.now(),
    };
    const records = [record, ...this.history()].slice(0, historyLimit);
    this.history.set(records);
    try {
      localStorage.setItem(historyKey, JSON.stringify(records));
    } catch {
      // Keep history available for the current page if storage is unavailable.
    }
  }

  private readHistory(): LocalSarDownload[] {
    try {
      const records = JSON.parse(localStorage.getItem(historyKey) ?? '[]');
      return Array.isArray(records) ? records.slice(0, historyLimit) : [];
    } catch {
      return [];
    }
  }
}
