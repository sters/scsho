import type { ScreenCapture, CaptureArea } from './screen-capture';

export interface BrowserWindowConstructor {
  new (options: any): BrowserWindowLike;
}

export interface BrowserWindowLike {
  loadURL(url: string): Promise<void>;
  loadFile(filePath: string): Promise<void>;
  show(): void;
  hide(): void;
  close(): void;
  setFullScreen(flag: boolean): void;
  setAlwaysOnTop(flag: boolean, level?: string): void;
  on(event: string, listener: (...args: any[]) => void): void;
  webContents: {
    send(channel: string, ...args: any[]): void;
    on(event: string, listener: (...args: any[]) => void): void;
  };
}

export class ScreenFreeze {
  private frozen: boolean = false;
  private freezeWindow: BrowserWindowLike | null = null;
  private frozenImageData: Buffer | null = null;
  private sourceId: string | null = null;

  constructor(
    private screenCapture: ScreenCapture,
    private BrowserWindow: BrowserWindowConstructor
  ) {}

  /**
   * Freeze the screen by capturing it and displaying in fullscreen window
   */
  async freezeScreen(sourceId: string): Promise<void> {
    if (this.frozen) {
      throw new Error('Screen is already frozen');
    }

    // Capture the screen
    const imageData = await this.screenCapture.captureScreen(sourceId);

    // Validate that we got actual image data
    if (!imageData || imageData.length === 0) {
      throw new Error('Failed to capture screen: empty image data');
    }

    // Store frozen state
    this.frozenImageData = imageData;
    this.sourceId = sourceId;
    this.frozen = true;

    // Create fullscreen window to display frozen image
    const path = await import('path');
    const __dirname = path.dirname(new URL(import.meta.url).pathname);

    // In development mode, don't use fullscreen to allow DevTools
    const isDev = process.env.VITE_DEV_SERVER_URL !== undefined;

    this.freezeWindow = new this.BrowserWindow({
      fullscreen: !isDev,
      frame: false,
      transparent: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      width: isDev ? 1200 : undefined,
      height: isDev ? 800 : undefined,
      webPreferences: {
        preload: path.join(__dirname, '../preload/index.js'),
        nodeIntegration: false,
        contextIsolation: true,
      },
    });

    if (!isDev) {
      this.freezeWindow.setFullScreen(true);
    }
    this.freezeWindow.setAlwaysOnTop(true, 'screen-saver');

    // Open DevTools in development mode
    if (isDev && 'openDevTools' in this.freezeWindow.webContents) {
      (this.freezeWindow.webContents as any).openDevTools();
    }

    // Load freeze window HTML
    if (process.env.VITE_DEV_SERVER_URL) {
      await this.freezeWindow.loadURL(`${process.env.VITE_DEV_SERVER_URL}/src/renderer/freeze-window.html`);
    } else {
      await this.freezeWindow.loadFile(path.join(__dirname, '../renderer/freeze-window.html'));
    }

    // Listen for window close event to reset state
    this.freezeWindow.on('closed', () => {
      this.frozen = false;
      this.frozenImageData = null;
      this.sourceId = null;
      this.freezeWindow = null;
    });

    this.freezeWindow.show();

    // Send frozen image to renderer (after page is loaded)
    // Convert Buffer to base64 data URL for easier handling in renderer
    // Note: This temporarily doubles memory usage during conversion
    const base64 = imageData.toString('base64');
    const dataUrl = `data:image/png;base64,${base64}`;

    // Wait a bit for the page to fully load, then send
    setTimeout(() => {
      this.freezeWindow?.webContents.send('freeze:image', dataUrl);
    }, 100);
  }

  /**
   * Unfreeze the screen by closing the freeze window
   */
  unfreezeScreen(): void {
    if (this.freezeWindow) {
      this.freezeWindow.close();
      this.freezeWindow = null;
    }

    this.frozen = false;
    this.frozenImageData = null;
    this.sourceId = null;
  }

  /**
   * Check if screen is currently frozen
   */
  isFrozen(): boolean {
    return this.frozen;
  }

  /**
   * Capture a specific area from the frozen screen
   * Automatically unfreezes after capture
   */
  async captureFromFrozen(area: CaptureArea): Promise<Buffer> {
    if (!this.frozen || !this.frozenImageData) {
      throw new Error('Screen is not frozen');
    }

    console.log('captureFromFrozen area:', area);
    console.log('frozenImageData size:', this.frozenImageData.length);
    console.log('frozenImageData type:', typeof this.frozenImageData);
    console.log('frozenImageData is Buffer:', Buffer.isBuffer(this.frozenImageData));

    // Use sharp to crop the frozen image
    const sharp = (await import('sharp')).default;

    try {
      // Save buffer reference before any operations
      const imageBuffer = this.frozenImageData;
      console.log('About to read metadata, buffer size:', imageBuffer.length);
      console.log('Buffer first 10 bytes:', imageBuffer.slice(0, 10).toString('hex'));

      // Verify the buffer is valid PNG by reading metadata
      const metadata = await sharp(imageBuffer).metadata();
      console.log('Original image dimensions:', metadata.width, 'x', metadata.height);
      console.log('Image format:', metadata.format);

      // Validate extract coordinates
      if (area.x < 0 || area.y < 0 || area.width <= 0 || area.height <= 0) {
        throw new Error(`Invalid area coordinates: ${JSON.stringify(area)}`);
      }

      if (metadata.width && metadata.height) {
        if (area.x + area.width > metadata.width || area.y + area.height > metadata.height) {
          throw new Error(
            `Area ${JSON.stringify(area)} exceeds image bounds (${metadata.width}x${metadata.height})`
          );
        }
      }

      const capturedData = await sharp(imageBuffer)
        .extract({
          left: area.x,
          top: area.y,
          width: area.width,
          height: area.height,
        })
        .png()
        .toBuffer();

      const croppedMetadata = await sharp(capturedData).metadata();
      console.log('Cropped image dimensions:', croppedMetadata.width, 'x', croppedMetadata.height);

      // Unfreeze after capture
      this.unfreezeScreen();

      return capturedData;
    } catch (error) {
      console.error('Error in captureFromFrozen:', error);
      if (this.frozenImageData) {
        console.error('Buffer details:', {
          length: this.frozenImageData.length,
          firstBytes: this.frozenImageData.slice(0, Math.min(10, this.frozenImageData.length)).toString('hex'),
        });
      } else {
        console.error('frozenImageData is null or undefined');
      }
      // Do not unfreeze on error - keep the frozen state so user can try again
      throw error;
    }
  }

  /**
   * Get the frozen image data
   */
  getFrozenImageData(): Buffer | null {
    return this.frozenImageData;
  }
}
