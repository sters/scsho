import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NotificationManager } from '../src/main/notification-manager';

describe('NotificationManager', () => {
  let notificationManager: NotificationManager;
  let mockNotification: any;

  beforeEach(() => {
    mockNotification = {
      show: vi.fn(),
      on: vi.fn(),
      close: vi.fn(),
    };

    const mockNotificationConstructor = vi.fn(() => mockNotification);

    notificationManager = new NotificationManager(mockNotificationConstructor);
  });

  describe('showSaveSuccess', () => {
    it('should show notification when file is saved', () => {
      const filePath = '/Users/test/Desktop/screenshot-20250112-120000.png';

      notificationManager.showSaveSuccess(filePath);

      expect(mockNotification.show).toHaveBeenCalledOnce();
    });

    it('should show notification with file name in title', () => {
      const filePath = '/Users/test/Desktop/screenshot-20250112-120000.png';

      const mockNotificationConstructor = vi.fn((options) => {
        expect(options.title).toBe('Screenshot Saved');
        expect(options.body).toContain('screenshot-20250112-120000.png');
        return mockNotification;
      });

      notificationManager = new NotificationManager(mockNotificationConstructor);
      notificationManager.showSaveSuccess(filePath);
    });

    it('should show notification for video files', () => {
      const filePath = '/Users/test/Desktop/recording-20250112-120000.webm';

      const mockNotificationConstructor = vi.fn((options) => {
        expect(options.title).toBe('Recording Saved');
        expect(options.body).toContain('recording-20250112-120000.webm');
        return mockNotification;
      });

      notificationManager = new NotificationManager(mockNotificationConstructor);
      notificationManager.showSaveSuccess(filePath);
    });
  });

  describe('showClipboardSuccess', () => {
    it('should show notification when copied to clipboard', () => {
      notificationManager.showClipboardSuccess();

      expect(mockNotification.show).toHaveBeenCalledOnce();
    });

    it('should show notification with clipboard message', () => {
      const mockNotificationConstructor = vi.fn((options) => {
        expect(options.title).toBe('Copied to Clipboard');
        expect(options.body).toBe('Screenshot has been copied to clipboard');
        return mockNotification;
      });

      notificationManager = new NotificationManager(mockNotificationConstructor);
      notificationManager.showClipboardSuccess();
    });
  });

  describe('showError', () => {
    it('should show error notification', () => {
      notificationManager.showError('Failed to save file');

      expect(mockNotification.show).toHaveBeenCalledOnce();
    });

    it('should show notification with error message', () => {
      const mockNotificationConstructor = vi.fn((options) => {
        expect(options.title).toBe('Error');
        expect(options.body).toBe('Failed to save file');
        return mockNotification;
      });

      notificationManager = new NotificationManager(mockNotificationConstructor);
      notificationManager.showError('Failed to save file');
    });
  });

});
