import type { ApiError, CreateQuoteInput, CreateQuoteRequestInput, QuoteRequest } from "./types";

// Small typed client for the Express API. Errors are thrown as ApiError
// objects so the UI can show per-field messages from the server.

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

async function handle<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & ApiError;
  if (!res.ok) {
    const err: ApiError = {
      error: data.error ?? "Request failed. Please try again.",
      fields: data.fields,
    };
    throw err;
  }
  return data;
}

export async function fetchRequests(category?: string): Promise<QuoteRequest[]> {
  const qs = category ? `?category=${encodeURIComponent(category)}` : "";
  const data = await handle<{ requests: QuoteRequest[] }>(await fetch(`${API_URL}/api/requests${qs}`));
  return data.requests;
}

export async function createRequest(input: CreateQuoteRequestInput): Promise<QuoteRequest> {
  const data = await handle<{ request: QuoteRequest }>(
    await fetch(`${API_URL}/api/requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
  return data.request;
}

export async function addQuote(requestId: string, input: CreateQuoteInput): Promise<QuoteRequest> {
  const data = await handle<{ request: QuoteRequest }>(
    await fetch(`${API_URL}/api/requests/${requestId}/quotes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
  return data.request;
}
