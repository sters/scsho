import { SettingsWindowManager } from './settings-window.ts';

// Initialize the settings window when DOM is ready
document.addEventListener('DOMContentLoaded', async () => {
  // Get IPC bridge from preload script
  const ipc = window.settingsAPI;

  if (!ipc) {
    console.error('Settings API not available');
    return;
  }

  const manager = new SettingsWindowManager(ipc);
  await manager.init();
});
