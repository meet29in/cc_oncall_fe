import type { LiveEvent } from "./types";

export interface LiveListener {
  event: (event: LiveEvent) => void;
  /** Told true once events have not been arriving for a while, and false when they do again. */
  offline: (offline: boolean) => void;
  /** The server turned the connection down, perhaps because the session has ended. */
  refused: () => void;
}

/** What arrives over the connection. The server says "alive" every 20 seconds. */
type Incoming = LiveEvent | { type: "alive" };
/** What the tabs tell each other. */
type Message = { incoming: Incoming } | { offline: boolean };

const name = "live-updates";

/** After this long without a word, the connection is dead, whatever the browser thinks. */
const tooQuiet = 45_000;

/**
 * Listens to the server's live events, over one connection for all open tabs. Browsers
 * allow a site six connections over HTTP/1.1. If every tab had its own, the seventh would
 * never load, and requests from the others would hang.
 *
 * The tab that holds a lock has the connection, and tells the others what arrives. A tab
 * takes it over when it comes to the front, since systems suspend tabs in the background,
 * and when it has heard nothing for too long. If the tab that has it closes, the browser
 * gives the lock to another.
 */
export function listen(listener: LiveListener): () => void {
  // Browsers only offer locks over HTTPS. Without them, each tab has its own connection after all.
  const tabs = navigator.locks ? new BroadcastChannel(name) : null;
  let turn = new AbortController();
  let connected = false;
  let watchdog: ReturnType<typeof setTimeout>;

  const watch = () => {
    clearTimeout(watchdog);
    // Tabs give up at different times, so that the first can take over for all.
    watchdog = setTimeout(() => take(true), tooQuiet + Math.random() * 5000);
  };
  const hear = (message: Message) => {
    watch();
    if ("offline" in message) listener.offline(message.offline);
    else if (message.incoming.type !== "alive") listener.event(message.incoming);
  };
  const share = (message: Message) => {
    hear(message);
    tabs?.postMessage(message);
  };

  /** Connects at once, or else when no other tab has the connection any more. */
  const take = (atOnce: boolean) => {
    turn.abort();
    const { signal } = (turn = new AbortController());
    const hold = () =>
      new Promise<void>((release) => {
        if (signal.aborted) return release();
        const disconnect = connect(share, listener.refused);
        connected = true;
        signal.addEventListener("abort", () => {
          connected = false;
          disconnect();
          release();
        });
      });
    if (!tabs) void hold();
    else {
      navigator.locks.request(name, atOnce ? { steal: true } : { signal }, hold).catch(() => {
        // Another tab has taken over. Be ready for when it closes.
        if (!signal.aborted) take(false);
      });
    }
  };
  const onVisibility = () => {
    if (!document.hidden && !connected) take(true);
  };

  if (tabs) tabs.onmessage = ({ data }: MessageEvent<Message>) => hear(data);
  document.addEventListener("visibilitychange", onVisibility);
  watch();
  take(!document.hidden);
  return () => {
    turn.abort();
    clearTimeout(watchdog);
    document.removeEventListener("visibilitychange", onVisibility);
    tabs?.close();
  };
}

/** Keeps one connection open, whatever happens to it, until told to stop. */
function connect(share: (message: Message) => void, refused: () => void): () => void {
  let source: EventSource;
  let warn: ReturnType<typeof setTimeout> | undefined;
  let again: ReturnType<typeof setTimeout> | undefined;
  const open = () => {
    source = new EventSource("/api/v1/stream");
    source.onopen = () => {
      clearTimeout(warn);
      warn = undefined;
      share({ offline: false });
    };
    source.onmessage = ({ data }) => share({ incoming: JSON.parse(data) });
    source.onerror = () => {
      warn ??= setTimeout(() => share({ offline: true }), 8000);
      // The browser mends a dropped connection by itself, but gives up for good after an
      // error response, which is what a proxy sends while the backend restarts.
      if (source.readyState !== EventSource.CLOSED) return;
      refused();
      again = setTimeout(open, 3000 + Math.random() * 3000);
    };
  };
  open();
  return () => {
    clearTimeout(warn);
    clearTimeout(again);
    source.close();
  };
}
