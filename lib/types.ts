// Shared types used by both the Next.js frontend and the Express API.
// Keeping them in one place means the API contract can't drift silently.

export const CATEGORIES = [
  "Cleaning",
  "Plumbing",
  "Electrical",
  "Painting",
  "AC & Cooling",
  "Handyman",
  "Moving",
  "Other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const CITIES = [
  "Dubai",
  "Abu Dhabi",
  "Sharjah",
  "Ajman",
  "Ras Al Khaimah",
  "Fujairah",
  "Umm Al Quwain",
] as const;

export type City = (typeof CITIES)[number];

/** A quote request as returned by the API (quoteCount is computed server-side). */
export interface QuoteRequest {
  id: string;
  title: string;
  category: string;
  budgetAed: number;
  city: string;
  description: string | null;
  quoteCount: number;
  createdAt: string; // ISO date string
}

export interface CreateQuoteRequestInput {
  title: string;
  category: string;
  budgetAed: number;
  city: string;
  description?: string;
}

export interface CreateQuoteInput {
  providerName: string;
  priceAed: number;
  message?: string;
}

/** Shape of every API error response: { error: string, fields?: { [field]: message } } */
export interface ApiError {
  error: string;
  fields?: Record<string, string>;
}
