// Renderer process main script

let selectedSourceId = null;

const elements = {
  refreshButton: document.getElementById('refresh-sources'),
  sourcesList: document.getElementById('sources-list'),
  captureScreenButton: document.getElementById('capture-screen'),
  captureAreaButton: document.getElementById('capture-area'),
  startRecordingButton: document.getElementById('start-recording'),
  stopRecordingButton: document.getElementById('stop-recording'),
  status: document.getElementById('status'),
};

// Load sources on startup
loadSources();

// Event Listeners
elements.refreshButton.addEventListener('click', loadSources);
elements.captureScreenButton.addEventListener('click', captureScreen);
elements.startRecordingButton.addEventListener('click', startRecording);
elements.stopRecordingButton.addEventListener('click', stopRecording);

async function loadSources() {
  try {
    showStatus('Loading sources...', 'success');
    const sources = await window.electronAPI.getSources();

    elements.sourcesList.innerHTML = '';

    sources.forEach((source) => {
      const li = document.createElement('li');
      li.className = 'source-item';
      li.textContent = source.name;
      li.dataset.sourceId = source.id;

      li.addEventListener('click', () => {
        // Remove previous selection
        document.querySelectorAll('.source-item').forEach((item) => {
          item.classList.remove('selected');
        });

        // Add selection to clicked item
        li.classList.add('selected');
        selectedSourceId = source.id;

        // Enable capture buttons
        elements.captureScreenButton.disabled = false;
        elements.startRecordingButton.disabled = false;
      });

      elements.sourcesList.appendChild(li);
    });

    showStatus(`Found ${sources.length} source(s)`, 'success');
  } catch (error) {
    showStatus(`Error loading sources: ${error.message}`, 'error');
  }
}

async function captureScreen() {
  if (!selectedSourceId) {
    showStatus('Please select a source first', 'error');
    return;
  }

  try {
    showStatus('Capturing screen...', 'success');
    await window.electronAPI.captureScreen(selectedSourceId);
    showStatus('Screen captured successfully!', 'success');
  } catch (error) {
    showStatus(`Error capturing screen: ${error.message}`, 'error');
  }
}

async function startRecording() {
  if (!selectedSourceId) {
    showStatus('Please select a source first', 'error');
    return;
  }

  try {
    showStatus('Starting recording...', 'success');
    await window.electronAPI.startRecording(selectedSourceId);

    elements.startRecordingButton.disabled = true;
    elements.stopRecordingButton.disabled = false;

    showStatus('Recording started!', 'success');
  } catch (error) {
    showStatus(`Error starting recording: ${error.message}`, 'error');
  }
}

async function stopRecording() {
  try {
    showStatus('Stopping recording...', 'success');
    await window.electronAPI.stopRecording();

    elements.startRecordingButton.disabled = false;
    elements.stopRecordingButton.disabled = true;

    showStatus('Recording stopped and saved!', 'success');
  } catch (error) {
    showStatus(`Error stopping recording: ${error.message}`, 'error');
  }
}

function showStatus(message, type) {
  elements.status.textContent = message;
  elements.status.className = type;

  if (type === 'success') {
    setTimeout(() => {
      elements.status.style.display = 'none';
    }, 3000);
  }
}
