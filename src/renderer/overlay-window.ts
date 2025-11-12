import { AreaSelector } from './area-selector.js';

// Get DOM elements
const canvas = document.getElementById('overlay-canvas') as HTMLCanvasElement;
const selectionBox = document.getElementById('selection-box') as HTMLDivElement;
const coordinatesDisplay = document.getElementById('coordinates-display') as HTMLDivElement;
const instructions = document.getElementById('instructions') as HTMLDivElement;
const actionButtons = document.getElementById('action-buttons') as HTMLDivElement;
const btnSave = document.getElementById('btn-save') as HTMLButtonElement;
const btnCopy = document.getElementById('btn-copy') as HTMLButtonElement;
const btnCancelAction = document.getElementById('btn-cancel-action') as HTMLButtonElement;

// Setup canvas
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;


// Create area selector
const areaSelector = new AreaSelector(canvas);

// Track selection state
let isSelecting = false;
let selectedRect: { x: number; y: number; width: number; height: number } | null = null;
let windowYOffset = 0; // Y offset of window from top of screen (e.g., menu bar height)

// Receive window Y offset from main process
if (window.electronAPI && window.electronAPI.onWindowOffset) {
  window.electronAPI.onWindowOffset((offset) => {
    windowYOffset = offset;
  });
}

// Mouse down - start selection
canvas.addEventListener('mousedown', (e) => {
  areaSelector.startSelection(e.clientX, e.clientY);
  isSelecting = true;

  // Hide instructions
  instructions.classList.add('hidden');
});

// Mouse move - update selection
canvas.addEventListener('mousemove', (e) => {
  if (!isSelecting) return;

  areaSelector.updateSelection(e.clientX, e.clientY);

  const rect = areaSelector.getSelectionRect();
  if (rect) {
    // Update selection box
    selectionBox.style.display = 'block';
    selectionBox.style.left = `${rect.x}px`;
    selectionBox.style.top = `${rect.y}px`;
    selectionBox.style.width = `${rect.width}px`;
    selectionBox.style.height = `${rect.height}px`;

    // Update coordinates display
    coordinatesDisplay.style.display = 'block';
    coordinatesDisplay.style.left = `${e.clientX + 10}px`;
    coordinatesDisplay.style.top = `${e.clientY + 10}px`;
    coordinatesDisplay.textContent = `${Math.round(rect.width)} × ${Math.round(rect.height)}`;
  }
});

// Mouse up - finish selection
canvas.addEventListener('mouseup', (_e) => {
  if (!isSelecting) return;

  areaSelector.endSelection();
  isSelecting = false;

  const rect = areaSelector.getSelectionRect();

  // Only show action buttons if selection has some size
  if (rect && rect.width > 5 && rect.height > 5) {
    // Debug: Log coordinates (forwarded to main process terminal)
    if (window.electronAPI && window.electronAPI.debugLog) {
      window.electronAPI.debugLog('[overlay-window] Selection rect (logical pixels):', rect);
      window.electronAPI.debugLog('[overlay-window] devicePixelRatio:', window.devicePixelRatio);
    }

    // Store the selected rectangle in logical pixels
    // screen-capture.ts will handle the scaling to physical pixels
    selectedRect = rect;

    // Hide instructions and coordinates
    instructions.classList.add('hidden');
    coordinatesDisplay.classList.add('hidden');

    // Show action buttons
    actionButtons.classList.remove('hidden');
  } else {
    // Selection too small, reset
    resetSelection();
  }
});

// ESC key - cancel
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (window.electronAPI && window.electronAPI.cancelAreaSelection) {
      window.electronAPI.cancelAreaSelection();
    }
  }
});

// Save button - send save request to main process
btnSave.addEventListener('click', () => {
  if (selectedRect && window.electronAPI && window.electronAPI.saveAreaCapture) {
    // Adjust Y coordinate for window offset (menu bar height)
    const adjustedRect = {
      x: selectedRect.x,
      y: selectedRect.y + windowYOffset,
      width: selectedRect.width,
      height: selectedRect.height,
    };

    window.electronAPI.saveAreaCapture(adjustedRect);
  }
});

// Copy button - send copy request to main process
btnCopy.addEventListener('click', () => {
  if (selectedRect && window.electronAPI && window.electronAPI.copyAreaCapture) {
    // Adjust Y coordinate for window offset (menu bar height)
    const adjustedRect = {
      x: selectedRect.x,
      y: selectedRect.y + windowYOffset,
      width: selectedRect.width,
      height: selectedRect.height,
    };

    window.electronAPI.copyAreaCapture(adjustedRect);
  }
});

// Cancel button - close overlay without capturing
btnCancelAction.addEventListener('click', () => {
  if (window.electronAPI && window.electronAPI.cancelAreaSelection) {
    window.electronAPI.cancelAreaSelection();
  }
});

// Reset selection UI
function resetSelection() {
  selectionBox.style.display = 'none';
  coordinatesDisplay.style.display = 'none';
  actionButtons.classList.add('hidden');
  instructions.classList.remove('hidden');
  selectedRect = null;
}

// Type definitions for electron API
declare global {
  interface Window {
    electronAPI?: {
      sendAreaSelected: (area: { x: number; y: number; width: number; height: number }) => void;
      cancelAreaSelection: () => void;
      saveAreaCapture: (area: { x: number; y: number; width: number; height: number }) => void;
      copyAreaCapture: (area: { x: number; y: number; width: number; height: number }) => void;
      onWindowOffset: (callback: (offset: number) => void) => void;
      debugLog: (message: string, ...args: any[]) => void;
    };
  }
}
