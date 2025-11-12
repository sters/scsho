// Freeze window renderer script
// This runs in the renderer process of the freeze window

import { AreaSelector } from './area-selector.ts';

const frozenImage = document.getElementById('frozen-image');
const selectionCanvas = document.getElementById('selection-canvas');
const instructions = document.getElementById('instructions');
const actionButtons = document.getElementById('action-buttons');
const btnSave = document.getElementById('btn-save');
const btnCopy = document.getElementById('btn-copy');
const btnCancelAction = document.getElementById('btn-cancel-action');

let areaSelector = null;
let selecting = false;
let currentSelection = null;
let imageWidth = 0;
let imageHeight = 0;

/**
 * Calculate how an image is displayed with object-fit: contain
 * @param {number} imageNaturalWidth - Natural width of the image
 * @param {number} imageNaturalHeight - Natural height of the image
 * @param {number} canvasWidth - Canvas width (in canvas pixels, accounting for devicePixelRatio)
 * @param {number} canvasHeight - Canvas height (in canvas pixels, accounting for devicePixelRatio)
 * @returns {object} Display rect with offsetX, offsetY, displayWidth, displayHeight
 */
function calculateObjectFitContainRect(imageNaturalWidth, imageNaturalHeight, canvasWidth, canvasHeight) {
  const imageAspect = imageNaturalWidth / imageNaturalHeight;
  const canvasAspect = canvasWidth / canvasHeight;

  let displayWidth, displayHeight, offsetX, offsetY;

  if (imageAspect > canvasAspect) {
    // Image is wider than canvas - scale to fit width, add padding top/bottom
    displayWidth = canvasWidth;
    displayHeight = imageNaturalHeight * (canvasWidth / imageNaturalWidth);
    offsetX = 0;
    offsetY = (canvasHeight - displayHeight) / 2;
  } else {
    // Image is taller than canvas - scale to fit height, add padding left/right
    displayHeight = canvasHeight;
    displayWidth = imageNaturalWidth * (canvasHeight / imageNaturalHeight);
    offsetX = (canvasWidth - displayWidth) / 2;
    offsetY = 0;
  }

  return {
    offsetX,
    offsetY,
    displayWidth,
    displayHeight,
  };
}

// Initialize canvas size
function initializeCanvas() {
  selectionCanvas.width = window.innerWidth * window.devicePixelRatio;
  selectionCanvas.height = window.innerHeight * window.devicePixelRatio;
  selectionCanvas.style.width = `${window.innerWidth}px`;
  selectionCanvas.style.height = `${window.innerHeight}px`;

  console.log('Canvas initialized:', {
    canvasWidth: selectionCanvas.width,
    canvasHeight: selectionCanvas.height,
    styleWidth: selectionCanvas.style.width,
    styleHeight: selectionCanvas.style.height,
    devicePixelRatio: window.devicePixelRatio,
    windowSize: `${window.innerWidth}x${window.innerHeight}`
  });

  areaSelector = new AreaSelector(selectionCanvas);
}

// Listen for frozen image from main process
console.log('Freeze window script loaded, electronAPI:', window.electronAPI);

if (window.electronAPI?.onFreezeImage) {
  console.log('Registering onFreezeImage listener');
  window.electronAPI.onFreezeImage((imageDataUrl) => {
    console.log('Received freeze:image event, dataUrl type:', typeof imageDataUrl, 'length:', imageDataUrl?.length);

    // Set image source directly (dataUrl is already in data:image/png;base64,... format)
    frozenImage.src = imageDataUrl;

    frozenImage.onload = () => {
      console.log('Image loaded successfully');
      // Store actual image dimensions
      imageWidth = frozenImage.naturalWidth;
      imageHeight = frozenImage.naturalHeight;
      console.log('Image natural dimensions:', imageWidth, 'x', imageHeight);
      initializeCanvas();
    };

    frozenImage.onerror = (err) => {
      console.error('Failed to load image:', err);
    };
  });
} else {
  console.error('electronAPI or onFreezeImage not available');
}

// Mouse event handlers
selectionCanvas.addEventListener('mousedown', (e) => {
  if (!areaSelector) return;

  selecting = true;
  instructions.classList.add('hidden');

  const rect = selectionCanvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;

  areaSelector.startSelection(x, y);
  areaSelector.render();
});

selectionCanvas.addEventListener('mousemove', (e) => {
  if (!selecting || !areaSelector) return;

  const rect = selectionCanvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;

  areaSelector.updateSelection(x, y);
  areaSelector.render();
});

selectionCanvas.addEventListener('mouseup', async (_e) => {
  if (!selecting || !areaSelector) return;

  selecting = false;

  const selectedRect = areaSelector.endSelection();

  if (selectedRect) {
    // Scale coordinates to match actual image dimensions
    if (imageWidth > 0 && imageHeight > 0) {
      // Calculate how the image is displayed with object-fit: contain
      const displayRect = calculateObjectFitContainRect(
        imageWidth,
        imageHeight,
        selectionCanvas.width,
        selectionCanvas.height
      );

      console.log('Image display rect:', displayRect);
      console.log('Canvas size:', selectionCanvas.width, 'x', selectionCanvas.height);
      console.log('Image natural size:', imageWidth, 'x', imageHeight);

      currentSelection = areaSelector.getScaledRectForImage(imageWidth, imageHeight, displayRect);
      console.log('Selection scaled for image:', currentSelection);
    } else {
      // Fallback to old method if image dimensions not available
      console.warn('Image dimensions not available, using devicePixelRatio fallback');
      currentSelection = areaSelector.getScaledRect(window.devicePixelRatio);
    }

    // Show action buttons
    instructions.classList.add('hidden');
    actionButtons.classList.remove('hidden');
  } else {
    // Selection too small, reset
    instructions.classList.remove('hidden');
    areaSelector.render();
  }
});

// Action button handlers
btnSave.addEventListener('click', async () => {
  if (!currentSelection) return;

  // Send selection to main process for saving
  if (window.electronAPI?.captureSelection) {
    window.electronAPI.captureSelection(currentSelection);
  }

  // Close window
  closeWindow();
});

btnCopy.addEventListener('click', async () => {
  if (!currentSelection) return;

  // Request to copy to clipboard
  if (window.electronAPI?.copyToClipboard) {
    window.electronAPI.copyToClipboard(currentSelection);
  }

  // Close window
  closeWindow();
});

btnCancelAction.addEventListener('click', () => {
  // Reset selection
  currentSelection = null;
  actionButtons.classList.add('hidden');
  instructions.classList.remove('hidden');
  if (areaSelector) {
    areaSelector.reset();
    areaSelector.render();
  }
});

// Keyboard handlers
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    // If buttons are shown, just reset selection
    if (!actionButtons.classList.contains('hidden')) {
      btnCancelAction.click();
    } else {
      // Otherwise, cancel and close
      closeWindow();
    }
  }
});

function closeWindow() {
  if (window.electronAPI?.closeFreeze) {
    window.electronAPI.closeFreeze();
  }
}

// Handle window resize
window.addEventListener('resize', () => {
  if (areaSelector) {
    initializeCanvas();
  }
});

// Initialize on load
window.addEventListener('load', () => {
  initializeCanvas();
});
