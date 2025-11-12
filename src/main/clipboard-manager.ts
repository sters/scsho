export interface Clipboard {
  writeImage(image: NativeImage): void;
  readImage(): NativeImage;
  clear(): void;
}

export interface NativeImage {
  isEmpty(): boolean;
  toPNG(): Buffer;
  getSize(): { width: number; height: number };
}

export interface NativeImageConstructor {
  createFromBuffer(buffer: Buffer): NativeImage;
}

export class ClipboardManager {
  constructor(
    private clipboard: Clipboard,
    private nativeImage: NativeImageConstructor
  ) {}

  /**
   * Copy image buffer to clipboard
   */
  copyImage(imageBuffer: Buffer): void {
    const image = this.nativeImage.createFromBuffer(imageBuffer);

    if (image.isEmpty()) {
      throw new Error('Failed to create image from buffer');
    }

    this.clipboard.writeImage(image);
  }

  /**
   * Check if clipboard has an image
   */
  hasImage(): boolean {
    const image = this.clipboard.readImage();
    return !image.isEmpty();
  }

  /**
   * Get image from clipboard as PNG buffer
   */
  getImage(): Buffer | null {
    const image = this.clipboard.readImage();

    if (image.isEmpty()) {
      return null;
    }

    return image.toPNG();
  }

  /**
   * Clear clipboard
   */
  clear(): void {
    this.clipboard.clear();
  }
}
