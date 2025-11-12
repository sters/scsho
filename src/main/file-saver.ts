import path from 'path';

export interface SaveOptions {
  format?: 'png' | 'jpeg' | 'jpg' | 'webm' | 'mp4';
  defaultPath?: string;
}

export interface Dialog {
  showSaveDialog(options: any): Promise<{ filePath?: string; canceled: boolean }>;
}

export interface FileSystem {
  writeFile(path: string, data: Buffer, callback: (err: Error | null) => void): void;
  mkdir(path: string, options: any, callback: (err: Error | null) => void): void;
  access(path: string, mode: number, callback: (err: Error | null) => void): void;
  constants: {
    F_OK: number;
  };
}

export interface OS {
  homedir(): string;
}

export class FileSaver {
  private defaultSaveLocation: string;

  constructor(
    private dialog: Dialog,
    private fs: FileSystem,
    private os: OS
  ) {
    this.defaultSaveLocation = path.join(this.os.homedir(), 'Desktop');
  }

  /**
   * Save image data with save dialog
   */
  async saveImage(imageData: Buffer, options?: SaveOptions): Promise<string | null> {
    const format = options?.format || 'png';
    const defaultFilename = this.generateFilename('screenshot', format);
    const defaultPath = options?.defaultPath || path.join(this.defaultSaveLocation, defaultFilename);

    const filters = this.getImageFilters(format);

    const result = await this.dialog.showSaveDialog({
      title: 'Save Screenshot',
      defaultPath,
      filters,
      properties: ['createDirectory', 'showOverwriteConfirmation'],
    });

    if (result.canceled || !result.filePath) {
      return null;
    }

    await this.writeFileAsync(result.filePath, imageData);

    return result.filePath;
  }

  /**
   * Save video blob with save dialog
   */
  async saveVideo(videoBlob: Blob, options?: SaveOptions): Promise<string | null> {
    // Determine format from blob type or options
    const format = options?.format || this.getFormatFromBlobType(videoBlob.type);
    const defaultFilename = this.generateFilename('recording', format);
    const defaultPath = options?.defaultPath || path.join(this.defaultSaveLocation, defaultFilename);

    const filters = this.getVideoFilters(format);

    const result = await this.dialog.showSaveDialog({
      title: 'Save Recording',
      defaultPath,
      filters,
      properties: ['createDirectory', 'showOverwriteConfirmation'],
    });

    if (result.canceled || !result.filePath) {
      return null;
    }

    // Convert blob to buffer
    const buffer = await this.blobToBuffer(videoBlob);

    await this.writeFileAsync(result.filePath, buffer);

    return result.filePath;
  }

  /**
   * Save to default location without dialog
   */
  async saveToDefaultLocation(
    data: Buffer,
    type: 'image' | 'video',
    options?: SaveOptions
  ): Promise<string> {
    const format = options?.format || (type === 'image' ? 'png' : 'webm');
    const prefix = type === 'image' ? 'screenshot' : 'recording';
    const filename = this.generateFilename(prefix, format);
    const filePath = path.join(this.defaultSaveLocation, filename);

    // Ensure directory exists
    await this.ensureDirectoryExists(this.defaultSaveLocation);

    await this.writeFileAsync(filePath, data);

    return filePath;
  }

  /**
   * Generate filename with timestamp
   */
  generateFilename(prefix: string, extension: string): string {
    const now = new Date();
    const date = now
      .toISOString()
      .slice(0, 10)
      .replace(/-/g, ''); // YYYYMMDD
    const time = now
      .toTimeString()
      .slice(0, 8)
      .replace(/:/g, ''); // HHMMSS

    return `${prefix}-${date}-${time}.${extension}`;
  }

  /**
   * Set default save location
   */
  setDefaultSaveLocation(location: string): void {
    this.defaultSaveLocation = location;
  }

  /**
   * Get default save location
   */
  getDefaultSaveLocation(): string {
    return this.defaultSaveLocation;
  }

  /**
   * Get image file filters for dialog
   */
  private getImageFilters(format: string): Array<{ name: string; extensions: string[] }> {
    const filters: Array<{ name: string; extensions: string[] }> = [];

    if (format === 'png') {
      filters.push({ name: 'PNG Image', extensions: ['png'] });
    } else if (format === 'jpeg' || format === 'jpg') {
      filters.push({ name: 'JPEG Image', extensions: ['jpg', 'jpeg'] });
    }

    filters.push({ name: 'All Files', extensions: ['*'] });

    return filters;
  }

  /**
   * Get video file filters for dialog
   */
  private getVideoFilters(format: string): Array<{ name: string; extensions: string[] }> {
    const filters: Array<{ name: string; extensions: string[] }> = [];

    if (format === 'webm') {
      filters.push({ name: 'WebM Video', extensions: ['webm'] });
    } else if (format === 'mp4') {
      filters.push({ name: 'MP4 Video', extensions: ['mp4'] });
    }

    filters.push({ name: 'All Files', extensions: ['*'] });

    return filters;
  }

  /**
   * Get format from blob MIME type
   */
  private getFormatFromBlobType(type: string): string {
    if (type.includes('webm')) return 'webm';
    if (type.includes('mp4')) return 'mp4';
    return 'webm';
  }

  /**
   * Convert Blob to Buffer
   */
  private async blobToBuffer(blob: Blob): Promise<Buffer> {
    const arrayBuffer = await blob.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  /**
   * Write file asynchronously (promisified)
   */
  private async writeFileAsync(filePath: string, data: Buffer): Promise<void> {
    return new Promise((resolve, reject) => {
      this.fs.writeFile(filePath, data, (err) => {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  /**
   * Ensure directory exists, create if not
   */
  private async ensureDirectoryExists(dirPath: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.fs.access(dirPath, this.fs.constants.F_OK, (err) => {
        if (err) {
          // Directory doesn't exist, create it
          this.fs.mkdir(dirPath, { recursive: true }, (mkdirErr) => {
            if (mkdirErr) {
              reject(mkdirErr);
            } else {
              resolve();
            }
          });
        } else {
          resolve();
        }
      });
    });
  }
}
