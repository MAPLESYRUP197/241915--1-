# FixFlow - architecture and lifecycle note

## 1. Modules (one job each)
`StorageModule` holds the data. `UsersModule` (accounts), `AuthModule` (register, login, JWT, guards), `CategoriesModule`,
`RequestsModule` (the whole workflow) and `ReportsModule` (dashboard, technician report) import it. Controllers only handle HTTP
(routes, roles, status codes); every business rule is in a service. Nothing is created with `new`: services get what they need
through constructor injection. `AuthModule` exports `JwtModule` and `UsersModule`, so the other modules can use the two guards.

## 2. Custom injection token and storage replacement
`FIXFLOW_STORE` is a string token. `FixflowStore` (src/storage/store.interface.ts) is the typed contract: five arrays
(users, categories, requests, history, feedback), `nextId(entity)` and `reset()`. `StorageModule` registers
`{ provide: FIXFLOW_STORE, useClass: MemoryStore }` and exports it. Services use `@Inject(FIXFLOW_STORE) store: FixflowStore`.

**Replacement demo** (`test/fake-store.spec.ts`): a tiny `FakeStore` class implements the same interface with one user and one
category. The test builds the app with `overrideProvider(FIXFLOW_STORE).useValue(new FakeStore())`. Login, `GET /categories` and
`POST /requests` then run on the fake data (only "Fake Category" exists, seeded accounts do not) with no change to any service.

## 3. Request lifecycle (what runs, in order)
Middleware -> Guards (`JwtAuthGuard`, `RolesGuard`) -> Interceptor (entry) -> Pipes (`ValidationPipe`) -> Controller -> Service
-> Interceptor (return) -> response. Bindings: middleware global (`forRoutes('*')`); guards on the controller class;
interceptor and ValidationPipe global (`APP_INTERCEPTOR`, `APP_PIPE`), so each exists once and a response is wrapped once.
Guards run before pipes, so the guards only use the token and the stored user, never the DTO. Ownership is checked in the service, after the pipes.

Captured on `POST /api/requests` (`docs/lifecycle-log.txt`, started with `npm run start:trace`):

| Case | Observed order | Skipped |
|---|---|---|
| **Success 201** | middleware, JwtAuthGuard, RolesGuard, interceptor entry, pipe (body), pipe (custom decorator), controller, service, interceptor return (wraps `{success, data, requestId}`), final `[HTTP] ... 201` log | nothing |
| **No token 401** | middleware, JwtAuthGuard (throws), final `[HTTP] ... 401` log | RolesGuard, interceptor, pipes, controller, service |
| **Invalid body 400** | middleware, both guards, interceptor entry, pipe (body fails; pipes of the other parameters were already started), interceptor error (passes the exception through unchanged), final `[HTTP] ... 400` log | controller, service |

The interceptor never turns an error into a success. The final log is written by the middleware on the response `finish` event,
so it also covers requests rejected by a guard before the interceptor exists. It logs the id, method, path, status and time only: no body, no headers, no tokens.

## 4. Concurrency strategy
Single process, in-memory store. Methods that check and then change data (`create`, `assign`, `reopen`, `close`, `addFeedback`...) have no
`await` inside, so Node cannot start another request in the middle of them. Each method does all checks first and changes data last (status + history together in `changeStatus`),
so failed actions leave the request, assignment and history untouched. Password hashing is the only slow step and happens before the duplicate-email check.
Evidence: `npm test` sends 12 simultaneous creates (exactly the allowed number succeed, the rest get 409, no extra history rows),
simultaneous assignments to one technician (never more than 3 jobs) and two competing assignments of one request (one 200, one 409, one history row).
A database version would wrap the same check-and-update in a transaction.
