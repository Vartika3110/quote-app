import { z } from "zod";
import { CATEGORIES, CITIES } from "../../lib/types";

// Validation lives on the server (the source of truth). The frontend mirrors
// these rules for instant feedback, but the API never trusts the client.
// Each message is written for a human, so it can be shown as-is in the UI.

export const createRequestSchema = z.object({
  title: z
    .string({ required_error: "Title is required." })
    .trim()
    .min(5, "Title must be at least 5 characters.")
    .max(120, "Title must be 120 characters or fewer."),
  category: z.enum(CATEGORIES, {
    errorMap: () => ({ message: `Category must be one of: ${CATEGORIES.join(", ")}.` }),
  }),
  budgetAed: z
    .number({ required_error: "Budget is required.", invalid_type_error: "Budget must be a number." })
    .int("Budget must be a whole number of AED.")
    .positive("Budget must be greater than 0 AED.")
    .max(1_000_000, "Budget looks too large — please check the amount."),
  city: z.enum(CITIES, {
    errorMap: () => ({ message: `City must be one of: ${CITIES.join(", ")}.` }),
  }),
  description: z
    .string()
    .trim()
    .max(1000, "Description must be 1000 characters or fewer.")
    .optional()
    .or(z.literal("")),
});

export const createQuoteSchema = z.object({
  providerName: z
    .string({ required_error: "Provider name is required." })
    .trim()
    .min(2, "Provider name must be at least 2 characters.")
    .max(80, "Provider name must be 80 characters or fewer."),
  priceAed: z
    .number({ required_error: "Price is required.", invalid_type_error: "Price must be a number." })
    .int("Price must be a whole number of AED.")
    .positive("Price must be greater than 0 AED.")
    .max(1_000_000, "Price looks too large — please check the amount."),
  message: z.string().trim().max(500, "Message must be 500 characters or fewer.").optional().or(z.literal("")),
});

export const listQuerySchema = z.object({
  category: z.enum(CATEGORIES).optional(),
});

/** Turn Zod issues into { fieldName: "first message for that field" }. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!fields[key]) fields[key] = issue.message;
  }
  return fields;
}
