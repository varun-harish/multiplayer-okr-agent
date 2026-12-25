import { NextRequest, NextResponse } from "next/server";
import { parseMemberId, sanitizeWorkspaceForMember } from "@/lib/sanitize";
import {
  getWorkspace,
  hydrateSharedStateIfBehind,
  resolveApproval,
} from "@/lib/store";
import { WorkspaceState } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = (await req.json().catch(() => null)) as {
    actorId?: string;
    decision?: "approve" | "reject";
    clientSnapshot?: Partial<WorkspaceState>;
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

  hydrateSharedStateIfBehind(body.clientSnapshot);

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
    workspace: sanitizeWorkspaceForMember(getWorkspace(), actorId),
  });
}
