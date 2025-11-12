import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ScreenCapture } from '../src/main/screen-capture';
import { FileSaver } from '../src/main/file-saver';
import { SettingsManager } from '../src/main/settings-manager';
import sharp from 'sharp';

/**
 * Integration test for Quick Capture workflow
 * This test simulates the entire Quick Capture flow:
 * 1. Get screen sources
 * 2. Capture full screen
 * 3. Save to file (either with dialog or auto-save)
 */
describe('Quick Capture Integration', () => {
  let screenCapture: ScreenCapture;
  let fileSaver: FileSaver;
  let settingsManager: SettingsManager;
  let mockImageBuffer: Buffer;

  // Mocks
  const mockDesktopCapturer = {
    getSources: vi.fn(),
  };

  const mockScreen = {
    getAllDisplays: vi.fn(() => [
      {
        id: 1,
        bounds: { x: 0, y: 0, width: 2560, height: 1440 },
        size: { width: 2560, height: 1440 },
        scaleFactor: 2,
      },
    ]),
    getPrimaryDisplay: vi.fn(() => ({
      id: 1,
      bounds: { x: 0, y: 0, width: 2560, height: 1440 },
      size: { width: 2560, height: 1440 },
      scaleFactor: 2,
    })),
  };

  const mockDialog = {
    showSaveDialog: vi.fn(),
  };

  const mockFs = {
    writeFile: vi.fn((path: string, data: Buffer, callback: (err: any) => void) => {
      callback(null);
    }),
    mkdir: vi.fn((path: string, options: any, callback: (err: any) => void) => {
      callback(null);
    }),
    access: vi.fn((path: string, mode: number, callback: (err: any) => void) => {
      callback(null);
    }),
    constants: {
      F_OK: 0,
    },
  };

  const mockOs = {
    homedir: vi.fn(() => '/Users/test'),
  };

  const mockStore = {
    get: vi.fn(),
    set: vi.fn(),
    has: vi.fn(() => false),
    delete: vi.fn(),
    clear: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    // Create valid PNG buffer
    mockImageBuffer = await sharp({
      create: {
        width: 5120, // Retina resolution (2560 * 2)
        height: 2880, // Retina resolution (1440 * 2)
        channels: 4,
        background: { r: 100, g: 150, b: 200, alpha: 1 },
      },
    })
      .png()
      .toBuffer();

    // Setup mock thumbnail
    const mockThumbnail = {
      toPNG: () => mockImageBuffer,
      toDataURL: () => `data:image/png;base64,${mockImageBuffer.toString('base64')}`,
      isEmpty: () => false,
    };

    mockDesktopCapturer.getSources.mockResolvedValue([
      {
        id: 'screen:0',
        name: 'Entire Screen',
        thumbnail: mockThumbnail,
      },
    ]);

    // Initialize services
    screenCapture = new ScreenCapture(mockDesktopCapturer as any, mockScreen as any);
    fileSaver = new FileSaver(mockDialog as any, mockFs as any, mockOs as any);
    settingsManager = new SettingsManager(mockStore as any);
  });

  describe('Quick Capture with Save Dialog', () => {
    it('RED: should capture screen and show save dialog when autoSaveToDefault is false', async () => {
      // Arrange
      const settings = settingsManager.getSettings();
      settings.ui.autoSaveToDefault = false;

      mockDialog.showSaveDialog.mockResolvedValue({
        canceled: false,
        filePath: '/Users/test/Desktop/screenshot.png',
      });

      // Act - Simulate Quick Capture menu click
      const sources = await screenCapture.getSources();
      expect(sources.length).toBeGreaterThan(0);

      const imageData = await screenCapture.captureScreen(sources[0].id);
      expect(imageData).toBeDefined();
      expect(imageData.length).toBeGreaterThan(0);

      const savedPath = await fileSaver.saveImage(imageData, {
        format: settings.save.imageFormat,
      });

      // Assert
      expect(savedPath).toBe('/Users/test/Desktop/screenshot.png');
      expect(mockDialog.showSaveDialog).toHaveBeenCalledTimes(1);
      expect(mockFs.writeFile).toHaveBeenCalledTimes(1);
      expect(mockFs.writeFile.mock.calls[0][0]).toBe('/Users/test/Desktop/screenshot.png');
      expect(mockFs.writeFile.mock.calls[0][1]).toBe(imageData);
    });

    it('RED: should not save when user cancels save dialog', async () => {
      // Arrange
      const settings = settingsManager.getSettings();
      settings.ui.autoSaveToDefault = false;

      mockDialog.showSaveDialog.mockResolvedValue({
        canceled: true,
        filePath: undefined,
      });

      // Act
      const sources = await screenCapture.getSources();
      const imageData = await screenCapture.captureScreen(sources[0].id);
      const savedPath = await fileSaver.saveImage(imageData, {
        format: settings.save.imageFormat,
      });

      // Assert
      expect(savedPath).toBeNull();
      expect(mockFs.writeFile).not.toHaveBeenCalled();
    });
  });

  describe('Quick Capture with Auto-Save', () => {
    it('RED: should capture screen and auto-save to default location', async () => {
      // Arrange
      const settings = settingsManager.getSettings();
      settings.ui.autoSaveToDefault = true;
      settings.save.defaultLocation = '/Users/test/Desktop';

      fileSaver.setDefaultSaveLocation('/Users/test/Desktop');

      // Act - Simulate Quick Capture menu click
      const sources = await screenCapture.getSources();
      expect(sources.length).toBeGreaterThan(0);

      const imageData = await screenCapture.captureScreen(sources[0].id);
      expect(imageData).toBeDefined();

      const savedPath = await fileSaver.saveToDefaultLocation(imageData, 'image', {
        format: settings.save.imageFormat,
      });

      // Assert
      expect(savedPath).toBeDefined();
      expect(savedPath).toContain('/Users/test/Desktop');
      expect(savedPath).toMatch(/screenshot-\d{8}-\d{6}\.png$/);
      expect(mockDialog.showSaveDialog).not.toHaveBeenCalled();
      expect(mockFs.writeFile).toHaveBeenCalledTimes(1);
    });
  });

  describe('Quick Capture Error Handling', () => {
    it('RED: should handle error when no screen sources available', async () => {
      // Arrange
      mockDesktopCapturer.getSources.mockResolvedValue([]);

      // Act
      const sources = await screenCapture.getSources();

      // Assert
      expect(sources.length).toBe(0);
      // Quick Capture should check if sources.length > 0 before proceeding
    });

    it('RED: should handle error when screen capture fails', async () => {
      // Arrange
      const emptyThumbnail = {
        toPNG: () => Buffer.alloc(0),
        toDataURL: () => '',
        isEmpty: () => true,
      };

      mockDesktopCapturer.getSources.mockResolvedValue([
        {
          id: 'screen:0',
          name: 'Entire Screen',
          thumbnail: emptyThumbnail,
        },
      ]);

      // Act & Assert
      const sources = await screenCapture.getSources();
      await expect(
        screenCapture.captureScreen(sources[0].id)
      ).rejects.toThrow('Empty thumbnail');
    });

    it('RED: should handle error when file save fails', async () => {
      // Arrange
      mockFs.writeFile.mockImplementation((path: string, data: Buffer, callback: (err: Error | null) => void) => {
        callback(new Error('Disk full'));
      });

      fileSaver.setDefaultSaveLocation('/Users/test/Desktop');

      // Act & Assert
      const sources = await screenCapture.getSources();
      const imageData = await screenCapture.captureScreen(sources[0].id);

      await expect(
        fileSaver.saveToDefaultLocation(imageData, 'image', { format: 'png' })
      ).rejects.toThrow('Disk full');
    });
  });
});
