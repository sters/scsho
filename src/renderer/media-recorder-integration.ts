export interface RecordingOptions {
  mimeType?: string;
  videoBitsPerSecond?: number;
  audioBitsPerSecond?: number;
}

export interface MediaRecorderOptions {
  mimeType?: string;
  videoBitsPerSecond?: number;
  audioBitsPerSecond?: number;
}

export interface MediaRecorderConstructor {
  new (stream: MediaStream, options?: MediaRecorderOptions): MediaRecorder;
  isTypeSupported(mimeType: string): boolean;
}

export class MediaRecorderIntegration {
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private stream: MediaStream | null = null;
  private startTime: number = 0;
  private paused: boolean = false;

  constructor(private MediaRecorder: MediaRecorderConstructor) {}

  /**
   * Get the best supported mime type for H.264 recording
   */
  getSupportedMimeType(): string {
    // Try H.264 variants (preferred for compatibility)
    const h264Types = [
      'video/mp4;codecs=h264',
      'video/mp4;codecs=avc1',
      'video/webm;codecs=h264',
    ];

    for (const type of h264Types) {
      if (this.MediaRecorder.isTypeSupported(type)) {
        return type;
      }
    }

    // Fallback to VP9/VP8
    const webmTypes = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];

    for (const type of webmTypes) {
      if (this.MediaRecorder.isTypeSupported(type)) {
        return type;
      }
    }

    return 'video/webm';
  }

  /**
   * Start recording from media stream
   */
  async startRecording(
    stream: MediaStream,
    options?: RecordingOptions
  ): Promise<void> {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      throw new Error('Already recording');
    }

    this.stream = stream;
    this.recordedChunks = [];
    this.startTime = Date.now();
    this.paused = false;

    const mimeType = options?.mimeType || this.getSupportedMimeType();

    const recordingOptions: MediaRecorderOptions = {
      mimeType,
      videoBitsPerSecond: options?.videoBitsPerSecond || 2500000, // 2.5 Mbps
      audioBitsPerSecond: options?.audioBitsPerSecond || 128000, // 128 kbps
    };

    this.mediaRecorder = new this.MediaRecorder(stream, recordingOptions);

    this.mediaRecorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) {
        this.recordedChunks.push(event.data);
      }
    };

    this.mediaRecorder.start(1000); // Collect data every second
  }

  /**
   * Stop recording and return the recorded blob
   */
  async stopRecording(): Promise<Blob> {
    if (!this.mediaRecorder || this.mediaRecorder.state === 'inactive') {
      throw new Error('Not currently recording');
    }

    return new Promise((resolve, reject) => {
      if (!this.mediaRecorder) {
        reject(new Error('MediaRecorder not initialized'));
        return;
      }

      this.mediaRecorder.onstop = () => {
        const mimeType =
          this.mediaRecorder?.mimeType || 'video/webm';

        const blob = new Blob(this.recordedChunks, { type: mimeType });

        // Stop all tracks
        if (this.stream) {
          this.stream.getTracks().forEach((track) => track.stop());
        }

        // Reset state
        this.mediaRecorder = null;
        this.stream = null;
        this.recordedChunks = [];
        this.startTime = 0;
        this.paused = false;

        resolve(blob);
      };

      this.mediaRecorder.onerror = (_event: Event) => {
        reject(new Error('Recording failed'));
      };

      this.mediaRecorder.stop();
    });
  }

  /**
   * Pause recording
   */
  pauseRecording(): void {
    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      this.mediaRecorder.pause();
      this.paused = true;
    }
  }

  /**
   * Resume recording
   */
  resumeRecording(): void {
    if (this.mediaRecorder && this.mediaRecorder.state === 'paused') {
      this.mediaRecorder.resume();
      this.paused = false;
    }
  }

  /**
   * Check if currently recording
   */
  isRecording(): boolean {
    return (
      this.mediaRecorder !== null &&
      (this.mediaRecorder.state === 'recording' ||
        this.mediaRecorder.state === 'paused')
    );
  }

  /**
   * Check if paused
   */
  isPaused(): boolean {
    return this.paused;
  }

  /**
   * Get recording duration in milliseconds
   */
  getRecordingDuration(): number {
    if (!this.isRecording()) {
      return 0;
    }

    return Date.now() - this.startTime;
  }
}
