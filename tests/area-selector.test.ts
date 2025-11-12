import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AreaSelector } from '../src/renderer/area-selector';

// Mock 2D context
const createMockContext = () => ({
  clearRect: vi.fn(),
  fillRect: vi.fn(),
  strokeRect: vi.fn(),
  fillText: vi.fn(),
  measureText: vi.fn(() => ({ width: 50 })),
  save: vi.fn(),
  restore: vi.fn(),
  fillStyle: '',
  strokeStyle: '',
  lineWidth: 0,
  font: '',
  textAlign: '',
  textBaseline: '',
});

describe('AreaSelector', () => {
  let areaSelector: AreaSelector;
  let mockCanvas: HTMLCanvasElement;
  let mockCtx: any;

  beforeEach(() => {
    // Create mock canvas
    mockCanvas = document.createElement('canvas');
    mockCanvas.width = 800;
    mockCanvas.height = 600;

    // Mock getContext
    mockCtx = createMockContext();
    vi.spyOn(mockCanvas, 'getContext').mockReturnValue(mockCtx as any);

    areaSelector = new AreaSelector(mockCanvas);
  });

  describe('startSelection', () => {
    it('should start selection at given coordinates', () => {
      areaSelector.startSelection(100, 100);

      const rect = areaSelector.getSelectionRect();

      expect(rect.x).toBe(100);
      expect(rect.y).toBe(100);
      expect(rect.width).toBe(0);
      expect(rect.height).toBe(0);
    });

    it('should mark as selecting', () => {
      expect(areaSelector.isSelecting()).toBe(false);

      areaSelector.startSelection(50, 50);

      expect(areaSelector.isSelecting()).toBe(true);
    });
  });

  describe('updateSelection', () => {
    it('should update selection dimensions', () => {
      areaSelector.startSelection(100, 100);
      areaSelector.updateSelection(200, 250);

      const rect = areaSelector.getSelectionRect();

      expect(rect.x).toBe(100);
      expect(rect.y).toBe(100);
      expect(rect.width).toBe(100);
      expect(rect.height).toBe(150);
    });

    it('should handle negative dimensions (dragging left/up)', () => {
      areaSelector.startSelection(200, 200);
      areaSelector.updateSelection(100, 100);

      const rect = areaSelector.getSelectionRect();

      // Should normalize to positive dimensions
      expect(rect.x).toBe(100);
      expect(rect.y).toBe(100);
      expect(rect.width).toBe(100);
      expect(rect.height).toBe(100);
    });

    it('should not update if not selecting', () => {
      const initialRect = areaSelector.getSelectionRect();

      areaSelector.updateSelection(200, 200);

      const updatedRect = areaSelector.getSelectionRect();

      expect(updatedRect).toEqual(initialRect);
    });

    it('should clamp coordinates to canvas bounds', () => {
      areaSelector.startSelection(100, 100);
      areaSelector.updateSelection(1000, 800); // Beyond canvas

      const rect = areaSelector.getSelectionRect();

      expect(rect.x).toBe(100);
      expect(rect.y).toBe(100);
      expect(rect.width).toBe(700); // Clamped to 800
      expect(rect.height).toBe(500); // Clamped to 600
    });
  });

  describe('endSelection', () => {
    it('should end selection and return final rect', () => {
      areaSelector.startSelection(50, 50);
      areaSelector.updateSelection(150, 200);

      const rect = areaSelector.endSelection();

      expect(rect).not.toBeNull();
      expect(rect!.x).toBe(50);
      expect(rect!.y).toBe(50);
      expect(rect!.width).toBe(100);
      expect(rect!.height).toBe(150);
      expect(areaSelector.isSelecting()).toBe(false);
    });

    it('should return null if selection is too small', () => {
      areaSelector.startSelection(50, 50);
      areaSelector.updateSelection(52, 51); // Very small selection

      const rect = areaSelector.endSelection();

      expect(rect).toBeNull();
    });
  });

  describe('cancelSelection', () => {
    it('should cancel selection and reset state', () => {
      areaSelector.startSelection(100, 100);
      areaSelector.updateSelection(200, 200);

      areaSelector.cancelSelection();

      expect(areaSelector.isSelecting()).toBe(false);

      const rect = areaSelector.getSelectionRect();
      expect(rect.width).toBe(0);
      expect(rect.height).toBe(0);
    });
  });

  describe('render', () => {
    it('should draw selection rectangle on canvas', () => {
      areaSelector.startSelection(50, 50);
      areaSelector.updateSelection(150, 150);
      areaSelector.render();

      expect(mockCtx.strokeRect).toHaveBeenCalled();
      expect(mockCtx.fillRect).toHaveBeenCalled();
    });

    it('should clear canvas before drawing', () => {
      areaSelector.render();

      expect(mockCtx.clearRect).toHaveBeenCalledWith(0, 0, 800, 600);
    });
  });

  describe('getScaledRect', () => {
    it('should scale rectangle for high DPI displays', () => {
      areaSelector.startSelection(100, 100);
      areaSelector.updateSelection(200, 200);

      const scaledRect = areaSelector.getScaledRect(2.0); // Retina display

      expect(scaledRect.x).toBe(200);
      expect(scaledRect.y).toBe(200);
      expect(scaledRect.width).toBe(200);
      expect(scaledRect.height).toBe(200);
    });

    it('RED: should provide method to scale for actual image dimensions', () => {
      // Real-world scenario:
      // - Canvas display size: 1720 x 720 px (CSS pixels)
      // - Canvas internal size: 3440 x 1440 px (with devicePixelRatio = 2)
      // - Actual image size: 3440 x 1440 px
      // - User clicks at display position (100, 50)
      // - This becomes canvas coordinate (200, 100) after devicePixelRatio
      // - But image is full size, so no additional scaling needed

      mockCanvas.width = 3440;  // Canvas internal size (already scaled by devicePixelRatio)
      mockCanvas.height = 1440;

      areaSelector = new AreaSelector(mockCanvas);

      // User selection in canvas coordinates (already accounts for devicePixelRatio)
      areaSelector.startSelection(200, 100);
      areaSelector.updateSelection(400, 300);

      // Actual image dimensions
      const imageWidth = 3440;
      const imageHeight = 1440;

      // When canvas matches image size, coordinates should be identical
      const scaledRect = areaSelector.getScaledRectForImage(imageWidth, imageHeight);

      expect(scaledRect.x).toBe(200);
      expect(scaledRect.y).toBe(100);
      expect(scaledRect.width).toBe(200);
      expect(scaledRect.height).toBe(200);
    });

    it('RED: should scale correctly when image is larger than canvas', () => {
      // Scenario where canvas is smaller than image
      mockCanvas.width = 1720;
      mockCanvas.height = 720;

      areaSelector = new AreaSelector(mockCanvas);
      areaSelector.startSelection(100, 50);
      areaSelector.updateSelection(200, 150);

      // Image is 2x larger
      const imageWidth = 3440;
      const imageHeight = 1440;

      const scaledRect = areaSelector.getScaledRectForImage(imageWidth, imageHeight);

      // Should scale by 2x
      expect(scaledRect.x).toBe(200);   // 100 * 2
      expect(scaledRect.y).toBe(100);   // 50 * 2
      expect(scaledRect.width).toBe(200);  // 100 * 2
      expect(scaledRect.height).toBe(200); // 100 * 2
    });

    it('RED: should handle object-fit contain with aspect ratio mismatch', () => {
      // Real scenario:
      // - Window size: 1200x800 (aspect ratio 1.5)
      // - Canvas size: 2400x1600 (devicePixelRatio = 2)
      // - Image natural size: 3440x1440 (aspect ratio ≈2.39)
      // - With object-fit: contain, image fits within the window with letterboxing
      // - Image aspect ratio (2.39) > Canvas aspect ratio (1.5)
      // - Scale to fit width: displayWidth = 2400, displayHeight = 1440 * (2400/3440) ≈ 1004
      // - Vertical padding: (1600 - 1004) / 2 ≈ 298 (top and bottom black bars)

      mockCanvas.width = 2400;  // 1200 * devicePixelRatio(2)
      mockCanvas.height = 1600; // 800 * devicePixelRatio(2)

      areaSelector = new AreaSelector(mockCanvas);

      // User selects area from (200, 398) to (400, 598) in canvas coordinates
      // This is 298px from top (black bar) + 100px into image
      areaSelector.startSelection(200, 398);
      areaSelector.updateSelection(400, 598);

      const imageWidth = 3440;
      const imageHeight = 1440;

      // With object-fit: contain
      // Image is scaled to fit width
      const imageDisplayRect = {
        offsetX: 0,    // No horizontal offset
        offsetY: 298,  // Vertical offset (black bar at top)
        displayWidth: 2400,  // Image fills full width
        displayHeight: 1004, // Image height after scaling
      };

      const scaledRect = areaSelector.getScaledRectForImage(
        imageWidth,
        imageHeight,
        imageDisplayRect
      );

      // Selection in image coordinates
      // x: (200 - 0) * (3440/2400) = 200 * 1.433 ≈ 287
      // y: (398 - 298) * (1440/1004) = 100 * 1.434 ≈ 143
      // width: 200 * 1.433 ≈ 287
      // height: 200 * 1.434 ≈ 287
      expect(scaledRect.x).toBe(287);
      expect(scaledRect.y).toBe(143);
      expect(scaledRect.width).toBe(287);
      expect(scaledRect.height).toBe(287);
    });
  });
});
