"use client";

import { useCallback, useEffect, useState } from "react";
import { addQuote, createRequest, fetchRequests } from "../lib/api";
import { CATEGORIES, CITIES, type ApiError, type QuoteRequest } from "../lib/types";

// One page, two jobs:
//  1. Post a quote request (form with clear per-field errors).
//  2. Browse requests, filter by category, see quote counts,
//     and (as a provider) submit a quote to bump the count.

export default function HomePage() {
  const [requests, setRequests] = useState<QuoteRequest[]>([]);
  const [filter, setFilter] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string>("");

  const load = useCallback(async (category: string) => {
    setLoading(true);
    setLoadError("");
    try {
      setRequests(await fetchRequests(category || undefined));
    } catch {
      setLoadError("Could not load requests. Is the API running on port 4000?");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(filter);
  }, [filter, load]);

  return (
    <main className="page">
      <header className="hero">
        <h1>Request a Quote</h1>
        <p>Tell us the job, your budget and your city — providers send quotes.</p>
      </header>

      <div className="layout">
        <RequestForm onCreated={() => void load(filter)} />

        <section aria-label="Quote requests">
          <div className="filters" role="group" aria-label="Filter by category">
            <button className="chip" aria-pressed={filter === ""} onClick={() => setFilter("")}>
              All
            </button>
            {CATEGORIES.map((c) => (
              <button key={c} className="chip" aria-pressed={filter === c} onClick={() => setFilter(c)}>
                {c}
              </button>
            ))}
          </div>

          {loadError && <p className="form-error">{loadError}</p>}
          {loading ? (
            <p className="empty">Loading requests…</p>
          ) : requests.length === 0 ? (
            <div className="card empty">
              No requests{filter ? ` in ${filter}` : ""} yet. Post the first one!
            </div>
          ) : (
            <div className="request-list">
              {requests.map((r) => (
                <RequestCard
                  key={r.id}
                  request={r}
                  onQuoted={(updated) =>
                    setRequests((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
                  }
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function RequestForm({ onCreated }: { onCreated: () => void }) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [budget, setBudget] = useState("");
  const [city, setCity] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Client-side checks mirror the server rules for instant feedback.
  // The server re-validates everything and its errors win.
  function validate(): Record<string, string> {
    const e: Record<string, string> = {};
    if (title.trim().length < 5) e.title = "Title must be at least 5 characters.";
    if (!category) e.category = "Please choose a category.";
    const amount = Number(budget);
    if (!budget || Number.isNaN(amount) || amount <= 0) e.budgetAed = "Budget must be greater than 0 AED.";
    else if (!Number.isInteger(amount)) e.budgetAed = "Budget must be a whole number of AED.";
    if (!city) e.city = "Please choose a city.";
    return e;
  }

  async function onSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    setSuccess("");
    setFormError("");
    const clientErrors = validate();
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) return;

    setSubmitting(true);
    try {
      await createRequest({
        title: title.trim(),
        category,
        budgetAed: Number(budget),
        city,
        description: description.trim() || undefined,
      });
      setTitle("");
      setCategory("");
      setBudget("");
      setCity("");
      setDescription("");
      setSuccess("Request posted — providers can now send quotes.");
      onCreated();
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.fields) setErrors(apiErr.fields);
      setFormError(apiErr.error ?? "Could not post your request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="card" onSubmit={onSubmit} noValidate>
      <h2>Post a request</h2>
      {formError && <p className="form-error">{formError}</p>}
      {success && <p className="success">{success}</p>}

      <div className="field">
        <label htmlFor="title">Title</label>
        <input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Deep cleaning for a 2-bedroom flat"
          aria-invalid={!!errors.title}
        />
        {errors.title && <p className="error">{errors.title}</p>}
      </div>

      <div className="field">
        <label htmlFor="category">Category</label>
        <select id="category" value={category} onChange={(e) => setCategory(e.target.value)} aria-invalid={!!errors.category}>
          <option value="">Choose a category…</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        {errors.category && <p className="error">{errors.category}</p>}
      </div>

      <div className="field">
        <label htmlFor="budget">Budget (AED)</label>
        <input
          id="budget"
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
          placeholder="e.g. 350"
          aria-invalid={!!errors.budgetAed}
        />
        {errors.budgetAed && <p className="error">{errors.budgetAed}</p>}
      </div>

      <div className="field">
        <label htmlFor="city">City</label>
        <select id="city" value={city} onChange={(e) => setCity(e.target.value)} aria-invalid={!!errors.city}>
          <option value="">Choose a city…</option>
          {CITIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        {errors.city && <p className="error">{errors.city}</p>}
      </div>

      <div className="field">
        <label htmlFor="description">Description (optional)</label>
        <textarea
          id="description"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Any details that help providers quote accurately…"
        />
        {errors.description && <p className="error">{errors.description}</p>}
      </div>

      <button className="btn" type="submit" disabled={submitting}>
        {submitting ? "Posting…" : "Request quotes"}
      </button>
    </form>
  );
}

function RequestCard({
  request,
  onQuoted,
}: {
  request: QuoteRequest;
  onQuoted: (updated: QuoteRequest) => void;
}) {
  const [open, setOpen] = useState(false);
  const [providerName, setProviderName] = useState("");
  const [price, setPrice] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    const e: Record<string, string> = {};
    if (providerName.trim().length < 2) e.providerName = "Provider name must be at least 2 characters.";
    const amount = Number(price);
    if (!price || Number.isNaN(amount) || amount <= 0) e.priceAed = "Price must be greater than 0 AED.";
    else if (!Number.isInteger(amount)) e.priceAed = "Price must be a whole number of AED.";
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    setSubmitting(true);
    try {
      const updated = await addQuote(request.id, { providerName: providerName.trim(), priceAed: amount });
      onQuoted(updated);
      setProviderName("");
      setPrice("");
      setOpen(false);
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.fields) setErrors(apiErr.fields);
      else setErrors({ form: apiErr.error ?? "Could not send quote." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <article className="request-card">
      <h3>{request.title}</h3>
      <div className="meta">
        <span>{request.category}</span>
        <span>{request.city}</span>
        <span>{new Date(request.createdAt).toLocaleDateString("en-GB")}</span>
      </div>
      {request.description && <p className="desc">{request.description}</p>}
      <div className="card-footer">
        <span className="budget">Budget: AED {request.budgetAed.toLocaleString()}</span>
        <span className="quotes-badge">
          {request.quoteCount} {request.quoteCount === 1 ? "quote" : "quotes"}
        </span>
        <button className="btn secondary" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          {open ? "Cancel" : "Send a quote"}
        </button>
      </div>

      {open && (
        <form className="quote-form" onSubmit={onSubmit} noValidate>
          {errors.form && <p className="form-error">{errors.form}</p>}
          <div className="quote-grid">
            <div className="field">
              <label htmlFor={`provider-${request.id}`}>Provider name</label>
              <input
                id={`provider-${request.id}`}
                value={providerName}
                onChange={(e) => setProviderName(e.target.value)}
                placeholder="Your business name"
                aria-invalid={!!errors.providerName}
              />
              {errors.providerName && <p className="error">{errors.providerName}</p>}
            </div>
            <div className="field">
              <label htmlFor={`price-${request.id}`}>Price (AED)</label>
              <input
                id={`price-${request.id}`}
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="e.g. 320"
                aria-invalid={!!errors.priceAed}
              />
              {errors.priceAed && <p className="error">{errors.priceAed}</p>}
            </div>
          </div>
          <button className="btn" type="submit" disabled={submitting}>
            {submitting ? "Sending…" : "Submit quote"}
          </button>
        </form>
      )}
    </article>
  );
}
