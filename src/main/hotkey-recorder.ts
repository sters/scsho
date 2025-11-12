export interface GlobalShortcut {
  register(accelerator: string, callback: () => void): boolean;
  unregister(accelerator: string): void;
  unregisterAll(): void;
}

export class HotkeyRecorder {
  private recording: boolean = false;
  private recordedAccelerator: string | null = null;
  private callback: ((accelerator: string) => void) | null = null;

  constructor(private globalShortcut: GlobalShortcut) {}

  /**
   * Start recording hotkey
   */
  startRecording(callback: (accelerator: string) => void): void {
    if (this.recording) {
      throw new Error('Already recording');
    }

    this.recording = true;
    this.recordedAccelerator = null;
    this.callback = callback;
  }

  /**
   * Stop recording and return the recorded hotkey
   */
  stopRecording(): string | null {
    if (!this.recording) {
      throw new Error('Not recording');
    }

    this.recording = false;
    const result = this.recordedAccelerator;
    this.recordedAccelerator = null;
    this.callback = null;

    return result;
  }

  /**
   * Handle key press during recording
   */
  handleKeyPress(accelerator: string): void {
    if (!this.recording || this.recordedAccelerator !== null) {
      return;
    }

    this.recordedAccelerator = accelerator;

    if (this.callback) {
      this.callback(accelerator);
    }
  }

  /**
   * Cancel recording
   */
  cancel(): void {
    this.recording = false;
    this.recordedAccelerator = null;
    this.callback = null;
  }

  /**
   * Check if currently recording
   */
  isRecording(): boolean {
    return this.recording;
  }
}
