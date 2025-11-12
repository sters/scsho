# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

scsho is a macOS screen capture and recording tool built with Electron. It's a tray-only application (no main window) that provides screen freeze functionality, area-based screenshots, full-screen quick capture, and H.264 video recording capabilities.

## Development Philosophy

This project strictly follows **TDD (Test-Driven Development)** methodology:
- **ALL development and bug fixes MUST follow the Red → Green → Refactor cycle**
- Write failing tests first (Red), then implement minimal code to pass (Green), then refactor
- All features are test-first - no production code without tests
- Dependencies are injected for testability
- Interface-driven design for mockability

**123+ tests across 11+ test files, all passing.**

**IMPORTANT: Never write or modify production code without first writing a failing test. This is a strict requirement for this project.**

## Build & Development Commands

```bash
# Development (starts Electron with hot reload)
npm run dev

# Run all tests
npm test

# Run tests with UI
npm run test:ui

# Run tests with coverage
npm run test:coverage

# Build for production
npm run build
```

## Architecture

### Process Structure

This is a multi-process Electron application:

```
┌─────────────────────────────────────────────┐
│           Main Process                      │
│  (src/main/index.ts)                        │
│  ┌────────────────────────────────────────┐ │
│  │ Services (singletons initialized)     │ │
│  │ - ScreenCapture                        │ │
│  │ - ScreenRecorder                       │ │
│  │ - ScreenFreeze                         │ │
│  │ - HotkeyManager                        │ │
│  │ - FileSaver                            │ │
│  │ - SettingsManager (electron-store)    │ │
│  │ - ClipboardManager                     │ │
│  │ - HotkeyRecorder                       │ │
│  └────────────────────────────────────────┘ │
└──────────────┬──────────────────────────────┘
               │ IPC Communication
┌──────────────▼──────────────────────────────┐
│         Renderer Processes                  │
│  ┌────────────────────────────────────────┐ │
│  │ Freeze Window (freeze-window.html)     │ │
│  │  - AreaSelector (drag selection UI)    │ │
│  │  - Canvas-based drawing                │ │
│  │                                         │ │
│  │ Settings Window (settings-window.html) │ │
│  │  - Settings UI with validation         │ │
│  │  - HotkeyRecorder integration          │ │
│  │                                         │ │
│  │ MediaRecorderIntegration               │ │
│  │  - H.264/VP9/VP8 codec selection       │ │
│  └────────────────────────────────────────┘ │
└─────────────────────────────────────────────┘
```

### Key Services (Main Process)

All services are instantiated in `src/main/index.ts` and reused throughout the application lifecycle:

- **ScreenCapture** (`src/main/screen-capture.ts`) - Electron desktopCapturer wrapper for getting screen sources and capturing screenshots
- **ScreenRecorder** (`src/main/screen-recorder.ts`) - State management for recording sessions (start/stop/duration tracking)
- **ScreenFreeze** (`src/main/screen-freeze.ts`) - Creates fullscreen window showing frozen screen snapshot for area selection
- **HotkeyManager** (`src/main/hotkey-manager.ts`) - Manages global hotkey registration/unregistration
- **HotkeyRecorder** (`src/main/hotkey-recorder.ts`) - Records key combinations for hotkey customization
- **FileSaver** (`src/main/file-saver.ts`) - Saves images (PNG/JPEG) and videos (WebM/MP4) with dialog or auto-save
- **SettingsManager** (`src/main/settings-manager.ts`) - Persistent settings using electron-store
- **ClipboardManager** (`src/main/clipboard-manager.ts`) - Copy/paste image data to system clipboard

### Key Components (Renderer Process)

- **AreaSelector** (`src/renderer/area-selector.ts`) - Canvas-based drag-to-select UI with Retina display support
- **MediaRecorderIntegration** (`src/renderer/media-recorder-integration.ts`) - Browser MediaRecorder API wrapper with codec selection

### IPC Communication

IPC handlers are all defined in `src/main/index.ts` in the `setupIPCHandlers()` function. Key channels:

- `screen:*` - Screen capture operations
- `recording:*` - Recording control
- `hotkey:*` - Hotkey management
- `file:*` - File save operations
- `freeze:*` - Freeze window interactions
- `settings:*` - Settings CRUD operations
- `clipboard:*` - Clipboard operations

### Build Configuration

The project uses Vite with `vite-plugin-electron`:

- **Main process** → `dist/main/index.js`
- **Preload scripts** → `dist/preload/` (2 preloads: main and settings)
- **Renderer** → `dist/renderer/` (3 HTML pages: index, freeze-window, settings-window)

See `vite.config.ts` for full configuration.

## Testing Strategy

### Test Structure

Tests are located in `tests/` directory and mirror the `src/` structure. Each module has comprehensive test coverage.

**Key test files:**
- `screen-capture*.test.ts` - Screen capture with resolution and area capture tests
- `screen-recorder.test.ts` - Recording state management
- `screen-freeze*.test.ts` - Freeze functionality including image processing
- `hotkey-manager.test.ts` - Hotkey registration/conflict handling
- `hotkey-recorder.test.ts` - Key combination recording
- `area-selector.test.ts` - Canvas-based UI and coordinate calculations
- `media-recorder-integration.test.ts` - Codec selection and recording
- `file-saver.test.ts` - File save operations
- `settings-manager.test.ts` - Settings persistence and validation
- `clipboard-manager.test.ts` - Clipboard operations
- `settings-window.test.ts` - Settings UI
- `preload-build.test.ts` - Build verification

### Mocking Strategy

All services use **dependency injection** to allow mocking:

```typescript
// Example: ScreenCapture accepts desktopCapturer interface
const screenCapture = new ScreenCapture(desktopCapturer);

// In tests, pass a mock implementation
const mockCapturer = { getSources: vi.fn(), ... };
const screenCapture = new ScreenCapture(mockCapturer);
```

### Test Environment

- **Framework**: Vitest with happy-dom
- **Globals**: `describe`, `it`, `expect`, `beforeEach`, `vi` are globally available
- Tests run in Node environment but happy-dom provides DOM APIs for renderer code

### Running Specific Tests

```bash
# Run single test file
npm test -- screen-capture.test.ts

# Run with watch mode
npm test -- --watch

# Run with filter
npm test -- -t "should capture screen"
```

## Code Patterns

### Dependency Injection Pattern

When creating new modules, always accept dependencies via constructor:

```typescript
export class MyService {
  constructor(
    private readonly electronAPI: ElectronAPIInterface,
    private readonly otherService: OtherService
  ) {}
}
```

This allows mocking in tests and makes dependencies explicit.

### Factory Functions

For services that need complex initialization, use factory functions (see `src/main/file-saver-factory.ts`):

```typescript
export function createFileSaver(): FileSaver {
  return new FileSaver(dialog, app, fs);
}
```

### Settings Integration

To add new settings:

1. Update `SettingsManager` default settings in `src/main/settings-manager.ts`
2. Update TypeScript types for settings structure
3. Add UI controls in `src/renderer/settings-window.html` and `src/renderer/settings-window.ts`
4. Services read settings via `settingsManager.getSettings()`
5. Listen to `settingsManager.on('change', ...)` for live updates

### Hotkey Registration

The app uses three main hotkeys (configurable in settings):
- **Freeze Capture** - Opens freeze window for area selection
- **Quick Capture** - Full-screen screenshot immediately
- **Start/Stop Recording** - Toggle video recording

All hotkeys are registered in `applySettings()` function in `src/main/index.ts`.

## File Structure

```
src/
  main/           - Main process code (services, window management)
  renderer/       - Renderer process code (UI, HTML pages)
  preload/        - Preload scripts (IPC bridge)
tests/            - Test files (mirrors src/ structure)
assets/           - Static assets (icons, etc.)
dist/             - Build output (gitignored)
```

## Important Implementation Details

### Retina Display Support

The `AreaSelector` handles Retina displays by using `window.devicePixelRatio`. When capturing an area:

```typescript
const scaledRect = areaSelector.getScaledRect(window.devicePixelRatio);
```

This ensures pixel-perfect captures on high-DPI displays.

### Tray-Only Application

The app runs without a main window. Key implementation points:
- `mainWindow` is never created in `createWindow()`
- `app.dock.hide()` hides the dock icon on macOS
- All interaction is through the system tray menu
- Window management is done for freeze and settings windows only

### Video Codec Selection

`MediaRecorderIntegration` prioritizes codecs in this order:
1. H.264 (video/mp4)
2. VP9 (video/webm)
3. VP8 (video/webm)

Check `getSupportedMimeType()` to see codec selection logic.

### Settings Persistence

Settings are stored using `electron-store` which persists to:
- macOS: `~/Library/Application Support/scsho/config.json`

Settings are loaded on startup and changes trigger `settingsManager.on('change')` event.

## When Adding New Features

**ALWAYS follow TDD - write tests before code:**

1. **Write the test first** (RED phase)
   - Write a failing test that describes the desired behavior
   - Run the test to confirm it fails for the right reason
2. **Make the test pass with minimal code** (GREEN phase)
   - Write only enough production code to make the test pass
   - No extra features or premature optimization
3. **Refactor while keeping tests green** (REFACTOR phase)
   - Clean up code while ensuring all tests still pass
   - Improve design, remove duplication
4. If adding UI, create tests using happy-dom for DOM interactions
5. If adding main process functionality, inject dependencies for testability
6. Update IPC handlers in `setupIPCHandlers()` if needed
7. If adding settings, update SettingsManager and settings UI

**Bug fixes also follow TDD:**
1. Write a test that reproduces the bug (test should fail)
2. Fix the bug (test should pass)
3. Refactor if needed

## Known Patterns to Follow

- Use TypeScript strict mode - all types must be explicit
- Use ES modules (`import`/`export`, not `require`)
- Use `async`/`await` for asynchronous operations
- Use `vi.fn()` for creating mocks in tests
- Use interfaces for external dependencies to enable mocking
- Keep services stateless when possible, or manage state explicitly

## Platform-Specific Notes

- This application is designed for **macOS** primarily
- Uses macOS-specific features like tray icons with template image mode
- Screen capture uses Electron's desktopCapturer which requires screen recording permissions on macOS
- Menu uses macOS-style accelerators (CommandOrControl)
