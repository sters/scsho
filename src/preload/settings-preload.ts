import { contextBridge, ipcRenderer } from 'electron';
import type { AppSettings } from '../main/settings-manager';

contextBridge.exposeInMainWorld('settingsAPI', {
  getSettings: (): Promise<AppSettings> => ipcRenderer.invoke('settings:get'),
  updateSettings: (settings: AppSettings): Promise<void> => ipcRenderer.invoke('settings:update', settings),
  resetSettings: (): Promise<AppSettings> => ipcRenderer.invoke('settings:reset'),
  selectDirectory: (): Promise<string | null> => ipcRenderer.invoke('settings:selectDirectory'),
  recordHotkey: (): Promise<string | null> => ipcRenderer.invoke('settings:recordHotkey'),
  closeWindow: () => ipcRenderer.invoke('settings:close'),
});

declare global {
  interface Window {
    settingsAPI: {
      getSettings(): Promise<AppSettings>;
      updateSettings(settings: AppSettings): Promise<void>;
      resetSettings(): Promise<AppSettings>;
      selectDirectory(): Promise<string | null>;
      recordHotkey(): Promise<string | null>;
      closeWindow(): void;
    };
  }
}
