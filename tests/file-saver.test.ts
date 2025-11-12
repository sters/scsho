import { describe, it, expect, vi, beforeEach } from 'vitest';
import { FileSaver } from '../src/main/file-saver';

// Mock dialog
const mockDialog = {
  showSaveDialog: vi.fn(),
};

// Mock fs (file system)
const mockFs = {
  writeFile: vi.fn(),
  mkdir: vi.fn(),
  access: vi.fn(),
  constants: {
    F_OK: 0,
  },
};

// Mock os
const mockOs = {
  homedir: vi.fn(() => '/Users/testuser'),
};

describe('FileSaver', () => {
  let fileSaver: FileSaver;

  beforeEach(() => {
    vi.clearAllMocks();

    // Setup default mocks
    mockDialog.showSaveDialog.mockResolvedValue({
      filePath: '/Users/testuser/Desktop/screenshot.png',
      canceled: false,
    });

    mockFs.writeFile.mockImplementation((path, data, callback) => {
      callback(null);
    });

    mockFs.mkdir.mockImplementation((path, options, callback) => {
      callback(null);
    });

    mockFs.access.mockImplementation((path, mode, callback) => {
      callback(null); // Directory exists
    });

    fileSaver = new FileSaver(mockDialog as any, mockFs as any, mockOs as any);
  });

  describe('saveImage', () => {
    it('should save image with dialog', async () => {
      const imageData = Buffer.from('mock-image-data');

      const result = await fileSaver.saveImage(imageData);

      expect(mockDialog.showSaveDialog).toHaveBeenCalled();
      expect(mockFs.writeFile).toHaveBeenCalled();
      expect(result).toBe('/Users/testuser/Desktop/screenshot.png');
    });

    it('should use default filename with timestamp', async () => {
      const imageData = Buffer.from('mock-image-data');

      await fileSaver.saveImage(imageData);

      const dialogCall = mockDialog.showSaveDialog.mock.calls[0][0];
      expect(dialogCall.defaultPath).toMatch(/screenshot-\d{8}-\d{6}\.png/);
    });

    it('should support PNG format', async () => {
      const imageData = Buffer.from('mock-image-data');

      await fileSaver.saveImage(imageData, { format: 'png' });

      const dialogCall = mockDialog.showSaveDialog.mock.calls[0][0];
      expect(dialogCall.filters).toContainEqual({
        name: 'PNG Image',
        extensions: ['png'],
      });
    });

    it('should support JPEG format', async () => {
      const imageData = Buffer.from('mock-image-data');

      await fileSaver.saveImage(imageData, { format: 'jpeg' });

      const dialogCall = mockDialog.showSaveDialog.mock.calls[0][0];
      expect(dialogCall.filters).toContainEqual({
        name: 'JPEG Image',
        extensions: ['jpg', 'jpeg'],
      });
    });

    it('should return null if user cancels', async () => {
      mockDialog.showSaveDialog.mockResolvedValue({
        canceled: true,
      });

      const imageData = Buffer.from('mock-image-data');
      const result = await fileSaver.saveImage(imageData);

      expect(result).toBeNull();
      expect(mockFs.writeFile).not.toHaveBeenCalled();
    });

    it('should throw error if write fails', async () => {
      mockFs.writeFile.mockImplementation((path, data, callback) => {
        callback(new Error('Write failed'));
      });

      const imageData = Buffer.from('mock-image-data');

      await expect(fileSaver.saveImage(imageData)).rejects.toThrow(
        'Write failed'
      );
    });
  });

  describe('saveVideo', () => {
    it('should save video blob', async () => {
      const videoBlob = new Blob(['mock-video-data'], { type: 'video/webm' });

      const result = await fileSaver.saveVideo(videoBlob);

      expect(mockDialog.showSaveDialog).toHaveBeenCalled();
      expect(mockFs.writeFile).toHaveBeenCalled();
      expect(result).toBe('/Users/testuser/Desktop/screenshot.png');
    });

    it('should use video extension from blob type', async () => {
      const videoBlob = new Blob(['mock-video-data'], { type: 'video/webm' });

      await fileSaver.saveVideo(videoBlob);

      const dialogCall = mockDialog.showSaveDialog.mock.calls[0][0];
      expect(dialogCall.defaultPath).toMatch(/recording-\d{8}-\d{6}\.webm/);
    });

    it('should support MP4 format', async () => {
      const videoBlob = new Blob(['mock-video-data'], { type: 'video/mp4' });

      await fileSaver.saveVideo(videoBlob, { format: 'mp4' });

      const dialogCall = mockDialog.showSaveDialog.mock.calls[0][0];
      expect(dialogCall.filters).toContainEqual({
        name: 'MP4 Video',
        extensions: ['mp4'],
      });
    });

    it('should convert blob to buffer before saving', async () => {
      const videoBlob = new Blob(['mock-video-data'], { type: 'video/webm' });

      await fileSaver.saveVideo(videoBlob);

      const writeCall = mockFs.writeFile.mock.calls[0];
      expect(Buffer.isBuffer(writeCall[1])).toBe(true);
    });
  });

  describe('saveToDefaultLocation', () => {
    it('should save to desktop by default', async () => {
      const imageData = Buffer.from('mock-image-data');

      const result = await fileSaver.saveToDefaultLocation(imageData, 'image');

      expect(mockFs.writeFile).toHaveBeenCalled();
      expect(result).toContain('/Users/testuser/Desktop/');
      expect(result).toMatch(/screenshot-\d{8}-\d{6}\.png/);
    });

    it('should create directory if it does not exist', async () => {
      mockFs.access.mockImplementation((path, mode, callback) => {
        callback(new Error('ENOENT')); // Directory does not exist
      });

      const imageData = Buffer.from('mock-image-data');

      await fileSaver.saveToDefaultLocation(imageData, 'image');

      expect(mockFs.mkdir).toHaveBeenCalled();
    });

    it('should support custom default location', async () => {
      const imageData = Buffer.from('mock-image-data');
      const customPath = '/Users/testuser/Pictures';

      fileSaver.setDefaultSaveLocation(customPath);

      const result = await fileSaver.saveToDefaultLocation(imageData, 'image');

      expect(result).toContain(customPath);
    });
  });

  describe('generateFilename', () => {
    it('should generate filename with timestamp', () => {
      const filename = fileSaver.generateFilename('screenshot', 'png');

      expect(filename).toMatch(/^screenshot-\d{8}-\d{6}\.png$/);
    });

    it('should include date in YYYYMMDD format', () => {
      const filename = fileSaver.generateFilename('test', 'jpg');
      const dateMatch = filename.match(/test-(\d{8})-\d{6}\.jpg/);

      expect(dateMatch).toBeTruthy();
      expect(dateMatch![1]).toHaveLength(8);
    });

    it('should include time in HHMMSS format', () => {
      const filename = fileSaver.generateFilename('test', 'png');
      const timeMatch = filename.match(/test-\d{8}-(\d{6})\.png/);

      expect(timeMatch).toBeTruthy();
      expect(timeMatch![1]).toHaveLength(6);
    });
  });

  describe('getDefaultSaveLocation', () => {
    it('should return desktop path by default', () => {
      const location = fileSaver.getDefaultSaveLocation();

      expect(location).toBe('/Users/testuser/Desktop');
    });

    it('should return custom location if set', () => {
      const customPath = '/Users/testuser/Pictures';
      fileSaver.setDefaultSaveLocation(customPath);

      const location = fileSaver.getDefaultSaveLocation();

      expect(location).toBe(customPath);
    });
  });
});
