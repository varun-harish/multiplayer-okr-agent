import { NextRequest, NextResponse } from "next/server";
import { runAgentTurn } from "@/lib/agent-harness";
import { parseMemberId, sanitizeWorkspaceForMember } from "@/lib/sanitize";
import {
  appendHumanMessage,
  getWorkspace,
  hydrateSharedStateIfBehind,
} from "@/lib/store";
import { WorkspaceState } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as {
    senderId?: string;
    viewerId?: string;
    body?: string;
    clientMessageId?: string;
    skipAgent?: boolean;
    clientSnapshot?: Partial<WorkspaceState>;
  } | null;

  if (!body || !body.body || !body.body.trim()) {
    return NextResponse.json(
      { error: "Message body is required." },
      { status: 400 }
    );
  }

  hydrateSharedStateIfBehind(body.clientSnapshot);

  const senderId = parseMemberId(body.senderId);
  const viewerId = parseMemberId(body.viewerId ?? body.senderId);
  const appended = appendHumanMessage({
    senderId,
    body: body.body,
    clientMessageId: body.clientMessageId,
  });

  if (appended.deduplicated || body.skipAgent) {
    return NextResponse.json({
      message: appended.message,
      deduplicated: appended.deduplicated,
      workspace: sanitizeWorkspaceForMember(getWorkspace(), viewerId),
    });
  }

  const agentTurn = await runAgentTurn({
    triggerMessageId: appended.message.id,
    triggerSenderId: senderId,
    triggerBody: appended.message.body,
    triggerEpoch: appended.epoch,
  });

  return NextResponse.json({
    message: appended.message,
    agentTurn,
    workspace: sanitizeWorkspaceForMember(getWorkspace(), viewerId),
  });
}
