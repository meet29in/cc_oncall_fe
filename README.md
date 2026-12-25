# On-call web app

The web app of an on-call platform: who is on call, the schedule and escalation policy editors, the live incident console, shift swaps, and analytics. The API it needs is in [cc_oncall_be](../cc_oncall_be).

It is written in TypeScript with Next.js (App Router), Tailwind CSS, shadcn/ui, Lucide icons and Luxon.

## Run it

Start the API first, with sample data, as its README describes. Then, with Node 22.12 or newer:

```sh
npm install
npm run dev
```

Open http://localhost:3000. If the API is not at `http://localhost:8080`, copy `.env.example` to `.env.local` and change the address there.

| | |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build`, then `npm start` | Production server |
| `npm run typecheck`, `npm run lint` | Checks |
| `npm test` | Unit tests |
| `npm run test:e2e` | Tests in a browser, against the running app. They need Chrome, and an API with new sample data, which they change. `BASE_URL` points them somewhere other than `http://localhost:3000`. |

## Where things are

| | |
| --- | --- |
| `src/engine` | Works out who is on call. Pure functions, with no React. |
| `src/app` | Routes. Each one renders a component from the folder below. |
| `src/components` | One folder for each area, such as `schedules` and `incidents`. `ui` holds the shadcn/ui components, and `timeline` the calendar bars that several pages share. |
| `src/lib` | API client and queries, dates and timezones, who may do what |
| `src/proxy.ts` | Passes `/api` and `/ical` on to the API, so the browser only ever talks to this app |
| `e2e` | Browser tests |

## The schedule engine

[`resolve(layers, overrides, range)`](src/engine/resolve.ts) turns stacked layers and overrides into one flat timeline. The timeline covers the range exactly: segments never overlap, and time that nobody covers is a segment with no user. `onCallAt` answers for a single moment, `gaps` lists what is uncovered, and `handoffs` joins neighbouring shifts of the same person.

The schedule editor uses it to show the result of an edit before it is saved. The API resolves schedules itself, by the same rules, and its answer is the one that pages people. Its README explains the rules. Three kinds of tests keep the engine right:

- **Worked examples** in `src/engine/conformance/handwritten.json`: gaps, overnight windows, clock changes and so on.
- **Random schedules** compared with a second, much simpler implementation in `src/engine/testing/oracle.ts`, which only ever reads clocks.
- **The same cases in both repositories.** The API's tests read a copy of `src/engine/conformance`. After changing the rules, run `npm test -- -u` to write `generated.json` again, copy the folder to `cc_oncall_be/internal/engine/testdata/conformance`, and run the tests there.

## Before you change something

- **Show times with `<Time>` or `src/lib/time.ts`.** The API speaks UTC. People choose the timezone they read, and it is often not their computer's.
- **A failed load must never look like "nothing to do".** A query that fails with no data shows an error in place of the page. Mark data that a page can do without as `optional(…)`.
- **Live updates say what changed, not what it changed to.** `live-updates.tsx` marks the queries behind each event as out of date, and they fetch again. New data needs a line there. All open tabs share one connection (`src/lib/live-stream.ts`), because browsers allow a site only six over HTTP/1.1.
- **The navigation renders on the server.** Anything it queries has to be loaded in `src/app/(app)/layout.tsx` too, or the server and the browser disagree about the first render.
- **Pages you leave stay alive, hidden.** Use `useTransientState` for whatever opens over a page, or a dialog is still open when you come back.
- **Colour is never the only sign.** Red means nobody has it, amber that someone does, and green that it is over, always next to a word or an icon.

## Deploy

```sh
docker build -t oncall-web .
docker run -p 3000:3000 -e BACKEND_URL=http://api:8080 oncall-web
```

`BACKEND_URL` is read while the server runs, so one image works everywhere. The API's README covers signing in, load balancing and monitoring.

When told to stop, the server closes the live updates of open pages after five seconds, and they connect again by themselves.
