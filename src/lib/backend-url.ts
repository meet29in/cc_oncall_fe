/** Where the API runs. It is read on each request, so one build can be deployed anywhere. */
export function backendURL(path: string): URL {
  return new URL(path, process.env.BACKEND_URL ?? "http://localhost:8080");
}
