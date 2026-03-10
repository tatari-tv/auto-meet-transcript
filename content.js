// Auto Meet Transcript - Content Script
// Automatically enables Gemini transcription in Google Meet

(function() {
  'use strict';

  const DEFAULT_MESSAGE = 'Heads up: I\'m about to enable transcription for this meeting. The transcript will be saved after the call ends. If anyone has concerns about being recorded, please let me know now and I can disable it.';
  const DEFAULT_COUNTDOWN = 5;

  let hasTriggered = false;
  let isEnabled = true;
  let warningMessage = DEFAULT_MESSAGE;
  let countdownDuration = DEFAULT_COUNTDOWN;
  let showNotRecordingIndicator = true;
  let indicatorPollInterval = null;

  // Load settings from storage
  function loadSettings() {
    return new Promise((resolve) => {
      chrome.storage.sync.get({
        enabled: true,
        message: DEFAULT_MESSAGE,
        countdown: DEFAULT_COUNTDOWN,
        showNotRecordingIndicator: true
      }, (items) => {
        isEnabled = items.enabled;
        warningMessage = items.message;
        countdownDuration = items.countdown;
        showNotRecordingIndicator = items.showNotRecordingIndicator;
        resolve();
      });
    });
  }

  // Show/hide the "not recording" pulsing border
  function updateNotRecordingBorder() {
    const shouldShow = isEnabled && showNotRecordingIndicator && !isTranscriptionAlreadyActive();
    let border = document.getElementById('transcript-not-recording-border');
    if (shouldShow) {
      if (!border) {
        border = document.createElement('div');
        border.id = 'transcript-not-recording-border';
        document.body.appendChild(border);
      }
    } else {
      if (border) border.remove();
    }
  }

  function startIndicatorPolling() {
    if (indicatorPollInterval) return;
    updateNotRecordingBorder();
    indicatorPollInterval = setInterval(updateNotRecordingBorder, 3000);
  }

  function stopIndicatorPolling() {
    if (indicatorPollInterval) {
      clearInterval(indicatorPollInterval);
      indicatorPollInterval = null;
    }
    const border = document.getElementById('transcript-not-recording-border');
    if (border) border.remove();
  }

  // Wait for an element to appear in the DOM
  function waitForElement(selector, timeout = 10000) {
    return new Promise((resolve, reject) => {
      const element = document.querySelector(selector);
      if (element) return resolve(element);

      const observer = new MutationObserver((mutations, obs) => {
        const el = document.querySelector(selector);
        if (el) {
          obs.disconnect();
          resolve(el);
        }
      });

      observer.observe(document.body, { childList: true, subtree: true });
      setTimeout(() => {
        observer.disconnect();
        reject(new Error('Timeout waiting for: ' + selector));
      }, timeout);
    });
  }

  // Wait for a specified delay
  function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Find element by text content
  function findElementByText(selector, text) {
    const elements = document.querySelectorAll(selector);
    for (const el of elements) {
      if (el.textContent.includes(text)) {
        return el;
      }
    }
    return null;
  }

  // Show warning dialog with countdown
  function showWarningDialog() {
    return new Promise((resolve) => {
      console.log('Auto Meet Transcript: Creating dialog with countdown:', countdownDuration);

      const dialog = document.createElement('div');
      dialog.id = 'transcript-warning-dialog';
      dialog.innerHTML = `
        <div class="transcript-dialog-content">
          <h2>Starting Transcription</h2>
          <p>Transcription will begin in <span id="transcript-countdown">${countdownDuration}</span> seconds...</p>
          <p class="transcript-dialog-info">A message will be sent to chat notifying participants.</p>
          <button id="transcript-cancel-btn">Cancel</button>
        </div>
      `;

      document.body.appendChild(dialog);
      console.log('Auto Meet Transcript: Dialog appended to body');

      let countdown = countdownDuration;
      let cancelled = false;

      const countdownEl = document.getElementById('transcript-countdown');
      const cancelBtn = document.getElementById('transcript-cancel-btn');

      cancelBtn.addEventListener('click', () => {
        console.log('Auto Meet Transcript: Cancel clicked');
        cancelled = true;
        clearInterval(interval);
        dialog.remove();
        resolve(false);
      });

      const interval = setInterval(() => {
        countdown--;
        console.log('Auto Meet Transcript: Countdown:', countdown);
        if (countdownEl) countdownEl.textContent = countdown;

        if (countdown <= 0) {
          clearInterval(interval);
          dialog.remove();
          console.log('Auto Meet Transcript: Countdown finished, proceeding');
          if (!cancelled) resolve(true);
        }
      }, 1000);
    });
  }

  // Send chat message to notify participants
  // Uses Chrome messaging to communicate with chat-content.js in the chat.google.com iframe
  async function sendChatMessage(message) {
    try {
      // Click chat button to open chat panel
      const chatBtn = document.querySelector('button[aria-label="Chat with everyone"]');
      if (!chatBtn) {
        console.log('Auto Meet Transcript: Chat button not found');
        return false;
      }

      console.log('Auto Meet Transcript: Opening chat panel');
      chatBtn.click();

      // Wait for chat iframe to load
      await delay(2500);

      // Send message to background script, which will relay to chat content script
      console.log('Auto Meet Transcript: Sending message via Chrome messaging');

      return new Promise((resolve) => {
        chrome.runtime.sendMessage({
          type: 'SEND_CHAT_MESSAGE',
          text: message
        }, (response) => {
          if (chrome.runtime.lastError) {
            console.log('Auto Meet Transcript: Messaging error:', chrome.runtime.lastError.message);
            resolve(false);
          } else {
            console.log('Auto Meet Transcript: Message response:', response);
            resolve(response && response.success);
          }
        });
      });
    } catch (error) {
      console.error('Auto Meet Transcript: Error sending chat message:', error);
      return false;
    }
  }

  // Click Google's confirmation dialog "Start" button
  async function handleConfirmationDialog() {
    // Wait for the confirmation dialog to appear
    await delay(500);

    // Look for the "Start" button in the confirmation dialog
    // The dialog says "Make sure everyone is ready" with Cancel and Start buttons
    for (let attempt = 0; attempt < 10; attempt++) {
      const buttons = document.querySelectorAll('button');
      for (const btn of buttons) {
        const text = btn.textContent.trim();
        // Match "Start" but not "Start transcription" or "Start transcribing"
        if (text === 'Start') {
          console.log('Auto Meet Transcript: Found confirmation dialog, clicking Start');
          btn.click();
          return true;
        }
      }
      await delay(300);
    }
    console.log('Auto Meet Transcript: Confirmation dialog not found');
    return false;
  }

  // Check if transcription is already active
  function isTranscriptionAlreadyActive() {
    // Check for "Stop transcribing" button
    if (document.querySelector('button[aria-label="Stop transcribing"]')) {
      return true;
    }

    // Check for stop/active transcription text indicators
    if (findElementByText('button, [role="menuitem"], span, div', 'Stop transcription')) {
      return true;
    }

    // Check for active transcription banner/indicator
    if (findElementByText('span, div', 'Transcription has started') ||
        findElementByText('span, div', 'Transcribing')) {
      return true;
    }

    return false;
  }

  // Start transcription
  async function startTranscription() {
    try {
      // Click Meeting Tools button
      const meetingToolsBtn = document.querySelector('button[aria-label="Meeting tools"]');
      if (!meetingToolsBtn) {
        console.log('Auto Meet Transcript: Meeting tools button not found');
        return false;
      }

      meetingToolsBtn.click();
      await delay(800);

      // Check again after opening the panel - transcription may already be active
      if (isTranscriptionAlreadyActive()) {
        console.log('Auto Meet Transcript: Transcription already active (detected in panel)');
        return false;
      }

      // Look for quick start transcription button
      const quickStartBtn = document.querySelector('button[aria-label="Start transcribing"]');
      if (quickStartBtn) {
        quickStartBtn.click();
        console.log('Auto Meet Transcript: Clicked quick start transcription button');
        // Handle Google's confirmation dialog
        await handleConfirmationDialog();
        return true;
      }

      // Alternative: Look for Transcribe option in menu
      const transcribeOption = findElementByText('button, [role="menuitem"]', 'Transcribe');
      if (transcribeOption) {
        transcribeOption.click();
        await delay(800);

        // Check once more after opening transcription panel
        if (isTranscriptionAlreadyActive()) {
          console.log('Auto Meet Transcript: Transcription already active (detected in transcription panel)');
          return false;
        }

        // Look for Start transcription button in the panel
        const startBtn = findElementByText('button', 'Start transcription');
        if (startBtn) {
          startBtn.click();
          console.log('Auto Meet Transcript: Started transcription via panel');
          // Handle Google's confirmation dialog
          await handleConfirmationDialog();
          return true;
        }
      }

      console.log('Auto Meet Transcript: Could not find transcription controls');
      return false;
    } catch (error) {
      console.error('Auto Meet Transcript: Error starting transcription:', error);
      return false;
    }
  }

  // Main execution flow
  async function execute() {
    if (hasTriggered) return;
    hasTriggered = true;

    // Check if transcription is already active before doing anything
    if (isTranscriptionAlreadyActive()) {
      console.log('Auto Meet Transcript: Transcription already active, skipping');
      return;
    }

    console.log('Auto Meet Transcript: Starting execution - showing warning dialog');

    // Show warning dialog and wait for countdown or cancel
    const proceed = await showWarningDialog();

    if (!proceed) {
      console.log('Auto Meet Transcript: Cancelled by user');
      hasTriggered = false;
      return;
    }

    console.log('Auto Meet Transcript: Starting transcription');

    // Start transcription first
    const started = await startTranscription();

    if (started) {
      console.log('Auto Meet Transcript: Successfully started transcription, sending notification');
      // Only send chat notification if we actually started transcription
      await delay(500);
      const chatSent = await sendChatMessage(warningMessage);
      console.log('Auto Meet Transcript: Chat message result:', chatSent);
    } else {
      console.log('Auto Meet Transcript: Transcription was already active or failed, skipping notification');
    }
  }

  // Detect when user joins a meeting (call controls appear)
  async function detectMeetingJoin() {
    await loadSettings();

    if (!isEnabled) {
      console.log('Auto Meet Transcript: Extension disabled');
      return;
    }

    console.log('Auto Meet Transcript: Watching for meeting join...');

    try {
      // Wait for call controls to appear (indicates user is in a meeting)
      await waitForElement('[aria-label="Call controls"], [data-call-controls]', 60000);
      console.log('Auto Meet Transcript: Call controls detected');

      // Wait for UI to stabilize
      await delay(2000);

      // Start polling the not-recording indicator once we're in a meeting
      startIndicatorPolling();

      // Check if Meeting Tools button exists (transcription available)
      const meetingToolsBtn = document.querySelector('button[aria-label="Meeting tools"]');
      if (meetingToolsBtn) {
        console.log('Auto Meet Transcript: Meeting tools available, triggering flow');
        execute();
      } else {
        console.log('Auto Meet Transcript: Meeting tools not available');
      }
    } catch (error) {
      console.log('Auto Meet Transcript: Meeting detection timeout or error:', error.message);
    }
  }

  // Initialize
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', detectMeetingJoin);
  } else {
    detectMeetingJoin();
  }

  // Listen for settings changes
  chrome.storage.onChanged.addListener((changes) => {
    if (changes.enabled) isEnabled = changes.enabled.newValue;
    if (changes.message) warningMessage = changes.message.newValue;
    if (changes.countdown) countdownDuration = changes.countdown.newValue;
    if (changes.showNotRecordingIndicator) showNotRecordingIndicator = changes.showNotRecordingIndicator.newValue;
    updateNotRecordingBorder();
  });
})();
