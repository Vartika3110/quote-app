"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { addQuote, createRequest, fetchRequests } from "../lib/api";
import { CATEGORIES, CITIES, type ApiError, type QuoteRequest } from "../lib/types";

// Two audiences, two views, one page:
//  1. "Browse requests" — filter by category, see quote counts, and (as a
//     provider) send a quote.
//  2. "Post a request"  — the customer-side form.
// They are separate tabs so neither audience has to scroll past the other's
// UI. Posting switches back to Browse and clears the filter, so the customer
// sees their new request land at the top of the list instead of submitting
// into a void.

type View = "browse" | "post";

const VIEWS: { id: View; label: string }[] = [
  { id: "browse", label: "Browse requests" },
  { id: "post", label: "Post a request" },
];

export default function HomePage() {
  const [view, setView] = useState<View>("browse");
  const [requests, setRequests] = useState<QuoteRequest[]>([]);
  const [filter, setFilter] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string>("");
  const [notice, setNotice] = useState<string>("");
  // Bumped to force a reload even when the filter value has not changed.
  const [reloadToken, setReloadToken] = useState(0);

  const load = useCallback(async (category: string) => {
    setLoading(true);
    setLoadError("");
    try {
      setRequests(await fetchRequests(category || undefined));
    } catch {
      setLoadError("Could not load requests. Please refresh and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(filter);
  }, [filter, load, reloadToken]);

  function changeView(next: View) {
    setView(next);
    setNotice("");
  }

  // The confirmation lives here rather than in the form: the form unmounts as
  // soon as we switch to Browse, so a message inside it would never be read.
  function handleCreated(created: QuoteRequest) {
    setNotice(`"${created.title}" is posted — providers can now send quotes.`);
    setFilter("");
    setReloadToken((n) => n + 1);
    setView("browse");
  }

  return (
    <main className="page">
      <header className="hero">
        <h1>Request a Quote</h1>
        <p>Tell us the job, your budget and your city — providers send quotes.</p>
      </header>

      <ViewTabs view={view} onChange={changeView} />

      {view === "post" ? (
        <section
          id="panel-post"
          role="tabpanel"
          aria-labelledby="tab-post"
          className="panel panel-narrow"
        >
          <RequestForm onCreated={handleCreated} />
        </section>
      ) : (
        <section id="panel-browse" role="tabpanel" aria-labelledby="tab-browse" className="panel">
          {notice && (
            <p className="success" role="status">
              {notice}
            </p>
          )}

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
      )}
    </main>
  );
}

// A real tablist: arrow/Home/End move between tabs and only the selected tab
// is in the tab order, which is what screen readers and keyboard users expect.
function ViewTabs({ view, onChange }: { view: View; onChange: (v: View) => void }) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  function select(next: View) {
    onChange(next);
    refs.current[next]?.focus();
  }

  function move(delta: number) {
    const i = VIEWS.findIndex((v) => v.id === view);
    select(VIEWS[(i + delta + VIEWS.length) % VIEWS.length].id);
  }

  function onKeyDown(ev: React.KeyboardEvent<HTMLDivElement>) {
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") {
      ev.preventDefault();
      move(1);
    } else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") {
      ev.preventDefault();
      move(-1);
    } else if (ev.key === "Home") {
      ev.preventDefault();
      select(VIEWS[0].id);
    } else if (ev.key === "End") {
      ev.preventDefault();
      select(VIEWS[VIEWS.length - 1].id);
    }
  }

  return (
    <div className="tabs" role="tablist" aria-label="Choose what you want to do" onKeyDown={onKeyDown}>
      {VIEWS.map((v) => (
        <button
          key={v.id}
          id={`tab-${v.id}`}
          ref={(el) => {
            refs.current[v.id] = el;
          }}
          role="tab"
          type="button"
          className="tab"
          aria-selected={view === v.id}
          aria-controls={`panel-${v.id}`}
          tabIndex={view === v.id ? 0 : -1}
          onClick={() => onChange(v.id)}
        >
          {v.label}
        </button>
      ))}
    </div>
  );
}

function RequestForm({ onCreated }: { onCreated: (created: QuoteRequest) => void }) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [budget, setBudget] = useState("");
  const [city, setCity] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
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
    setFormError("");
    const clientErrors = validate();
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) return;

    setSubmitting(true);
    try {
      const created = await createRequest({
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
      setErrors({});
      onCreated(created);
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
