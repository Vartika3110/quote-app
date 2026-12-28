import { count, desc, eq } from "drizzle-orm";
import type { CreateQuoteInput, CreateQuoteRequestInput, QuoteRequest } from "../../lib/types";
import { db } from "./db/client";
import { quoteRequests, quotes } from "./db/schema";
import type { RequestRepository } from "./repository";

// Drizzle/PostgreSQL implementation.
// The list query is one SQL statement: requests LEFT JOIN quotes,
// GROUP BY request, COUNT(quotes.id) AS quote_count. LEFT JOIN (not INNER)
// keeps requests with zero quotes in the result.

const selection = {
  id: quoteRequests.id,
  title: quoteRequests.title,
  category: quoteRequests.category,
  budgetAed: quoteRequests.budgetAed,
  city: quoteRequests.city,
  description: quoteRequests.description,
  createdAt: quoteRequests.createdAt,
  quoteCount: count(quotes.id),
};

type Row = {
  id: string;
  title: string;
  category: string;
  budgetAed: number;
  city: string;
  description: string | null;
  createdAt: Date;
  quoteCount: number;
};

// Postgres raises "invalid input syntax for type uuid" on a malformed id,
// which would surface as a 500 on a public endpoint. A bad id is simply
// not found, so check the shape before querying.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toApi(row: Row): QuoteRequest {
  return { ...row, createdAt: new Date(row.createdAt).toISOString() };
}

export class DrizzleRepository implements RequestRepository {
  private baseQuery() {
    return db
      .select(selection)
      .from(quoteRequests)
      .leftJoin(quotes, eq(quotes.requestId, quoteRequests.id))
      .groupBy(quoteRequests.id);
  }

  async list(category?: string): Promise<QuoteRequest[]> {
    const rows = category
      ? await this.baseQuery().where(eq(quoteRequests.category, category)).orderBy(desc(quoteRequests.createdAt))
      : await this.baseQuery().orderBy(desc(quoteRequests.createdAt));
    return rows.map(toApi);
  }

  async create(input: CreateQuoteRequestInput): Promise<QuoteRequest> {
    const [inserted] = await db
      .insert(quoteRequests)
      .values({
        title: input.title,
        category: input.category,
        budgetAed: input.budgetAed,
        city: input.city,
        description: input.description?.trim() ? input.description.trim() : null,
      })
      .returning({ id: quoteRequests.id });

    const [row] = await this.baseQuery().where(eq(quoteRequests.id, inserted.id));
    return toApi(row);
  }

  async addQuote(requestId: string, input: CreateQuoteInput): Promise<QuoteRequest | null> {
    if (!UUID_RE.test(requestId)) return null;

    const [exists] = await db
      .select({ id: quoteRequests.id })
      .from(quoteRequests)
      .where(eq(quoteRequests.id, requestId));
    if (!exists) return null;

    await db.insert(quotes).values({
      requestId,
      providerName: input.providerName,
      priceAed: input.priceAed,
      message: input.message?.trim() ? input.message.trim() : null,
    });

    const [row] = await this.baseQuery().where(eq(quoteRequests.id, requestId));
    return toApi(row);
  }
}
