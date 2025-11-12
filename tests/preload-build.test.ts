import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { execSync } from 'child_process';

describe('Preload Build Tests', () => {
  const preloadPath = join(__dirname, '../dist/preload/index.js');
  const settingsPreloadPath = join(__dirname, '../dist/preload/settings-preload.js');

  // Build before running tests
  beforeAll(() => {
    // Only build if files don't exist or are outdated
    if (!existsSync(preloadPath) || !existsSync(settingsPreloadPath)) {
      console.log('Building preload scripts for testing...');
      execSync('npm run build', { stdio: 'inherit', cwd: join(__dirname, '..') });
    }
  }, 30000); // 30 second timeout for build

  it('should build preload/index.js in CommonJS format', () => {
    // Check if file exists
    expect(existsSync(preloadPath)).toBe(true);

    // Read file content
    const content = readFileSync(preloadPath, 'utf-8');

    // Should start with "use strict" (CJS indicator)
    expect(content).toMatch(/^"use strict";/);

    // Should use require() instead of import
    expect(content).toContain('require("electron")');
    expect(content).not.toContain('import {');
    expect(content).not.toContain('from "electron"');

    // Should expose electronAPI
    expect(content).toContain('exposeInMainWorld');
    expect(content).toContain('electronAPI');
  });

  it('should build preload/settings-preload.js in CommonJS format', () => {
    // Check if file exists
    expect(existsSync(settingsPreloadPath)).toBe(true);

    // Read file content
    const content = readFileSync(settingsPreloadPath, 'utf-8');

    // Should start with "use strict" (CJS indicator)
    expect(content).toMatch(/^"use strict";/);

    // Should use require() instead of import
    expect(content).toContain('require("electron")');
    expect(content).not.toContain('import {');
    expect(content).not.toContain('from "electron"');
  });

  it('should have all required electronAPI methods in preload/index.js', () => {
    const content = readFileSync(preloadPath, 'utf-8');

    // Screen capture APIs
    expect(content).toContain('getSources');
    expect(content).toContain('captureScreen');
    expect(content).toContain('captureArea');

    // Recording APIs
    expect(content).toContain('startRecording');
    expect(content).toContain('stopRecording');

    // Hotkey APIs
    expect(content).toContain('registerHotkey');

    // Freeze window APIs
    expect(content).toContain('onFreezeImage');
    expect(content).toContain('captureSelection');
    expect(content).toContain('copyToClipboard');
    expect(content).toContain('closeFreeze');
  });

  it('should not have ES module syntax in built files', () => {
    const preloadContent = readFileSync(preloadPath, 'utf-8');
    const settingsContent = readFileSync(settingsPreloadPath, 'utf-8');

    // Check for ES module export syntax
    expect(preloadContent).not.toContain('export {');
    expect(preloadContent).not.toContain('export default');
    expect(settingsContent).not.toContain('export {');
    expect(settingsContent).not.toContain('export default');

    // Check for ES module import syntax at the beginning
    expect(preloadContent).not.toMatch(/^import /m);
    expect(settingsContent).not.toMatch(/^import /m);
  });
});
