import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ScreenCapture } from '../src/main/screen-capture';
import sharp from 'sharp';

/**
 * Test for Area Capture Overlay functionality
 * This feature allows users to select a region from the live screen
 * (similar to macOS Cmd+Shift+4)
 */
describe('Area Capture Overlay', () => {
  let screenCapture: ScreenCapture;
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

  beforeEach(async () => {
    vi.clearAllMocks();

    // Create valid PNG buffer
    mockImageBuffer = await sharp({
      create: {
        width: 5120, // Retina resolution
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
  });

  describe('Area Capture from Pre-Captured Screen', () => {
    it('RED: should capture area from pre-captured frozen screen (no overlay artifacts)', async () => {
      // Arrange - This tests the correct behavior: capture screen FIRST, then show overlay
      const sources = await screenCapture.getSources();
      expect(sources.length).toBeGreaterThan(0);

      // STEP 1: Capture full screen BEFORE showing overlay (like ScreenFreeze does)
      const frozenScreen = await screenCapture.captureScreen(sources[0].id);
      expect(frozenScreen).toBeDefined();
      expect(frozenScreen.length).toBeGreaterThan(0);

      // STEP 2: User would see overlay and select area (simulated here)
      const scaleFactor = mockScreen.getPrimaryDisplay().scaleFactor;
      const logicalArea = { x: 100, y: 100, width: 400, height: 300 };
      const physicalArea = {
        x: logicalArea.x * scaleFactor,
        y: logicalArea.y * scaleFactor,
        width: logicalArea.width * scaleFactor,
        height: logicalArea.height * scaleFactor,
      };

      // STEP 3: Extract area from the frozen screen (not from live screen with overlay)
      const capturedArea = await sharp(frozenScreen)
        .extract({
          left: physicalArea.x,
          top: physicalArea.y,
          width: physicalArea.width,
          height: physicalArea.height,
        })
        .png()
        .toBuffer();

      // Assert - The captured image should have the correct dimensions and NO overlay UI
      expect(capturedArea).toBeDefined();
      expect(capturedArea.length).toBeGreaterThan(0);

      const metadata = await sharp(capturedArea).metadata();
      expect(metadata.width).toBe(physicalArea.width);
      expect(metadata.height).toBe(physicalArea.height);

      // This is the correct flow: frozen screen -> show overlay -> capture from frozen
      // NOT: show overlay -> capture live screen (which includes overlay UI)
    });

    it('RED: should capture a selected area from live screen', async () => {
      // Arrange
      const sources = await screenCapture.getSources();
      expect(sources.length).toBeGreaterThan(0);

      const scaleFactor = mockScreen.getPrimaryDisplay().scaleFactor;
      const logicalArea = { x: 100, y: 100, width: 400, height: 300 };

      // Act - Capture the selected area
      const imageData = await screenCapture.captureArea(sources[0].id, logicalArea);

      // Assert
      expect(imageData).toBeDefined();
      expect(imageData.length).toBeGreaterThan(0);

      // Verify the captured image has the correct dimensions (physical pixels)
      const metadata = await sharp(imageData).metadata();
      expect(metadata.width).toBe(logicalArea.width * scaleFactor);
      expect(metadata.height).toBe(logicalArea.height * scaleFactor);
    });

    it('RED: should handle Retina display scaling correctly', async () => {
      // Arrange
      const sources = await screenCapture.getSources();
      const scaleFactor = mockScreen.getPrimaryDisplay().scaleFactor;

      // Select area in logical pixels
      const logicalArea = { x: 100, y: 100, width: 400, height: 300 };

      // Act
      const imageData = await screenCapture.captureArea(sources[0].id, logicalArea);

      // Assert
      const metadata = await sharp(imageData).metadata();

      // On Retina displays, the actual pixel dimensions should be scaled
      expect(metadata.width).toBe(logicalArea.width * scaleFactor);
      expect(metadata.height).toBe(logicalArea.height * scaleFactor);
    });

    it('RED: should throw error for invalid area coordinates', async () => {
      // Arrange
      const sources = await screenCapture.getSources();

      // Act & Assert - negative coordinates
      await expect(
        screenCapture.captureArea(sources[0].id, { x: -10, y: -10, width: 100, height: 100 })
      ).rejects.toThrow();

      // Act & Assert - zero or negative dimensions
      await expect(
        screenCapture.captureArea(sources[0].id, { x: 0, y: 0, width: 0, height: 100 })
      ).rejects.toThrow();

      await expect(
        screenCapture.captureArea(sources[0].id, { x: 0, y: 0, width: 100, height: -50 })
      ).rejects.toThrow();
    });

    it('RED: should throw error when area exceeds screen bounds', async () => {
      // Arrange
      const sources = await screenCapture.getSources();
      const display = mockScreen.getPrimaryDisplay();

      // Act & Assert - area exceeds screen width
      await expect(
        screenCapture.captureArea(sources[0].id, {
          x: display.size.width - 100,
          y: 0,
          width: 200,
          height: 100,
        })
      ).rejects.toThrow();

      // Act & Assert - area exceeds screen height
      await expect(
        screenCapture.captureArea(sources[0].id, {
          x: 0,
          y: display.size.height - 100,
          width: 100,
          height: 200,
        })
      ).rejects.toThrow();
    });
  });
});
