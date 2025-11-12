import path from 'path';

export interface NotificationOptions {
  title: string;
  body: string;
}

export interface NotificationInstance {
  show(): void;
  on(event: string, callback: () => void): void;
  close(): void;
}

export interface NotificationConstructor {
  (options: NotificationOptions): NotificationInstance;
}

export class NotificationManager {
  constructor(private Notification: NotificationConstructor) {}

  /**
   * Show success notification when file is saved
   */
  showSaveSuccess(filePath: string): void {
    const fileName = path.basename(filePath);
    const isVideo = filePath.endsWith('.webm') || filePath.endsWith('.mp4');

    const title = isVideo ? 'Recording Saved' : 'Screenshot Saved';
    const body = `Saved as ${fileName}`;

    const notification = this.Notification({
      title,
      body,
    });

    notification.show();
  }

  /**
   * Show success notification when copied to clipboard
   */
  showClipboardSuccess(): void {
    const notification = this.Notification({
      title: 'Copied to Clipboard',
      body: 'Screenshot has been copied to clipboard',
    });

    notification.show();
  }

  /**
   * Show error notification
   */
  showError(message: string): void {
    const notification = this.Notification({
      title: 'Error',
      body: message,
    });

    notification.show();
  }
}
