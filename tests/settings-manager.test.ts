import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SettingsManager, AppSettings } from '../src/main/settings-manager';

// Mock electron store
const mockStore = {
  get: vi.fn(),
  set: vi.fn(),
  has: vi.fn(),
  delete: vi.fn(),
  clear: vi.fn(),
};

describe('SettingsManager', () => {
  let settingsManager: SettingsManager;

  beforeEach(() => {
    vi.clearAllMocks();

    // Setup default mock behavior
    mockStore.has.mockReturnValue(false);
    mockStore.get.mockReturnValue(undefined);
  });

  describe('getSettings', () => {
    it('should return default settings when no settings exist', () => {
      settingsManager = new SettingsManager(mockStore as any);
      const settings = settingsManager.getSettings();

      expect(settings).toEqual({
        hotkeys: {
          freezeCapture: 'CommandOrControl+Shift+5',
          quickCapture: 'CommandOrControl+Shift+4',
          startRecording: 'CommandOrControl+Shift+6',
        },
        save: {
          defaultLocation: expect.any(String),
          imageFormat: 'png',
          videoFormat: 'webm',
        },
        recording: {
          videoBitsPerSecond: 2500000,
          frameRate: 30,
          audioEnabled: false,
        },
        ui: {
          showNotifications: true,
          autoSaveToDefault: false,
        },
      });
    });

    it('should return stored settings when they exist', () => {
      mockStore.has.mockReturnValue(true);

      const storedSettings: AppSettings = {
        hotkeys: {
          freezeCapture: 'CommandOrControl+Shift+X',
          quickCapture: 'CommandOrControl+Shift+Y',
          startRecording: 'CommandOrControl+Shift+Z',
        },
        save: {
          defaultLocation: '/custom/path',
          imageFormat: 'jpeg',
          videoFormat: 'mp4',
        },
        recording: {
          videoBitsPerSecond: 5000000,
          frameRate: 60,
          audioEnabled: true,
        },
        ui: {
          showNotifications: false,
          autoSaveToDefault: true,
        },
      };

      mockStore.get.mockReturnValue(storedSettings);

      settingsManager = new SettingsManager(mockStore as any);
      const settings = settingsManager.getSettings();

      expect(settings).toEqual(storedSettings);
    });

    it('should merge partial settings with defaults', () => {
      mockStore.has.mockReturnValue(true);

      const partialSettings = {
        hotkeys: {
          freezeCapture: 'CommandOrControl+Shift+X',
        },
      };

      mockStore.get.mockReturnValue(partialSettings);

      settingsManager = new SettingsManager(mockStore as any);
      const settings = settingsManager.getSettings();

      expect(settings.hotkeys.freezeCapture).toBe('CommandOrControl+Shift+X');
      expect(settings.hotkeys.quickCapture).toBe('CommandOrControl+Shift+4');
      expect(settings.save.imageFormat).toBe('png');
    });
  });

  describe('updateSettings', () => {
    it('should update and save settings', () => {
      settingsManager = new SettingsManager(mockStore as any);

      const updates = {
        save: {
          defaultLocation: '/test/path',
          imageFormat: 'jpeg' as const,
          videoFormat: 'webm' as const,
        },
      };

      settingsManager.updateSettings(updates);

      expect(mockStore.set).toHaveBeenCalled();
      const savedSettings = mockStore.set.mock.calls[0][1];
      expect(savedSettings.save.imageFormat).toBe('jpeg');
    });

    it('should merge updates with existing settings', () => {
      mockStore.has.mockReturnValue(true);

      const existingSettings: AppSettings = {
        hotkeys: {
          freezeCapture: 'CommandOrControl+Shift+5',
          quickCapture: 'CommandOrControl+Shift+4',
          startRecording: 'CommandOrControl+Shift+6',
        },
        save: {
          defaultLocation: '/original/path',
          imageFormat: 'png',
          videoFormat: 'webm',
        },
        recording: {
          videoBitsPerSecond: 2500000,
          frameRate: 30,
          audioEnabled: false,
        },
        ui: {
          showNotifications: true,
          autoSaveToDefault: false,
        },
      };

      mockStore.get.mockReturnValue(existingSettings);

      settingsManager = new SettingsManager(mockStore as any);

      settingsManager.updateSettings({
        save: {
          defaultLocation: '/original/path',
          imageFormat: 'jpeg',
          videoFormat: 'webm',
        },
      });

      const savedSettings = mockStore.set.mock.calls[0][1];
      expect(savedSettings.save.defaultLocation).toBe('/original/path');
      expect(savedSettings.save.imageFormat).toBe('jpeg');
    });

    it('should emit change event', () => {
      const listener = vi.fn();
      settingsManager.on('change', listener);

      settingsManager.updateSettings({
        save: { defaultLocation: '/test/path', imageFormat: 'jpeg', videoFormat: 'webm' },
      });

      expect(listener).toHaveBeenCalled();
      expect(listener.mock.calls[0][0].save.imageFormat).toBe('jpeg');
    });
  });

  describe('resetToDefaults', () => {
    it('should reset all settings to defaults', () => {
      settingsManager.resetToDefaults();

      const savedSettings = mockStore.set.mock.calls[0][1];
      expect(savedSettings.save.imageFormat).toBe('png');
      expect(savedSettings.recording.frameRate).toBe(30);
    });

    it('should emit change event', () => {
      const listener = vi.fn();
      settingsManager.on('change', listener);

      settingsManager.resetToDefaults();

      expect(listener).toHaveBeenCalled();
    });
  });

  describe('getSetting', () => {
    it('should get specific setting value', () => {
      const value = settingsManager.getSetting('save.imageFormat');

      expect(value).toBe('png');
    });

    it('should get nested setting value', () => {
      const value = settingsManager.getSetting('recording.videoBitsPerSecond');

      expect(value).toBe(2500000);
    });

    it('should return undefined for non-existent setting', () => {
      const value = settingsManager.getSetting('invalid.path' as any);

      expect(value).toBeUndefined();
    });
  });

  describe('validateSettings', () => {
    it('should validate valid settings', () => {
      const validSettings: AppSettings = {
        hotkeys: {
          freezeCapture: 'CommandOrControl+Shift+5',
          quickCapture: 'CommandOrControl+Shift+4',
          startRecording: 'CommandOrControl+Shift+6',
        },
        save: {
          defaultLocation: '/valid/path',
          imageFormat: 'png',
          videoFormat: 'webm',
        },
        recording: {
          videoBitsPerSecond: 2500000,
          frameRate: 30,
          audioEnabled: false,
        },
        ui: {
          showNotifications: true,
          autoSaveToDefault: false,
        },
      };

      const result = settingsManager.validateSettings(validSettings);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject invalid image format', () => {
      const invalidSettings = {
        save: {
          imageFormat: 'invalid',
        },
      } as any;

      const result = settingsManager.validateSettings(invalidSettings);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Invalid image format');
    });

    it('should reject invalid frame rate', () => {
      const invalidSettings = {
        recording: {
          frameRate: 0,
        },
      } as any;

      const result = settingsManager.validateSettings(invalidSettings);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('frame rate'))).toBe(true);
    });

    it('should reject invalid bitrate', () => {
      const invalidSettings = {
        recording: {
          videoBitsPerSecond: -1,
        },
      } as any;

      const result = settingsManager.validateSettings(invalidSettings);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('bitrate'))).toBe(true);
    });
  });

  describe('exportSettings', () => {
    it('should export settings as JSON', () => {
      const json = settingsManager.exportSettings();

      expect(() => JSON.parse(json)).not.toThrow();
      const parsed = JSON.parse(json);
      expect(parsed.save.imageFormat).toBe('png');
    });
  });

  describe('importSettings', () => {
    it('should import valid settings from JSON', () => {
      const settings: AppSettings = {
        hotkeys: {
          freezeCapture: 'CommandOrControl+Shift+X',
          quickCapture: 'CommandOrControl+Shift+Y',
          startRecording: 'CommandOrControl+Shift+Z',
        },
        save: {
          defaultLocation: '/imported/path',
          imageFormat: 'jpeg',
          videoFormat: 'mp4',
        },
        recording: {
          videoBitsPerSecond: 5000000,
          frameRate: 60,
          audioEnabled: true,
        },
        ui: {
          showNotifications: false,
          autoSaveToDefault: true,
        },
      };

      const json = JSON.stringify(settings);
      const result = settingsManager.importSettings(json);

      expect(result.success).toBe(true);
      expect(mockStore.set).toHaveBeenCalled();
    });

    it('should reject invalid JSON', () => {
      const result = settingsManager.importSettings('invalid json');

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should reject invalid settings', () => {
      const invalidSettings = {
        save: {
          imageFormat: 'invalid',
        },
      };

      const json = JSON.stringify(invalidSettings);
      const result = settingsManager.importSettings(json);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid');
    });
  });
});
