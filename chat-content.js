// Auto Meet Transcript - Chat Content Script
// Runs in chat.google.com iframe to type and send messages

(function() {
  'use strict';

  console.log('Auto Meet Transcript: Chat content script loaded');

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'TYPE_AND_SEND') {
      console.log('Chat content script: Received TYPE_AND_SEND');
      typeAndSend(message.text).then(success => {
        sendResponse({ success });
      });
      return true; // Keep channel open for async response
    }
  });

  async function typeAndSend(text) {
    try {
      // Find the textbox - it has role="textbox" and aria-label containing "History"
      const textbox = document.querySelector('[role="textbox"]');
      if (!textbox) {
        console.log('Chat content script: Textbox not found');
        return false;
      }

      console.log('Chat content script: Found textbox, entering text');

      // Focus the textbox
      textbox.focus();
      await delay(100);

      // Clear any existing content
      textbox.innerHTML = '';

      // Type each character with proper events to simulate real typing
      for (const char of text) {
        // Simulate keydown
        textbox.dispatchEvent(new KeyboardEvent('keydown', {
          key: char,
          bubbles: true,
          cancelable: true
        }));

        // Insert the character using input event (this is what actually adds text)
        textbox.dispatchEvent(new InputEvent('beforeinput', {
          bubbles: true,
          cancelable: true,
          inputType: 'insertText',
          data: char
        }));

        // Append the character to textbox
        textbox.textContent += char;

        // Fire input event
        textbox.dispatchEvent(new InputEvent('input', {
          bubbles: true,
          cancelable: false,
          inputType: 'insertText',
          data: char
        }));

        // Simulate keyup
        textbox.dispatchEvent(new KeyboardEvent('keyup', {
          key: char,
          bubbles: true,
          cancelable: true
        }));
      }

      await delay(500);

      // Find and click the send button
      const sendBtn = document.querySelector('button[aria-label="Send message"]');
      console.log('Chat content script: Send button state:', sendBtn ? (sendBtn.disabled ? 'disabled' : 'enabled') : 'not found');

      if (sendBtn && !sendBtn.disabled) {
        console.log('Chat content script: Clicking send button');
        sendBtn.click();
        await delay(300);
        console.log('Chat content script: Message sent');
        return true;
      }

      // Fallback: try pressing Enter
      console.log('Chat content script: Send button not found or disabled, trying Enter');
      textbox.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'Enter',
        code: 'Enter',
        keyCode: 13,
        which: 13,
        bubbles: true,
        cancelable: true
      }));

      await delay(300);
      return true;
    } catch (error) {
      console.error('Chat content script: Error:', error);
      return false;
    }
  }

  function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
})();
