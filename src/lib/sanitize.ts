import { MemberId, WorkspaceState } from "./types";

const VALID_MEMBERS: MemberId[] = ["alice", "bob", "maya"];

export function parseMemberId(raw: string | null | undefined): MemberId {
  if (raw && VALID_MEMBERS.includes(raw as MemberId)) {
    return raw as MemberId;
  }
  return "alice";
}

/**
 * Wire-level privacy isolation:
 * Strips every other teammate's private notes before sending workspace state
 * to the browser client (both REST and SSE).
 */
export function sanitizeWorkspaceForMember(
  ws: WorkspaceState,
  viewerId: MemberId
): WorkspaceState {
  return {
    ...ws,
    privateNotes: ws.privateNotes.filter(
      (note) => note.ownerUserId === viewerId
    ),
  };
}
