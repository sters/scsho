import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ScreenFreeze, type BrowserWindowLike, type BrowserWindowConstructor } from '../src/main/screen-freeze';
import type { ScreenCapture } from '../src/main/screen-capture';
import sharp from 'sharp';

describe('ScreenFreeze Area Capture Tests', () => {
  let screenFreeze: ScreenFreeze;
  let mockScreenCapture: ScreenCapture;
  let mockBrowserWindow: BrowserWindowLike;
  let fullImageBuffer: Buffer;

  beforeEach(async () => {
    // Create a test image: 100x100 red square
    fullImageBuffer = await sharp({
      create: {
        width: 100,
        height: 100,
        channels: 3,
        background: { r: 255, g: 0, b: 0 }
      }
    }).png().toBuffer();

    // Create mock screen capture that returns our test image
    mockScreenCapture = {
      captureScreen: vi.fn(async () => fullImageBuffer),
      captureArea: vi.fn(async () => fullImageBuffer), // This is wrong - should return cropped area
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
      on: vi.fn(),
      webContents: {
        send: vi.fn(),
        on: vi.fn(),
      },
    };

    const MockBrowserWindow = function (this: any) {
      return mockBrowserWindow;
    } as any as BrowserWindowConstructor;

    screenFreeze = new ScreenFreeze(mockScreenCapture, MockBrowserWindow);
  });

  it('RED: should crop the frozen image to the selected area', async () => {
    // Freeze the screen (captures 100x100 image)
    await screenFreeze.freezeScreen('test-source-id');

    // Select a 50x50 area from position (25, 25)
    const selectedArea = { x: 25, y: 25, width: 50, height: 50 };
    const capturedData = await screenFreeze.captureFromFrozen(selectedArea);

    // Verify the captured image is 50x50, not 100x100
    const metadata = await sharp(capturedData).metadata();
    expect(metadata.width).toBe(50);
    expect(metadata.height).toBe(50);
  });

  it('RED: should use the frozen image data, not capture new screen', async () => {
    // Freeze the screen
    await screenFreeze.freezeScreen('test-source-id');

    // Clear the mock to verify it's not called again
    vi.clearAllMocks();

    // Capture an area from frozen screen
    const selectedArea = { x: 0, y: 0, width: 50, height: 50 };
    await screenFreeze.captureFromFrozen(selectedArea);

    // captureScreen and captureArea should NOT be called
    // because we should use the frozen image data
    expect(mockScreenCapture.captureScreen).not.toHaveBeenCalled();
    expect(mockScreenCapture.captureArea).not.toHaveBeenCalled();
  });

  it('RED: should capture top-left corner correctly', async () => {
    await screenFreeze.freezeScreen('test-source-id');

    const selectedArea = { x: 0, y: 0, width: 25, height: 25 };
    const capturedData = await screenFreeze.captureFromFrozen(selectedArea);

    const metadata = await sharp(capturedData).metadata();
    expect(metadata.width).toBe(25);
    expect(metadata.height).toBe(25);
  });

  it('RED: should capture bottom-right area correctly', async () => {
    await screenFreeze.freezeScreen('test-source-id');

    const selectedArea = { x: 75, y: 75, width: 25, height: 25 };
    const capturedData = await screenFreeze.captureFromFrozen(selectedArea);

    const metadata = await sharp(capturedData).metadata();
    expect(metadata.width).toBe(25);
    expect(metadata.height).toBe(25);
  });
});
