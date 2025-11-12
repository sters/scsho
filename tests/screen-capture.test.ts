import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ScreenCapture, type DesktopCapturerSource } from '../src/main/screen-capture';
import sharp from 'sharp';

// Mock Electron's desktopCapturer
const mockDesktopCapturer = {
  getSources: vi.fn(),
};

// Mock Electron's screen module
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

describe('ScreenCapture', () => {
  let screenCapture: ScreenCapture;
  let mockImageBuffer: Buffer;

  beforeEach(async () => {
    vi.clearAllMocks();
    screenCapture = new ScreenCapture(mockDesktopCapturer as any, mockScreen as any);

    // Create a valid PNG buffer for testing
    mockImageBuffer = await sharp({
      create: {
        width: 2560,
        height: 1440,
        channels: 4,
        background: { r: 100, g: 150, b: 200, alpha: 1 },
      },
    })
      .png()
      .toBuffer();

    // Setup default mock behavior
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
    ] as DesktopCapturerSource[]);
  });

  describe('getSources', () => {
    it('should return available screen sources', async () => {
      const sources = await screenCapture.getSources();

      expect(sources).toBeDefined();
      expect(Array.isArray(sources)).toBe(true);
    });

    it('should return sources with required properties', async () => {
      const sources = await screenCapture.getSources();

      if (sources.length > 0) {
        const source = sources[0];
        expect(source).toHaveProperty('id');
        expect(source).toHaveProperty('name');
        expect(source).toHaveProperty('thumbnail');
      }
    });
  });

  describe('captureScreen', () => {
    it('should capture the entire screen', async () => {
      const sources = await screenCapture.getSources();

      if (sources.length === 0) {
        // Skip test if no sources available
        return;
      }

      const imageData = await screenCapture.captureScreen(sources[0].id);

      expect(imageData).toBeDefined();
      expect(imageData.length).toBeGreaterThan(0);
    });

    it('should throw error for invalid source id', async () => {
      await expect(
        screenCapture.captureScreen('invalid-source-id')
      ).rejects.toThrow();
    });

    it('RED: should throw error when thumbnail is empty', async () => {
      // Mock an empty thumbnail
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
      ] as any);

      await expect(
        screenCapture.captureScreen('screen:0')
      ).rejects.toThrow('Empty thumbnail');
    });
  });

  describe('captureArea', () => {
    it('should capture a specific area of the screen', async () => {
      const sources = await screenCapture.getSources();

      if (sources.length === 0) {
        return;
      }

      const area = { x: 0, y: 0, width: 100, height: 100 };
      const imageData = await screenCapture.captureArea(sources[0].id, area);

      expect(imageData).toBeDefined();
      expect(imageData.length).toBeGreaterThan(0);
    });

    it('should validate area dimensions', async () => {
      const sources = await screenCapture.getSources();

      if (sources.length === 0) {
        return;
      }

      const invalidArea = { x: -10, y: -10, width: -100, height: -100 };

      await expect(
        screenCapture.captureArea(sources[0].id, invalidArea)
      ).rejects.toThrow();
    });
  });
});
