import type { CreateQuoteInput, CreateQuoteRequestInput, QuoteRequest } from "../../lib/types";

// The API talks to a repository interface, not directly to the ORM.
// - DrizzleRepository is used in real runs (PostgreSQL).
// - InMemoryRepository is used in tests, so tests need no database.
// This is a small example of dependency inversion: routes don't care
// where the data lives.

export interface RequestRepository {
  list(category?: string): Promise<QuoteRequest[]>;
  create(input: CreateQuoteRequestInput): Promise<QuoteRequest>;
  addQuote(requestId: string, input: CreateQuoteInput): Promise<QuoteRequest | null>;
}

export class InMemoryRepository implements RequestRepository {
  private requests: QuoteRequest[] = [];
  private seq = 0;

  async list(category?: string): Promise<QuoteRequest[]> {
    const rows = category ? this.requests.filter((r) => r.category === category) : this.requests;
    // Newest first, same as the Drizzle implementation.
    return [...rows].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async create(input: CreateQuoteRequestInput): Promise<QuoteRequest> {
    const row: QuoteRequest = {
      id: `req-${++this.seq}`,
      title: input.title,
      category: input.category,
      budgetAed: input.budgetAed,
      city: input.city,
      description: input.description?.trim() ? input.description.trim() : null,
      quoteCount: 0,
      createdAt: new Date().toISOString(),
    };
    this.requests.push(row);
    return row;
  }

  async addQuote(requestId: string, _input: CreateQuoteInput): Promise<QuoteRequest | null> {
    const row = this.requests.find((r) => r.id === requestId);
    if (!row) return null;
    row.quoteCount += 1;
    return row;
  }
}
