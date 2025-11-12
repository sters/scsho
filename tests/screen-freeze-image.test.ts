import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ScreenFreeze, type BrowserWindowLike, type BrowserWindowConstructor } from '../src/main/screen-freeze';
import type { ScreenCapture } from '../src/main/screen-capture';

describe('ScreenFreeze Image Data Tests', () => {
  let screenFreeze: ScreenFreeze;
  let mockScreenCapture: ScreenCapture;
  let mockBrowserWindow: BrowserWindowLike;
  let capturedImageData: string | null = null;

  beforeEach(() => {
    capturedImageData = null;

    // Create mock screen capture that returns a real PNG buffer
    mockScreenCapture = {
      captureScreen: vi.fn(async () => {
        // Create a minimal valid PNG buffer (1x1 pixel)
        // PNG signature + IHDR + IDAT + IEND
        const pngBuffer = Buffer.from([
          0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, // PNG signature
          0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, // IHDR chunk
          0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, // 1x1 dimensions
          0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
          0xde, // IHDR data
          0x00, 0x00, 0x00, 0x0c, 0x49, 0x44, 0x41, 0x54, // IDAT chunk
          0x08, 0xd7, 0x63, 0xf8, 0xcf, 0xc0, 0x00, 0x00,
          0x03, 0x01, 0x01, 0x00, 0x18, 0xdd, 0x8d, 0xb4,
          0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, // IEND chunk
          0xae, 0x42, 0x60, 0x82,
        ]);
        return pngBuffer;
      }),
    } as any;

    // Create mock BrowserWindow
    mockBrowserWindow = {
      loadURL: vi.fn(async () => {}),
      loadFile: vi.fn(async () => {}),
      show: vi.fn(),
      hide: vi.fn(),
      close: vi.fn(),
      setFullScreen: vi.fn(),
      setAlwaysOnTop: vi.fn(),
      on: vi.fn((event, _callback) => {
        if (event === 'closed') {
          // Don't call callback automatically
        }
      }),
      webContents: {
        send: vi.fn((channel, data) => {
          if (channel === 'freeze:image') {
            capturedImageData = data;
          }
        }),
        on: vi.fn(),
      },
    };

    const MockBrowserWindow = function (this: any) {
      return mockBrowserWindow;
    } as any as BrowserWindowConstructor;

    screenFreeze = new ScreenFreeze(mockScreenCapture, MockBrowserWindow);
  });

  it('RED: should send valid base64 data URL with actual image data', async () => {
    // Execute
    await screenFreeze.freezeScreen('test-source-id');

    // Wait for setTimeout to execute
    await new Promise((resolve) => setTimeout(resolve, 150));

    // Verify that image data was sent
    expect(capturedImageData).toBeTruthy();
    expect(typeof capturedImageData).toBe('string');

    // Should start with data URL prefix
    expect(capturedImageData).toMatch(/^data:image\/png;base64,/);

    // Extract base64 part
    const base64Part = capturedImageData!.replace(/^data:image\/png;base64,/, '');

    // Base64 data should be substantial (more than 50 characters for a minimal PNG)
    expect(base64Part.length).toBeGreaterThan(50);

    // Should be valid base64 (only contains valid base64 characters)
    expect(base64Part).toMatch(/^[A-Za-z0-9+/]+=*$/);

    // Should be able to decode back to Buffer
    const decodedBuffer = Buffer.from(base64Part, 'base64');
    expect(decodedBuffer.length).toBeGreaterThan(0);

    // Should start with PNG signature
    expect(decodedBuffer[0]).toBe(0x89);
    expect(decodedBuffer[1]).toBe(0x50); // 'P'
    expect(decodedBuffer[2]).toBe(0x4e); // 'N'
    expect(decodedBuffer[3]).toBe(0x47); // 'G'
  });

  it('RED: should handle large image buffers correctly', async () => {
    // Create a larger mock image buffer (simulating a real screen capture)
    const largeBuffer = Buffer.alloc(1024 * 100); // 100KB
    mockScreenCapture.captureScreen = vi.fn(async () => largeBuffer);

    await screenFreeze.freezeScreen('test-source-id');
    await new Promise((resolve) => setTimeout(resolve, 150));

    expect(capturedImageData).toBeTruthy();
    const base64Part = capturedImageData!.replace(/^data:image\/png;base64,/, '');

    // Base64 encoding increases size by ~33%, so 100KB -> ~133KB base64
    expect(base64Part.length).toBeGreaterThan(130000);
  });

  it('should send image data after window loads', async () => {
    await screenFreeze.freezeScreen('test-source-id');

    // Before setTimeout, no data should be sent yet
    expect(capturedImageData).toBeNull();

    // After setTimeout
    await new Promise((resolve) => setTimeout(resolve, 150));

    expect(capturedImageData).toBeTruthy();
    expect(mockBrowserWindow.webContents.send).toHaveBeenCalledWith(
      'freeze:image',
      expect.stringMatching(/^data:image\/png;base64,/)
    );
  });

  it('GREEN: should reject when captureScreen returns empty buffer', async () => {
    // Mock captureScreen to return empty buffer (simulating the actual bug)
    mockScreenCapture.captureScreen = vi.fn(async () => Buffer.alloc(0));

    // Now with validation, this should throw an error
    await expect(screenFreeze.freezeScreen('test-source-id')).rejects.toThrow('Failed to capture screen: empty image data');

    // No image data should be sent since we threw early
    expect(capturedImageData).toBeNull();
  });

  it('GREEN: should throw error when image buffer is empty', async () => {
    // Mock captureScreen to return empty buffer
    mockScreenCapture.captureScreen = vi.fn(async () => Buffer.alloc(0));

    // Now with validation, this should throw an error immediately
    await expect(screenFreeze.freezeScreen('test-source-id')).rejects.toThrow('Failed to capture screen: empty image data');
  });
});
