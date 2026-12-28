import { NextResponse } from "next/server";
import { DrizzleRepository } from "@/server/src/drizzleRepository";
import { createQuoteSchema, fieldErrors } from "@/server/src/validation";

// Serverless counterpart of POST /api/requests/:id/quotes in server/src/app.ts.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const repo = new DrizzleRepository();

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    // In Next.js 15 route params arrive as a promise.
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = createQuoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error) },
        { status: 400 },
      );
    }
    const updated = await repo.addQuote(id, parsed.data);
    if (!updated) return NextResponse.json({ error: "Quote request not found." }, { status: 404 });
    return NextResponse.json({ request: updated }, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
