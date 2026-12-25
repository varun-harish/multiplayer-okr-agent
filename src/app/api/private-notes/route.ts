import { NextRequest, NextResponse } from "next/server";
import { parseMemberId, sanitizeWorkspaceForMember } from "@/lib/sanitize";
import { addPrivateNote, getWorkspace } from "@/lib/store";
import { PrivateNoteCategory } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_CATEGORIES: PrivateNoteCategory[] = ["deal", "calendar", "personal"];

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as {
    ownerUserId?: string;
    title?: string;
    content?: string;
    category?: string;
  } | null;

  if (!body?.title?.trim() || !body?.content?.trim()) {
    return NextResponse.json(
      { error: "Title and content are required." },
      { status: 400 }
    );
  }

  const ownerUserId = parseMemberId(body.ownerUserId);
  const category: PrivateNoteCategory = VALID_CATEGORIES.includes(
    body.category as PrivateNoteCategory
  )
    ? (body.category as PrivateNoteCategory)
    : "personal";

  const note = addPrivateNote({
    ownerUserId,
    title: body.title,
    content: body.content,
    category,
  });

  return NextResponse.json(
    {
      note,
      workspace: sanitizeWorkspaceForMember(getWorkspace(), ownerUserId),
    },
    { status: 201 }
  );
}
