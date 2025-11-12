import sharp from 'sharp';

export interface NativeImage {
  toPNG(): Buffer;
  toDataURL(): string;
  isEmpty(): boolean;
}

export interface DesktopCapturerSource {
  id: string;
  name: string;
  thumbnail: NativeImage;
}

export interface DesktopCapturer {
  getSources(options: { types: string[]; thumbnailSize?: { width: number; height: number } }): Promise<DesktopCapturerSource[]>;
}

export interface Display {
  id: number;
  bounds: { x: number; y: number; width: number; height: number };
  size: { width: number; height: number };
  scaleFactor: number;
}

export interface Screen {
  getAllDisplays(): Display[];
  getPrimaryDisplay(): Display;
}

export interface ScreenSource {
  id: string;
  name: string;
  thumbnail: NativeImage;
  width?: number;
  height?: number;
}

export interface CaptureArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

export class ScreenCapture {
  constructor(
    private desktopCapturer: DesktopCapturer,
    private screen: Screen
  ) {}

  /**
   * Get available screen sources
   */
  async getSources(): Promise<ScreenSource[]> {
    const sources = await this.desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 150, height: 150 },
    });

    // Get all displays to determine actual screen dimensions
    const displays = this.screen.getAllDisplays();

    const sourcesWithDimensions = sources.map((source, index) => {
      // Match source with display
      // Electron's desktopCapturer sources are typically in the same order as screen.getAllDisplays()
      const display = displays[index] || displays[0];

      // Use actual display size multiplied by scale factor for Retina displays
      const actualWidth = Math.floor(display.size.width * display.scaleFactor);
      const actualHeight = Math.floor(display.size.height * display.scaleFactor);

      return {
        id: source.id,
        name: source.name,
        thumbnail: source.thumbnail,
        width: actualWidth,
        height: actualHeight,
      };
    });

    return sourcesWithDimensions;
  }

  /**
   * Capture the entire screen
   */
  async captureScreen(sourceId: string): Promise<Buffer> {
    // First, get the actual screen dimensions
    const allSources = await this.getSources();
    const sourceInfo = allSources.find((s) => s.id === sourceId);

    if (!sourceInfo || !sourceInfo.width || !sourceInfo.height) {
      throw new Error(`Screen source not found or dimensions unavailable: ${sourceId}`);
    }

    // Capture at the actual screen resolution
    const sources = await this.desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: sourceInfo.width, height: sourceInfo.height },
    });

    const source = sources.find((s) => s.id === sourceId);

    if (!source) {
      throw new Error(`Screen source not found: ${sourceId}`);
    }

    // Check if thumbnail is empty
    const image = source.thumbnail;
    if (image.isEmpty()) {
      throw new Error('Empty thumbnail returned from screen capture');
    }

    // The thumbnail will be the full-resolution capture
    return image.toPNG();
  }

  /**
   * Capture a specific area of the screen
   */
  async captureArea(sourceId: string, area: CaptureArea): Promise<Buffer> {
    // Get display info for scale factor and validation
    const displays = this.screen.getAllDisplays();
    const display = displays[0]; // Assuming single display for now
    const scaleFactor = display.scaleFactor;

    // Use bounds for logical dimensions (compatible with both Electron APIs)
    const logicalWidth = display.bounds?.width || (display as any).size?.width;
    const logicalHeight = display.bounds?.height || (display as any).size?.height;

    // Validate area (in logical pixels)
    this.validateArea(area);
    this.validateAreaBounds(area, logicalWidth, logicalHeight);

    // Calculate the full resolution we need to capture
    // For Retina displays, this is logical size * scaleFactor
    const fullWidth = logicalWidth * scaleFactor;
    const fullHeight = logicalHeight * scaleFactor;

    // Capture full screen at full resolution (single getSources call)
    const sources = await this.desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: fullWidth, height: fullHeight },
    });

    const source = sources.find((s) => s.id === sourceId);

    if (!source) {
      throw new Error(`Screen source not found: ${sourceId}`);
    }

    // Check if thumbnail is empty
    const image = source.thumbnail;
    if (image.isEmpty()) {
      throw new Error('Empty thumbnail returned from screen capture');
    }

    // Get the full-resolution capture
    const fullScreenData = image.toPNG();

    // Calculate physical pixel coordinates (accounting for Retina scaling)
    const physicalArea = {
      left: Math.floor(area.x * scaleFactor),
      top: Math.floor(area.y * scaleFactor),
      width: Math.floor(area.width * scaleFactor),
      height: Math.floor(area.height * scaleFactor),
    };

    // Crop the image using sharp
    const croppedImageData = await sharp(fullScreenData)
      .extract(physicalArea)
      .png()
      .toBuffer();

    return croppedImageData;
  }

  /**
   * Validate capture area dimensions
   */
  private validateArea(area: CaptureArea): void {
    if (area.width <= 0 || area.height <= 0) {
      throw new Error('Area width and height must be positive');
    }

    if (area.x < 0 || area.y < 0) {
      throw new Error('Area coordinates must be non-negative');
    }
  }

  /**
   * Validate that area is within screen bounds (logical pixels)
   */
  private validateAreaBounds(area: CaptureArea, screenWidth: number, screenHeight: number): void {
    if (area.x + area.width > screenWidth) {
      throw new Error('Area exceeds screen width bounds');
    }

    if (area.y + area.height > screenHeight) {
      throw new Error('Area exceeds screen height bounds');
    }
  }
}
