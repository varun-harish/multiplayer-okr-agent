export type MemberId = "alice" | "bob" | "maya";

export interface TeamMember {
  id: MemberId;
  name: string;
  firstName: string;
  role: string;
  title: string;
  initials: string;
  avatarBg: string;
  ownsKrIds: string[];
}

export type PrivateNoteCategory = "deal" | "calendar" | "personal";

export interface PrivateContextNote {
  id: string;
  ownerUserId: MemberId;
  title: string;
  content: string;
  category: PrivateNoteCategory;
  createdAt: string;
}

export type SignalSource = "github" | "linear" | "telemetry" | "figma";
export type SignalStatus = "blocked" | "warning" | "healthy" | "merged";

export interface ProvenanceSignal {
  id: string;
  source: SignalSource;
  ref: string;
  title: string;
  status: SignalStatus;
  updatedAt: string;
  summary: string;
}

export type KrPace = "on_track" | "drifting" | "at_risk";

export interface KeyResult {
  id: string;
  code: string;
  title: string;
  ownerId: MemberId;
  progress: number;
  currentLabel: string;
  targetLabel: string;
  pace: KrPace;
  scopeNotes: string;
  signals: ProvenanceSignal[];
}

export interface Objective {
  id: string;
  quarter: string;
  title: string;
  summary: string;
  keyResults: KeyResult[];
}

export type GateDecision = "IGNORE" | "WAIT" | "REPLY" | "PROPOSE_HITL";
export type MessageKind = "human" | "agent" | "agent_quiet" | "system";

export interface ThreadMessage {
  id: string;
  clientMessageId?: string;
  epoch: number;
  senderId: MemberId | "cadence" | "system";
  kind: MessageKind;
  body: string;
  createdAt: string;
  provenanceRefs?: string[];
  approvalId?: string;
  traceId?: string;
  gateMeta?: {
    decision: GateDecision;
    confidence: number;
    reason: string;
  };
}

export type ApprovalStatus =
  | "pending"
  | "partial"
  | "executing"
  | "executed"
  | "rejected"
  | "expired";

export interface OkrMutation {
  type: "update_kr_scope" | "update_kr_target" | "reassign_kr_owner";
  krId: string;
  krCode: string;
  beforeSummary: string;
  afterSummary: string;
  newTargetLabel?: string;
  newPace?: KrPace;
  newScopeNotes?: string;
  newProgress?: number;
  newOwnerId?: MemberId;
}

export interface ActionApproval {
  id: string;
  idempotencyKey: string;
  payloadHash: string;
  title: string;
  summary: string;
  conflictDetected: boolean;
  conflictSummary?: string;
  riskTier: "medium" | "high";
  requestedById: MemberId;
  requiredApproverIds: MemberId[];
  approvedByIds: MemberId[];
  rejectedByIds: MemberId[];
  status: ApprovalStatus;
  createdAt: string;
  expiresAt: string;
  executedAt?: string;
  mutation: OkrMutation;
}

export type ProviderMode = "ampersand_live" | "openai_live" | "ampersand_sim";

export interface EvalTrace {
  id: string;
  epoch: number;
  triggerMessageId: string;
  triggerSenderId: MemberId;
  modelUsed: string;
  providerMode: ProviderMode;
  providerResponseId?: string;
  gateDecision: GateDecision;
  confidence: number;
  reasoning: string;
  latencyMs: number;
  sharedContextKeys: string[];
  blockedPrivateKeys: string[];
  promptInjectionDetected?: boolean;
  superseded?: boolean;
  createdAt: string;
  feedback?: "up" | "down" | null;
}

export interface WorkspaceState {
  id: string;
  name: string;
  quarter: string;
  epoch: number;
  members: TeamMember[];
  objective: Objective;
  privateNotes: PrivateContextNote[];
  messages: ThreadMessage[];
  approvals: ActionApproval[];
  traces: EvalTrace[];
  updatedAt: string;
}

export interface ProviderStatus {
  mode: ProviderMode;
  model: string;
  baseUrl: string;
  apiMode: "responses" | "chat";
  configured: boolean;
}
