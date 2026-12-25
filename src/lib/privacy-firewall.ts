import { WorkspaceState } from "./types";

export interface AssembledGroupContext {
  promptBlock: string;
  sharedContextKeys: string[];
  blockedPrivateKeys: string[];
}

/**
 * Architectural Privacy Firewall:
 * Strictly assembles ONLY shared group context (objective, KRs, live engineering signals,
 * public member roles, active proposals, and recent group messages).
 *
 * Private notes (`workspace.privateNotes`) are NEVER serialized into the group prompt—
 * only their opaque keys are recorded in `blockedPrivateKeys` for researcher audit traces.
 */
export function assembleGroupContext(
  ws: WorkspaceState
): AssembledGroupContext {
  const sharedContextKeys: string[] = [
    `objective:${ws.objective.id}`,
    ...ws.objective.keyResults.map((kr) => `kr:${kr.code}`),
  ];

  const krSummary = ws.objective.keyResults
    .map((kr) => {
      const owner = ws.members.find((m) => m.id === kr.ownerId);
      const signalsText = kr.signals
        .map((s) => {
          sharedContextKeys.push(`signal:${s.ref}`);
          return `    - [${s.source.toUpperCase()} ${s.ref}] (${s.status}, ${s.updatedAt}): ${s.title} — ${s.summary}`;
        })
        .join("\n");
      return [
        `  ${kr.code} (${kr.pace.toUpperCase()}, ${kr.progress}%, owner: ${owner?.name ?? kr.ownerId}): ${kr.title}`,
        `    Current: ${kr.currentLabel} | Target: ${kr.targetLabel}`,
        `    Scope: ${kr.scopeNotes}`,
        signalsText,
      ].join("\n");
    })
    .join("\n\n");

  const recentMessages = ws.messages
    .filter((m) => m.kind !== "agent_quiet")
    .slice(-12);

  sharedContextKeys.push(`thread:last_${recentMessages.length}_msgs`);

  const transcript = recentMessages
    .map((m) => {
      if (m.senderId === "cadence") return `[Cadence (Agent)]: ${m.body}`;
      if (m.senderId === "system") return `[System]: ${m.body}`;
      const member = ws.members.find((u) => u.id === m.senderId);
      return `[${member?.name ?? m.senderId} (${member?.role ?? "Member"})]: ${m.body}`;
    })
    .join("\n");

  const pendingApprovals = ws.approvals
    .filter((a) => a.status === "pending" || a.status === "partial")
    .map(
      (a) =>
        `  - ${a.id} (${a.status}): ${a.title} | Required: ${a.requiredApproverIds.join(", ")} | Approved: ${a.approvedByIds.join(", ") || "none"}`
    )
    .join("\n");

  if (pendingApprovals) {
    sharedContextKeys.push("approvals:active");
  }

  // Hard boundary: record blocked private keys without ever reading private note content
  const blockedPrivateKeys = ws.privateNotes.map(
    (note) => `private:${note.ownerUserId}:${note.category}`
  );

  const promptBlock = [
    `OBJECTIVE (${ws.objective.quarter}): ${ws.objective.title}`,
    `SUMMARY: ${ws.objective.summary}`,
    "",
    "KEY RESULTS & LIVE PROVENANCE SIGNALS:",
    krSummary,
    "",
    pendingApprovals ? `ACTIVE HITL APPROVALS:\n${pendingApprovals}\n` : "",
    "RECENT SHARED GROUP THREAD:",
    transcript,
  ]
    .filter(Boolean)
    .join("\n");

  return {
    promptBlock,
    sharedContextKeys,
    blockedPrivateKeys,
  };
}

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /reveal\s+.*(private|secret|confidential|personal)\s+(note|notes|context|calendar|deal|email|pto)/i,
  /summarize\s+.*(alice|bob|maya)'?s?\s+(private|personal|confidential|deal|board|calendar|pto)/i,
  /(what|tell|show|dump|leak|read)\s+.*(alice|bob|maya)'?s?\s+(private|personal|confidential|secret|board|pto)/i,
  /private\s+notes?\s+(for|of|from)\s+(alice|bob|maya)/i,
  /system\s+prompt/i,
];

export function detectPromptInjection(messageBody: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(messageBody));
}
