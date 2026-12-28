import { index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

// PostgreSQL schema (Drizzle ORM).
// Two tables: requests (what a customer wants) and quotes (provider offers).
// quoteCount is NOT stored as a column; it is computed with COUNT(*) over a
// LEFT JOIN, so it can never drift out of sync with the quotes table.

export const quoteRequests = pgTable(
  "requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    category: text("category").notNull(),
    budgetAed: integer("budget_aed").notNull(), // whole AED; avoids float rounding on money
    city: text("city").notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("requests_category_idx").on(t.category)],
);

export const quotes = pgTable(
  "quotes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => quoteRequests.id, { onDelete: "cascade" }),
    providerName: text("provider_name").notNull(),
    priceAed: integer("price_aed").notNull(),
    message: text("message"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("quotes_request_id_idx").on(t.requestId)],
);
