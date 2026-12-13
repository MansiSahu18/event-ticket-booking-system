# Encore — Event Ticket Booking

A full-stack event booking app built with React, TypeScript, Express, and SQLite. The repository is organized as an npm workspace monorepo:

```text
apps/
  web/                 React + Vite frontend
packages/
  api/
    src/
      domain/          Booking business rules
      app.ts           Express routes and middleware
      db.ts            SQLite schema and persistence
      server.ts        API entry point
    test/              Unit and API tests
prompts/               Original AI chat exports for assessment submission
```

## Run locally

Requirements: Node.js 20+ and npm.

1. Install dependencies from the repository root:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env` and set `JWT_SECRET` to a long, random value. The default database path creates a persistent SQLite file at `packages/api/data/events.sqlite` when the API starts.
3. Start the API and frontend together:

   ```sh
   npm run dev
   ```

   The frontend is served by Vite (usually `http://localhost:5173`) and proxies `/api` requests to the API at `http://localhost:3001`.

Useful commands:

```sh
npm run dev:api
npm run dev:web
npm test
npm run build
```

## Current functionality

- Email/password registration and login with bcrypt password hashing and signed JWTs.
- Upcoming event discovery and search by event name or category. The API also supports venue, date, and price-range filters.
- Authenticated ticket booking with availability checks and booking totals.
- Booking history endpoint and cancellation before an event starts; cancelled seats are returned to availability.
- SQLite persistence and seeded example events on first startup.
- Responsive event discovery page with account forms and ticket quantity controls.

Event administration and the dedicated “My Bookings” frontend page are the next implementation steps.

## Tests

Run the test suite with `npm test`. Booking rules and API behavior are exercised by the tests in `packages/api/test`.

## Screenshots

Add screenshots of the completed application here before submitting the assessment.

## My AI Usage

I used GitHub Copilot in VS Code to help scaffold the workspace, implement the initial event discovery and booking flow, and draft focused tests. I reviewed the generated code, ran the tests and production builds, and adjusted the SQLite dependency after the native database package could not build in this Windows environment. AI sped up scaffolding and iteration; I remain responsible for verifying and explaining the implementation.

Before submission, save the complete, unedited export of every AI conversation used for this assessment in the root `prompts/` folder. Do not submit a summary in place of the original conversation exports.

## Submission

Submit the public repository URL or create and verify a Git bundle:

```sh
git bundle create <your-full-name>.bundle --all
git bundle verify <your-full-name>.bundle
```

This assessment requires a fresh repository and a first commit dated after receiving the assessment. Do not reuse a repository from an earlier Incubyte assessment.
