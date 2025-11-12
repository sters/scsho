import { AppSettings } from '../main/settings-manager';

export interface SettingsIPC {
  getSettings(): Promise<AppSettings>;
  updateSettings(settings: AppSettings): Promise<void>;
  resetSettings(): Promise<AppSettings>;
  selectDirectory(): Promise<string | null>;
  recordHotkey(): Promise<string | null>;
  closeWindow(): void;
}

export class SettingsWindowManager {
  private currentSettings: AppSettings | null = null;
  private ipc: SettingsIPC;

  constructor(ipc: SettingsIPC) {
    this.ipc = ipc;
  }

  async init(): Promise<void> {
    // Load current settings
    this.currentSettings = await this.ipc.getSettings();

    // Populate UI with current settings
    this.populateUI();

    // Set up event listeners
    this.setupEventListeners();
  }

  private populateUI(): void {
    if (!this.currentSettings) return;

    // Hotkeys
    this.setInputValue('hotkey-freeze', this.currentSettings.hotkeys.freezeCapture);
    this.setInputValue('hotkey-quick', this.currentSettings.hotkeys.quickCapture);
    this.setInputValue('hotkey-recording', this.currentSettings.hotkeys.startRecording);

    // Save settings
    this.setInputValue('save-location', this.currentSettings.save.defaultLocation);
    this.setSelectValue('image-format', this.currentSettings.save.imageFormat);
    this.setSelectValue('video-format', this.currentSettings.save.videoFormat);

    // Recording settings
    this.setInputValue('frame-rate', this.currentSettings.recording.frameRate.toString());
    this.setInputValue('bitrate', this.currentSettings.recording.videoBitsPerSecond.toString());
    this.setCheckboxValue('audio-enabled', this.currentSettings.recording.audioEnabled);

    // UI settings
    this.setCheckboxValue('show-notifications', this.currentSettings.ui.showNotifications);
    this.setCheckboxValue('auto-save', this.currentSettings.ui.autoSaveToDefault);
  }

  private setupEventListeners(): void {
    // Save button
    const saveBtn = document.getElementById('btn-save');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => this.handleSave());
    }

    // Reset button
    const resetBtn = document.getElementById('btn-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => this.handleReset());
    }

    // Cancel button
    const cancelBtn = document.getElementById('btn-cancel');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => this.handleCancel());
    }

    // Browse button
    const browseBtn = document.getElementById('btn-browse-location');
    if (browseBtn) {
      browseBtn.addEventListener('click', () => this.handleBrowse());
    }

    // Hotkey record buttons
    const recordFreezeBtn = document.getElementById('btn-record-freeze');
    if (recordFreezeBtn) {
      recordFreezeBtn.addEventListener('click', () => this.handleRecordHotkey('freeze'));
    }

    const recordQuickBtn = document.getElementById('btn-record-quick');
    if (recordQuickBtn) {
      recordQuickBtn.addEventListener('click', () => this.handleRecordHotkey('quick'));
    }

    const recordRecordingBtn = document.getElementById('btn-record-recording');
    if (recordRecordingBtn) {
      recordRecordingBtn.addEventListener('click', () => this.handleRecordHotkey('recording'));
    }
  }

  private async handleSave(): Promise<void> {
    const settings = this.collectSettings();
    await this.ipc.updateSettings(settings);
  }

  private async handleReset(): Promise<void> {
    const defaultSettings = await this.ipc.resetSettings();
    this.currentSettings = defaultSettings;
    this.populateUI();
  }

  private handleCancel(): void {
    this.ipc.closeWindow();
  }

  private async handleBrowse(): Promise<void> {
    const directory = await this.ipc.selectDirectory();
    if (directory) {
      this.setInputValue('save-location', directory);
    }
  }

  private async handleRecordHotkey(type: 'freeze' | 'quick' | 'recording'): Promise<void> {
    const btnId = `btn-record-${type}`;
    const inputId = `hotkey-${type}`;

    const btn = document.getElementById(btnId) as HTMLButtonElement;
    const input = document.getElementById(inputId) as HTMLInputElement;
    if (!btn || !input) return;

    // Change button text to indicate recording
    const originalText = btn.textContent;
    btn.textContent = 'Press keys...';
    btn.disabled = true;

    // Focus input and listen for key combination
    input.focus();
    input.value = 'Press key combination...';

    const keyHandler = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      // Build accelerator string
      const parts: string[] = [];

      if (e.ctrlKey || e.metaKey) {
        parts.push('CommandOrControl');
      }
      if (e.altKey) {
        parts.push('Alt');
      }
      if (e.shiftKey) {
        parts.push('Shift');
      }

      // Add the key (ignore modifier keys themselves)
      if (!['Control', 'Meta', 'Alt', 'Shift'].includes(e.key)) {
        parts.push(e.key.toUpperCase());
      }

      if (parts.length > 1) {
        // We have a valid combination
        const accelerator = parts.join('+');
        input.value = accelerator;

        // Remove listener
        input.removeEventListener('keydown', keyHandler);

        // Restore button
        btn.textContent = originalText;
        btn.disabled = false;
      }
    };

    input.addEventListener('keydown', keyHandler);

    // Cancel on Escape or blur
    const cancelHandler = () => {
      input.removeEventListener('keydown', keyHandler);
      input.removeEventListener('blur', cancelHandler);
      input.value = this.getInputValue(inputId);
      btn.textContent = originalText;
      btn.disabled = false;
    };

    input.addEventListener('blur', cancelHandler, { once: true });
  }

  private collectSettings(): AppSettings {
    return {
      hotkeys: {
        freezeCapture: this.getInputValue('hotkey-freeze'),
        quickCapture: this.getInputValue('hotkey-quick'),
        startRecording: this.getInputValue('hotkey-recording'),
      },
      save: {
        defaultLocation: this.getInputValue('save-location'),
        imageFormat: this.getSelectValue('image-format') as 'png' | 'jpeg',
        videoFormat: this.getSelectValue('video-format') as 'webm' | 'mp4',
      },
      recording: {
        videoBitsPerSecond: parseInt(this.getInputValue('bitrate'), 10),
        frameRate: parseInt(this.getInputValue('frame-rate'), 10),
        audioEnabled: this.getCheckboxValue('audio-enabled'),
      },
      ui: {
        showNotifications: this.getCheckboxValue('show-notifications'),
        autoSaveToDefault: this.getCheckboxValue('auto-save'),
      },
    };
  }

  private setInputValue(id: string, value: string): void {
    const element = document.getElementById(id) as HTMLInputElement;
    if (element) {
      element.value = value;
    }
  }

  private getInputValue(id: string): string {
    const element = document.getElementById(id) as HTMLInputElement;
    return element ? element.value : '';
  }

  private setSelectValue(id: string, value: string): void {
    const element = document.getElementById(id) as HTMLSelectElement;
    if (element) {
      element.value = value;
    }
  }

  private getSelectValue(id: string): string {
    const element = document.getElementById(id) as HTMLSelectElement;
    return element ? element.value : '';
  }

  private setCheckboxValue(id: string, value: boolean): void {
    const element = document.getElementById(id) as HTMLInputElement;
    if (element) {
      element.checked = value;
    }
  }

  private getCheckboxValue(id: string): boolean {
    const element = document.getElementById(id) as HTMLInputElement;
    return element ? element.checked : false;
  }
}
