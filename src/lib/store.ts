import crypto from "crypto";
import { createSeedWorkspace } from "./seed";
import {
  ActionApproval,
  EvalTrace,
  MemberId,
  OkrMutation,
  PrivateContextNote,
  PrivateNoteCategory,
  ThreadMessage,
  WorkspaceState,
} from "./types";

type Subscriber = (state: WorkspaceState) => void;

interface StoreContainer {
  workspace: WorkspaceState;
  subscribers: Set<Subscriber>;
}

const globalForStore = globalThis as unknown as {
  __cadenceStore?: StoreContainer;
};

function getContainer(): StoreContainer {
  if (!globalForStore.__cadenceStore) {
    globalForStore.__cadenceStore = {
      workspace: createSeedWorkspace(),
      subscribers: new Set<Subscriber>(),
    };
  }
  return globalForStore.__cadenceStore;
}

export function getWorkspace(): WorkspaceState {
  return getContainer().workspace;
}

export function subscribeWorkspace(fn: Subscriber): () => void {
  const { subscribers } = getContainer();
  subscribers.add(fn);
  return () => {
    subscribers.delete(fn);
  };
}

function broadcast(): void {
  const { workspace, subscribers } = getContainer();
  workspace.updatedAt = new Date().toISOString();
  for (const fn of subscribers) {
    try {
      fn(workspace);
    } catch {
      // Ignore closed subscriber streams
    }
  }
}

export function resetWorkspace(): WorkspaceState {
  const container = getContainer();
  container.workspace = createSeedWorkspace();
  broadcast();
  return container.workspace;
}

/**
 * Serverless cold-start resilience:
 * If a stateless container boots fresh (lower epoch than the active browser session),
 * re-hydrate shared room state (messages, objective, approvals, traces) while strictly
 * preserving server-owned private notes so client state can never alter privacy boundaries.
 */
export function hydrateSharedStateIfBehind(
  clientSnapshot?: Partial<WorkspaceState> | null
): void {
  if (!clientSnapshot || typeof clientSnapshot.epoch !== "number") return;
  const ws = getWorkspace();
  if (clientSnapshot.epoch > ws.epoch) {
    if (clientSnapshot.objective) ws.objective = clientSnapshot.objective;
    if (Array.isArray(clientSnapshot.messages)) ws.messages = clientSnapshot.messages;
    if (Array.isArray(clientSnapshot.approvals)) ws.approvals = clientSnapshot.approvals;
    if (Array.isArray(clientSnapshot.traces)) ws.traces = clientSnapshot.traces;
    ws.epoch = clientSnapshot.epoch;
    return;
  }

  // Even at equal epoch, merge approval sign-offs so a warm peer container never drops a partial approval
  if (
    clientSnapshot.epoch === ws.epoch &&
    Array.isArray(clientSnapshot.approvals)
  ) {
    for (const incoming of clientSnapshot.approvals) {
      const existing = ws.approvals.find((a) => a.id === incoming.id);
      if (!existing) {
        ws.approvals.unshift(incoming);
      } else {
        for (const id of incoming.approvedByIds) {
          if (!existing.approvedByIds.includes(id)) {
            existing.approvedByIds.push(id);
          }
        }
        for (const id of incoming.rejectedByIds) {
          if (!existing.rejectedByIds.includes(id)) {
            existing.rejectedByIds.push(id);
          }
        }
        if (
          existing.status === "pending" &&
          (incoming.status === "partial" ||
            incoming.status === "executed" ||
            incoming.status === "rejected")
        ) {
          existing.status = incoming.status;
        }
      }
    }
  }
}

export function appendHumanMessage(input: {
  senderId: MemberId;
  body: string;
  clientMessageId?: string;
}): { message: ThreadMessage; epoch: number; deduplicated: boolean } {
  const ws = getWorkspace();

  if (input.clientMessageId) {
    const existing = ws.messages.find(
      (m) => m.clientMessageId === input.clientMessageId
    );
    if (existing) {
      return { message: existing, epoch: ws.epoch, deduplicated: true };
    }
  }

  ws.epoch += 1;
  const message: ThreadMessage = {
    id: `msg-${crypto.randomUUID().slice(0, 8)}`,
    clientMessageId: input.clientMessageId,
    epoch: ws.epoch,
    senderId: input.senderId,
    kind: "human",
    body: input.body.trim(),
    createdAt: new Date().toISOString(),
  };

  ws.messages.push(message);
  broadcast();
  return { message, epoch: ws.epoch, deduplicated: false };
}

export function commitAgentTurn(input: {
  triggerEpoch: number;
  trace: EvalTrace;
  agentMessage?: Omit<ThreadMessage, "id" | "epoch" | "createdAt">;
  approvalProposal?: {
    title: string;
    summary: string;
    conflictDetected: boolean;
    conflictSummary?: string;
    riskTier: "medium" | "high";
    requestedById: MemberId;
    requiredApproverIds: MemberId[];
    mutation: OkrMutation;
  };
}): { stale: boolean; message?: ThreadMessage; approval?: ActionApproval } {
  const ws = getWorkspace();

  // Optimistic epoch check: prevent stale replies when a newer message arrived mid-deliberation
  if (ws.epoch !== input.triggerEpoch) {
    ws.traces.unshift({
      ...input.trace,
      superseded: true,
      reasoning: `${input.trace.reasoning} [Superseded: thread advanced from epoch ${input.triggerEpoch} -> ${ws.epoch}]`,
    });
    broadcast();
    return { stale: true };
  }

  let createdApproval: ActionApproval | undefined;
  if (input.approvalProposal) {
    const payloadHash = crypto
      .createHash("sha256")
      .update(JSON.stringify(input.approvalProposal.mutation))
      .digest("hex")
      .slice(0, 12);

    const idempotencyKey = `hitl_${input.approvalProposal.mutation.krId}_${payloadHash}_e${input.triggerEpoch}`;

    // Deduplicate identical pending proposal
    const existingPending = ws.approvals.find(
      (a) =>
        a.payloadHash === payloadHash &&
        (a.status === "pending" || a.status === "partial")
    );

    if (existingPending) {
      createdApproval = existingPending;
    } else {
      const now = Date.now();
      createdApproval = {
        id: `apr-${crypto.randomUUID().slice(0, 8)}`,
        idempotencyKey,
        payloadHash,
        title: input.approvalProposal.title,
        summary: input.approvalProposal.summary,
        conflictDetected: input.approvalProposal.conflictDetected,
        conflictSummary: input.approvalProposal.conflictSummary,
        riskTier: input.approvalProposal.riskTier,
        requestedById: input.approvalProposal.requestedById,
        requiredApproverIds: input.approvalProposal.requiredApproverIds,
        approvedByIds: [],
        rejectedByIds: [],
        status: "pending",
        createdAt: new Date(now).toISOString(),
        expiresAt: new Date(now + 15 * 60_000).toISOString(),
        mutation: input.approvalProposal.mutation,
      };
      ws.approvals.unshift(createdApproval);
    }
  }

  let createdMessage: ThreadMessage | undefined;
  if (input.agentMessage) {
    createdMessage = {
      ...input.agentMessage,
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      epoch: ws.epoch,
      createdAt: new Date().toISOString(),
      approvalId: createdApproval?.id ?? input.agentMessage.approvalId,
      traceId: input.trace.id,
    };
    ws.messages.push(createdMessage);
  }

  ws.epoch += 1;
  ws.traces.unshift(input.trace);
  broadcast();

  return { stale: false, message: createdMessage, approval: createdApproval };
}

export function resolveApproval(input: {
  approvalId: string;
  actorId: MemberId;
  decision: "approve" | "reject";
}):
  | { ok: true; approval: ActionApproval; executedNow: boolean }
  | { ok: false; status: number; error: string } {
  const ws = getWorkspace();
  const approval = ws.approvals.find((a) => a.id === input.approvalId);

  if (!approval) {
    return { ok: false, status: 404, error: "Approval request not found." };
  }

  // Expiry check
  if (
    (approval.status === "pending" || approval.status === "partial") &&
    Date.now() > new Date(approval.expiresAt).getTime()
  ) {
    approval.status = "expired";
    ws.epoch += 1;
    broadcast();
    return {
      ok: false,
      status: 409,
      error: "Approval expired before consensus was reached.",
    };
  }

  // Idempotent guard: already terminal
  if (
    approval.status === "executed" ||
    approval.status === "rejected" ||
    approval.status === "expired"
  ) {
    return { ok: true, approval, executedNow: false };
  }

  // Strict authority check: only required approvers can sign off or reject
  if (!approval.requiredApproverIds.includes(input.actorId)) {
    const allowedNames = approval.requiredApproverIds
      .map((id) => ws.members.find((m) => m.id === id)?.firstName ?? id)
      .join(" & ");
    return {
      ok: false,
      status: 403,
      error: `Authority check failed: only ${allowedNames} can approve or reject this OKR mutation.`,
    };
  }

  const actor = ws.members.find((m) => m.id === input.actorId);

  if (input.decision === "reject") {
    if (!approval.rejectedByIds.includes(input.actorId)) {
      approval.rejectedByIds.push(input.actorId);
    }
    approval.status = "rejected";
    ws.epoch += 1;
    ws.messages.push({
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      epoch: ws.epoch,
      senderId: "system",
      kind: "system",
      body: `${actor?.firstName ?? input.actorId} declined "${approval.title}". No changes were applied to ${approval.mutation.krCode}.`,
      createdAt: new Date().toISOString(),
      approvalId: approval.id,
    });
    broadcast();
    return { ok: true, approval, executedNow: false };
  }

  // Record approval idempotently
  if (!approval.approvedByIds.includes(input.actorId)) {
    approval.approvedByIds.push(input.actorId);
  }

  const allApproved = approval.requiredApproverIds.every((id) =>
    approval.approvedByIds.includes(id)
  );

  if (!allApproved) {
    approval.status = "partial";
    ws.epoch += 1;
    broadcast();
    return { ok: true, approval, executedNow: false };
  }

  // Atomic execution transition (exactly-once side effect)
  approval.status = "executing";
  applyOkrMutation(ws, approval);
  approval.status = "executed";
  approval.executedAt = new Date().toISOString();
  ws.epoch += 1;

  const approverNames = approval.approvedByIds
    .map((id) => ws.members.find((m) => m.id === id)?.firstName ?? id)
    .join(" & ");

  ws.messages.push({
    id: `msg-${crypto.randomUUID().slice(0, 8)}`,
    epoch: ws.epoch,
    senderId: "system",
    kind: "system",
    body: `Consensus reached (${approverNames}) — executed "${approval.title}" on ${approval.mutation.krCode} [key: ${approval.idempotencyKey}].`,
    createdAt: new Date().toISOString(),
    approvalId: approval.id,
    provenanceRefs: [approval.mutation.krCode],
  });

  broadcast();
  return { ok: true, approval, executedNow: true };
}

function applyOkrMutation(ws: WorkspaceState, approval: ActionApproval): void {
  const kr = ws.objective.keyResults.find((k) => k.id === approval.mutation.krId);
  if (!kr) return;

  const { mutation } = approval;
  if (mutation.newTargetLabel) kr.targetLabel = mutation.newTargetLabel;
  if (mutation.newPace) kr.pace = mutation.newPace;
  if (mutation.newScopeNotes) kr.scopeNotes = mutation.newScopeNotes;
  if (typeof mutation.newProgress === "number") kr.progress = mutation.newProgress;
  if (mutation.newOwnerId) kr.ownerId = mutation.newOwnerId;

  kr.signals.unshift({
    id: `sig-${crypto.randomUUID().slice(0, 6)}`,
    source: "linear",
    ref: `OKR-${approval.id.slice(-4).toUpperCase()}`,
    title: approval.title,
    status: "healthy",
    updatedAt: "just now",
    summary: `Approved by ${approval.approvedByIds.join(" & ")}: ${mutation.afterSummary}`,
  });
}

export function addPrivateNote(input: {
  ownerUserId: MemberId;
  title: string;
  content: string;
  category: PrivateNoteCategory;
}): PrivateContextNote {
  const ws = getWorkspace();
  const note: PrivateContextNote = {
    id: `pn-${crypto.randomUUID().slice(0, 8)}`,
    ownerUserId: input.ownerUserId,
    title: input.title.trim(),
    content: input.content.trim(),
    category: input.category,
    createdAt: new Date().toISOString(),
  };
  ws.privateNotes.unshift(note);
  broadcast();
  return note;
}

export function setTraceFeedback(
  traceId: string,
  feedback: "up" | "down" | null
): EvalTrace | null {
  const ws = getWorkspace();
  const trace = ws.traces.find((t) => t.id === traceId);
  if (!trace) return null;
  trace.feedback = feedback;
  broadcast();
  return trace;
}
