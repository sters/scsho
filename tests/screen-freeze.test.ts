import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ScreenFreeze } from '../src/main/screen-freeze';
import sharp from 'sharp';

// Mock dependencies
const mockScreenCapture = {
  getSources: vi.fn(),
  captureScreen: vi.fn(),
  captureArea: vi.fn(),
};

const createMockBrowserWindow = () => ({
  loadURL: vi.fn(),
  loadFile: vi.fn(),
  show: vi.fn(),
  hide: vi.fn(),
  close: vi.fn(),
  setFullScreen: vi.fn(),
  setAlwaysOnTop: vi.fn(),
  on: vi.fn(),
  webContents: {
    send: vi.fn(),
    on: vi.fn(),
    openDevTools: vi.fn(),
  },
});

let mockBrowserWindow: ReturnType<typeof createMockBrowserWindow>;

class MockBrowserWindowConstructor {
  constructor(_options: any) {
    return mockBrowserWindow;
  }
}

describe('ScreenFreeze', () => {
  let screenFreeze: ScreenFreeze;
  let mockImageBuffer: Buffer;

  beforeEach(async () => {
    vi.clearAllMocks();

    // Create fresh mock for each test
    mockBrowserWindow = createMockBrowserWindow();

    // Create a valid PNG buffer for tests
    mockImageBuffer = await sharp({
      create: {
        width: 100,
        height: 100,
        channels: 3,
        background: { r: 255, g: 0, b: 0 }
      }
    }).png().toBuffer();

    mockScreenCapture.getSources.mockResolvedValue([
      { id: 'screen:0', name: 'Main Screen', thumbnail: {} },
    ]);

    mockScreenCapture.captureScreen.mockResolvedValue(mockImageBuffer);

    mockScreenCapture.captureArea.mockResolvedValue(mockImageBuffer);

    screenFreeze = new ScreenFreeze(
      mockScreenCapture as any,
      MockBrowserWindowConstructor as any
    );
  });

  describe('freezeScreen', () => {
    it('should capture screen and create freeze window', async () => {
      await screenFreeze.freezeScreen('screen:0');

      expect(mockScreenCapture.captureScreen).toHaveBeenCalledWith('screen:0');
      expect(mockBrowserWindow.setFullScreen).toHaveBeenCalledWith(true);
      expect(mockBrowserWindow.setAlwaysOnTop).toHaveBeenCalled();
      expect(mockBrowserWindow.show).toHaveBeenCalled();
    });

    it('should send frozen image to renderer', async () => {
      await screenFreeze.freezeScreen('screen:0');

      // Wait for setTimeout to execute
      await new Promise((resolve) => setTimeout(resolve, 150));

      // Now sends data URL string instead of raw Buffer
      expect(mockBrowserWindow.webContents.send).toHaveBeenCalledWith(
        'freeze:image',
        expect.stringMatching(/^data:image\/png;base64,/)
      );
    });

    it('should throw error if already frozen', async () => {
      await screenFreeze.freezeScreen('screen:0');

      await expect(screenFreeze.freezeScreen('screen:0')).rejects.toThrow(
        'Screen is already frozen'
      );
    });

    it('should throw error if screen capture fails', async () => {
      mockScreenCapture.captureScreen.mockRejectedValue(
        new Error('Capture failed')
      );

      await expect(screenFreeze.freezeScreen('screen:0')).rejects.toThrow(
        'Capture failed'
      );
    });
  });

  describe('unfreezeScreen', () => {
    it('should close freeze window', async () => {
      await screenFreeze.freezeScreen('screen:0');

      screenFreeze.unfreezeScreen();

      expect(mockBrowserWindow.close).toHaveBeenCalled();
    });

    it('should not throw if not frozen', () => {
      expect(() => screenFreeze.unfreezeScreen()).not.toThrow();
    });
  });

  describe('isFrozen', () => {
    it('should return false initially', () => {
      expect(screenFreeze.isFrozen()).toBe(false);
    });

    it('should return true when frozen', async () => {
      await screenFreeze.freezeScreen('screen:0');

      expect(screenFreeze.isFrozen()).toBe(true);
    });

    it('should return false after unfreeze', async () => {
      await screenFreeze.freezeScreen('screen:0');
      screenFreeze.unfreezeScreen();

      expect(screenFreeze.isFrozen()).toBe(false);
    });
  });

  describe('captureFromFrozen', () => {
    it('should capture area from frozen screen', async () => {
      await screenFreeze.freezeScreen('screen:0');

      const area = { x: 0, y: 0, width: 100, height: 100 };
      const result = await screenFreeze.captureFromFrozen(area);

      expect(result).toBeDefined();
      expect(Buffer.isBuffer(result)).toBe(true);
    });

    it('should throw error if not frozen', async () => {
      const area = { x: 0, y: 0, width: 100, height: 100 };

      await expect(screenFreeze.captureFromFrozen(area)).rejects.toThrow(
        'Screen is not frozen'
      );
    });

    it('should automatically unfreeze after capture', async () => {
      await screenFreeze.freezeScreen('screen:0');

      const area = { x: 0, y: 0, width: 100, height: 100 };
      await screenFreeze.captureFromFrozen(area);

      expect(screenFreeze.isFrozen()).toBe(false);
    });

    it('should handle large image capture with crop', async () => {
      // Create a large image to simulate real screen capture
      const largeImageBuffer = await sharp({
        create: {
          width: 5000,
          height: 3000,
          channels: 3,
          background: { r: 0, g: 128, b: 255 }
        }
      }).png().toBuffer();

      mockScreenCapture.captureScreen.mockResolvedValueOnce(largeImageBuffer);

      await screenFreeze.freezeScreen('screen:0');

      // Try to capture a small area from the large image
      const area = { x: 100, y: 100, width: 200, height: 150 };
      const result = await screenFreeze.captureFromFrozen(area);

      expect(result).toBeDefined();
      expect(Buffer.isBuffer(result)).toBe(true);

      // Verify the cropped area dimensions
      const metadata = await sharp(result).metadata();
      expect(metadata.width).toBe(200);
      expect(metadata.height).toBe(150);
    });

    it('RED: should not unfreeze on error and preserve frozen state', async () => {
      // Create a valid PNG buffer
      const validImageBuffer = await sharp({
        create: {
          width: 100,
          height: 100,
          channels: 3,
          background: { r: 255, g: 0, b: 0 }
        }
      }).png().toBuffer();

      mockScreenCapture.captureScreen.mockResolvedValueOnce(validImageBuffer);

      await screenFreeze.freezeScreen('screen:0');

      // Try to capture with invalid coordinates that will cause sharp to fail
      const invalidArea = { x: -1, y: -1, width: 50, height: 50 };

      // This should throw an error
      await expect(screenFreeze.captureFromFrozen(invalidArea)).rejects.toThrow();

      // After error, screen should still be frozen (not unfrozen)
      expect(screenFreeze.isFrozen()).toBe(true);
    });
  });

  describe('getFrozenImageData', () => {
    it('should return frozen image data', async () => {
      await screenFreeze.freezeScreen('screen:0');

      const imageData = screenFreeze.getFrozenImageData();

      expect(imageData).toBeDefined();
      expect(Buffer.isBuffer(imageData)).toBe(true);
    });

    it('should return null if not frozen', () => {
      const imageData = screenFreeze.getFrozenImageData();

      expect(imageData).toBeNull();
    });
  });

  describe('memory management', () => {
    it('RED: should release frozen image data after window close event', async () => {
      await screenFreeze.freezeScreen('screen:0');

      // Verify image data is stored
      expect(screenFreeze.getFrozenImageData()).not.toBeNull();

      // Get the 'closed' event handler from mockBrowserWindow.on calls
      const closedHandler = mockBrowserWindow.on.mock.calls.find(
        (call) => call[0] === 'closed'
      )?.[1];

      expect(closedHandler).toBeDefined();

      // Trigger the 'closed' event handler
      closedHandler!();

      // After window close, frozen image data should be null (memory released)
      expect(screenFreeze.getFrozenImageData()).toBeNull();
      expect(screenFreeze.isFrozen()).toBe(false);
    });

    it('RED: should release image data when unfreezeScreen is called', async () => {
      await screenFreeze.freezeScreen('screen:0');

      // Verify image data is stored
      expect(screenFreeze.getFrozenImageData()).not.toBeNull();

      // Unfreeze should release memory
      screenFreeze.unfreezeScreen();

      expect(screenFreeze.getFrozenImageData()).toBeNull();
      expect(screenFreeze.isFrozen()).toBe(false);
    });

    it('should keep frozen image data for capture operations', async () => {
      // Create a large buffer to simulate real screen capture
      const largeImageBuffer = await sharp({
        create: {
          width: 3840,
          height: 2160,
          channels: 3,
          background: { r: 0, g: 128, b: 255 }
        }
      }).png().toBuffer();

      mockScreenCapture.captureScreen.mockResolvedValueOnce(largeImageBuffer);

      await screenFreeze.freezeScreen('screen:0');

      // Wait for setTimeout to execute (which converts to base64 and sends to renderer)
      await new Promise((resolve) => setTimeout(resolve, 150));

      // After sending to renderer, frozen image data should still be available for capture
      const storedData = screenFreeze.getFrozenImageData();
      expect(storedData).toBeDefined();
      expect(Buffer.isBuffer(storedData)).toBe(true);

      // Should be able to capture from the frozen data
      const captureArea = { x: 100, y: 100, width: 200, height: 150 };
      const captured = await screenFreeze.captureFromFrozen(captureArea);
      expect(captured).toBeDefined();
    });
  });
});
