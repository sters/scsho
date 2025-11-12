import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SettingsWindowManager } from '../src/renderer/settings-window';

describe('Settings Window', () => {
  let document: Document;

  beforeEach(() => {
    document = window.document;
    document.body.innerHTML = `
      <div class="settings-container">
        <h1>Settings</h1>

        <section class="settings-section">
          <h2>Hotkeys</h2>
          <div class="setting-item">
            <label for="hotkey-freeze">Freeze Capture:</label>
            <input type="text" id="hotkey-freeze" readonly />
            <button id="btn-record-freeze">Record</button>
          </div>
          <div class="setting-item">
            <label for="hotkey-quick">Quick Capture:</label>
            <input type="text" id="hotkey-quick" readonly />
            <button id="btn-record-quick">Record</button>
          </div>
          <div class="setting-item">
            <label for="hotkey-recording">Start Recording:</label>
            <input type="text" id="hotkey-recording" readonly />
            <button id="btn-record-recording">Record</button>
          </div>
        </section>

        <section class="settings-section">
          <h2>Save Settings</h2>
          <div class="setting-item">
            <label for="save-location">Default Save Location:</label>
            <input type="text" id="save-location" readonly />
            <button id="btn-browse-location">Browse...</button>
          </div>
          <div class="setting-item">
            <label for="image-format">Image Format:</label>
            <select id="image-format">
              <option value="png">PNG</option>
              <option value="jpeg">JPEG</option>
            </select>
          </div>
          <div class="setting-item">
            <label for="video-format">Video Format:</label>
            <select id="video-format">
              <option value="webm">WebM</option>
              <option value="mp4">MP4</option>
            </select>
          </div>
        </section>

        <section class="settings-section">
          <h2>Recording Settings</h2>
          <div class="setting-item">
            <label for="frame-rate">Frame Rate:</label>
            <input type="number" id="frame-rate" min="1" max="120" />
            <span>fps</span>
          </div>
          <div class="setting-item">
            <label for="bitrate">Video Bitrate:</label>
            <input type="number" id="bitrate" min="100000" step="100000" />
            <span>bps</span>
          </div>
          <div class="setting-item">
            <label for="audio-enabled">
              <input type="checkbox" id="audio-enabled" />
              Enable Audio Recording
            </label>
          </div>
        </section>

        <section class="settings-section">
          <h2>UI Settings</h2>
          <div class="setting-item">
            <label for="show-notifications">
              <input type="checkbox" id="show-notifications" />
              Show Notifications
            </label>
          </div>
          <div class="setting-item">
            <label for="auto-save">
              <input type="checkbox" id="auto-save" />
              Auto-save to Default Location
            </label>
          </div>
        </section>

        <div class="settings-actions">
          <button id="btn-save">Save</button>
          <button id="btn-reset">Reset to Defaults</button>
          <button id="btn-cancel">Cancel</button>
        </div>
      </div>
    `;
  });

  describe('Settings Window Manager', () => {
    it('should load settings into UI on init', async () => {
      const mockSettings = {
        hotkeys: {
          freezeCapture: 'CommandOrControl+Shift+5',
          quickCapture: 'CommandOrControl+Shift+4',
          startRecording: 'CommandOrControl+Shift+6',
        },
        save: {
          defaultLocation: '/Users/test/Desktop',
          imageFormat: 'png' as const,
          videoFormat: 'webm' as const,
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

      const mockIPC = {
        getSettings: vi.fn().mockResolvedValue(mockSettings),
        updateSettings: vi.fn(),
        resetSettings: vi.fn(),
        selectDirectory: vi.fn(),
        recordHotkey: vi.fn(),
        closeWindow: vi.fn(),
      };

      const manager = new SettingsWindowManager(mockIPC);

      await manager.init();

      const freezeInput = document.getElementById('hotkey-freeze') as HTMLInputElement;
      const quickInput = document.getElementById('hotkey-quick') as HTMLInputElement;
      const recordingInput = document.getElementById('hotkey-recording') as HTMLInputElement;
      const locationInput = document.getElementById('save-location') as HTMLInputElement;
      const imageFormat = document.getElementById('image-format') as HTMLSelectElement;
      const videoFormat = document.getElementById('video-format') as HTMLSelectElement;
      const frameRate = document.getElementById('frame-rate') as HTMLInputElement;
      const bitrate = document.getElementById('bitrate') as HTMLInputElement;
      const audioEnabled = document.getElementById('audio-enabled') as HTMLInputElement;
      const showNotifications = document.getElementById('show-notifications') as HTMLInputElement;
      const autoSave = document.getElementById('auto-save') as HTMLInputElement;

      expect(freezeInput.value).toBe('CommandOrControl+Shift+5');
      expect(quickInput.value).toBe('CommandOrControl+Shift+4');
      expect(recordingInput.value).toBe('CommandOrControl+Shift+6');
      expect(locationInput.value).toBe('/Users/test/Desktop');
      expect(imageFormat.value).toBe('png');
      expect(videoFormat.value).toBe('webm');
      expect(frameRate.value).toBe('30');
      expect(bitrate.value).toBe('2500000');
      expect(audioEnabled.checked).toBe(false);
      expect(showNotifications.checked).toBe(true);
      expect(autoSave.checked).toBe(false);
    });

    it('should save settings when save button is clicked', async () => {
      const mockSettings = {
        hotkeys: {
          freezeCapture: 'CommandOrControl+Shift+5',
          quickCapture: 'CommandOrControl+Shift+4',
          startRecording: 'CommandOrControl+Shift+6',
        },
        save: {
          defaultLocation: '/Users/test/Desktop',
          imageFormat: 'png' as const,
          videoFormat: 'webm' as const,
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

      const mockIPC = {
        getSettings: vi.fn().mockResolvedValue(mockSettings),
        updateSettings: vi.fn().mockResolvedValue(undefined),
        resetSettings: vi.fn(),
        selectDirectory: vi.fn(),
        recordHotkey: vi.fn(),
        closeWindow: vi.fn(),
      };

      const manager = new SettingsWindowManager(mockIPC);

      await manager.init();

      // Modify some settings
      const imageFormat = document.getElementById('image-format') as HTMLSelectElement;
      const frameRate = document.getElementById('frame-rate') as HTMLInputElement;
      imageFormat.value = 'jpeg';
      frameRate.value = '60';

      const saveBtn = document.getElementById('btn-save') as HTMLButtonElement;
      saveBtn.click();

      await new Promise(resolve => setTimeout(resolve, 0));

      expect(mockIPC.updateSettings).toHaveBeenCalledWith({
        hotkeys: mockSettings.hotkeys,
        save: {
          defaultLocation: '/Users/test/Desktop',
          imageFormat: 'jpeg',
          videoFormat: 'webm',
        },
        recording: {
          videoBitsPerSecond: 2500000,
          frameRate: 60,
          audioEnabled: false,
        },
        ui: {
          showNotifications: true,
          autoSaveToDefault: false,
        },
      });
    });

    it('should reset settings when reset button is clicked', async () => {
      const mockSettings = {
        hotkeys: {
          freezeCapture: 'CommandOrControl+Shift+5',
          quickCapture: 'CommandOrControl+Shift+4',
          startRecording: 'CommandOrControl+Shift+6',
        },
        save: {
          defaultLocation: '/Users/test/Desktop',
          imageFormat: 'png' as const,
          videoFormat: 'webm' as const,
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

      const mockIPC = {
        getSettings: vi.fn().mockResolvedValue(mockSettings),
        updateSettings: vi.fn(),
        resetSettings: vi.fn().mockResolvedValue(undefined),
        selectDirectory: vi.fn(),
        recordHotkey: vi.fn(),
        closeWindow: vi.fn(),
      };

      const manager = new SettingsWindowManager(mockIPC);

      await manager.init();

      const resetBtn = document.getElementById('btn-reset') as HTMLButtonElement;
      resetBtn.click();

      await new Promise(resolve => setTimeout(resolve, 0));

      expect(mockIPC.resetSettings).toHaveBeenCalled();
    });

    it('should close window when cancel button is clicked', async () => {
      const mockSettings = {
        hotkeys: {
          freezeCapture: 'CommandOrControl+Shift+5',
          quickCapture: 'CommandOrControl+Shift+4',
          startRecording: 'CommandOrControl+Shift+6',
        },
        save: {
          defaultLocation: '/Users/test/Desktop',
          imageFormat: 'png' as const,
          videoFormat: 'webm' as const,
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

      const mockIPC = {
        getSettings: vi.fn().mockResolvedValue(mockSettings),
        updateSettings: vi.fn(),
        resetSettings: vi.fn(),
        selectDirectory: vi.fn(),
        recordHotkey: vi.fn(),
        closeWindow: vi.fn(),
      };

      const manager = new SettingsWindowManager(mockIPC);

      await manager.init();

      const cancelBtn = document.getElementById('btn-cancel') as HTMLButtonElement;
      cancelBtn.click();

      expect(mockIPC.closeWindow).toHaveBeenCalled();
    });

    it('should open directory picker when browse button is clicked', async () => {
      const mockSettings = {
        hotkeys: {
          freezeCapture: 'CommandOrControl+Shift+5',
          quickCapture: 'CommandOrControl+Shift+4',
          startRecording: 'CommandOrControl+Shift+6',
        },
        save: {
          defaultLocation: '/Users/test/Desktop',
          imageFormat: 'png' as const,
          videoFormat: 'webm' as const,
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

      const mockIPC = {
        getSettings: vi.fn().mockResolvedValue(mockSettings),
        updateSettings: vi.fn(),
        resetSettings: vi.fn(),
        selectDirectory: vi.fn().mockResolvedValue('/Users/test/Documents'),
        recordHotkey: vi.fn(),
        closeWindow: vi.fn(),
      };

      const manager = new SettingsWindowManager(mockIPC);

      await manager.init();

      const browseBtn = document.getElementById('btn-browse-location') as HTMLButtonElement;
      browseBtn.click();

      await new Promise(resolve => setTimeout(resolve, 0));

      expect(mockIPC.selectDirectory).toHaveBeenCalled();

      const locationInput = document.getElementById('save-location') as HTMLInputElement;
      expect(locationInput.value).toBe('/Users/test/Documents');
    });

    it('should record hotkey when record button is clicked', async () => {
      const mockSettings = {
        hotkeys: {
          freezeCapture: 'CommandOrControl+Shift+5',
          quickCapture: 'CommandOrControl+Shift+4',
          startRecording: 'CommandOrControl+Shift+6',
        },
        save: {
          defaultLocation: '/Users/test/Desktop',
          imageFormat: 'png' as const,
          videoFormat: 'webm' as const,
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

      const mockIPC = {
        getSettings: vi.fn().mockResolvedValue(mockSettings),
        updateSettings: vi.fn(),
        resetSettings: vi.fn(),
        selectDirectory: vi.fn(),
        recordHotkey: vi.fn().mockResolvedValue('CommandOrControl+Shift+X'),
        closeWindow: vi.fn(),
      };

      const manager = new SettingsWindowManager(mockIPC);

      await manager.init();

      const recordBtn = document.getElementById('btn-record-freeze') as HTMLButtonElement;
      const freezeInput = document.getElementById('hotkey-freeze') as HTMLInputElement;

      // Click record button
      recordBtn.click();

      await new Promise(resolve => setTimeout(resolve, 0));

      // Check that button changed
      expect(recordBtn.textContent).toBe('Press keys...');
      expect(recordBtn.disabled).toBe(true);
      expect(freezeInput.value).toBe('Press key combination...');

      // Simulate key press (Ctrl/Cmd + Shift + X)
      const event = new KeyboardEvent('keydown', {
        key: 'X',
        ctrlKey: true,
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      });

      freezeInput.dispatchEvent(event);

      await new Promise(resolve => setTimeout(resolve, 0));

      // Check that hotkey was recorded
      expect(freezeInput.value).toBe('CommandOrControl+Shift+X');
      expect(recordBtn.textContent).toBe('Record');
      expect(recordBtn.disabled).toBe(false);
    });
  });
});
