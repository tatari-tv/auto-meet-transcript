# Auto Meet Transcript

A Chrome extension that automatically enables Google Meet's built-in transcription when you join a meeting, with a courtesy notification to participants via chat.

## Features

- Automatically starts transcription when you join a Google Meet
- Sends a chat message notifying participants that transcription is being enabled
- Countdown dialog lets you cancel before transcription starts
- Detects if transcription is already active and skips silently (no duplicate messages when multiple participants have the extension)
- Configurable notification message and countdown duration

## Install

1. Clone this repo
2. Open `chrome://extensions` in Chrome
3. Enable **Developer mode** (top right)
4. Click **Load unpacked** and select the project folder

## Settings

Click the extension icon to configure:

- **Enable/disable** the extension
- **Countdown duration** before transcription starts (1-30 seconds)
- **Chat message** sent to participants

## How it works

1. When you join a Google Meet, the extension waits for the meeting UI to load
2. It checks whether transcription is already active — if so, it does nothing
3. A countdown dialog appears giving you a chance to cancel
4. If you don't cancel, it enables transcription via the Meeting Tools panel
5. Only after successfully enabling transcription, it sends a notification to the meeting chat

## License

MIT
