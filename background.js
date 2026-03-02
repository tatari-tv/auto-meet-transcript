// Auto Meet Transcript - Background Service Worker
// Relays messages between meet.google.com and chat.google.com content scripts

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'SEND_CHAT_MESSAGE') {
    console.log('Background: Received request to send chat message');

    // Forward the message to all chat.google.com frames in the same tab
    chrome.tabs.sendMessage(sender.tab.id, {
      type: 'TYPE_AND_SEND',
      text: message.text
    }, (response) => {
      console.log('Background: Chat content script response:', response);
      sendResponse(response);
    });

    return true; // Keep channel open for async response
  }
});
