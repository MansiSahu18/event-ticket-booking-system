# Encore — Event Ticket Booking System

A full-stack, Test-Driven Event Ticket Booking System built with React, TypeScript, Tailwind CSS, Node.js, Express, Zod, JWT, bcrypt, and relational SQL persistence.

## Overview & Problem Statement

Live event ticketing systems must guarantee strong consistency under concurrent demand while providing an intuitive discovery and booking experience. Users should be able to browse upcoming events, filter by venue/category/date/price, reserve seats atomically without overselling, review booking history with locked ticket pricing, and cancel bookings before an event begins. Administrators require role-protected workflows to create, update, expand capacity, and safely manage events.

## Key Features

- **Authentication & RBAC:** Registration and login with `bcryptjs` password hashing, signed JWT authentication, `USER`/`ADMIN` role enforcement, and server-side protection against self-registration as `ADMIN`.
- **Event Discovery & Multi-Filter Search:** Paginated upcoming events listing (past events excluded) and combined filtering by event name, venue, category, date range, and ticket price range.
- **Transactional Ticket Booking:** Atomic seat deduction inside database transactions (`BEGIN IMMEDIATE`), integer & capacity validation, past-event rejection, price snapshot preservation at booking time, and concurrent booking race protection.
- **Booking History & Safe Cancellation:** User-scoped booking history (`GET /api/bookings/me`), owner-only cancellation before event start, double-cancellation prevention, and exact atomic seat restoration.
- **Admin Dashboard:** Overview metrics (total events, upcoming events, total bookings, available seats), create/edit/delete event workflows, seat capacity expansion (`add-seats`), and referential integrity protection blocking deletion of events with existing bookings.
- **Modern Responsive SPA:** Built with React 19, TypeScript, Tailwind CSS v4, custom SVG category artwork, accessible modals, toast notifications, loading/empty/error states, and protected routes.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS v4, History API Router, Custom Fetch API Client |
| Backend | Node.js 20, TypeScript, Express 5, Zod 4, `jsonwebtoken`, `bcryptjs` |
| Database | MongoDB via Mongoose (primary MERN runtime when `MONGODB_URI` is configured) with SQLite (`sql.js`) fallback for offline/in-memory testing |
| Testing | Vitest 4, Supertest 7, React SSR (`react-dom/server`), Headless Chromium (CDP E2E) |

> **Environment Note:** See [Known Limitations](#known-limitations) regarding PostgreSQL/Prisma and additional npm packages in this offline environment.

## Application Architecture

```text
event-ticket-booking-system/
├── backend/
│   ├── src/
│   │   ├── config/          # Environment loading and configuration
│   │   ├── controllers/     # HTTP request/response handlers
│   │   ├── db/
│   │   │   ├── migrations/  # Versioned SQL schema migrations
│   │   │   ├── database.ts  # Connection, migration runner, transactions
│   │   │   ├── migrate.ts   # Migration CLI
│   │   │   └── seed.ts      # Development seed script (admin, user, events)
│   │   ├── middleware/      # JWT authentication, admin guard, error handler
│   │   ├── repositories/    # Relational SQL queries and atomic transactions
│   │   ├── routes/          # Express route definitions
│   │   ├── services/        # Business logic & rule enforcement
│   │   ├── tests/           # TDD unit & Supertest integration suites
│   │   ├── types/           # Domain and DTO TypeScript interfaces
│   │   ├── utils/           # Typed AppError hierarchy & structured logger
│   │   ├── validators/      # Zod request validation schemas
│   │   ├── app.ts           # Express app composition
│   │   └── server.ts        # HTTP entrypoint
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/      # Navbar, Footer, EventArtwork, ConfirmDialog, Icons
│   │   ├── context/         # AuthContext, RouterContext, ToastContext
│   │   ├── layouts/         # MainLayout shell
│   │   ├── pages/           # Discovery, Register, Login, EventDetails, MyBookings, AdminDashboard
│   │   ├── services/        # Centralized ApiClient with Bearer JWT injection
│   │   ├── tests/           # Frontend validation, API client, and view tests
│   │   ├── types/           # Frontend TypeScript contracts
│   │   ├── utils/           # Date/currency formatters & form validators
│   │   ├── App.tsx
│   │   └── main.tsx
│   └── package.json
├── prompts/                 # AI conversation exports (see prompts/README.md)
├── screenshots/             # Genuine screenshots captured from the running app
├── test-reports/            # JSON & markdown test execution reports
├── .gitignore
├── package.json
└── README.md
```

## Database Schema & Relationships

Defined in [001_initial_schema.sql](./backend/src/db/migrations/001_initial_schema.sql) with `PRAGMA foreign_keys = ON`:

- **`users`**: `id` (PK), `name`, `email` (`UNIQUE`), `password_hash`, `role` (`CHECK (role IN ('USER', 'ADMIN'))`), `created_at`, `updated_at`
- **`events`**: `id` (PK), `event_code` (`UNIQUE`), `name`, `description`, `venue`, `category`, `date_time`, `ticket_price` (`CHECK >= 0`), `total_seats` (`CHECK >= 1`), `available_seats` (`CHECK >= 0 AND <= total_seats`), `created_at`, `updated_at`
- **`bookings`**: `id` (PK), `user_id` (FK -> `users.id` `ON DELETE RESTRICT`), `event_id` (FK -> `events.id` `ON DELETE RESTRICT`), `tickets` (`CHECK >= 1`), `total_price` (`CHECK >= 0`), `status` (`CHECK IN ('CONFIRMED', 'CANCELLED')`), `booked_at`, `updated_at`

## API Documentation

### Authentication
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register user (`USER` role forced), hash password, return JWT |
| `POST` | `/api/auth/login` | Public | Verify credentials via bcrypt, return JWT + user |
| `GET` | `/api/auth/me` | Authenticated | Return current user profile |

### Events & Admin
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/events` | Public | Paginated upcoming events (`dateTime > now`) |
| `GET` | `/api/events/search` | Public | Combined filters (`name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice`, `page`, `limit`) |
| `GET` | `/api/events/:id` | Public | Single event details |
| `GET` | `/api/events/admin/overview` | `ADMIN` | Overview metrics & all events |
| `POST` | `/api/events` | `ADMIN` | Create event with unique `eventCode` |
| `PUT` | `/api/events/:id` | `ADMIN` | Update event preserving booked seat consistency |
| `DELETE` | `/api/events/:id` | `ADMIN` | Delete event (blocked with `409` if bookings exist) |
| `POST` | `/api/events/:id/add-seats` | `ADMIN` | Atomically increase `totalSeats` and `availableSeats` |

### Bookings
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/events/:id/book` | Authenticated | Atomically book integer tickets and snapshot `totalPrice` |
| `GET` | `/api/bookings/me` | Authenticated | Fetch logged-in user's bookings with event metadata |
| `POST` | `/api/bookings/:id/cancel` | Authenticated | Owner-only cancellation before start; restores seats once |

## Enforced Business Rules

1. **Unique Event Code:** Duplicate `eventCode` on create or update returns `409 Conflict`.
2. **Valid Ticket Count:** Only whole integers `>= 1` and `<= availableSeats` are accepted; failed requests leave `availableSeats` untouched.
3. **No Past Event Bookings:** Events with `dateTime <= now` cannot be booked (`400`).
4. **Booking Price Snapshot:** `totalPrice = ticketPrice * tickets` is stored on the booking record and unaffected by later event price edits.
5. **Cancellation Ownership:** Only the booking owner can cancel (`403` for other users).
6. **Cancellation Deadline:** Cancellation is rejected once the event has started (`400`).
7. **No Double Cancellation:** Already-cancelled bookings cannot be cancelled again (`409`).
8. **Seat Restoration:** Cancelling restores the exact ticket count once using a conditional atomic status update.
9. **Concurrent Bookings:** `BEGIN IMMEDIATE` transactions with conditional `WHERE available_seats >= ?` prevent overselling under simultaneous requests.
10. **Backend Authorization:** All admin and booking ownership rules are enforced in Express middleware and services regardless of frontend state.

## Local Setup & Running the Application

Requirements: Node.js 20+ and npm 10+.

1. **Configure environment variables:**
   Copy `backend/.env.example` to `backend/.env` and set:
   - `MONGODB_URI` to your MongoDB Atlas or local MongoDB connection string (when set, the backend automatically connects via Mongoose, seeds sample data if empty, and runs atomic MongoDB repositories/transactions).
   - `JWT_SECRET` and `ADMIN_PASSWORD`.

2. **Install dependencies (if setting up fresh with internet access):**
   ```sh
   npm install
   ```

3. **Run database migrations and seed data:**
   ```sh
   npm run migrate
   npm run seed
   ```
   The seed script creates:
   - Admin account from `ADMIN_EMAIL` / `ADMIN_PASSWORD` (defaults in development seed: `admin@encore.events` / `AdminPass123!`)
   - Demo user account: `alex@encore.events` / `UserPass123!`
   - 6 upcoming sample events across Concert, Conference, Sports, and Theatre categories.

4. **Start backend and frontend in development mode:**
   ```sh
   npm run dev
   ```
   - Backend API: `http://localhost:3001`
   - Frontend Vite dev server: `http://localhost:5173` (proxies `/api` to `http://localhost:3001`)

5. **Build for production:**
   ```sh
   npm run build
   ```

## Running Tests & Reports

```sh
# Run all backend & frontend tests
npm test

# Run individually
npm run test:backend
npm run test:frontend
```

See [test-reports/TEST_REPORT.md](./test-reports/TEST_REPORT.md), [backend-results.json](./test-reports/backend-results.json), and [frontend-results.json](./test-reports/frontend-results.json) for full test execution output (28 backend tests passing, 7 frontend tests passing, plus headless Chromium E2E verification).

## Screenshots

Genuine screenshots captured from the live running application in headless Chromium:

### 1. Landing Page & Hero
![Landing Page](./screenshots/01-landing-page.png)

### 2. Event Discovery & Multi-Filter Search
![Event Discovery](./screenshots/02-event-discovery.png)

### 3. User Registration
![Registration Page](./screenshots/03-registration-page.png)

### 4. User & Admin Login
![Login Page](./screenshots/06-login-page.png)

### 5. Event Details & Ticket Booking
![Event Details and Booking](./screenshots/04-event-details-booking.png)

### 6. My Bookings & Cancellation
![My Bookings](./screenshots/05-my-bookings.png)

### 7. Admin Dashboard
![Admin Dashboard](./screenshots/07-admin-dashboard.png)

### 8. Admin Create Event Modal
![Admin Create Event Modal](./screenshots/08-admin-add-event.png)

### 9. Mobile Responsive Layout (390px)
![Mobile Responsive View](./screenshots/09-mobile-discovery.png)

## Known Limitations

- **Offline Sandbox Dependencies:** In this offline development environment, npm registry access was unavailable, so `mongoose` (declared in `backend/package.json`), `react-router-dom`, `axios`, `react-hook-form`, `lucide-react`, `@testing-library/react`, `jsdom`, and `@vitest/coverage-v8` are not yet installed in `node_modules`. Run `npm install` with internet access and configure `MONGODB_URI` in `.env` to run live against MongoDB.
- **Database Verification Scope:** Backend integration tests (24 tests) execute against the in-memory/file `sql.js` relational store, while MongoDB repositories (`MongoUserRepository`, `MongoEventRepository`, `MongoBookingRepository`) are verified with mocked Mongoose models/sessions (4 unit tests). Live MongoDB Atlas / `mongod` integration testing should be run once `npm install` and `MONGODB_URI` are configured. Line-level coverage percentages require `@vitest/coverage-v8`.

## My AI Usage

- **AI Tools Used:**
  - **GitHub Copilot (VS Code):** Used during the initial session (`17f5b81`) to scaffold the initial workspace structure, prototype the first SQLite store (`sql.js`) when native builds were unavailable on Windows, and draft initial domain functions.
  - **Antigravity (Google DeepMind):** Used to audit the scaffold against the assessment requirements, restructure the repository into `backend/` and `frontend/`, design the SQL migration and repository/service/controller/validator architecture, write TDD test suites (RED -> GREEN -> REFACTOR) for authentication, events, booking concurrency, and cancellation, build all required frontend pages (`DiscoveryPage`, `RegisterPage`, `LoginPage`, `EventDetailsPage`, `MyBookingsPage`, `AdminDashboardPage`), run headless Chromium E2E verification and capture application screenshots, and compile documentation.
- **Manual Review & Verification:**
  - All backend unit/integration tests (28 tests), frontend tests (7 tests), TypeScript compilation (`tsc`), production Vite bundling, `oxlint` static analysis, and live browser E2E flows were executed and verified directly.
  - Visual inspection of the captured screenshots caught two UI defects (unlayered CSS anchor color overriding Tailwind button text contrast and stacked toast overlap), both of which were fixed, rebuilt, and re-verified with fresh screenshots.
- **Workflow Reflection:**
  - Enforcing strict RED -> GREEN -> REFACTOR cycles with AI kept the service and repository boundaries clean and prevented missing subtle edge cases such as concurrent double-cancellation, `totalSeats` reductions below already-booked seats, and booking price snapshots.
