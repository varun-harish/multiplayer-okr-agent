import { NextRequest, NextResponse } from "next/server";
import { getProviderStatus } from "@/lib/ampersand";
import { parseMemberId, sanitizeWorkspaceForMember } from "@/lib/sanitize";
import { getWorkspace, resetWorkspace } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const viewerId = parseMemberId(req.nextUrl.searchParams.get("memberId"));
  const ws = sanitizeWorkspaceForMember(getWorkspace(), viewerId);
  return NextResponse.json({
    workspace: ws,
    provider: getProviderStatus(),
  });
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    action?: string;
    memberId?: string;
  };

  if (body.action === "reset") {
    const viewerId = parseMemberId(body.memberId);
    const fresh = sanitizeWorkspaceForMember(resetWorkspace(), viewerId);
    return NextResponse.json({
      workspace: fresh,
      provider: getProviderStatus(),
    });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
