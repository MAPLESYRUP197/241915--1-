# FixFlow - Campus Maintenance and Service Dispatch API

Assignment 2 - NestJS + TypeScript backend (API only, no frontend).

| | |
|---|---|
| **Student** | Abdullah |
| **Roll number** | 241915 |
| **Tested with** | Node.js v22.23.5, npm 10.9.9, NestJS 10.4.22, TypeScript 5.6.3, Jest 29 |

## 1. Installation, configuration, seed, start, test

```bash
npm install                   # installs from package-lock.json
cp .env.example .env          # then change JWT_SECRET to any long random text
npm run seed                  # builds the demo data and prints the demo accounts
npm start                     # API on http://localhost:3000/api  (data is seeded at every start)
npm test                      # 23 automated tests (accounts, workflow, limits, races, storage swap)
```

Other commands: `npm run build`, `npm run start:dev` (auto-reload),
`npm run start:trace` (prints one line per lifecycle stage, see section 7),
`npm run token:expired` (prints an already-expired token for the Postman "expired token" request).

`.env` values: `PORT`, `JWT_SECRET` (required, the app will not start without it), `JWT_EXPIRES_IN` (e.g. `1h`).
Passwords are hashed with **bcryptjs** (pure JavaScript bcrypt).

## 2. Demo accounts (password for all: `Password123`)

| Role | Email | Supported categories |
|---|---|---|
| REQUESTER | ali@campus.test, sara@campus.test | - |
| TECHNICIAN | ahmed@campus.test | 1 Electrical, 3 IT Support |
| TECHNICIAN | bilal@campus.test | 2 Plumbing, 4 Furniture |
| TECHNICIAN | usman@campus.test | all four |
| DISPATCHER | dina@campus.test | - |

Seed data: the 4 categories above and 4 requests (OPEN, ASSIGNED, IN_PROGRESS, RESOLVED), each with its history.
There is no public route for creating technicians or dispatchers: they only exist through the seed.

## 3. Storage and reset behaviour

All data lives in memory behind the `FIXFLOW_STORE` provider (`src/storage`). **Restarting the server resets everything to
the seed data**; `npm run seed` can be used to see exactly what the seed creates. A new storage (for example a database)
only has to implement the `FixflowStore` interface and be bound to the same token - no service code changes
(proved in `test/fake-store.spec.ts`).

## 4. Endpoints (all under `/api`, JSON, `Authorization: Bearer <token>` except register/login)

Success responses look like `{ "success": true, "data": ..., "requestId": "..." }`. Errors use the standard Nest shape
`{ "statusCode": 409, "message": "...", "error": "Conflict" }`. Every response has an `X-Request-Id` header.

| Method and path | Who | Description | Success |
|---|---|---|---|
| POST `/auth/register` | public | `{ "fullName": "Sara Khan", "email": "sara@x.com", "password": "Secret123" }` - always a REQUESTER | 201 |
| POST `/auth/login` | public | `{ "email": "...", "password": "..." }` returns `accessToken` and `user` | 200 |
| GET `/categories` | any user | active categories | 200 |
| POST `/categories` | dispatcher | `{ "name": "Gardening", "description": "Trees and grass around campus" }` (`active` optional) | 201 |
| PATCH `/categories/:id` | dispatcher | any of `name`, `description`, `active` (`{ "active": false }` deactivates) | 200 |
| POST `/requests` | requester | `{ "title", "description", "categoryId", "building", "room", "priority": "LOW|MEDIUM|HIGH" }` | 201 |
| GET `/requests` | scoped | query: `search`, `categoryId`, `status`, `priority`, `page` (default 1), `limit` (default 10, max 50) | 200 |
| GET `/requests/:id` | scoped | request + `assignment` + chronological `history` | 200 |
| PATCH `/requests/:id` | owner | edit submitted fields, only while OPEN | 200 |
| POST `/requests/:id/cancel` | owner | OPEN -> CANCELLED | 200 |
| POST `/requests/:id/assign` | dispatcher | `{ "technicianId": 3 }` OPEN -> ASSIGNED | 200 |
| POST `/requests/:id/start` | assigned technician | ASSIGNED -> IN_PROGRESS | 200 |
| POST `/requests/:id/resolve` | assigned technician | `{ "resolutionNote": "20-1000 characters" }` IN_PROGRESS -> RESOLVED | 200 |
| POST `/requests/:id/close` | owner | RESOLVED -> CLOSED | 200 |
| POST `/requests/:id/reopen` | owner | `{ "reason": "10-500 characters" }` RESOLVED -> OPEN, assignment cleared | 200 |
| POST `/requests/:id/feedback` | owner | `{ "rating": 1-5, "comment": "optional, max 500" }` only for CLOSED, once | 201 |
| GET `/dashboard` | any user | summary for the caller's role | 200 |
| GET `/reports/technicians` | dispatcher | per technician: workload, `feedbackCount`, `averageRating` (2 decimals, `null` if none) | 200 |

Status codes: 400 invalid input, 401 failed authentication, 403 forbidden (wrong role or not the owner / not assigned),
404 missing record, 409 duplicate / capacity / invalid transition.

## 5. How the rules are implemented (short)

* **Roles:** `@Roles(...)` decorator + `RolesGuard`. **Ownership:** inside `RequestsService` (`canView`, `assertOwner`, `assertAssignedTo`),
  so a correct role alone never opens someone else's record.
* **Validation:** class-based DTOs with class-validator/class-transformer. The global `ValidationPipe` has `transform`, `whitelist`
  and `forbidNonWhitelisted` on, so unknown fields (`role`, `status`, `requesterId`...) return 400. Text is trimmed before length checks; passwords are never trimmed.
  Query numbers use `@Type(() => Number)` + `@IsInt()` so `page=1.5` or `limit=abc` are rejected. Route ids use `ParseIdPipe` (positive whole numbers only).
* **Workflow:** one private method `changeStatus()` is the only place that changes a status; it also writes the history row.
  Every action first does all its checks and only then changes data, so a rejected action changes nothing.
* **Concurrency:** the service methods that check and change data contain no `await`. Node runs one piece of JavaScript at a time,
  so a check ("fewer than 5 active requests", "technician has fewer than 3 jobs", "status is still OPEN") and the change that follows
  can never be split by another request. The only async step (password hashing) happens *before* the duplicate-email check.
  This is proved by the three race tests in `test/fixflow.spec.ts` (12 parallel creates, parallel assignments). With a real database the same
  rule would be a transaction.
* **Feedback attribution:** `resolve` stores `resolvedByTechnicianId`; `reopen` clears it; the next `resolve` sets it again. Feedback copies that value,
  so after reopen + reassignment the rating goes to the technician who did the final repair.

## 6. Decisions where the brief left room (please read)

1. **Reopen limit:** a RESOLVED request is still "active" (only CLOSED/CANCELLED are not), so an owner who already has 5 active requests
   (including that resolved one) gets **409** on reopen, exactly as the brief says.
2. Unsupported technician category -> **400**; technician id that does not exist (or is not a technician) -> **404**; missing or inactive category on create/edit -> **400**.
3. After a reopen the old technician no longer sees the request (the assignment was cleared); the history still shows everything.
4. Body validation (400) runs before the service ownership check (403) because pipes run before the controller. Role (403) is checked by the guard before both.
5. Request edits do not create history rows because history is only for status changes.

## 7. Evidence (folder `docs/`)

| File | Content |
|---|---|
| `ARCHITECTURE.md` | architecture, lifecycle explanation, concurrency strategy, storage replacement (under 2 pages) |
| `test-output.txt` | `npm test` output: 23 passing tests, one per acceptance scenario group |
| `postman-run.txt` | Newman run of the Postman collection on a fresh server: 116 requests, 265 assertions, 0 failed |
| `lifecycle-log.txt` | real lifecycle trace for a success, a 401 and a 400 on `POST /api/requests` |

## 8. Postman

Import `postman/FixFlow.postman_collection.json` and `postman/FixFlow.postman_environment.json`.
Start the server fresh (`npm start`), select the environment, optionally paste the output of `npm run token:expired` into `expiredToken`,
then run the whole collection in order (folders 0-8). Tokens and ids are stored in environment variables by the test scripts; no real credentials are included.
Each request name ends with its expected status code in brackets.

Acceptance scenarios -> where they are shown:
accounts/tokens/roles = folders 1 and 7; categories = 2; full workflow, feedback, dashboards = 3; reopen and attribution = 4;
limits = 5; search/pagination/scoping = 6; lifecycle = 8 and `docs/lifecycle-log.txt`; storage replacement and competing requests = `npm test`.

## 9. Known limitations

* Data is not persistent (in-memory by design for this assignment).
* No refresh tokens or logout revocation (optional in the brief).
* Races are handled for a single Node process only (as the brief requires).
