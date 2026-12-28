import { NextResponse } from "next/server";
import { DrizzleRepository } from "@/server/src/drizzleRepository";
import { createRequestSchema, fieldErrors, listQuerySchema } from "@/server/src/validation";

// Vercel is serverless, so the Express server in server/src never runs there.
// These route handlers take its place in production. They stay deliberately
// thin: validation (Zod) and data access (the repository) are the very same
// modules Express uses, so the two entry points cannot drift apart, and the
// responses below mirror server/src/app.ts exactly.

export const runtime = "nodejs"; // the pg driver needs Node, not the edge runtime
export const dynamic = "force-dynamic"; // always read the database, never cache

const repo = new DrizzleRepository();

const SERVER_ERROR = { error: "Something went wrong. Please try again." };

export async function GET(request: Request) {
  try {
    const category = new URL(request.url).searchParams.get("category");
    const parsed = listQuerySchema.safeParse(category ? { category } : {});
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid filter.", fields: fieldErrors(parsed.error) },
        { status: 400 },
      );
    }
    return NextResponse.json({ requests: await repo.list(parsed.data.category) });
  } catch (err) {
    console.error(err);
    return NextResponse.json(SERVER_ERROR, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = createRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error) },
        { status: 400 },
      );
    }
    return NextResponse.json({ request: await repo.create(parsed.data) }, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json(SERVER_ERROR, { status: 500 });
  }
}
