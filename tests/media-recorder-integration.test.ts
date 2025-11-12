import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MediaRecorderIntegration } from '../src/renderer/media-recorder-integration';

// Mock MediaStream
class MockMediaStream {
  private tracks: any[] = [];

  constructor() {
    this.tracks = [{ stop: vi.fn() }];
  }

  getTracks = vi.fn(() => this.tracks);
  getVideoTracks = vi.fn(() => this.tracks);
  getAudioTracks = vi.fn(() => []);
  addTrack = vi.fn();
  removeTrack = vi.fn();
}

// Mock MediaRecorder
class MockMediaRecorder {
  static isTypeSupported = vi.fn((mimeType: string) => {
    return mimeType.includes('video/mp4') || mimeType.includes('video/webm');
  });

  ondataavailable: ((event: any) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: ((error: any) => void) | null = null;
  state: 'inactive' | 'recording' | 'paused' = 'inactive';

  start = vi.fn((_timeslice?: number) => {
    this.state = 'recording';
    // Simulate data collection
    setTimeout(() => {
      if (this.ondataavailable) {
        this.ondataavailable({
          data: new Blob(['mock-video-data'], { type: 'video/webm' }),
        } as any);
      }
    }, 10);
  });

  stop = vi.fn(() => {
    this.state = 'inactive';
    // Ensure last data chunk is available
    if (this.ondataavailable) {
      this.ondataavailable({
        data: new Blob(['final-video-data'], { type: 'video/webm' }),
      } as any);
    }
    // Then call onstop
    if (this.onstop) {
      setTimeout(() => this.onstop!(), 10);
    }
  });

  pause = vi.fn(() => {
    this.state = 'paused';
  });

  resume = vi.fn(() => {
    this.state = 'recording';
  });

  requestData = vi.fn(() => {
    if (this.ondataavailable) {
      this.ondataavailable({
        data: new Blob(['mock-video-data'], { type: 'video/webm' }),
      });
    }
  });
}

describe('MediaRecorderIntegration', () => {
  let integration: MediaRecorderIntegration;
  let mockStream: MockMediaStream;

  beforeEach(() => {
    mockStream = new MockMediaStream();
    integration = new MediaRecorderIntegration(
      MockMediaRecorder as any
    );
  });

  describe('getSupportedMimeType', () => {
    it('should prefer H.264 codec if available', () => {
      MockMediaRecorder.isTypeSupported.mockImplementation((mimeType) => {
        return mimeType.includes('h264') || mimeType.includes('avc1');
      });

      const mimeType = integration.getSupportedMimeType();

      expect(mimeType).toContain('h264');
    });

    it('should fallback to VP9 if H.264 not available', () => {
      MockMediaRecorder.isTypeSupported.mockImplementation((mimeType) => {
        return mimeType.includes('vp9') || mimeType.includes('vp8');
      });

      const mimeType = integration.getSupportedMimeType();

      expect(mimeType).toBeDefined();
    });

    it('should return basic webm if no specific codec supported', () => {
      MockMediaRecorder.isTypeSupported.mockImplementation((mimeType) => {
        return mimeType === 'video/webm';
      });

      const mimeType = integration.getSupportedMimeType();

      expect(mimeType).toBe('video/webm');
    });
  });

  describe('startRecording', () => {
    it('should start recording with given stream', async () => {
      const options = {
        videoBitsPerSecond: 2500000,
      };

      await integration.startRecording(mockStream as any, options);

      expect(integration.isRecording()).toBe(true);
    });

    it('should use supported mime type', async () => {
      MockMediaRecorder.isTypeSupported.mockReturnValue(true);

      await integration.startRecording(mockStream as any);

      expect(MockMediaRecorder.isTypeSupported).toHaveBeenCalled();
    });

    it('should throw if already recording', async () => {
      await integration.startRecording(mockStream as any);

      await expect(
        integration.startRecording(mockStream as any)
      ).rejects.toThrow('Already recording');
    });
  });

  describe('stopRecording', () => {
    it('should stop recording and return blob', async () => {
      await integration.startRecording(mockStream as any);

      const blob = await integration.stopRecording();

      expect(blob).toBeDefined();
      expect(blob.size).toBeGreaterThan(0);
    });

    it('should throw if not recording', async () => {
      await expect(integration.stopRecording()).rejects.toThrow(
        'Not currently recording'
      );
    });

    it('should stop all stream tracks', async () => {
      const mockTrack = { stop: vi.fn() };

      // Create a new stream with our custom track
      const customStream = new MockMediaStream();
      customStream.getTracks = vi.fn(() => [mockTrack]);
      customStream.getVideoTracks = vi.fn(() => [mockTrack]);

      await integration.startRecording(customStream as any);
      await integration.stopRecording();

      expect(mockTrack.stop).toHaveBeenCalled();
    });
  });

  describe('pauseRecording', () => {
    it('should pause recording', async () => {
      await integration.startRecording(mockStream as any);

      integration.pauseRecording();

      expect(integration.isPaused()).toBe(true);
    });

    it('should not pause if not recording', () => {
      expect(() => integration.pauseRecording()).not.toThrow();
    });
  });

  describe('resumeRecording', () => {
    it('should resume paused recording', async () => {
      await integration.startRecording(mockStream as any);
      integration.pauseRecording();

      integration.resumeRecording();

      expect(integration.isPaused()).toBe(false);
      expect(integration.isRecording()).toBe(true);
    });
  });

  describe('getRecordingDuration', () => {
    it('should return recording duration', async () => {
      await integration.startRecording(mockStream as any);

      await new Promise((resolve) => setTimeout(resolve, 100));

      const duration = integration.getRecordingDuration();

      expect(duration).toBeGreaterThan(0);
      expect(duration).toBeLessThan(200);
    });

    it('should return 0 when not recording', () => {
      expect(integration.getRecordingDuration()).toBe(0);
    });
  });
});
