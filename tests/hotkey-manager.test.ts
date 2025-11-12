import { describe, it, expect, vi, beforeEach } from 'vitest';
import { HotkeyManager } from '../src/main/hotkey-manager';

// Mock Electron's globalShortcut
const mockGlobalShortcut = {
  register: vi.fn(),
  unregister: vi.fn(),
  isRegistered: vi.fn(),
  unregisterAll: vi.fn(),
};

describe('HotkeyManager', () => {
  let hotkeyManager: HotkeyManager;

  beforeEach(() => {
    vi.clearAllMocks();
    hotkeyManager = new HotkeyManager(mockGlobalShortcut as any);

    // Setup default mock behavior
    mockGlobalShortcut.register.mockReturnValue(true);
    mockGlobalShortcut.isRegistered.mockReturnValue(false);
  });

  describe('registerHotkey', () => {
    it('should register a hotkey successfully', () => {
      const accelerator = 'CommandOrControl+Shift+5';
      const callback = vi.fn();

      const result = hotkeyManager.registerHotkey(accelerator, callback);

      expect(result).toBe(true);
      expect(mockGlobalShortcut.register).toHaveBeenCalledWith(accelerator, expect.any(Function));
    });

    it('should call the callback when hotkey is triggered', () => {
      const accelerator = 'CommandOrControl+Shift+5';
      const callback = vi.fn();

      // Capture the registered callback
      let registeredCallback: () => void;
      mockGlobalShortcut.register.mockImplementation((acc, cb) => {
        registeredCallback = cb;
        return true;
      });

      hotkeyManager.registerHotkey(accelerator, callback);

      // Simulate hotkey press
      registeredCallback!();

      expect(callback).toHaveBeenCalled();
    });

    it('should return false if registration fails', () => {
      mockGlobalShortcut.register.mockReturnValue(false);

      const accelerator = 'CommandOrControl+Shift+5';
      const callback = vi.fn();

      const result = hotkeyManager.registerHotkey(accelerator, callback);

      expect(result).toBe(false);
    });

    it('should not register duplicate hotkeys', () => {
      mockGlobalShortcut.isRegistered.mockReturnValue(true);

      const accelerator = 'CommandOrControl+Shift+5';
      const callback = vi.fn();

      const result = hotkeyManager.registerHotkey(accelerator, callback);

      expect(result).toBe(false);
      expect(mockGlobalShortcut.register).not.toHaveBeenCalled();
    });
  });

  describe('unregisterHotkey', () => {
    it('should unregister a hotkey', () => {
      const accelerator = 'CommandOrControl+Shift+5';

      hotkeyManager.unregisterHotkey(accelerator);

      expect(mockGlobalShortcut.unregister).toHaveBeenCalledWith(accelerator);
    });
  });

  describe('unregisterAll', () => {
    it('should unregister all hotkeys', () => {
      hotkeyManager.unregisterAll();

      expect(mockGlobalShortcut.unregisterAll).toHaveBeenCalled();
    });
  });

  describe('isRegistered', () => {
    it('should check if a hotkey is registered', () => {
      mockGlobalShortcut.isRegistered.mockReturnValue(true);

      const accelerator = 'CommandOrControl+Shift+5';
      const result = hotkeyManager.isRegistered(accelerator);

      expect(result).toBe(true);
      expect(mockGlobalShortcut.isRegistered).toHaveBeenCalledWith(accelerator);
    });
  });

  describe('getRegisteredHotkeys', () => {
    it('should return list of registered hotkeys', () => {
      const accelerator1 = 'CommandOrControl+Shift+5';
      const accelerator2 = 'CommandOrControl+Shift+4';
      const callback = vi.fn();

      hotkeyManager.registerHotkey(accelerator1, callback);
      hotkeyManager.registerHotkey(accelerator2, callback);

      const hotkeys = hotkeyManager.getRegisteredHotkeys();

      expect(hotkeys).toContain(accelerator1);
      expect(hotkeys).toContain(accelerator2);
      expect(hotkeys).toHaveLength(2);
    });
  });
});
