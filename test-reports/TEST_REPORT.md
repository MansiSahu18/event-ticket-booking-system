# Test Execution Report

Generated from verified local runs of the backend, frontend, and headless Chromium E2E suite.

## How to Run Tests

From the repository root (`event-ticket-booking-system/`):

```sh
# Run all backend and frontend tests
npm test

# Run individually
npm run test:backend
npm run test:frontend

# Generate JSON reports
cd backend && node ../node_modules/vitest/vitest.mjs run --reporter=verbose --reporter=json --outputFile=../test-reports/backend-results.json
cd ../frontend && node ../node_modules/vitest/vitest.mjs run --reporter=verbose --reporter=json --outputFile=../test-reports/frontend-results.json
```

## Summary

| Suite | Framework | Test Files | Tests Passed | Tests Failed | Report File |
| --- | --- | --- | --- | --- | --- |
| Backend API & Domain | Vitest + Supertest | 5 | 28 | 0 | [backend-results.json](./backend-results.json) |
| Frontend Unit & View | Vitest + React SSR | 1 | 7 | 0 | [frontend-results.json](./frontend-results.json) |
| Full-Stack Browser E2E | Headless Chromium (CDP) | 1 flow | Passed | 0 | Verified against live server + `screenshots/` |

## Covered Scenarios

### Backend (`backend/src/tests/`)
- **Database (`database.test.ts`, 2 tests):** Idempotent SQL migrations, `UNIQUE` email/event code constraints, `CHECK` constraint preventing negative seats, `FOREIGN KEY` enforcement, and persistence across database close/reopen.
- **Authentication (`auth.test.ts`, 6 tests):** Registration with `USER` default role, rejection of `ADMIN` self-registration, duplicate email rejection (`409`), invalid email/name rejection (`400`), weak password rejection (`400`), login verification, wrong credentials (`401`), and `/api/auth/me` missing/invalid/valid JWT handling.
- **Events & Admin (`events.test.ts`, 8 tests):** Admin-only creation (`401`/`403` enforcement), duplicate `eventCode` (`409`), invalid payload validation (`400`), upcoming-only listing with pagination, multi-filter search (`name`, `venue`, `category`, date range, price range, combined filters), update with `eventCode` uniqueness and seat-booking consistency, safe deletion blocking when bookings exist (`409`), `add-seats` capacity expansion, and admin overview metrics.
- **Bookings & Cancellation (`booking.test.ts`, 8 tests):** Single & multi-ticket booking, seat deduction, zero/negative/decimal/over-capacity rejection with zero seat side effects, past-event booking rejection, booking price snapshot preservation when event price changes later, concurrent booking race protection via `Promise.all`, user-scoped `GET /api/bookings/me`, owner-only cancellation (`403` for other users), post-start cancellation block, double-cancellation prevention, concurrent cancellation safety, and exact seat restoration.
- **MongoDB / Mongoose Repositories (`mongo-repositories.test.ts`, 4 tests):** Email normalization, combined search query building, atomic `$inc` `addSeats`, transactional booking with oversell protection (`ConflictError` on null conditional update), and cancellation ownership/deadline/single-cancellation rules verified with mocked Mongoose models and sessions.

### Frontend (`frontend/src/tests/frontend.test.tsx`, 7 tests)
- Registration, login, event creation, and ticket quantity validation rules.
- Centralized `ApiClient` JWT Authorization header attachment and query parameter serialization.
- `DiscoveryView` rendering (event cards, sold-out badge, search/filter controls, loading state).
- `EventDetailsView` rendering (live total calculation, sold-out restriction, past-event restriction).
- `MyBookingsView` rendering (`Cancel Booking` displayed only for upcoming confirmed bookings, cancelled badge preserved).
- `NavbarView` and `AdminDashboardView` role-based rendering (`Admin Dashboard` hidden from normal users).

## Coverage Notes

- `@vitest/coverage-v8` is not installed in `node_modules` in this offline environment, so automated V8 line/branch coverage percentages could not be generated without network package installation. Every required business rule, API endpoint, and UI view listed above is covered by passing tests in `backend-results.json` and `frontend-results.json`.
