import { NextRequest, NextResponse } from "next/server";
import { parseMemberId } from "@/lib/sanitize";
import { resolveApproval } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = (await req.json().catch(() => null)) as {
    actorId?: string;
    decision?: "approve" | "reject";
  } | null;

  if (
    !body ||
    (body.decision !== "approve" && body.decision !== "reject")
  ) {
    return NextResponse.json(
      { error: "Valid decision ('approve' | 'reject') is required." },
      { status: 400 }
    );
  }

  const actorId = parseMemberId(body.actorId);
  const result = resolveApproval({
    approvalId: id,
    actorId,
    decision: body.decision,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    approval: result.approval,
    executedNow: result.executedNow,
  });
}
