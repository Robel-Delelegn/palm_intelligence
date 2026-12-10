# Message input

Shared by the evidence response and case conversation forms. Enter submits through the form; Shift+Enter adds a line. IME composition and held keys must not send a message.

`VoiceInput` records up to 90 seconds, then calls the farm-scoped transcription API. It appends the transcript to the draft for review; it never submits evidence or a message. Audio stays in memory for manual retry and is discarded on navigation. Cancellation and unmount stop the microphone. The backend owns the API key and transcription model.
