import { EventEmitter } from 'events';
import path from 'path';

export interface AppSettings {
  hotkeys: {
    freezeCapture: string;
    quickCapture: string;
    startRecording: string;
  };
  save: {
    defaultLocation: string;
    imageFormat: 'png' | 'jpeg';
    videoFormat: 'webm' | 'mp4';
  };
  recording: {
    videoBitsPerSecond: number;
    frameRate: number;
    audioEnabled: boolean;
  };
  ui: {
    showNotifications: boolean;
    autoSaveToDefault: boolean;
  };
}

export interface Store {
  get(key: string, defaultValue?: any): any;
  set(key: string, value: any): void;
  has(key: string): boolean;
  delete(key: string): void;
  clear(): void;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export class SettingsManager extends EventEmitter {
  private static readonly SETTINGS_KEY = 'app-settings';
  private currentSettings: AppSettings;

  constructor(private store: Store) {
    super();
    this.currentSettings = this.loadSettings();
  }

  /**
   * Get default settings
   */
  private getDefaultSettings(): AppSettings {
    // Get user home directory for default save location
    const homeDir = process.env.HOME || process.env.USERPROFILE || '/tmp';
    const defaultSaveLocation = path.join(homeDir, 'Desktop');

    return {
      hotkeys: {
        freezeCapture: 'CommandOrControl+Shift+5',
        quickCapture: 'CommandOrControl+Shift+4',
        startRecording: 'CommandOrControl+Shift+6',
      },
      save: {
        defaultLocation: defaultSaveLocation,
        imageFormat: 'png',
        videoFormat: 'webm',
      },
      recording: {
        videoBitsPerSecond: 2500000, // 2.5 Mbps
        frameRate: 30,
        audioEnabled: false,
      },
      ui: {
        showNotifications: true,
        autoSaveToDefault: false,
      },
    };
  }

  /**
   * Load settings from store
   */
  private loadSettings(): AppSettings {
    if (!this.store.has(SettingsManager.SETTINGS_KEY)) {
      return this.getDefaultSettings();
    }

    const stored = this.store.get(SettingsManager.SETTINGS_KEY);

    // If stored settings are complete, return them as-is
    if (this.isCompleteSettings(stored)) {
      return stored;
    }

    // Otherwise merge with defaults
    return this.mergeWithDefaults(stored);
  }

  /**
   * Check if settings object is complete
   */
  private isCompleteSettings(settings: any): settings is AppSettings {
    return (
      settings &&
      settings.hotkeys &&
      settings.hotkeys.freezeCapture &&
      settings.hotkeys.quickCapture &&
      settings.hotkeys.startRecording &&
      settings.save &&
      settings.save.defaultLocation !== undefined &&
      settings.save.imageFormat &&
      settings.save.videoFormat &&
      settings.recording &&
      settings.recording.videoBitsPerSecond !== undefined &&
      settings.recording.frameRate !== undefined &&
      settings.recording.audioEnabled !== undefined &&
      settings.ui &&
      settings.ui.showNotifications !== undefined &&
      settings.ui.autoSaveToDefault !== undefined
    );
  }

  /**
   * Merge stored settings with defaults (for backward compatibility)
   */
  private mergeWithDefaults(stored: Partial<AppSettings>): AppSettings {
    const defaults = this.getDefaultSettings();

    return {
      hotkeys: { ...defaults.hotkeys, ...stored.hotkeys },
      save: { ...defaults.save, ...stored.save },
      recording: { ...defaults.recording, ...stored.recording },
      ui: { ...defaults.ui, ...stored.ui },
    };
  }

  /**
   * Get current settings
   */
  getSettings(): AppSettings {
    return { ...this.currentSettings };
  }

  /**
   * Update settings
   */
  updateSettings(updates: Partial<AppSettings>): void {
    // Deep merge updates with current settings
    this.currentSettings = {
      hotkeys: { ...this.currentSettings.hotkeys, ...updates.hotkeys },
      save: { ...this.currentSettings.save, ...updates.save },
      recording: { ...this.currentSettings.recording, ...updates.recording },
      ui: { ...this.currentSettings.ui, ...updates.ui },
    };

    this.saveSettings();
    this.emit('change', this.currentSettings);
  }

  /**
   * Save settings to store
   */
  private saveSettings(): void {
    this.store.set(SettingsManager.SETTINGS_KEY, this.currentSettings);
  }

  /**
   * Reset settings to defaults
   */
  resetToDefaults(): void {
    this.currentSettings = this.getDefaultSettings();
    this.saveSettings();
    this.emit('change', this.currentSettings);
  }

  /**
   * Get a specific setting by path (e.g., 'save.imageFormat')
   */
  getSetting(path: string): any {
    const keys = path.split('.');
    let value: any = this.currentSettings;

    for (const key of keys) {
      if (value && typeof value === 'object' && key in value) {
        value = value[key];
      } else {
        return undefined;
      }
    }

    return value;
  }

  /**
   * Validate settings
   */
  validateSettings(settings: Partial<AppSettings>): ValidationResult {
    const errors: string[] = [];

    // Validate image format
    if (settings.save?.imageFormat) {
      if (!['png', 'jpeg'].includes(settings.save.imageFormat)) {
        errors.push('Invalid image format');
      }
    }

    // Validate video format
    if (settings.save?.videoFormat) {
      if (!['webm', 'mp4'].includes(settings.save.videoFormat)) {
        errors.push('Invalid video format');
      }
    }

    // Validate frame rate
    if (settings.recording?.frameRate !== undefined) {
      if (settings.recording.frameRate <= 0 || settings.recording.frameRate > 120) {
        errors.push('Invalid frame rate (must be between 1 and 120)');
      }
    }

    // Validate bitrate
    if (settings.recording?.videoBitsPerSecond !== undefined) {
      if (settings.recording.videoBitsPerSecond <= 0) {
        errors.push('Invalid video bitrate (must be positive)');
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Export settings as JSON string
   */
  exportSettings(): string {
    return JSON.stringify(this.currentSettings, null, 2);
  }

  /**
   * Import settings from JSON string
   */
  importSettings(json: string): { success: boolean; error?: string } {
    try {
      const settings = JSON.parse(json);
      const validation = this.validateSettings(settings);

      if (!validation.valid) {
        return {
          success: false,
          error: `Invalid settings: ${validation.errors.join(', ')}`,
        };
      }

      this.updateSettings(settings);

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: `Failed to parse JSON: ${error}`,
      };
    }
  }
}
