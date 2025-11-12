import { contextBridge, ipcRenderer } from 'electron';

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Screen capture APIs
  getSources: () => ipcRenderer.invoke('screen:getSources'),
  captureScreen: (sourceId: string) => ipcRenderer.invoke('screen:capture', sourceId),
  captureArea: (sourceId: string, area: { x: number; y: number; width: number; height: number }) =>
    ipcRenderer.invoke('screen:captureArea', sourceId, area),

  // Recording APIs
  startRecording: (sourceId: string, options?: any) => ipcRenderer.invoke('recording:start', sourceId, options),
  stopRecording: () => ipcRenderer.invoke('recording:stop'),

  // Hotkey APIs
  registerHotkey: (accelerator: string, callback: () => void) => {
    const channel = `hotkey:${accelerator}`;
    ipcRenderer.on(channel, callback);
    return () => ipcRenderer.removeListener(channel, callback);
  },

  // Freeze window APIs
  onFreezeImage: (callback: (imageBuffer: Buffer) => void) => {
    ipcRenderer.on('freeze:image', (event, imageBuffer) => callback(imageBuffer));
  },
  captureSelection: (rect: { x: number; y: number; width: number; height: number }) => {
    ipcRenderer.send('freeze:capture-selection', rect);
  },
  copyToClipboard: (rect: { x: number; y: number; width: number; height: number }) => {
    ipcRenderer.send('freeze:copy-to-clipboard', rect);
  },
  closeFreeze: () => {
    ipcRenderer.send('freeze:close');
  },

  // Overlay window APIs
  sendAreaSelected: (area: { x: number; y: number; width: number; height: number }) => {
    ipcRenderer.send('overlay:area-selected', area);
  },
  cancelAreaSelection: () => {
    ipcRenderer.send('overlay:cancel');
  },
  saveAreaCapture: (area: { x: number; y: number; width: number; height: number }) => {
    ipcRenderer.send('overlay:save-capture', area);
  },
  copyAreaCapture: (area: { x: number; y: number; width: number; height: number }) => {
    ipcRenderer.send('overlay:copy-capture', area);
  },
  onWindowOffset: (callback: (offset: number) => void) => {
    ipcRenderer.on('overlay:window-offset', (event, offset) => callback(offset));
  },

  // Debug log forwarding
  debugLog: (message: string, ...args: any[]) => {
    ipcRenderer.send('debug-log', message, ...args);
  },
});
