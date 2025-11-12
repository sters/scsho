import path from 'path';
import { ScreenCapture, CaptureArea } from './screen-capture.js';

export interface BrowserWindowConstructor {
  new (options: any): BrowserWindowInterface;
}

export interface BrowserWindowInterface {
  loadFile(filePath: string): Promise<void>;
  loadURL(url: string): Promise<void>;
  webContents: {
    send(channel: string, ...args: any[]): void;
  };
  on(event: string, callback: (...args: any[]) => void): void;
  show(): void;
  focus(): void;
  setAlwaysOnTop(flag: boolean, level?: string): void;
  setVisibleOnAllWorkspaces(visible: boolean): void;
  setFullScreenable(fullscreenable: boolean): void;
  getBounds(): { x: number; y: number; width: number; height: number };
  close(): void;
  destroy(): void;
  isDestroyed(): boolean;
}

/**
 * AreaCaptureOverlay creates a transparent overlay window
 * for selecting an area from the live screen (like macOS Cmd+Shift+4)
 *
 * Unlike ScreenFreeze, this does NOT freeze the screen - the user
 * can see live content while making their selection.
 */
export interface Screen {
  getPrimaryDisplay(): { bounds: { width: number; height: number }; scaleFactor: number };
}

export class AreaCaptureOverlay {
  private overlayWindow: BrowserWindowInterface | null = null;
  private sourceId: string | null = null;
  private capturePromiseResolve: ((value: Buffer | null) => void) | null = null;

  constructor(
    private screenCapture: ScreenCapture,
    private BrowserWindow: BrowserWindowConstructor,
    private screen: Screen
  ) {}

  /**
   * Show the transparent overlay window for area selection
   */
  async showOverlay(sourceId: string): Promise<void> {
    this.sourceId = sourceId;

    // Get primary display dimensions
    const primaryDisplay = this.screen.getPrimaryDisplay();
    const { width: screenWidth, height: screenHeight } = primaryDisplay.bounds;

    // Create transparent overlay window
    // IMPORTANT: Use window mode (NOT fullscreen) to avoid switching to another screen
    // Window mode with x=0, y=0, width=screenWidth, height=screenHeight covers the
    // entire primary display while staying on the same screen
    // This ensures proper transparency on macOS without fullscreen side effects
    this.overlayWindow = new this.BrowserWindow({
      x: 0,
      y: 0,
      width: screenWidth,
      height: screenHeight,
      fullscreen: false,
      transparent: true,
      frame: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      closable: true,
      webPreferences: {
        preload: path.join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    // Load overlay HTML
    if (process.env.VITE_DEV_SERVER_URL) {
      await this.overlayWindow.loadURL(`${process.env.VITE_DEV_SERVER_URL}/src/renderer/overlay-window.html`);
    } else {
      const overlayHtmlPath = path.join(__dirname, '../renderer/overlay-window.html');
      await this.overlayWindow.loadFile(overlayHtmlPath);
    }

    // Note: DevTools can be opened in development mode for debugging
    // In dev mode, you can use DevTools to inspect the overlay window
    // Use window.electronAPI.debugLog() from the renderer to log to main process console

    // Show window
    this.overlayWindow.show();
    this.overlayWindow.focus();
    this.overlayWindow.setAlwaysOnTop(true, 'screen-saver');
    this.overlayWindow.setVisibleOnAllWorkspaces(true);
    this.overlayWindow.setFullScreenable(false);

    // Send window Y offset to renderer for coordinate adjustment
    const windowBounds = this.overlayWindow.getBounds();
    const windowYOffset = windowBounds.y;
    this.overlayWindow.webContents.send('overlay:window-offset', windowYOffset);

    // Handle window close
    this.overlayWindow.on('closed', () => {
      this.overlayWindow = null;
      if (this.capturePromiseResolve) {
        this.capturePromiseResolve(null);
        this.capturePromiseResolve = null;
      }
    });
  }

  /**
   * Wait for the user to select an area
   * Returns the captured image data, or null if cancelled
   */
  waitForCapture(): Promise<Buffer | null> {
    return new Promise((resolve) => {
      this.capturePromiseResolve = resolve;
    });
  }

  /**
   * Handle area selection (called when user confirms selection)
   *
   * IMPORTANT: To avoid capturing the overlay UI, this method:
   * 1. Closes the overlay window first
   * 2. Waits for the overlay to disappear (150ms)
   * 3. Captures the screen at the selected area
   */
  async handleAreaSelected(area: CaptureArea): Promise<void> {
    if (!this.sourceId) {
      throw new Error('No source ID set');
    }

    // Save the resolve function before closing the window
    // This prevents the 'closed' event handler from resolving with null
    const resolveFunc = this.capturePromiseResolve;
    this.capturePromiseResolve = null;

    try {
      // STEP 1: Close the overlay window FIRST to avoid capturing overlay UI
      this.closeOverlay();

      // STEP 2: Wait for the overlay to completely disappear from screen
      // This is crucial - without this wait, the overlay UI will be captured
      await new Promise(resolve => setTimeout(resolve, 150));

      // STEP 3: Now capture the selected area from the live screen (without overlay UI)
      const imageData = await this.screenCapture.captureArea(this.sourceId, area);

      // Resolve the promise with the captured data
      if (resolveFunc) {
        resolveFunc(imageData);
      }
    } catch (error) {
      console.error('Failed to capture area:', error);
      if (resolveFunc) {
        resolveFunc(null);
      }
      this.closeOverlay();
    }
  }

  /**
   * Handle cancel (called when user presses Escape)
   */
  handleCancel(): void {
    if (this.capturePromiseResolve) {
      this.capturePromiseResolve(null);
      this.capturePromiseResolve = null;
    }
    this.closeOverlay();
  }

  /**
   * Close the overlay window
   */
  closeOverlay(): void {
    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
      this.overlayWindow.close();
    }
    this.overlayWindow = null;
  }
}
