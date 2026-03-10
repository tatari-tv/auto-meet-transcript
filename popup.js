// Auto Meet Transcript - Popup Settings

const DEFAULT_MESSAGE = 'Heads up: I\'m about to enable transcription for this meeting. The transcript will be saved after the call ends. If anyone has concerns about being recorded, please let me know now and I can disable it.';

const enabledToggle = document.getElementById('enabled');
const countdownInput = document.getElementById('countdown');
const messageTextarea = document.getElementById('message');
const statusEl = document.getElementById('status');
const notRecordingIndicatorToggle = document.getElementById('showNotRecordingIndicator');

// Load saved settings
chrome.storage.sync.get({
  enabled: true,
  message: DEFAULT_MESSAGE,
  countdown: 5,
  showNotRecordingIndicator: true
}, (items) => {
  enabledToggle.checked = items.enabled;
  messageTextarea.value = items.message;
  countdownInput.value = items.countdown;
  notRecordingIndicatorToggle.checked = items.showNotRecordingIndicator;
  updateStatus(items.enabled);
});

// Update status display
function updateStatus(enabled) {
  if (enabled) {
    statusEl.textContent = 'Extension is active';
    statusEl.className = 'status';
  } else {
    statusEl.textContent = 'Extension is disabled';
    statusEl.className = 'status disabled';
  }
}

// Save settings on change
enabledToggle.addEventListener('change', () => {
  const enabled = enabledToggle.checked;
  chrome.storage.sync.set({ enabled });
  updateStatus(enabled);
});

countdownInput.addEventListener('change', () => {
  let countdown = parseInt(countdownInput.value, 10);
  if (countdown < 1) countdown = 1;
  if (countdown > 30) countdown = 30;
  countdownInput.value = countdown;
  chrome.storage.sync.set({ countdown });
});

messageTextarea.addEventListener('change', () => {
  chrome.storage.sync.set({ message: messageTextarea.value });
});

notRecordingIndicatorToggle.addEventListener('change', () => {
  chrome.storage.sync.set({ showNotRecordingIndicator: notRecordingIndicatorToggle.checked });
});
