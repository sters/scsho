import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CaptureHandler } from '../src/main/capture-handler.js';
import type { FileSaver } from '../src/main/file-saver.js';
import type { NotificationManager } from '../src/main/notification-manager.js';

describe('CaptureHandler', () => {
  let captureHandler: CaptureHandler;
  let mockFileSaver: FileSaver;
  let mockNotificationManager: NotificationManager;

  beforeEach(() => {
    mockFileSaver = {
      saveImage: vi.fn(),
      saveToDefaultLocation: vi.fn(),
      saveVideo: vi.fn(),
      setDefaultSaveLocation: vi.fn(),
    } as unknown as FileSaver;

    mockNotificationManager = {
      showSaveSuccess: vi.fn(),
      showClipboardSuccess: vi.fn(),
      showError: vi.fn(),
    } as unknown as NotificationManager;

    captureHandler = new CaptureHandler(mockFileSaver, mockNotificationManager);
  });

  describe('saveImage', () => {
    it('should save to default location when autoSaveToDefault is true', async () => {
      const imageData = Buffer.from('test-image-data');
      const settings = {
        ui: { autoSaveToDefault: true },
        save: { imageFormat: 'png' as const, videoFormat: 'webm' as const },
      };
      const expectedPath = '/path/to/saved/image.png';

      vi.mocked(mockFileSaver.saveToDefaultLocation).mockResolvedValue(expectedPath);

      const result = await captureHandler.saveImage(imageData, settings);

      expect(mockFileSaver.saveToDefaultLocation).toHaveBeenCalledWith(imageData, 'image', {
        format: 'png',
      });
      expect(mockNotificationManager.showSaveSuccess).toHaveBeenCalledWith(expectedPath);
      expect(result).toBe(expectedPath);
    });

    it('should show save dialog when autoSaveToDefault is false', async () => {
      const imageData = Buffer.from('test-image-data');
      const settings = {
        ui: { autoSaveToDefault: false },
        save: { imageFormat: 'jpeg' as const, videoFormat: 'webm' as const },
      };
      const expectedPath = '/path/to/saved/image.jpeg';

      vi.mocked(mockFileSaver.saveImage).mockResolvedValue(expectedPath);

      const result = await captureHandler.saveImage(imageData, settings);

      expect(mockFileSaver.saveImage).toHaveBeenCalledWith(imageData, {
        format: 'jpeg',
      });
      expect(mockNotificationManager.showSaveSuccess).toHaveBeenCalledWith(expectedPath);
      expect(result).toBe(expectedPath);
    });

    it('should not show notification when save dialog is cancelled', async () => {
      const imageData = Buffer.from('test-image-data');
      const settings = {
        ui: { autoSaveToDefault: false },
        save: { imageFormat: 'png' as const, videoFormat: 'webm' as const },
      };

      vi.mocked(mockFileSaver.saveImage).mockResolvedValue(null);

      const result = await captureHandler.saveImage(imageData, settings);

      expect(mockFileSaver.saveImage).toHaveBeenCalledWith(imageData, {
        format: 'png',
      });
      expect(mockNotificationManager.showSaveSuccess).not.toHaveBeenCalled();
      expect(result).toBe(null);
    });

    it('should throw error when save fails', async () => {
      const imageData = Buffer.from('test-image-data');
      const settings = {
        ui: { autoSaveToDefault: true },
        save: { imageFormat: 'png' as const, videoFormat: 'webm' as const },
      };
      const error = new Error('Failed to save');

      vi.mocked(mockFileSaver.saveToDefaultLocation).mockRejectedValue(error);

      await expect(captureHandler.saveImage(imageData, settings)).rejects.toThrow('Failed to save');
      expect(mockNotificationManager.showSaveSuccess).not.toHaveBeenCalled();
    });
  });

  describe('saveVideo', () => {
    it('should save to default location when autoSaveToDefault is true', async () => {
      const videoData = Buffer.from('test-video-data');
      const settings = {
        ui: { autoSaveToDefault: true },
        save: { imageFormat: 'png' as const, videoFormat: 'webm' as const },
      };
      const expectedPath = '/path/to/saved/video.webm';

      vi.mocked(mockFileSaver.saveToDefaultLocation).mockResolvedValue(expectedPath);

      const result = await captureHandler.saveVideo(videoData, settings);

      expect(mockFileSaver.saveToDefaultLocation).toHaveBeenCalledWith(videoData, 'video', {
        format: 'webm',
      });
      expect(mockNotificationManager.showSaveSuccess).toHaveBeenCalledWith(expectedPath);
      expect(result).toBe(expectedPath);
    });

    it('should show save dialog when autoSaveToDefault is false', async () => {
      const videoData = Buffer.from('test-video-data');
      const settings = {
        ui: { autoSaveToDefault: false },
        save: { imageFormat: 'png' as const, videoFormat: 'mp4' as const },
      };
      const expectedPath = '/path/to/saved/video.mp4';

      vi.mocked(mockFileSaver.saveVideo).mockResolvedValue(expectedPath);

      const result = await captureHandler.saveVideo(videoData, settings);

      // Video save dialog expects Blob, not Buffer
      expect(mockFileSaver.saveVideo).toHaveBeenCalledWith(
        expect.any(Blob),
        { format: 'mp4' }
      );
      expect(mockNotificationManager.showSaveSuccess).toHaveBeenCalledWith(expectedPath);
      expect(result).toBe(expectedPath);
    });

    it('should not show notification when save dialog is cancelled', async () => {
      const videoData = Buffer.from('test-video-data');
      const settings = {
        ui: { autoSaveToDefault: false },
        save: { imageFormat: 'png' as const, videoFormat: 'webm' as const },
      };

      vi.mocked(mockFileSaver.saveVideo).mockResolvedValue(null);

      const result = await captureHandler.saveVideo(videoData, settings);

      expect(mockNotificationManager.showSaveSuccess).not.toHaveBeenCalled();
      expect(result).toBe(null);
    });

    it('should throw error when save fails', async () => {
      const videoData = Buffer.from('test-video-data');
      const settings = {
        ui: { autoSaveToDefault: true },
        save: { imageFormat: 'png' as const, videoFormat: 'webm' as const },
      };
      const error = new Error('Failed to save video');

      vi.mocked(mockFileSaver.saveToDefaultLocation).mockRejectedValue(error);

      await expect(captureHandler.saveVideo(videoData, settings)).rejects.toThrow('Failed to save video');
      expect(mockNotificationManager.showSaveSuccess).not.toHaveBeenCalled();
    });
  });
});
