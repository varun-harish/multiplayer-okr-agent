import { NextRequest, NextResponse } from "next/server";
import { parseMemberId, sanitizeWorkspaceForMember } from "@/lib/sanitize";
import {
  getWorkspace,
  hydrateSharedStateIfBehind,
  setTraceFeedback,
} from "@/lib/store";
import { WorkspaceState } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = (await req.json().catch(() => null)) as {
    feedback?: "up" | "down" | null;
    viewerId?: string;
    clientSnapshot?: Partial<WorkspaceState>;
  } | null;

  hydrateSharedStateIfBehind(body?.clientSnapshot);

  const feedback =
    body?.feedback === "up" || body?.feedback === "down" ? body.feedback : null;

  const updated = setTraceFeedback(id, feedback);
  if (!updated) {
    return NextResponse.json({ error: "Trace not found." }, { status: 404 });
  }

  const viewerId = parseMemberId(body?.viewerId);
  return NextResponse.json({
    trace: updated,
    workspace: sanitizeWorkspaceForMember(getWorkspace(), viewerId),
  });
}
