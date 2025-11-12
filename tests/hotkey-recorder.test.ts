import { describe, it, expect, vi, beforeEach } from 'vitest';
import { HotkeyRecorder } from '../src/main/hotkey-recorder';

// Mock globalShortcut
const mockGlobalShortcut = {
  register: vi.fn(),
  unregister: vi.fn(),
  unregisterAll: vi.fn(),
};

describe('HotkeyRecorder', () => {
  let hotkeyRecorder: HotkeyRecorder;

  beforeEach(() => {
    vi.clearAllMocks();
    mockGlobalShortcut.register.mockReturnValue(true);
    hotkeyRecorder = new HotkeyRecorder(mockGlobalShortcut as any);
  });

  describe('startRecording', () => {
    it('should start recording hotkeys', () => {
      const callback = vi.fn();

      hotkeyRecorder.startRecording(callback);

      expect(hotkeyRecorder.isRecording()).toBe(true);
    });

    it('should throw error if already recording', () => {
      const callback = vi.fn();

      hotkeyRecorder.startRecording(callback);

      expect(() => {
        hotkeyRecorder.startRecording(callback);
      }).toThrow('Already recording');
    });
  });

  describe('stopRecording', () => {
    it('should stop recording and return recorded hotkey', () => {
      const callback = vi.fn();

      hotkeyRecorder.startRecording(callback);

      // Simulate key press
      const accelerator = 'CommandOrControl+Shift+X';
      hotkeyRecorder.handleKeyPress(accelerator);

      const result = hotkeyRecorder.stopRecording();

      expect(result).toBe(accelerator);
      expect(hotkeyRecorder.isRecording()).toBe(false);
    });

    it('should return null if no key was pressed', () => {
      const callback = vi.fn();

      hotkeyRecorder.startRecording(callback);
      const result = hotkeyRecorder.stopRecording();

      expect(result).toBeNull();
    });

    it('should throw error if not recording', () => {
      expect(() => {
        hotkeyRecorder.stopRecording();
      }).toThrow('Not recording');
    });
  });

  describe('handleKeyPress', () => {
    it('should record the first key combination', () => {
      const callback = vi.fn();

      hotkeyRecorder.startRecording(callback);

      const accelerator = 'CommandOrControl+Shift+A';
      hotkeyRecorder.handleKeyPress(accelerator);

      expect(callback).toHaveBeenCalledWith(accelerator);

      const result = hotkeyRecorder.stopRecording();
      expect(result).toBe(accelerator);
    });

    it('should only record the first key press', () => {
      const callback = vi.fn();

      hotkeyRecorder.startRecording(callback);

      hotkeyRecorder.handleKeyPress('CommandOrControl+Shift+A');
      hotkeyRecorder.handleKeyPress('CommandOrControl+Shift+B');

      expect(callback).toHaveBeenCalledTimes(1);
      expect(callback).toHaveBeenCalledWith('CommandOrControl+Shift+A');
    });

    it('should not record when not recording', () => {
      const callback = vi.fn();

      hotkeyRecorder.handleKeyPress('CommandOrControl+Shift+A');

      expect(callback).not.toHaveBeenCalled();
    });
  });

  describe('cancel', () => {
    it('should cancel recording', () => {
      const callback = vi.fn();

      hotkeyRecorder.startRecording(callback);
      hotkeyRecorder.cancel();

      expect(hotkeyRecorder.isRecording()).toBe(false);
    });
  });
});
