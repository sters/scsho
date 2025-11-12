import { describe, it, expect, beforeEach } from 'vitest';
import { ScreenRecorder, RecordingOptions } from '../src/main/screen-recorder';

describe('ScreenRecorder', () => {
  let screenRecorder: ScreenRecorder;

  beforeEach(() => {
    screenRecorder = new ScreenRecorder();
  });

  describe('startRecording', () => {
    it('should start recording with default options', async () => {
      const sourceId = 'screen:0';

      await expect(screenRecorder.startRecording(sourceId)).resolves.not.toThrow();
    });

    it('should start recording with custom options', async () => {
      const sourceId = 'screen:0';
      const options: RecordingOptions = {
        videoCodec: 'h264',
        videoBitsPerSecond: 2500000,
        frameRate: 30,
      };

      await expect(screenRecorder.startRecording(sourceId, options)).resolves.not.toThrow();
    });

    it('should throw error if already recording', async () => {
      const sourceId = 'screen:0';

      await screenRecorder.startRecording(sourceId);

      await expect(screenRecorder.startRecording(sourceId)).rejects.toThrow('Recording already in progress');
    });
  });

  describe('stopRecording', () => {
    it('should stop recording and return video data', async () => {
      const sourceId = 'screen:0';

      await screenRecorder.startRecording(sourceId);
      const videoData = await screenRecorder.stopRecording();

      expect(videoData).toBeDefined();
      expect(videoData.length).toBeGreaterThan(0);
    });

    it('should throw error if not recording', async () => {
      await expect(screenRecorder.stopRecording()).rejects.toThrow('No recording in progress');
    });
  });

  describe('isRecording', () => {
    it('should return false initially', () => {
      expect(screenRecorder.isRecording()).toBe(false);
    });

    it('should return true when recording', async () => {
      const sourceId = 'screen:0';

      await screenRecorder.startRecording(sourceId);

      expect(screenRecorder.isRecording()).toBe(true);
    });

    it('should return false after stopping', async () => {
      const sourceId = 'screen:0';

      await screenRecorder.startRecording(sourceId);
      await screenRecorder.stopRecording();

      expect(screenRecorder.isRecording()).toBe(false);
    });
  });

  describe('getRecordingDuration', () => {
    it('should return 0 when not recording', () => {
      expect(screenRecorder.getRecordingDuration()).toBe(0);
    });

    it('should return elapsed time when recording', async () => {
      const sourceId = 'screen:0';

      await screenRecorder.startRecording(sourceId);

      // Wait a bit
      await new Promise((resolve) => setTimeout(resolve, 100));

      const duration = screenRecorder.getRecordingDuration();
      expect(duration).toBeGreaterThan(0);
      expect(duration).toBeLessThan(200); // Should be around 100ms

      await screenRecorder.stopRecording();
    });
  });
});
