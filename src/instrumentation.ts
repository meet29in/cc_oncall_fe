/** Runs once, when the server starts. */
export function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // When told to stop, Next waits for open requests to finish, and the live stream of an
    // open page never does. The others get a moment, and pages reconnect by themselves.
    const leaveSoon = () => void setTimeout(() => process.exit(), 5_000).unref();
    process.once("SIGTERM", leaveSoon);
    process.once("SIGINT", leaveSoon);
  }
}
