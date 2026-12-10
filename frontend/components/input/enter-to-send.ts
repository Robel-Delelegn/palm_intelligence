import type { KeyboardEvent } from "react";

/** Keep multiline and IME input intact; submit through the form's normal validation. */
export function enterToSend(
  event: KeyboardEvent<HTMLTextAreaElement>,
  enabled: boolean,
) {
  if (
    event.key !== "Enter" ||
    event.shiftKey ||
    event.nativeEvent.isComposing ||
    event.keyCode === 229
  )
    return;
  event.preventDefault();
  if (
    enabled &&
    !event.repeat &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.metaKey
  )
    event.currentTarget.form?.requestSubmit();
}
