import { NextRequest } from "next/server";
import { parseMemberId, sanitizeWorkspaceForMember } from "@/lib/sanitize";
import { getWorkspace, subscribeWorkspace } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const viewerId = parseMemberId(req.nextUrl.searchParams.get("memberId"));
  const encoder = new TextEncoder();

  let unsubscribe: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const sendState = () => {
        const sanitized = sanitizeWorkspaceForMember(getWorkspace(), viewerId);
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(sanitized)}\n\n`)
        );
      };

      // Send initial snapshot immediately
      sendState();

      // Push updates whenever any tab mutates state
      unsubscribe = subscribeWorkspace(() => {
        sendState();
      });

      // Keepalive comment every 20s
      heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": keepalive\n\n"));
        } catch {
          // Stream closed
        }
      }, 20_000);
    },
    cancel() {
      if (unsubscribe) unsubscribe();
      if (heartbeat) clearInterval(heartbeat);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
