import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ClipboardManager } from '../src/main/clipboard-manager';

// Mock clipboard
const mockClipboard = {
  writeImage: vi.fn(),
  readImage: vi.fn(),
  clear: vi.fn(),
};

// Mock NativeImage
const mockNativeImage = {
  createFromBuffer: vi.fn(),
};

describe('ClipboardManager', () => {
  let clipboardManager: ClipboardManager;

  beforeEach(() => {
    vi.clearAllMocks();

    mockNativeImage.createFromBuffer.mockReturnValue({
      isEmpty: () => false,
      getSize: () => ({ width: 100, height: 100 }),
    });

    clipboardManager = new ClipboardManager(
      mockClipboard as any,
      mockNativeImage as any
    );
  });

  describe('copyImage', () => {
    it('should copy image buffer to clipboard', () => {
      const imageBuffer = Buffer.from('test-image-data');

      clipboardManager.copyImage(imageBuffer);

      expect(mockNativeImage.createFromBuffer).toHaveBeenCalledWith(imageBuffer);
      expect(mockClipboard.writeImage).toHaveBeenCalled();
    });

    it('should handle empty buffer', () => {
      const emptyBuffer = Buffer.from('');

      mockNativeImage.createFromBuffer.mockReturnValue({
        isEmpty: () => true,
      });

      expect(() => {
        clipboardManager.copyImage(emptyBuffer);
      }).toThrow('Failed to create image from buffer');
    });
  });

  describe('hasImage', () => {
    it('should return true when clipboard has image', () => {
      mockClipboard.readImage.mockReturnValue({
        isEmpty: () => false,
      });

      const result = clipboardManager.hasImage();

      expect(result).toBe(true);
      expect(mockClipboard.readImage).toHaveBeenCalled();
    });

    it('should return false when clipboard is empty', () => {
      mockClipboard.readImage.mockReturnValue({
        isEmpty: () => true,
      });

      const result = clipboardManager.hasImage();

      expect(result).toBe(false);
    });
  });

  describe('getImage', () => {
    it('should get image from clipboard as buffer', () => {
      const mockImageData = Buffer.from('clipboard-image');
      mockClipboard.readImage.mockReturnValue({
        isEmpty: () => false,
        toPNG: () => mockImageData,
      });

      const result = clipboardManager.getImage();

      expect(result).toEqual(mockImageData);
      expect(mockClipboard.readImage).toHaveBeenCalled();
    });

    it('should return null when clipboard has no image', () => {
      mockClipboard.readImage.mockReturnValue({
        isEmpty: () => true,
      });

      const result = clipboardManager.getImage();

      expect(result).toBeNull();
    });
  });

  describe('clear', () => {
    it('should clear clipboard', () => {
      clipboardManager.clear();

      expect(mockClipboard.clear).toHaveBeenCalled();
    });
  });
});
