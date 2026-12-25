import { NextRequest, NextResponse } from "next/server";
import { runAgentTurn } from "@/lib/agent-harness";
import { parseMemberId } from "@/lib/sanitize";
import { appendHumanMessage } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as {
    senderId?: string;
    body?: string;
    clientMessageId?: string;
    skipAgent?: boolean;
  } | null;

  if (!body || !body.body || !body.body.trim()) {
    return NextResponse.json(
      { error: "Message body is required." },
      { status: 400 }
    );
  }

  const senderId = parseMemberId(body.senderId);
  const appended = appendHumanMessage({
    senderId,
    body: body.body,
    clientMessageId: body.clientMessageId,
  });

  if (appended.deduplicated || body.skipAgent) {
    return NextResponse.json({
      message: appended.message,
      deduplicated: appended.deduplicated,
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
  });
}
