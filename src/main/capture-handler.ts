import type { FileSaver } from './file-saver.js';
import type { NotificationManager } from './notification-manager.js';

export interface CaptureSettings {
  ui: {
    autoSaveToDefault: boolean;
  };
  save: {
    imageFormat: 'png' | 'jpeg';
    videoFormat: 'webm' | 'mp4';
  };
}

/**
 * CaptureHandler handles the common save logic for screen captures.
 * This class encapsulates the decision between auto-save and save dialog,
 * notification management, and format handling for both images and videos.
 */
export class CaptureHandler {
  constructor(
    private readonly fileSaver: FileSaver,
    private readonly notificationManager: NotificationManager
  ) {}

  /**
   * Save image data according to settings.
   * @param imageData - Buffer containing image data
   * @param settings - Capture settings including save preferences
   * @returns Path where the image was saved, or null if cancelled
   */
  async saveImage(imageData: Buffer, settings: CaptureSettings): Promise<string | null> {
    let savedPath: string | null;

    if (settings.ui.autoSaveToDefault) {
      // Auto-save to default location
      savedPath = await this.fileSaver.saveToDefaultLocation(imageData, 'image', {
        format: settings.save.imageFormat,
      });
    } else {
      // Show save dialog
      savedPath = await this.fileSaver.saveImage(imageData, {
        format: settings.save.imageFormat,
      });
    }

    // Show notification only if file was actually saved
    if (savedPath) {
      this.notificationManager.showSaveSuccess(savedPath);
    }

    return savedPath;
  }

  /**
   * Save video data according to settings.
   * @param videoData - Buffer containing video data
   * @param settings - Capture settings including save preferences
   * @returns Path where the video was saved, or null if cancelled
   */
  async saveVideo(videoData: Buffer, settings: CaptureSettings): Promise<string | null> {
    let savedPath: string | null;

    if (settings.ui.autoSaveToDefault) {
      // Auto-save to default location
      savedPath = await this.fileSaver.saveToDefaultLocation(videoData, 'video', {
        format: settings.save.videoFormat,
      });
    } else {
      // For video, we need to convert Buffer to Blob for save dialog
      const blob = new Blob([videoData as unknown as BlobPart], { type: `video/${settings.save.videoFormat}` });
      savedPath = await this.fileSaver.saveVideo(blob, {
        format: settings.save.videoFormat,
      });
    }

    // Show notification only if file was actually saved
    if (savedPath) {
      this.notificationManager.showSaveSuccess(savedPath);
    }

    return savedPath;
  }
}
