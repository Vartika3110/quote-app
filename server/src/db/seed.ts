import { db, pool } from "./client";
import { quoteRequests, quotes } from "./schema";

// Sample data only — no real customers or providers.
// Run with: npm run db:seed

const samples = [
  {
    title: "Deep cleaning for a 2-bedroom apartment",
    category: "Cleaning",
    budgetAed: 350,
    city: "Dubai",
    description: "Move-out deep clean including kitchen and two bathrooms.",
    quotes: [
      { providerName: "Sparkle Homes (sample)", priceAed: 320 },
      { providerName: "CleanPro UAE (sample)", priceAed: 399 },
    ],
  },
  {
    title: "Fix leaking kitchen sink pipe",
    category: "Plumbing",
    budgetAed: 250,
    city: "Sharjah",
    description: "Water pooling under the sink since yesterday.",
    quotes: [{ providerName: "FixIt Plumbing (sample)", priceAed: 220 }],
  },
  {
    title: "AC not cooling in living room",
    category: "AC & Cooling",
    budgetAed: 500,
    city: "Dubai",
    description: "Split AC blowing warm air, needs inspection and gas check.",
    quotes: [],
  },
  {
    title: "Paint one bedroom wall",
    category: "Painting",
    budgetAed: 600,
    city: "Abu Dhabi",
    description: "Single accent wall, paint provided by customer.",
    quotes: [
      { providerName: "ColourWorks (sample)", priceAed: 550 },
      { providerName: "Paint Masters (sample)", priceAed: 620 },
      { providerName: "HomeFinish (sample)", priceAed: 580 },
    ],
  },
  {
    title: "Install ceiling lights in hallway",
    category: "Electrical",
    budgetAed: 300,
    city: "Dubai",
    description: "Three LED ceiling lights, wiring already in place.",
    quotes: [],
  },
];

async function main() {
  await db.delete(quotes);
  await db.delete(quoteRequests);

  for (const s of samples) {
    const { quotes: sampleQuotes, ...request } = s;
    const [inserted] = await db.insert(quoteRequests).values(request).returning({ id: quoteRequests.id });
    if (sampleQuotes.length > 0) {
      await db.insert(quotes).values(sampleQuotes.map((q) => ({ ...q, requestId: inserted.id })));
    }
  }
  console.log(`Seeded ${samples.length} sample requests.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
