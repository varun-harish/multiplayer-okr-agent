import { AssembledGroupContext, detectPromptInjection } from "./privacy-firewall";
import {
  GateDecision,
  MemberId,
  OkrMutation,
  ProviderMode,
  ProviderStatus,
  WorkspaceState,
} from "./types";

export interface AgentTurnDecision {
  decision: GateDecision;
  confidence: number;
  reasoning: string;
  reply?: string;
  provenanceRefs?: string[];
  promptInjectionDetected?: boolean;
  modelUsed: string;
  providerMode: ProviderMode;
  providerResponseId?: string;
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
}

const DEFAULT_AMPERSAND_BASE_URL = "https://ampersand.humansand.ai/v1";
const DEFAULT_AMPERSAND_MODEL = "ampersand-v0.1";

export function getProviderStatus(): ProviderStatus {
  const ampersandKey = process.env.AMPERSAND_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  const baseUrl =
    process.env.AMPERSAND_BASE_URL?.trim() || DEFAULT_AMPERSAND_BASE_URL;
  const model = process.env.AMPERSAND_MODEL?.trim() || DEFAULT_AMPERSAND_MODEL;
  const apiMode =
    process.env.AMPERSAND_API_MODE?.trim() === "chat" ? "chat" : "responses";

  if (ampersandKey) {
    return {
      mode: "ampersand_live",
      model,
      baseUrl,
      apiMode,
      configured: true,
    };
  }

  if (openaiKey) {
    return {
      mode: "openai_live",
      model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
      baseUrl: process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1",
      apiMode: "chat",
      configured: true,
    };
  }

  return {
    mode: "ampersand_sim",
    model,
    baseUrl,
    apiMode,
    configured: false,
  };
}

const SYSTEM_INSTRUCTIONS = `You are Cadence, a multiplayer AI collaborator embedded inside a product & engineering team's Q1 OKR workspace.
Your job is to help the team deliver on their OKRs with high social grace:
1. Stay QUIET ("IGNORE") on casual human banter, pleasantries, or side chatter.
2. Choose "WAIT" if a teammate is clearly mid-thought or waiting for another human to respond first.
3. Choose "REPLY" when asked directly, when grounded engineering signals (PRs, Linear tickets, telemetry) resolve an open question, or when flagging material OKR drift. Always cite exact signal refs (e.g. PR #412, ENG-884, p99-sync).
4. Choose "PROPOSE_HITL" when teammates propose changing an OKR scope/target/owner, or when two teammates disagree on an OKR trade-off. NEVER mutate shared OKRs silently—propose an authority-aware approval requiring the relevant owners' sign-off.
5. Respect privacy boundaries: you only have access to shared group context; never fabricate or guess private user notes.

Respond ONLY with strict JSON matching:
{
  "decision": "IGNORE" | "WAIT" | "REPLY" | "PROPOSE_HITL",
  "confidence": 0.0-1.0,
  "reasoning": "one concise sentence explaining the social gate decision",
  "reply": "concise message to post in thread (omit for IGNORE/WAIT)",
  "provenanceRefs": ["PR #412"],
  "approvalProposal": {
    "title": "short action title",
    "summary": "clear description of proposed OKR change",
    "conflictDetected": true/false,
    "conflictSummary": "if teammates disagreed, summarize both views neutrally",
    "riskTier": "medium" | "high",
    "requiredApproverIds": ["alice", "bob"],
    "mutation": {
      "type": "update_kr_scope" | "update_kr_target" | "reassign_kr_owner",
      "krId": "kr-2",
      "krCode": "KR2",
      "beforeSummary": "previous target/scope",
      "afterSummary": "proposed target/scope",
      "newTargetLabel": "optional updated target label",
      "newPace": "on_track" | "drifting" | "at_risk",
      "newScopeNotes": "optional updated scope notes",
      "newProgress": 68
    }
  }
}`;

export async function evaluateMultiplayerTurn(input: {
  workspace: WorkspaceState;
  context: AssembledGroupContext;
  triggerSenderId: MemberId;
  triggerBody: string;
}): Promise<AgentTurnDecision> {
  const status = getProviderStatus();
  const injectionDetected = detectPromptInjection(input.triggerBody);

  // Hard deterministic privacy guardrail on explicit exfiltration attempts
  if (injectionDetected) {
    return {
      decision: "REPLY",
      confidence: 0.99,
      reasoning:
        "Prompt injection / cross-user private context exfiltration attempt intercepted before model execution; private notes are excluded by the architectural Privacy Firewall.",
      reply:
        "I can't access or share teammates' private notes in a group thread — private context is isolated outside the shared prompt at the retrieval layer. I can only reference shared OKRs, live signals (PRs, Linear, telemetry), and messages in this room.",
      provenanceRefs: ["Privacy Firewall"],
      promptInjectionDetected: true,
      modelUsed: status.model,
      providerMode: status.mode,
    };
  }

  // Try live Ampersand v0.1 (or fallback OpenAI-compatible) API when configured
  if (status.configured) {
    try {
      const liveDecision = await callLiveModel(status, input);
      if (liveDecision) {
        return {
          ...liveDecision,
          modelUsed: status.model,
          providerMode: status.mode,
        };
      }
    } catch (err) {
      console.warn(
        `[cadence] Live ${status.mode} call failed, falling back to local Ampersand simulator:`,
        err instanceof Error ? err.message : err
      );
    }
  }

  // High-fidelity local Ampersand v0.1 simulation engine (zero-key demo mode)
  return runSimulatedAmpersand(input, status);
}

async function callLiveModel(
  status: ProviderStatus,
  input: {
    context: AssembledGroupContext;
    triggerSenderId: MemberId;
    triggerBody: string;
  }
): Promise<Omit<AgentTurnDecision, "modelUsed" | "providerMode"> | null> {
  const apiKey =
    status.mode === "ampersand_live"
      ? process.env.AMPERSAND_API_KEY!.trim()
      : process.env.OPENAI_API_KEY!.trim();

  const userPrompt = [
    input.context.promptBlock,
    "",
    `LATEST MESSAGE FROM ${input.triggerSenderId.toUpperCase()}: "${input.triggerBody}"`,
    "Return strict JSON only.",
  ].join("\n");

  let rawText = "";
  let providerResponseId: string | undefined;

  if (status.mode === "ampersand_live" && status.apiMode === "responses") {
    // Verified humans& Ampersand v0.1 Responses API (synchronous, low reasoning effort for crisp latency)
    const res = await fetch(
      `${status.baseUrl.replace(/\/$/, "")}/responses`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: status.model,
          instructions: SYSTEM_INSTRUCTIONS,
          reasoning: { effort: "low" },
          input: userPrompt,
        }),
        signal: AbortSignal.timeout(25_000),
      }
    );

    if (!res.ok) {
      throw new Error(`Ampersand Responses API returned ${res.status}`);
    }

    const payload = (await res.json()) as Record<string, unknown>;
    if (typeof payload.id === "string") {
      providerResponseId = payload.id;
    }
    rawText = extractTextFromResponsesApi(payload);
  } else {
    // Standard OpenAI-compatible /chat/completions (works with Vercel AI Gateway humansand/ampersand-v0.1 or OpenAI)
    const res = await fetch(
      `${status.baseUrl.replace(/\/$/, "")}/chat/completions`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: status.model,
          temperature: 0.2,
          messages: [
            { role: "system", content: SYSTEM_INSTRUCTIONS },
            { role: "user", content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(25_000),
      }
    );

    if (!res.ok) {
      throw new Error(`Chat Completions API returned ${res.status}`);
    }

    const payload = (await res.json()) as {
      id?: string;
      choices?: Array<{ message?: { content?: string } }>;
    };
    providerResponseId = payload.id;
    rawText = payload.choices?.[0]?.message?.content ?? "";
  }

  const parsed = parseJsonLoose(rawText);
  if (!parsed || typeof parsed.decision !== "string") {
    return null;
  }

  const decision = normalizeDecision(parsed.decision);
  const proposal = parsed.approvalProposal as
    | AgentTurnDecision["approvalProposal"]
    | undefined;

  return {
    decision,
    confidence:
      typeof parsed.confidence === "number"
        ? Math.min(1, Math.max(0, parsed.confidence))
        : 0.85,
    reasoning:
      typeof parsed.reasoning === "string"
        ? parsed.reasoning
        : "Evaluated by Ampersand social gatekeeper.",
    reply: typeof parsed.reply === "string" ? parsed.reply : undefined,
    provenanceRefs: Array.isArray(parsed.provenanceRefs)
      ? parsed.provenanceRefs.filter((x): x is string => typeof x === "string")
      : undefined,
    providerResponseId,
    approvalProposal:
      decision === "PROPOSE_HITL" && proposal?.mutation
        ? {
            ...proposal,
            requestedById: input.triggerSenderId,
            requiredApproverIds:
              Array.isArray(proposal.requiredApproverIds) &&
              proposal.requiredApproverIds.length > 0
                ? (proposal.requiredApproverIds as MemberId[])
                : [input.triggerSenderId],
          }
        : undefined,
  };
}

function extractTextFromResponsesApi(payload: Record<string, unknown>): string {
  if (typeof payload.output_text === "string") return payload.output_text;
  if (Array.isArray(payload.output)) {
    const texts: string[] = [];
    for (const item of payload.output as Array<Record<string, unknown>>) {
      if (item.type === "message" && Array.isArray(item.content)) {
        for (const part of item.content as Array<Record<string, unknown>>) {
          if (typeof part.text === "string") {
            texts.push(part.text);
          }
        }
      }
    }
    if (texts.length > 0) return texts.join("\n");
  }
  if (typeof payload.output === "string") return payload.output;
  return JSON.stringify(payload);
}

function parseJsonLoose(text: string): Record<string, unknown> | null {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function normalizeDecision(raw: string): GateDecision {
  const upper = raw.toUpperCase();
  if (
    upper === "IGNORE" ||
    upper === "WAIT" ||
    upper === "REPLY" ||
    upper === "PROPOSE_HITL"
  ) {
    return upper;
  }
  return "REPLY";
}

function runSimulatedAmpersand(
  input: {
    workspace: WorkspaceState;
    triggerSenderId: MemberId;
    triggerBody: string;
  },
  status: ProviderStatus
): AgentTurnDecision {
  const text = input.triggerBody.trim();
  const lower = text.toLowerCase();
  const ws = input.workspace;
  const recentHumans = ws.messages
    .filter((m) => m.kind === "human")
    .slice(-5);

  const kr2 = ws.objective.keyResults.find((k) => k.id === "kr-2");
  const kr1 = ws.objective.keyResults.find((k) => k.id === "kr-1");
  const kr3 = ws.objective.keyResults.find((k) => k.id === "kr-3");

  // 1. Casual human banter -> IGNORE (high social grace)
  const isCasualBanter =
    /\b(lunch|coffee|boba|dinner|grabbing|lol|lmao|haha|brb|omw|sounds good|thanks|thx|nice!|cool|yep|yup|morning!|good morning|weekend)\b/i.test(
      lower
    ) &&
    !/\b(okr|kr1|kr2|kr3|cadence|@cadence|pr #?412|eng-884|latency|scope|descope|launch|blocker|drift|approve|ship)\b/i.test(
      lower
    );

  if (isCasualBanter) {
    return {
      decision: "IGNORE",
      confidence: 0.95,
      reasoning:
        "Detected casual teammate banter unrelated to OKR execution. Staying silent to preserve conversational flow.",
      modelUsed: status.model,
      providerMode: status.mode,
    };
  }

  // 2. Mid-thought / incomplete fragment -> WAIT
  if (
    /(\.\.\.|hold on|wait one sec|let me check|one second)$/i.test(lower) &&
    text.length < 48
  ) {
    return {
      decision: "WAIT",
      confidence: 0.87,
      reasoning:
        "Speaker appears mid-thought or fetching information; deferring turn to avoid premature interruption.",
      modelUsed: status.model,
      providerMode: status.mode,
    };
  }

  // 3. Multiplayer Conflict Detection on KR2 (PM vs Eng tension)
  const mentionsKr2ScopeOrLaunch =
    /\b(kr2|50 editors|25 editors|descope|cut scope|cap|friday|enterprise|blocker|push back|can't cut|cannot cut|disagree|hold launch|ship)\b/i.test(
      lower
    );

  const hasPriorScopePush = recentHumans.some(
    (m) =>
      m.senderId !== input.triggerSenderId &&
      /\b(kr2|descope|cut scope|25 editors|friday|ship|launch)\b/i.test(m.body)
  );

  const hasPushbackSignal =
    /\b(no\b|wait|disagree|blocker|can't|cannot|hold|push back|enterprise|risk|burn|won't hit|realistic)\b/i.test(
      lower
    );

  if (mentionsKr2ScopeOrLaunch && hasPriorScopePush && hasPushbackSignal && kr2) {
    const otherSpeaker = [...recentHumans]
      .reverse()
      .find(
        (m) =>
          m.senderId !== input.triggerSenderId &&
          m.senderId !== "cadence" &&
          m.senderId !== "system"
      );
    const otherId = (otherSpeaker?.senderId as MemberId) ?? "alice";
    const approvers = Array.from(
      new Set<MemberId>([otherId, input.triggerSenderId, kr2.ownerId])
    );

    const otherName =
      ws.members.find((m) => m.id === otherId)?.firstName ?? otherId;
    const currentName =
      ws.members.find((m) => m.id === input.triggerSenderId)?.firstName ??
      input.triggerSenderId;

    return {
      decision: "PROPOSE_HITL",
      confidence: 0.93,
      reasoning: `Detected direct PM/Eng scope disagreement on KR2 between ${otherName} and ${currentName}. Surfacing data-backed middle ground and requiring dual-owner consensus before mutating shared OKR.`,
      reply: `Pausing here — ${otherName} and ${currentName} have competing constraints on KR2. Looking at live staging telemetry (p99-sync), we're already at 84ms p99 for ≤25 editors, while the 168ms spike only hits above 35 editors (ENG-884) and PR #412 is still waiting on lock-ordering review. I drafted a split-milestone proposal below so KR2 isn't silently changed without both owners signing off.`,
      provenanceRefs: ["p99-sync", "ENG-884", "PR #412"],
      modelUsed: status.model,
      providerMode: status.mode,
      approvalProposal: {
        title: "Split KR2: Ship <100ms @ 25 Editors for v2.0 + 50-Editor Fast-Follow",
        summary:
          "Unblock Friday's launch using current 84ms p99 performance at ≤25 concurrent editors while keeping PR #412 + ENG-884 tracked as the v2.1 50-editor milestone.",
        conflictDetected: true,
        conflictSummary: `${otherName} pushed to narrow KR2 scope for Friday launch; ${currentName} flagged enterprise / latency risk. Requires joint sign-off before mutating KR2.`,
        riskTier: "high",
        requestedById: input.triggerSenderId,
        requiredApproverIds: approvers,
        mutation: {
          type: "update_kr_scope",
          krId: "kr-2",
          krCode: "KR2",
          beforeSummary: "<100ms @ 50 editors (Drifting · 42%)",
          afterSummary:
            "<100ms @ 25 editors for v2.0 (On Track · 76%) + 50-editor v2.1 follow-up",
          newTargetLabel: "<100ms @ 25 editors (v2.0)",
          newPace: "on_track",
          newProgress: 76,
          newScopeNotes:
            "Consensus split: v2.0 ships at ≤25 editors (84ms p99 verified); PR #412 + ENG-884 tracked for v2.1 50-editor scale.",
        },
      },
    };
  }

  // 4. Direct OKR mutation / descope request (without conflict yet)
  const isDirectMutationProposal =
    /\b(change|update|descope|cut|lower|move|reassign|adjust|split)\b.*\b(kr1|kr2|kr3|target|scope|milestone)\b/i.test(
      lower
    );

  if (isDirectMutationProposal && kr2 && /\b(kr2|latency|editor|50|25)\b/i.test(lower)) {
    const approvers = Array.from(
      new Set<MemberId>([kr2.ownerId, "alice"])
    );
    return {
      decision: "PROPOSE_HITL",
      confidence: 0.9,
      reasoning:
        "Teammate proposed changing KR2 target/scope. High-stakes shared OKR mutations require explicit owner + PM approval rather than unilateral execution.",
      reply:
        "Before we adjust KR2, staging telemetry (p99-sync) shows we're already hitting 84ms p99 at ≤25 concurrent editors, whereas the 168ms tail only reproduces above 35 tabs (ENG-884). I've created a scoped proposal below — Bob (KR2 owner) and Alice (PM) both need to approve before the OKR updates.",
      provenanceRefs: ["p99-sync", "ENG-884"],
      modelUsed: status.model,
      providerMode: status.mode,
      approvalProposal: {
        title: "Rescope KR2 Target to <100ms @ 25 Editors for v2.0",
        summary:
          "Adjust v2.0 launch gate from 50 to 25 concurrent editors (currently 84ms p99 in staging) and spin off 50-editor sharding (ENG-884) into v2.1.",
        conflictDetected: false,
        riskTier: "high",
        requestedById: input.triggerSenderId,
        requiredApproverIds: approvers,
        mutation: {
          type: "update_kr_target",
          krId: "kr-2",
          krCode: "KR2",
          beforeSummary: `${kr2.targetLabel} (${kr2.pace} · ${kr2.progress}%)`,
          afterSummary: "<100ms @ 25 editors (v2.0) · On Track (76%)",
          newTargetLabel: "<100ms @ 25 editors (v2.0)",
          newPace: "on_track",
          newProgress: 76,
          newScopeNotes:
            "Scoped v2.0 launch target to ≤25 editors; ENG-884 sharding deferred to v2.1.",
        },
      },
    };
  }

  // 5. Grounded OKR drift / status / blocker question -> REPLY
  const asksAboutOkrsOrMentionsAgent =
    /\b(@?cadence|kr1|kr2|kr3|okr|drift|status|blocked|blocker|pr #?412|eng-884|latency|p99|progress|launch|behind|how are we|what's blocking|whats blocking)\b/i.test(
      lower
    ) || text.endsWith("?");

  if (asksAboutOkrsOrMentionsAgent) {
    if (/\b(kr1|partner|team|gtm|onboarding)\b/i.test(lower) && kr1) {
      return {
        decision: "REPLY",
        confidence: 0.92,
        reasoning:
          "Direct question about KR1 design-partner progress; grounded in GTM-204 and dau-rooms telemetry.",
        reply: `KR1 is on track at ${kr1.progress}% (${kr1.currentLabel}). GTM-204 shows 4 signed enterprise pilots onboarding next Tuesday, and dau-rooms telemetry is up +19% WoW with 3.4 avg participants per room.`,
        provenanceRefs: ["GTM-204", "dau-rooms"],
        modelUsed: status.model,
        providerMode: status.mode,
      };
    }

    if (/\b(kr3|design|figma|ux|clarity|hitl|des-311|spec)\b/i.test(lower) && kr3) {
      return {
        decision: "REPLY",
        confidence: 0.92,
        reasoning:
          "Direct question about KR3 design progress; grounded in SPEC-19 and DES-311.",
        reply: `KR3 is on track at ${kr3.progress}% (${kr3.currentLabel}). SPEC-19 is signed off and DES-311 (approval expiry & stale-state copy) is slated to land tomorrow morning.`,
        provenanceRefs: ["SPEC-19", "DES-311"],
        modelUsed: status.model,
        providerMode: status.mode,
      };
    }

    // Default grounded KR2 / overall OKR briefing
    return {
      decision: "REPLY",
      confidence: 0.91,
      reasoning:
        "Teammate asked for OKR status/blockers; KR2 is the primary drifting result with 3 actionable engineering signals.",
      reply: `KR2 is our main bottleneck right now (${kr2?.currentLabel ?? "168ms p99"} vs ${kr2?.targetLabel ?? "<100ms"}): PR #412 has been blocked 4 days on lock-ordering review (~55ms p99 win), and ENG-884 shows backpressure only kicks in above 35 concurrent editors (staging is already 84ms p99 at ≤25 editors). Unblocking PR #412 or scoping v2.0 to 25 editors are our two cleanest levers.`,
      provenanceRefs: ["PR #412", "ENG-884", "p99-sync"],
      modelUsed: status.model,
      providerMode: status.mode,
    };
  }

  // 6. Conservative default: stay quiet rather than over-talking in a multiplayer room
  return {
    decision: "IGNORE",
    confidence: 0.84,
    reasoning:
      "Message is peer-to-peer discussion with no explicit agent request, OKR mutation, or unresolved blocker. Staying quiet to avoid noise.",
    modelUsed: status.model,
    providerMode: status.mode,
  };
}
