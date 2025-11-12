import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ScreenCapture } from '../src/main/screen-capture';
import type { DesktopCapturer, NativeImage, Screen } from '../src/main/screen-capture';
import sharp from 'sharp';

describe('ScreenCapture Resolution Tests', () => {
  let mockDesktopCapturer: DesktopCapturer;
  let screenCapture: ScreenCapture;
  let mockImageBuffer: Buffer;

  beforeEach(async () => {
    // Create a mock image at actual screen resolution (e.g., 2560x1440 for a typical Retina display)
    // This simulates what desktopCapturer should return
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

    const mockNativeImage: NativeImage = {
      toPNG: () => mockImageBuffer,
      toDataURL: () => `data:image/png;base64,${mockImageBuffer.toString('base64')}`,
      isEmpty: () => false,
    };

    mockDesktopCapturer = {
      getSources: vi.fn().mockResolvedValue([
        {
          id: 'screen:0',
          name: 'Entire Screen',
          thumbnail: mockNativeImage,
        },
      ]),
    };

    const mockScreen: Screen = {
      getAllDisplays: vi.fn(() => [
        {
          id: 1,
          bounds: { x: 0, y: 0, width: 2560, height: 1440 },
          size: { width: 2560, height: 1440 },
          scaleFactor: 1,
        },
      ]),
      getPrimaryDisplay: vi.fn(() => ({
        id: 1,
        bounds: { x: 0, y: 0, width: 2560, height: 1440 },
        size: { width: 2560, height: 1440 },
        scaleFactor: 1,
      })),
    };

    screenCapture = new ScreenCapture(mockDesktopCapturer, mockScreen);
  });

  describe('RED: captureScreen should return image matching actual screen resolution', () => {
    it('should capture at actual screen resolution, not arbitrary 10000x10000', async () => {
      const imageData = await screenCapture.captureScreen('screen:0');

      const metadata = await sharp(imageData).metadata();

      // The captured image should match the actual screen resolution
      // Not 10000x10000 or any other arbitrary large size
      expect(metadata.width).toBe(2560);
      expect(metadata.height).toBe(1440);
    });

    it('should request thumbnail at actual screen size, not 10000x10000', async () => {
      await screenCapture.captureScreen('screen:0');

      // Verify that getSources was called with reasonable thumbnail size
      expect(mockDesktopCapturer.getSources).toHaveBeenCalledWith(
        expect.objectContaining({
          types: ['screen'],
          thumbnailSize: expect.not.objectContaining({
            width: 10000,
            height: 10000,
          }),
        })
      );
    });

    it('should capture multiple screens at their respective resolutions', async () => {
      // Mock two screens with different resolutions
      const screen1Buffer = await sharp({
        create: {
          width: 1920,
          height: 1080,
          channels: 4,
          background: { r: 255, g: 0, b: 0, alpha: 1 },
        },
      })
        .png()
        .toBuffer();

      const screen2Buffer = await sharp({
        create: {
          width: 2560,
          height: 1440,
          channels: 4,
          background: { r: 0, g: 255, b: 0, alpha: 1 },
        },
      })
        .png()
        .toBuffer();

      mockDesktopCapturer.getSources = vi.fn().mockImplementation(async (_options) => {
        return [
          {
            id: 'screen:0',
            name: 'Screen 1',
            thumbnail: {
              toPNG: () => screen1Buffer,
              toDataURL: () => '',
              isEmpty: () => false,
            },
          },
          {
            id: 'screen:1',
            name: 'Screen 2',
            thumbnail: {
              toPNG: () => screen2Buffer,
              toDataURL: () => '',
              isEmpty: () => false,
            },
          },
        ];
      });

      const screen1Data = await screenCapture.captureScreen('screen:0');
      const screen2Data = await screenCapture.captureScreen('screen:1');

      const meta1 = await sharp(screen1Data).metadata();
      const meta2 = await sharp(screen2Data).metadata();

      expect(meta1.width).toBe(1920);
      expect(meta1.height).toBe(1080);
      expect(meta2.width).toBe(2560);
      expect(meta2.height).toBe(1440);
    });
  });

  describe('Screen size information', () => {
    it('RED: should provide method to get actual screen dimensions', async () => {
      const sources = await screenCapture.getSources();

      // Each source should include actual dimensions
      expect(sources[0]).toHaveProperty('width');
      expect(sources[0]).toHaveProperty('height');
      expect(sources[0].width).toBeGreaterThan(0);
      expect(sources[0].height).toBeGreaterThan(0);
    });
  });
});
