import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../server/src/app";
import { InMemoryRepository } from "../server/src/repository";

// API tests run against the in-memory repository, so they are fast and
// need no database. The Drizzle repository implements the same interface.

function makeApp() {
  return createApp(new InMemoryRepository());
}

const validRequest = {
  title: "Deep cleaning for a studio flat",
  category: "Cleaning",
  budgetAed: 300,
  city: "Dubai",
  description: "Weekend slot preferred.",
};

describe("Quote requests API", () => {
  let app: ReturnType<typeof makeApp>;
  beforeEach(() => {
    app = makeApp();
  });

  it("creates a request and lists it with quoteCount 0", async () => {
    const created = await request(app).post("/api/requests").send(validRequest).expect(201);
    expect(created.body.request.title).toBe(validRequest.title);
    expect(created.body.request.quoteCount).toBe(0);

    const listed = await request(app).get("/api/requests").expect(200);
    expect(listed.body.requests).toHaveLength(1);
    expect(listed.body.requests[0].id).toBe(created.body.request.id);
  });

  it("filters requests by category", async () => {
    await request(app).post("/api/requests").send(validRequest).expect(201);
    await request(app)
      .post("/api/requests")
      .send({ ...validRequest, title: "Fix bathroom tap leak", category: "Plumbing", city: "Sharjah" })
      .expect(201);

    const cleaning = await request(app).get("/api/requests?category=Cleaning").expect(200);
    expect(cleaning.body.requests).toHaveLength(1);
    expect(cleaning.body.requests[0].category).toBe("Cleaning");

    const painting = await request(app).get("/api/requests?category=Painting").expect(200);
    expect(painting.body.requests).toHaveLength(0);
  });

  it("rejects invalid input with clear per-field errors", async () => {
    const res = await request(app)
      .post("/api/requests")
      .send({ title: "Hi", category: "Gardening", budgetAed: -50, city: "London" })
      .expect(400);

    expect(res.body.fields.title).toMatch(/at least 5/i);
    expect(res.body.fields.category).toMatch(/Category must be one of/i);
    expect(res.body.fields.budgetAed).toMatch(/greater than 0/i);
    expect(res.body.fields.city).toMatch(/City must be one of/i);
  });

  it("adds a quote and increments the quote count", async () => {
    const created = await request(app).post("/api/requests").send(validRequest).expect(201);
    const id = created.body.request.id;

    const quoted = await request(app)
      .post(`/api/requests/${id}/quotes`)
      .send({ providerName: "Sparkle Homes (sample)", priceAed: 280 })
      .expect(201);
    expect(quoted.body.request.quoteCount).toBe(1);

    const listed = await request(app).get("/api/requests").expect(200);
    expect(listed.body.requests[0].quoteCount).toBe(1);
  });

  it("returns 404 when quoting a request that does not exist", async () => {
    await request(app)
      .post("/api/requests/does-not-exist/quotes")
      .send({ providerName: "Sample Provider", priceAed: 100 })
      .expect(404);
  });
});
