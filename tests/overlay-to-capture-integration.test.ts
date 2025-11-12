import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AreaSelector } from '../src/renderer/area-selector';
import { ScreenCapture } from '../src/main/screen-capture';
import sharp from 'sharp';

/**
 * Integration test: Overlay Window → Screen Capture
 *
 * This test verifies that when a user selects an area in the overlay window,
 * the coordinates are correctly passed to screen-capture and the resulting
 * captured image matches the selected area.
 *
 * Common bug: Double scaling - overlay sends scaled coordinates AND
 * screen-capture applies scaling again, resulting in incorrect crop area.
 */
describe('Overlay to Capture Integration', () => {
  let areaSelector: AreaSelector;
  let screenCapture: ScreenCapture;
  let mockImageBuffer: Buffer;
  let canvas: HTMLCanvasElement;

  const mockDesktopCapturer = {
    getSources: vi.fn(),
  };

  const mockScreen = {
    getAllDisplays: vi.fn(() => [
      {
        id: 1,
        bounds: { x: 0, y: 0, width: 1920, height: 1080 },
        size: { width: 1920, height: 1080 }, // Logical pixels
        scaleFactor: 2, // Retina display
      },
    ]),
    getPrimaryDisplay: vi.fn(() => ({
      id: 1,
      bounds: { x: 0, y: 0, width: 1920, height: 1080 },
      size: { width: 1920, height: 1080 },
      scaleFactor: 2,
    })),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    // Setup DOM
    document.body.innerHTML = '<canvas id="test-canvas"></canvas>';
    canvas = document.getElementById('test-canvas') as HTMLCanvasElement;
    canvas.width = 1920;
    canvas.height = 1080;

    // Mock canvas 2D context for happy-dom
    const mockContext = {
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
    };
    canvas.getContext = vi.fn((contextType: string) => {
      if (contextType === '2d') {
        return mockContext as any;
      }
      return null;
    });

    // Create full-screen image buffer (physical pixels: 3840x2160)
    mockImageBuffer = await sharp({
      create: {
        width: 3840, // 1920 * 2
        height: 2160, // 1080 * 2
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

    areaSelector = new AreaSelector(canvas);
    screenCapture = new ScreenCapture(mockDesktopCapturer as any, mockScreen as any);
  });

  describe('RED: Coordinate passing from overlay to capture', () => {
    it('should pass logical pixels (not scaled) from overlay to screen-capture', async () => {
      // Arrange: User selects area in overlay window
      // These are logical pixel coordinates (what the user sees)
      const startX = 100;
      const startY = 100;
      const endX = 500;
      const endY = 400;

      // Act: Simulate user selection in overlay
      areaSelector.startSelection(startX, startY);
      areaSelector.updateSelection(endX, endY);
      areaSelector.endSelection();

      // Get the rectangle that overlay-window.ts would send to main process
      const selectedRect = areaSelector.getSelectionRect();

      // Assert: selectedRect should be in LOGICAL pixels
      expect(selectedRect.x).toBe(startX);
      expect(selectedRect.y).toBe(startY);
      expect(selectedRect.width).toBe(endX - startX);
      expect(selectedRect.height).toBe(endY - startY);

      // Act: Pass these coordinates to screen-capture (simulating IPC call)
      const sources = await screenCapture.getSources();
      const capturedImage = await screenCapture.captureArea(sources[0].id, selectedRect);

      // Assert: Captured image should have PHYSICAL pixel dimensions
      const metadata = await sharp(capturedImage).metadata();
      const scaleFactor = mockScreen.getPrimaryDisplay().scaleFactor;

      expect(metadata.width).toBe(selectedRect.width * scaleFactor);
      expect(metadata.height).toBe(selectedRect.height * scaleFactor);

      // This test will FAIL if overlay-window.ts sends scaled coordinates
      // (getScaledRect instead of getSelectionRect), because then
      // screen-capture would apply scaling AGAIN, resulting in 4x scaling
    });

    it('should NOT double-scale coordinates', async () => {
      // Arrange: Select a 200x150 area in logical pixels
      areaSelector.startSelection(100, 100);
      areaSelector.updateSelection(300, 250);
      areaSelector.endSelection();

      const selectedRect = areaSelector.getSelectionRect();
      expect(selectedRect.width).toBe(200);
      expect(selectedRect.height).toBe(150);

      // Act: Capture with these coordinates
      const sources = await screenCapture.getSources();
      const capturedImage = await screenCapture.captureArea(sources[0].id, selectedRect);

      // Assert: On Retina display (scaleFactor=2), result should be 400x300 physical pixels
      const metadata = await sharp(capturedImage).metadata();
      expect(metadata.width).toBe(400); // NOT 800 (which would indicate double scaling)
      expect(metadata.height).toBe(300); // NOT 600
    });

    it('should correctly handle small selection: 10x10 logical pixels', async () => {
      // Arrange: Small but valid selection (minimum is 5x5)
      areaSelector.startSelection(500, 500);
      areaSelector.updateSelection(510, 510);
      areaSelector.endSelection();

      const selectedRect = areaSelector.getSelectionRect();
      expect(selectedRect.width).toBe(10);
      expect(selectedRect.height).toBe(10);

      // Act
      const sources = await screenCapture.getSources();
      const capturedImage = await screenCapture.captureArea(sources[0].id, selectedRect);

      // Assert: Should be 20x20 physical pixels on Retina
      const metadata = await sharp(capturedImage).metadata();
      expect(metadata.width).toBe(20);
      expect(metadata.height).toBe(20);
    });
  });

  describe('RED: Documentation - why we use logical pixels', () => {
    it('demonstrates the double scaling bug if using getScaledRect', async () => {
      // Arrange: User selects 200x150 area
      areaSelector.startSelection(100, 100);
      areaSelector.updateSelection(300, 250);
      areaSelector.endSelection();

      // WRONG approach: Using getScaledRect (pre-scaled coordinates)
      const devicePixelRatio = 2;
      const wrongRect = areaSelector.getScaledRect(devicePixelRatio);

      // wrongRect is now in physical pixels (200, 200, 400, 300)
      expect(wrongRect.x).toBe(200);
      expect(wrongRect.y).toBe(200);
      expect(wrongRect.width).toBe(400);
      expect(wrongRect.height).toBe(300);

      // If we passed wrongRect to screen-capture, it would treat it as logical pixels
      // and scale AGAIN by scaleFactor, resulting in:
      // - Physical rect: (400, 400, 800, 600) - WRONG! Double scaled!

      // CORRECT approach: Use getSelectionRect (logical pixels)
      const correctRect = areaSelector.getSelectionRect();
      expect(correctRect.x).toBe(100);
      expect(correctRect.y).toBe(100);
      expect(correctRect.width).toBe(200);
      expect(correctRect.height).toBe(150);

      // Act: Capture with correct logical pixels
      const sources = await screenCapture.getSources();
      const capturedImage = await screenCapture.captureArea(sources[0].id, correctRect);

      // Assert: Result should be correct physical pixels (single scaling)
      const metadata = await sharp(capturedImage).metadata();
      expect(metadata.width).toBe(400); // 200 * 2
      expect(metadata.height).toBe(300); // 150 * 2

      // This test documents why overlay-window.ts MUST use getSelectionRect()
      // and NOT getScaledRect()
    });
  });
});
