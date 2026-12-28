# Request a Quote — GetMyServ skill task

A small full-stack app built for the GetMyServ Junior Full Stack Developer
skill task. A customer posts a home-service job (title, category, budget in
AED, city); providers send quotes; every request shows how many quotes it
has received. Sample data only.

**Live link:** _to be added after deployment_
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
