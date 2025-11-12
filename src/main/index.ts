import { app, BrowserWindow, ipcMain, globalShortcut, desktopCapturer, dialog, clipboard, nativeImage, Tray, Menu, screen, Notification } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import Store from 'electron-store';
import { ScreenCapture, type DesktopCapturer as IDesktopCapturer, type Screen as IScreen } from './screen-capture.js';
import { ScreenRecorder } from './screen-recorder.js';
import { HotkeyManager } from './hotkey-manager.js';
import { HotkeyRecorder } from './hotkey-recorder.js';
import { ScreenFreeze } from './screen-freeze.js';
import { AreaCaptureOverlay } from './area-capture-overlay.js';
import { createFileSaver } from './file-saver-factory.js';
import { SettingsManager } from './settings-manager.js';
import { ClipboardManager } from './clipboard-manager.js';
import { NotificationManager } from './notification-manager.js';
import { CaptureHandler } from './capture-handler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let settingsWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isRecording: boolean = false;

// Initialize services
const store = new Store();
const settingsManager = new SettingsManager(store);
const screenCapture = new ScreenCapture(
  desktopCapturer as unknown as IDesktopCapturer,
  screen as unknown as IScreen
);
const screenRecorder = new ScreenRecorder();
const hotkeyManager = new HotkeyManager(globalShortcut);
const hotkeyRecorder = new HotkeyRecorder(globalShortcut);
const screenFreeze = new ScreenFreeze(screenCapture, BrowserWindow);
const areaCaptureOverlay = new AreaCaptureOverlay(screenCapture, BrowserWindow, screen as unknown as any);
const fileSaver = createFileSaver();
const clipboardManager = new ClipboardManager(clipboard, nativeImage);
const notificationManager = new NotificationManager((options) => new Notification(options));
const captureHandler = new CaptureHandler(fileSaver, notificationManager);

function createWindow() {
  // Don't create main window for tray-only app
  // mainWindow will be null, app runs in background with tray icon only

  // Note: Dock icon is hidden in app.whenReady() after setting the icon
}

function createSettingsWindow() {
  if (settingsWindow) {
    settingsWindow.focus();
    return;
  }

  settingsWindow = new BrowserWindow({
    width: 700,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, '../preload/settings-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    title: 'Settings - scsho',
    resizable: false,
  });

  // Load the settings window
  if (process.env.VITE_DEV_SERVER_URL) {
    settingsWindow.loadURL(`${process.env.VITE_DEV_SERVER_URL}/src/renderer/settings-window.html`);
  } else {
    settingsWindow.loadFile(path.join(__dirname, '../renderer/settings-window.html'));
  }

  settingsWindow.on('closed', () => {
    settingsWindow = null;
  });
}

// IPC Handlers
function setupIPCHandlers() {
  // Screen capture handlers
  ipcMain.handle('screen:getSources', async () => {
    return await screenCapture.getSources();
  });

  ipcMain.handle('screen:capture', async (event, sourceId: string) => {
    return await screenCapture.captureScreen(sourceId);
  });

  ipcMain.handle('screen:captureArea', async (event, sourceId: string, area) => {
    return await screenCapture.captureArea(sourceId, area);
  });

  // Recording handlers
  ipcMain.handle('recording:start', async (event, sourceId: string, options) => {
    const settings = settingsManager.getSettings();
    const recordingOptions = {
      videoBitsPerSecond: settings.recording.videoBitsPerSecond,
      frameRate: settings.recording.frameRate,
      ...options, // Allow override from caller
    };
    return await screenRecorder.startRecording(sourceId, recordingOptions);
  });

  ipcMain.handle('recording:stop', async () => {
    return await screenRecorder.stopRecording();
  });

  // Hotkey handlers
  ipcMain.handle('hotkey:register', (event, accelerator: string) => {
    return hotkeyManager.registerHotkey(accelerator, () => {
      event.sender.send(`hotkey:${accelerator}`);
    });
  });

  ipcMain.handle('hotkey:unregister', (event, accelerator: string) => {
    hotkeyManager.unregisterHotkey(accelerator);
  });

  // File save handlers
  ipcMain.handle('file:saveImage', async (event, imageData: Buffer, options) => {
    return await fileSaver.saveImage(imageData, options);
  });

  ipcMain.handle('file:saveVideo', async (event, videoBlob: Blob, options) => {
    return await fileSaver.saveVideo(videoBlob, options);
  });

  ipcMain.handle('file:saveToDefault', async (event, data: Buffer, type: 'image' | 'video', options) => {
    return await fileSaver.saveToDefaultLocation(data, type, options);
  });

  // Freeze capture handlers
  ipcMain.on('freeze:capture-selection', async (event, rect) => {
    try {
      const imageData = await screenFreeze.captureFromFrozen(rect);
      const settings = settingsManager.getSettings();
      const savedPath = await captureHandler.saveImage(imageData, settings);
      if (savedPath) {
        console.log('Screenshot saved to:', savedPath);
      }
    } catch (error) {
      console.error('Failed to save screenshot:', error);
      notificationManager.showError('Failed to save screenshot');
    }
  });

  ipcMain.on('freeze:close', () => {
    screenFreeze.unfreezeScreen();
  });

  ipcMain.on('freeze:cancel', () => {
    screenFreeze.unfreezeScreen();
  });

  ipcMain.on('freeze:copy-to-clipboard', async (event, rect) => {
    try {
      console.log('freeze:copy-to-clipboard received rect:', rect);
      const imageData = await screenFreeze.captureFromFrozen(rect);
      clipboardManager.copyImage(imageData);
      console.log('Screenshot copied to clipboard');
      notificationManager.showClipboardSuccess();
      screenFreeze.unfreezeScreen();
    } catch (error) {
      console.error('Failed to copy screenshot to clipboard:', error);
      notificationManager.showError('Failed to copy screenshot to clipboard');
    }
  });

  // Overlay capture handlers
  ipcMain.on('overlay:area-selected', async (event, area) => {
    try {
      await areaCaptureOverlay.handleAreaSelected(area);
    } catch (error) {
      console.error('Failed to handle area selection:', error);
    }
  });

  ipcMain.on('overlay:cancel', () => {
    areaCaptureOverlay.handleCancel();
  });

  ipcMain.on('overlay:save-capture', async (event, area) => {
    try {
      await areaCaptureOverlay.handleAreaSelected(area);
      // The handleAreaSelected method will capture the area and close the overlay
      // The Quick Capture menu handler will then save the captured image
    } catch (error) {
      console.error('Failed to save area capture:', error);
      areaCaptureOverlay.closeOverlay();
    }
  });

  ipcMain.on('overlay:copy-capture', async (event, area) => {
    try {
      const sources = await screenCapture.getSources();
      if (sources.length > 0) {
        // STEP 1: Close overlay FIRST to avoid capturing overlay UI
        areaCaptureOverlay.closeOverlay();

        // STEP 2: Wait for overlay to disappear
        await new Promise(resolve => setTimeout(resolve, 150));

        // STEP 3: Now capture the area (without overlay UI)
        const imageData = await screenCapture.captureArea(sources[0].id, area);
        clipboardManager.copyImage(imageData);
        console.log('Area capture copied to clipboard');
        notificationManager.showClipboardSuccess();
      } else {
        areaCaptureOverlay.closeOverlay();
      }
    } catch (error) {
      console.error('Failed to copy area capture:', error);
      notificationManager.showError('Failed to copy area capture to clipboard');
      areaCaptureOverlay.closeOverlay();
    }
  });

  // Debug log forwarding from renderer process
  ipcMain.on('debug-log', (event, message: string, ...args: any[]) => {
    const timestamp = new Date().toISOString().split('T')[1].split('.')[0];
    const formattedArgs = args.map(arg =>
      typeof arg === 'object' ? JSON.stringify(arg) : String(arg)
    ).join(' ');
    console.log(`[${timestamp}] [RENDERER] ${message}`, formattedArgs || '');
  });

  // Settings handlers
  ipcMain.handle('settings:get', async () => {
    return settingsManager.getSettings();
  });

  ipcMain.handle('settings:update', async (event, settings) => {
    settingsManager.updateSettings(settings);
  });

  ipcMain.handle('settings:reset', async () => {
    settingsManager.resetToDefaults();
    return settingsManager.getSettings();
  });

  ipcMain.handle('settings:selectDirectory', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory'],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    return result.filePaths[0];
  });

  ipcMain.handle('settings:recordHotkey', async (event) => {
    return new Promise<string | null>((resolve) => {
      // Start recording hotkey
      hotkeyRecorder.startRecording((accelerator) => {
        // Send the recorded key to the settings window
        event.sender.send('hotkey:recorded', accelerator);
      });

      // Listen for stop recording request
      const stopHandler = () => {
        const result = hotkeyRecorder.stopRecording();
        ipcMain.removeListener('settings:stopRecordingHotkey', stopHandler);
        resolve(result);
      };

      // Listen for cancel request
      const cancelHandler = () => {
        hotkeyRecorder.cancel();
        ipcMain.removeListener('settings:cancelRecordingHotkey', cancelHandler);
        ipcMain.removeListener('settings:stopRecordingHotkey', stopHandler);
        resolve(null);
      };

      ipcMain.once('settings:stopRecordingHotkey', stopHandler);
      ipcMain.once('settings:cancelRecordingHotkey', cancelHandler);

      // Auto-stop after 10 seconds
      setTimeout(() => {
        if (hotkeyRecorder.isRecording()) {
          hotkeyRecorder.cancel();
          ipcMain.removeListener('settings:stopRecordingHotkey', stopHandler);
          ipcMain.removeListener('settings:cancelRecordingHotkey', cancelHandler);
          resolve(null);
        }
      }, 10000);
    });
  });

  ipcMain.handle('settings:close', () => {
    if (settingsWindow) {
      settingsWindow.close();
    }
  });

  ipcMain.handle('settings:open', () => {
    createSettingsWindow();
  });

  // Clipboard handlers
  ipcMain.handle('clipboard:copyImage', async (event, imageData: Buffer) => {
    clipboardManager.copyImage(imageData);
    return true;
  });

  ipcMain.handle('clipboard:hasImage', () => {
    return clipboardManager.hasImage();
  });

  ipcMain.handle('clipboard:getImage', () => {
    return clipboardManager.getImage();
  });

  ipcMain.handle('clipboard:clear', () => {
    clipboardManager.clear();
  });
}

function createTray() {
  // Destroy existing tray if it exists to avoid duplicate icons
  if (tray) {
    tray.destroy();
    tray = null;
  }

  // Load tray icon
  const iconPath = path.join(__dirname, '../../assets/tray-icon.png');
  let icon = nativeImage.createFromPath(iconPath);

  // Resize to appropriate size for tray first
  icon = icon.resize({ width: 16, height: 16 });

  // For macOS, mark as template icon for automatic dark/light mode adaptation
  // Template images should be black with transparency, macOS will handle the colors
  if (process.platform === 'darwin') {
    icon.setTemplateImage(true);
  }

  tray = new Tray(icon);

  const settings = settingsManager.getSettings();

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'scsho - Screen Capture',
      enabled: false,
    },
    { type: 'separator' },
    {
      label: 'Freeze Capture',
      accelerator: settings.hotkeys.freezeCapture,
      click: async () => {
        try {
          const sources = await screenCapture.getSources();
          if (sources.length > 0) {
            await screenFreeze.freezeScreen(sources[0].id);
          }
        } catch (error) {
          console.error('Failed to freeze screen:', error);
        }
      },
    },
    {
      label: 'Quick Capture',
      accelerator: settings.hotkeys.quickCapture,
      click: async () => {
        try {
          const sources = await screenCapture.getSources();
          if (sources.length > 0) {
            await areaCaptureOverlay.showOverlay(sources[0].id);
            const imageData = await areaCaptureOverlay.waitForCapture();

            if (imageData) {
              const savedPath = await captureHandler.saveImage(imageData, settings);
              if (savedPath) {
                console.log('Screenshot saved to:', savedPath);
              }
            }
          }
        } catch (error) {
          console.error('Failed to capture screen:', error);
        }
      },
    },
    {
      label: isRecording ? 'Stop Recording' : 'Start Recording',
      accelerator: settings.hotkeys.startRecording,
      click: async () => {
        try {
          if (isRecording) {
            const videoData = await screenRecorder.stopRecording();
            isRecording = false;

            const savedPath = await captureHandler.saveVideo(videoData, settings);
            if (savedPath) {
              console.log('Recording saved to:', savedPath);
            }
          } else {
            const sources = await screenCapture.getSources();
            if (sources.length > 0) {
              await screenRecorder.startRecording(sources[0].id, {
                videoBitsPerSecond: settings.recording.videoBitsPerSecond,
                frameRate: settings.recording.frameRate,
              });
              isRecording = true;
              console.log('Recording started');
            }
          }

          // Update tray menu
          createTray();
        } catch (error) {
          console.error('Failed to start/stop recording:', error);
          isRecording = false;
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Settings...',
      click: () => {
        createSettingsWindow();
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      accelerator: 'CommandOrControl+Q',
      click: () => {
        app.quit();
      },
    },
  ]);

  tray.setToolTip('scsho - Screen Capture Tool');
  tray.setContextMenu(contextMenu);

  // Handle clicks
  tray.on('click', () => {
    tray?.popUpContextMenu();
  });
}

function applySettings() {
  const settings = settingsManager.getSettings();

  // Update FileSaver default location
  fileSaver.setDefaultSaveLocation(settings.save.defaultLocation);

  // Unregister all existing hotkeys first
  hotkeyManager.unregisterAll();

  // Register freeze capture hotkey
  hotkeyManager.registerHotkey(settings.hotkeys.freezeCapture, async () => {
    console.log('Freeze capture hotkey pressed');
    try {
      const sources = await screenCapture.getSources();
      if (sources.length > 0) {
        await screenFreeze.freezeScreen(sources[0].id);
      }
    } catch (error) {
      console.error('Failed to freeze screen:', error);
    }
  });

  // Register quick capture hotkey (area selection screenshot)
  hotkeyManager.registerHotkey(settings.hotkeys.quickCapture, async () => {
    console.log('Quick capture hotkey pressed');
    try {
      const sources = await screenCapture.getSources();
      if (sources.length > 0) {
        await areaCaptureOverlay.showOverlay(sources[0].id);
        const imageData = await areaCaptureOverlay.waitForCapture();

        if (imageData) {
          const savedPath = await captureHandler.saveImage(imageData, settings);
          if (savedPath) {
            console.log('Screenshot saved to:', savedPath);
          }
        }
      }
    } catch (error) {
      console.error('Failed to capture screen:', error);
    }
  });

  // Register start/stop recording hotkey
  hotkeyManager.registerHotkey(settings.hotkeys.startRecording, async () => {
    console.log('Start/Stop recording hotkey pressed');
    try {
      if (isRecording) {
        // Stop recording
        const videoData = await screenRecorder.stopRecording();
        isRecording = false;

        const savedPath = await captureHandler.saveVideo(videoData, settings);
        if (savedPath) {
          console.log('Recording saved to:', savedPath);
        }
      } else {
        // Start recording
        const sources = await screenCapture.getSources();
        if (sources.length > 0) {
          await screenRecorder.startRecording(sources[0].id, {
            videoBitsPerSecond: settings.recording.videoBitsPerSecond,
            frameRate: settings.recording.frameRate,
          });
          isRecording = true;
          console.log('Recording started');
        }
      }

      // Update tray menu to reflect recording state
      if (tray) {
        createTray();
      }
    } catch (error) {
      console.error('Failed to start/stop recording:', error);
      isRecording = false;
    }
  });

  // Recreate tray menu with updated settings
  if (tray) {
    createTray();
  }
}

app.whenReady().then(() => {
  setupIPCHandlers();

  // Set app name and icon for notifications on macOS
  if (process.platform === 'darwin') {
    app.setName('scsho');
    const appIconPath = path.join(__dirname, '../../assets/tray-icon-original.png');
    const appIcon = nativeImage.createFromPath(appIconPath);

    // Resize icon for notifications (macOS expects larger icons)
    const resizedIcon = appIcon.resize({ width: 512, height: 512 });
    if (app.dock) {
      app.dock.setIcon(resizedIcon);
      // Hide dock icon after setting
      app.dock.hide();
    }
  }

  createWindow();
  createTray();

  // Apply initial settings
  applySettings();

  // Re-apply settings when they change
  settingsManager.on('change', () => {
    applySettings();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  // Unregister all hotkeys
  hotkeyManager.unregisterAll();
});
