# Request a Quote — GetMyServ skill task

A small full-stack app built for the GetMyServ Junior Full Stack Developer
skill task. A customer posts a home-service job (title, category, budget in
AED, city); providers send quotes; every request shows how many quotes it
has received. Sample data only.

**Live link:** _to be added after deployment (see "Deploy to Vercel" below)_
**Screen recording:** _to be added_

## Stack

| Layer    | Choice                                   |
| -------- | ---------------------------------------- |
| Frontend | Next.js 15 (App Router) + TypeScript     |
| API      | Node.js + Express (separate server)      |
| Database | PostgreSQL 16 (Docker Compose locally)   |
| ORM      | Drizzle ORM + drizzle-kit migrations     |
| Validation | Zod (server-side, human-readable errors) |
| Tests    | Vitest + Supertest (5 API tests)         |

## Features

- Post a quote request: title, category, budget (AED), city, optional description
- List requests, newest first, with a **quote count** per request
- Filter requests by category
- Submit a quote as a provider (increments the count)
- Clear per-field validation errors on client and server
- Mobile-friendly layout (single column on phones, two columns on desktop)

## Architecture

```
app/                  Next.js frontend (page, layout, styles)
app/api/              Route handlers — the API when deployed to Vercel
lib/                  Shared types + typed API client (used by both sides)
server/src/
  index.ts            API entry point (port 4000)
  app.ts              Express app factory + routes
  validation.ts       Zod schemas and error formatting
  repository.ts       Repository interface + in-memory implementation (tests)
  drizzleRepository.ts PostgreSQL implementation (Drizzle)
  db/schema.ts        requests + quotes tables
  db/client.ts        pg Pool + Drizzle client
  db/seed.ts          Sample data
drizzle/              Generated SQL migrations
tests/api.test.ts     API tests (in-memory repository, no DB needed)
docker-compose.yml    Local PostgreSQL
```

Design notes worth mentioning in an interview:

- **Quote count is computed, not stored.** The list query is one SQL
  statement: `requests LEFT JOIN quotes … GROUP BY requests.id,
  COUNT(quotes.id)`. LEFT JOIN keeps zero-quote requests visible, and the
  count can never drift from the quotes table.
- **Repository interface.** Routes depend on a small interface, not on the
  ORM. Production injects the Drizzle implementation; tests inject an
  in-memory one, so tests are fast and need no database.
- **Server validation is the source of truth.** The form mirrors the rules
  for instant feedback, but the API re-validates with Zod and returns
  `{ error, fields }` so the UI can show errors next to each field.
- **Money as whole AED integers** to avoid float rounding.
- **Two entry points, one core.** Express runs the API locally; on Vercel
  (which is serverless and has no always-on process) the same API is served
  by Next.js route handlers in `app/api`. Both are thin: they share the exact
  same Zod schemas and the same repository, so they cannot drift apart. This
  is the repository interface paying off — the core never knew which HTTP
  layer was calling it.

## API

| Method | Route                        | Description                                  |
| ------ | ---------------------------- | -------------------------------------------- |
| GET    | `/health`                    | Health check                                 |
| GET    | `/api/requests?category=X`   | List requests (optional category filter)     |
| POST   | `/api/requests`              | Create a request → `201` or `400 {fields}`   |
| POST   | `/api/requests/:id/quotes`   | Add a quote → `201`, `400`, or `404`         |

Example:

```bash
curl -X POST http://localhost:4000/api/requests \
  -H "Content-Type: application/json" \
  -d '{"title":"Deep cleaning for a studio flat","category":"Cleaning","budgetAed":300,"city":"Dubai"}'
```

## Run it locally

Prerequisites: Node.js 20+ and Docker (for PostgreSQL).

```bash
npm install
cp .env.example .env     # DATABASE_URL, API_PORT, NEXT_PUBLIC_API_URL
npm run db:up            # start PostgreSQL in Docker
npm run db:migrate       # create tables from drizzle/ migrations
npm run db:seed          # insert sample requests + quotes
npm run dev              # web on :3000 and API on :4000 together
```

Open http://localhost:3000.

Other commands:

```bash
npm test                 # 5 API tests
npm run typecheck        # frontend + server TypeScript
npm run build            # production build (Next.js + API)
npm start                # run the production build
npm run db:generate      # regenerate migrations after schema changes
npm run db:down          # stop PostgreSQL
```

## Deploy to Vercel

Vercel is serverless, so the Express server never runs there — the route
handlers in `app/api` serve the API instead, and the frontend calls them on
its own origin. Vercel does not host a database, so bring your own Postgres.

**1. Create a hosted Postgres.** [Neon](https://neon.tech) has a free tier and
a first-party Vercel integration; Supabase works too. Copy the **pooled**
connection string (Neon's contains `-pooler`) and make sure it ends with
`?sslmode=require`.

**2. Create the tables**, by pointing the migration at that database:

```bash
DATABASE_URL="<your hosted connection string>" npm run db:migrate
DATABASE_URL="<your hosted connection string>" npm run db:seed   # optional sample data
```

**3. Import the repo on Vercel** (New Project → import from GitHub). Keep the
detected Next.js preset and the default build command.

**4. Set one environment variable** in Project Settings → Environment Variables:

| Variable              | Value                                            |
| --------------------- | ------------------------------------------------ |
| `DATABASE_URL`        | your pooled, SSL connection string                |

Leave `NEXT_PUBLIC_API_URL` **unset** — unset means "same origin", which is
what routes the frontend to `app/api`. Setting it to `localhost:4000` would
break the deployed site.

**5. Deploy.** Then check `https://<your-app>.vercel.app/api/requests` returns
JSON, and add the URL to the **Live link** at the top of this README.

Notes:

- `API_PORT` and `docker-compose.yml` are local-only; Vercel ignores them.
- The pool is capped at one connection per serverless instance
  (`server/src/db/client.ts`), which is why the pooled endpoint matters.
- `npm start` runs Express alongside Next.js and is for a normal server, not
  for Vercel.

## Database schema

- `requests`: `id`, `title`, `category`, `budget_aed`, `city`,
  `description`, `created_at` (+ index on `category`)
- `quotes`: `id`, `request_id` (FK → requests, cascade delete),
  `provider_name`, `price_aed`, `message`, `created_at`
  (+ index on `request_id`)

## AI disclosure

AI tools were used to help build this project (scaffolding, boilerplate and
review), as permitted by the task brief. I reviewed and tested the code,
and I can explain the architecture, validation flow, database schema and
tests in the interview.

## Possible next steps

- Auth for customers/providers and quote acceptance
- Pagination and search on the request list
- City filter and sorting by budget
- Email/WhatsApp notifications when a quote arrives
