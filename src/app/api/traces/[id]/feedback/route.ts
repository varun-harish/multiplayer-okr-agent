import { NextRequest, NextResponse } from "next/server";
import { setTraceFeedback } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = (await req.json().catch(() => null)) as {
    feedback?: "up" | "down" | null;
  } | null;

  const feedback =
    body?.feedback === "up" || body?.feedback === "down" ? body.feedback : null;

  const updated = setTraceFeedback(id, feedback);
  if (!updated) {
    return NextResponse.json({ error: "Trace not found." }, { status: 404 });
  }

  return NextResponse.json({ trace: updated });
}
