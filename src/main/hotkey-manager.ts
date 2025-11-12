export interface GlobalShortcut {
  register(accelerator: string, callback: () => void): boolean;
  unregister(accelerator: string): void;
  isRegistered(accelerator: string): boolean;
  unregisterAll(): void;
}

export class HotkeyManager {
  private registeredHotkeys: Map<string, () => void> = new Map();

  constructor(private globalShortcut: GlobalShortcut) {}

  /**
   * Register a global hotkey
   */
  registerHotkey(accelerator: string, callback: () => void): boolean {
    // Check if already registered
    if (this.globalShortcut.isRegistered(accelerator)) {
      return false;
    }

    const success = this.globalShortcut.register(accelerator, callback);

    if (success) {
      this.registeredHotkeys.set(accelerator, callback);
    }

    return success;
  }

  /**
   * Unregister a global hotkey
   */
  unregisterHotkey(accelerator: string): void {
    this.globalShortcut.unregister(accelerator);
    this.registeredHotkeys.delete(accelerator);
  }

  /**
   * Unregister all hotkeys
   */
  unregisterAll(): void {
    this.globalShortcut.unregisterAll();
    this.registeredHotkeys.clear();
  }

  /**
   * Check if a hotkey is registered
   */
  isRegistered(accelerator: string): boolean {
    return this.globalShortcut.isRegistered(accelerator);
  }

  /**
   * Get list of all registered hotkeys
   */
  getRegisteredHotkeys(): string[] {
    return Array.from(this.registeredHotkeys.keys());
  }
}
