import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import type { RequestRepository } from "./repository";
import { createQuoteSchema, createRequestSchema, fieldErrors, listQuerySchema } from "./validation";

// App factory: takes a repository so tests can inject the in-memory one.
// Routes:
//   GET  /health                     -> { ok: true }
//   GET  /api/requests?category=X    -> QuoteRequest[] (newest first, with quoteCount)
//   POST /api/requests               -> 201 QuoteRequest | 400 { error, fields }
//   POST /api/requests/:id/quotes    -> 201 updated QuoteRequest | 400 | 404

export function createApp(repo: RequestRepository) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get("/health", (_req, res) => res.json({ ok: true }));

  app.get("/api/requests", async (req, res, next) => {
    try {
      const parsed = listQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid filter.", fields: fieldErrors(parsed.error) });
      }
      const requests = await repo.list(parsed.data.category);
      return res.json({ requests });
    } catch (err) {
      return next(err);
    }
  });

  app.post("/api/requests", async (req, res, next) => {
    try {
      const parsed = createRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res
          .status(400)
          .json({ error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error) });
      }
      const created = await repo.create(parsed.data);
      return res.status(201).json({ request: created });
    } catch (err) {
      return next(err);
    }
  });

  app.post("/api/requests/:id/quotes", async (req, res, next) => {
    try {
      const parsed = createQuoteSchema.safeParse(req.body);
      if (!parsed.success) {
        return res
          .status(400)
          .json({ error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error) });
      }
      const updated = await repo.addQuote(req.params.id, parsed.data);
      if (!updated) return res.status(404).json({ error: "Quote request not found." });
      return res.status(201).json({ request: updated });
    } catch (err) {
      return next(err);
    }
  });

  app.use((_req, res) => res.status(404).json({ error: "Route not found." }));

  // Central error handler: log the real error, return a safe message.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  });

  return app;
}
