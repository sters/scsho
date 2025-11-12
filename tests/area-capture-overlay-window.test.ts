import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AreaCaptureOverlay } from '../src/main/area-capture-overlay.js';
import { ScreenCapture } from '../src/main/screen-capture.js';
import sharp from 'sharp';

/**
 * Test for AreaCaptureOverlay window functionality
 * This creates a transparent overlay window for area selection
 * (similar to macOS Cmd+Shift+4, but without freezing the screen)
 */
describe('AreaCaptureOverlay Window', () => {
  let areaCaptureOverlay: AreaCaptureOverlay;
  let screenCapture: ScreenCapture;
  let mockBrowserWindow: any;
  let mockImageBuffer: Buffer;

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

  const mockBrowserWindowClass = vi.fn(function (this: any) {
    mockBrowserWindow = {
      loadFile: vi.fn().mockResolvedValue(undefined),
      loadURL: vi.fn().mockResolvedValue(undefined),
      webContents: {
        send: vi.fn(),
        openDevTools: vi.fn(),
      },
      on: vi.fn((event: string, callback: () => void) => {
        // Store callbacks for testing
        if (event === 'closed') {
          mockBrowserWindow._closedCallback = callback;
        }
      }),
      show: vi.fn(),
      focus: vi.fn(),
      setAlwaysOnTop: vi.fn(),
      setVisibleOnAllWorkspaces: vi.fn(),
      setFullScreenable: vi.fn(),
      getBounds: vi.fn(() => ({ x: 0, y: 25, width: 2560, height: 1440 })), // Menu bar offset
      close: vi.fn(() => {
        // Simulate window closing
        if (mockBrowserWindow._closedCallback) {
          mockBrowserWindow._closedCallback();
        }
      }),
      destroy: vi.fn(),
      isDestroyed: vi.fn(() => false),
      _closedCallback: null as (() => void) | null,
    };
    return mockBrowserWindow;
  });

  beforeEach(async () => {
    vi.clearAllMocks();

    // Create valid PNG buffer
    mockImageBuffer = await sharp({
      create: {
        width: 5120,
        height: 2880,
        channels: 4,
        background: { r: 100, g: 150, b: 200, alpha: 1 },
      },
    })
      .png()
      .toBuffer();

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

    screenCapture = new ScreenCapture(mockDesktopCapturer as any, mockScreen as any);
    areaCaptureOverlay = new AreaCaptureOverlay(
      screenCapture,
      mockBrowserWindowClass as any,
      mockScreen as any
    );
  });

  describe('Overlay Window Creation', () => {
    it('RED: should create a window-mode transparent overlay covering entire screen', async () => {
      // Arrange - ensure we're not in dev mode
      const originalViteDevServerUrl = process.env.VITE_DEV_SERVER_URL;
      delete process.env.VITE_DEV_SERVER_URL;

      // Act
      const sourceId = 'screen:0';
      await areaCaptureOverlay.showOverlay(sourceId);

      // Assert
      expect(mockBrowserWindowClass).toHaveBeenCalledTimes(1);
      const calls = mockBrowserWindowClass.mock.calls as any[][];
      const windowOptions = calls[0][0];
      expect(windowOptions).toBeDefined();

      // Should NOT be fullscreen (to avoid switching to another screen)
      expect(windowOptions.fullscreen).toBe(false);

      // Should cover entire screen with x=0, y=0
      expect(windowOptions.x).toBe(0);
      expect(windowOptions.y).toBe(0);
      expect(windowOptions.width).toBe(2560); // From mockScreen
      expect(windowOptions.height).toBe(1440); // From mockScreen

      // Should be transparent
      expect(windowOptions.transparent).toBe(true);

      // Should be frameless
      expect(windowOptions.frame).toBe(false);

      // Should be always on top
      expect(windowOptions.alwaysOnTop).toBe(true);

      // Restore
      if (originalViteDevServerUrl) {
        process.env.VITE_DEV_SERVER_URL = originalViteDevServerUrl;
      }
    });

    it('RED: should create a window-mode transparent overlay in development mode too', async () => {
      // Arrange - ensure we're in dev mode
      const originalViteDevServerUrl = process.env.VITE_DEV_SERVER_URL;
      process.env.VITE_DEV_SERVER_URL = 'http://localhost:5173';

      // Recreate the overlay with dev mode settings
      const devOverlay = new AreaCaptureOverlay(
        screenCapture,
        mockBrowserWindowClass as any,
        mockScreen as any
      );

      // Act
      const sourceId = 'screen:0';
      await devOverlay.showOverlay(sourceId);

      // Assert
      const calls = mockBrowserWindowClass.mock.calls as any[][];
      const windowOptions = calls[calls.length - 1][0];
      expect(windowOptions).toBeDefined();

      // Should NOT be fullscreen (window mode)
      expect(windowOptions.fullscreen).toBe(false);

      // Should cover entire screen with x=0, y=0
      expect(windowOptions.x).toBe(0);
      expect(windowOptions.y).toBe(0);
      expect(windowOptions.width).toBe(2560);
      expect(windowOptions.height).toBe(1440);

      // Should be transparent
      expect(windowOptions.transparent).toBe(true);

      // Should be frameless
      expect(windowOptions.frame).toBe(false);

      // Should be always on top
      expect(windowOptions.alwaysOnTop).toBe(true);

      // Restore
      if (originalViteDevServerUrl) {
        process.env.VITE_DEV_SERVER_URL = originalViteDevServerUrl;
      } else {
        delete process.env.VITE_DEV_SERVER_URL;
      }
    });

    it('RED: should show overlay window after creation', async () => {
      // Act
      await areaCaptureOverlay.showOverlay('screen:0');

      // Assert
      expect(mockBrowserWindow.show).toHaveBeenCalled();
      expect(mockBrowserWindow.focus).toHaveBeenCalled();
    });

    it('RED: should load overlay HTML file', async () => {
      // Act
      await areaCaptureOverlay.showOverlay('screen:0');

      // Assert
      expect(mockBrowserWindow.loadFile).toHaveBeenCalled();
      const loadedFile = mockBrowserWindow.loadFile.mock.calls[0][0];
      expect(loadedFile).toContain('overlay-window.html');
    });
  });

  describe('Area Capture from Overlay', () => {
    it('RED: should close overlay BEFORE capturing to avoid overlay UI in capture', async () => {
      // Arrange
      await areaCaptureOverlay.showOverlay('screen:0');
      const selectedArea = { x: 100, y: 100, width: 400, height: 300 };

      // Track the order of operations
      const operationOrder: string[] = [];

      // Spy on close to track when overlay is closed
      const originalClose = mockBrowserWindow.close;
      mockBrowserWindow.close = vi.fn(() => {
        operationOrder.push('overlay-closed');
        return originalClose();
      });

      // Spy on getSources to track when capture starts
      const originalGetSources = mockDesktopCapturer.getSources;
      mockDesktopCapturer.getSources = vi.fn(async (): Promise<any> => {
        operationOrder.push('capture-started');
        return originalGetSources();
      });

      // Act
      const capturePromise = areaCaptureOverlay.waitForCapture();
      await areaCaptureOverlay.handleAreaSelected(selectedArea);
      await capturePromise;

      // Assert - overlay must be closed BEFORE capture starts
      expect(operationOrder).toEqual(['overlay-closed', 'capture-started']);
    });

    it('RED: should wait 150ms after closing overlay before capturing', async () => {
      // Arrange
      await areaCaptureOverlay.showOverlay('screen:0');
      const selectedArea = { x: 100, y: 100, width: 400, height: 300 };

      let closeTime = 0;
      let captureTime = 0;

      // Track when overlay is closed
      const originalClose = mockBrowserWindow.close;
      mockBrowserWindow.close = vi.fn(() => {
        closeTime = Date.now();
        return originalClose();
      });

      // Track when capture starts
      const originalGetSources = mockDesktopCapturer.getSources;
      mockDesktopCapturer.getSources = vi.fn(async () => {
        captureTime = Date.now();
        return originalGetSources();
      });

      // Act
      const capturePromise = areaCaptureOverlay.waitForCapture();
      await areaCaptureOverlay.handleAreaSelected(selectedArea);
      await capturePromise;

      // Assert - there should be at least 150ms delay between close and capture
      const delay = captureTime - closeTime;
      expect(delay).toBeGreaterThanOrEqual(150);
    });

    it('RED: should capture selected area when user confirms selection', async () => {
      // Arrange
      await areaCaptureOverlay.showOverlay('screen:0');
      const selectedArea = { x: 100, y: 100, width: 400, height: 300 };

      // Act
      const capturePromise = areaCaptureOverlay.waitForCapture();

      // Simulate user selection
      areaCaptureOverlay.handleAreaSelected(selectedArea);

      const imageData = await capturePromise;

      // Assert
      expect(imageData).toBeDefined();
      expect(imageData).not.toBeNull();
      expect(imageData!.length).toBeGreaterThan(0);

      // Verify dimensions (should be scaled for Retina)
      const metadata = await sharp(imageData!).metadata();
      expect(metadata.width).toBe(800); // 400 * 2
      expect(metadata.height).toBe(600); // 300 * 2
    });

    it('RED: should close overlay window after capture', async () => {
      // Arrange
      await areaCaptureOverlay.showOverlay('screen:0');
      const selectedArea = { x: 100, y: 100, width: 400, height: 300 };

      // Act
      const capturePromise = areaCaptureOverlay.waitForCapture();
      areaCaptureOverlay.handleAreaSelected(selectedArea);
      await capturePromise;

      // Assert
      expect(mockBrowserWindow.close).toHaveBeenCalled();
    });

    it('RED: should return null when user cancels selection', async () => {
      // Arrange
      await areaCaptureOverlay.showOverlay('screen:0');

      // Act
      const capturePromise = areaCaptureOverlay.waitForCapture();

      // Simulate user pressing Escape
      areaCaptureOverlay.handleCancel();

      const imageData = await capturePromise;

      // Assert
      expect(imageData).toBeNull();
      expect(mockBrowserWindow.close).toHaveBeenCalled();
    });
  });

  describe('Overlay Cleanup', () => {
    it('RED: should clean up overlay window when closed', async () => {
      // Arrange
      await areaCaptureOverlay.showOverlay('screen:0');

      // Act
      areaCaptureOverlay.closeOverlay();

      // Assert
      expect(mockBrowserWindow.close).toHaveBeenCalled();
    });

    it('RED: should not crash if overlay is already closed', () => {
      // Act & Assert - should not throw
      expect(() => {
        areaCaptureOverlay.closeOverlay();
      }).not.toThrow();
    });
  });
});
