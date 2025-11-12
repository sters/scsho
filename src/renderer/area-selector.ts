export interface SelectionRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImageDisplayRect {
  offsetX: number;      // How much of the image is cropped from the left (in canvas pixels)
  offsetY: number;      // How much of the image is cropped from the top (in canvas pixels)
  displayWidth: number;  // Width of the image as displayed (may be larger than canvas if cropped)
  displayHeight: number; // Height of the image as displayed (may be larger than canvas if cropped)
}

export class AreaSelector {
  private selecting: boolean = false;
  private startX: number = 0;
  private startY: number = 0;
  private currentX: number = 0;
  private currentY: number = 0;
  private ctx: CanvasRenderingContext2D;

  constructor(private canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Failed to get 2D context');
    }
    this.ctx = context;
  }

  /**
   * Start selection at given coordinates
   */
  startSelection(x: number, y: number): void {
    this.selecting = true;
    this.startX = this.clamp(x, 0, this.canvas.width);
    this.startY = this.clamp(y, 0, this.canvas.height);
    this.currentX = this.startX;
    this.currentY = this.startY;
  }

  /**
   * Update selection to new coordinates
   */
  updateSelection(x: number, y: number): void {
    if (!this.selecting) {
      return;
    }

    this.currentX = this.clamp(x, 0, this.canvas.width);
    this.currentY = this.clamp(y, 0, this.canvas.height);
  }

  /**
   * End selection and return final rectangle
   * Returns null if selection is too small (< 5x5)
   */
  endSelection(): SelectionRect | null {
    if (!this.selecting) {
      return null;
    }

    this.selecting = false;

    const rect = this.getSelectionRect();

    // Minimum selection size
    if (rect.width < 5 || rect.height < 5) {
      this.reset();
      return null;
    }

    return rect;
  }

  /**
   * Cancel selection
   */
  cancelSelection(): void {
    this.selecting = false;
    this.reset();
  }

  /**
   * Check if currently selecting
   */
  isSelecting(): boolean {
    return this.selecting;
  }

  /**
   * Get current selection rectangle (normalized)
   */
  getSelectionRect(): SelectionRect {
    const x = Math.min(this.startX, this.currentX);
    const y = Math.min(this.startY, this.currentY);
    const width = Math.abs(this.currentX - this.startX);
    const height = Math.abs(this.currentY - this.startY);

    return { x, y, width, height };
  }

  /**
   * Get selection rectangle scaled for high DPI displays
   */
  getScaledRect(devicePixelRatio: number): SelectionRect {
    const rect = this.getSelectionRect();

    return {
      x: rect.x * devicePixelRatio,
      y: rect.y * devicePixelRatio,
      width: rect.width * devicePixelRatio,
      height: rect.height * devicePixelRatio,
    };
  }

  /**
   * Get selection rectangle scaled to match actual image dimensions
   * This should be used when the canvas size doesn't match the captured image size
   *
   * @param imageWidth - Natural width of the captured image
   * @param imageHeight - Natural height of the captured image
   * @param displayRect - Optional: Information about how the image is displayed (for object-fit: cover/contain)
   */
  getScaledRectForImage(
    imageWidth: number,
    imageHeight: number,
    displayRect?: ImageDisplayRect
  ): SelectionRect {
    const rect = this.getSelectionRect();

    if (!displayRect) {
      // Simple case: no display rect info, assume canvas matches image
      const scaleX = imageWidth / this.canvas.width;
      const scaleY = imageHeight / this.canvas.height;

      return {
        x: Math.round(rect.x * scaleX),
        y: Math.round(rect.y * scaleY),
        width: Math.round(rect.width * scaleX),
        height: Math.round(rect.height * scaleY),
      };
    }

    // Complex case: account for object-fit positioning and scaling
    // Step 1: Subtract the offset (where the image starts within the canvas)
    // For object-fit: contain, offsetX/offsetY represent where the image starts
    const displayX = rect.x - displayRect.offsetX;
    const displayY = rect.y - displayRect.offsetY;

    // Step 2: Scale from display size to actual image size
    const scaleX = imageWidth / displayRect.displayWidth;
    const scaleY = imageHeight / displayRect.displayHeight;

    return {
      x: Math.round(displayX * scaleX),
      y: Math.round(displayY * scaleY),
      width: Math.round(rect.width * scaleX),
      height: Math.round(rect.height * scaleY),
    };
  }

  /**
   * Reset selection
   */
  reset(): void {
    this.selecting = false;
    this.startX = 0;
    this.startY = 0;
    this.currentX = 0;
    this.currentY = 0;
  }

  /**
   * Render selection rectangle on canvas
   */
  render(): void {
    // Clear canvas
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    if (!this.selecting && this.getSelectionRect().width === 0) {
      return;
    }

    const rect = this.getSelectionRect();

    // Draw semi-transparent overlay outside selection
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Clear selection area (transparent hole)
    this.ctx.clearRect(rect.x, rect.y, rect.width, rect.height);

    // Draw selection border
    this.ctx.strokeStyle = '#007aff';
    this.ctx.lineWidth = 2;
    this.ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);

    // Draw selection info
    if (this.selecting) {
      this.drawSelectionInfo(rect);
    }
  }

  /**
   * Draw selection dimensions
   */
  private drawSelectionInfo(rect: SelectionRect): void {
    const text = `${Math.round(rect.width)} × ${Math.round(rect.height)}`;

    this.ctx.font = '14px -apple-system, BlinkMacSystemFont, sans-serif';
    this.ctx.fillStyle = '#007aff';
    this.ctx.textAlign = 'left';
    this.ctx.textBaseline = 'top';

    // Draw text background
    const metrics = this.ctx.measureText(text);
    const padding = 4;
    const textX = rect.x;
    const textY = rect.y - 24;

    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    this.ctx.fillRect(
      textX - padding,
      textY - padding,
      metrics.width + padding * 2,
      20 + padding * 2
    );

    // Draw text
    this.ctx.fillStyle = '#007aff';
    this.ctx.fillText(text, textX, textY);
  }

  /**
   * Clamp value between min and max
   */
  private clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }
}
