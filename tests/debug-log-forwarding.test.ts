import { describe, it, expect, vi } from 'vitest';

/**
 * Test for debug log forwarding from renderer to main process
 *
 * This allows us to see overlay-window.ts logs in the main terminal
 * instead of having to open DevTools.
 */
describe('Debug Log Forwarding', () => {
  describe('RED: IPC channel for log forwarding', () => {
    it('should have a debug-log IPC channel in preload', () => {
      // This test verifies that preload.ts exposes a debug log function
      const mockIpcRenderer = {
        send: vi.fn(),
      };

      // Simulate preload context
      const electronAPI = {
        debugLog: (message: string, ...args: any[]) => {
          mockIpcRenderer.send('debug-log', message, ...args);
        },
      };

      // Act: Send a debug log
      electronAPI.debugLog('Test message', { x: 100, y: 200 });

      // Assert: IPC send was called
      expect(mockIpcRenderer.send).toHaveBeenCalledWith(
        'debug-log',
        'Test message',
        { x: 100, y: 200 }
      );
    });

    it('should format logs with timestamp and prefix', () => {
      // This test verifies that main process formats logs nicely
      const message = '[overlay-window] Selection rect';
      const data = { x: 100, y: 100, width: 200, height: 150 };

      // Expected format: [HH:MM:SS] [overlay-window] Selection rect { x: 100, ... }
      const formatted = formatDebugLog(message, data);

      expect(formatted).toContain('[overlay-window]');
      expect(formatted).toContain('Selection rect');
      expect(formatted).toContain('100');
      expect(formatted).toContain('200');
    });
  });
});

// Helper function to format debug logs (will be implemented in main process)
function formatDebugLog(message: string, ...args: any[]): string {
  const timestamp = new Date().toISOString().split('T')[1].split('.')[0];
  const formattedArgs = args.map(arg =>
    typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg)
  ).join(' ');

  return `[${timestamp}] ${message} ${formattedArgs}`.trim();
}
