/*
 * Dialogs here are opened by a change of state and have no trigger, so Radix cannot know
 * what to give the focus back to, and people on a keyboard would start again from the top
 * of the page. This keeps track of what had it last, outside of anything that floats.
 */
const floating = "[role=dialog], [role=alertdialog], [role=menu], [role=listbox], [data-radix-focus-guard]";
let lastFocused: HTMLElement | null = null;

function remember(target: EventTarget | null) {
  if (target instanceof HTMLElement && target !== document.body && !target.closest(floating)) lastFocused = target;
}

if (typeof document !== "undefined") {
  // The page can be used before this has loaded, and before React is ready, which
  // holds events back from ordinary listeners until then.
  remember(document.activeElement);
  document.addEventListener("focusin", ({ target }) => remember(target), { capture: true });
}

/** For a dialog's onCloseAutoFocus. */
export function returnFocus(event: Event) {
  event.preventDefault();
  const target = lastFocused?.isConnected ? lastFocused : document.getElementById("content");
  target?.focus({ preventScroll: true });
}
