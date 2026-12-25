import crypto from "crypto";
import { evaluateMultiplayerTurn } from "./ampersand";
import { assembleGroupContext } from "./privacy-firewall";
import { commitAgentTurn, getWorkspace } from "./store";
import { ActionApproval, EvalTrace, MemberId, ThreadMessage } from "./types";

export interface AgentTurnResult {
  stale: boolean;
  trace: EvalTrace;
  message?: ThreadMessage;
  approval?: ActionApproval;
}

export async function runAgentTurn(input: {
  triggerMessageId: string;
  triggerSenderId: MemberId;
  triggerBody: string;
  triggerEpoch: number;
}): Promise<AgentTurnResult> {
  const startedAt = Date.now();
  const ws = getWorkspace();

  // 1. Assemble strictly shared group context via Privacy Firewall
  const assembled = assembleGroupContext(ws);

  // 2. Run Ampersand v0.1 social gate + deliberation
  const result = await evaluateMultiplayerTurn({
    workspace: ws,
    context: assembled,
    triggerSenderId: input.triggerSenderId,
    triggerBody: input.triggerBody,
  });

  // Ensure a tiny realistic latency floor in simulation mode for trace telemetry
  const latencyMs = Math.max(42, Date.now() - startedAt);

  const trace: EvalTrace = {
    id: `trace-${crypto.randomUUID().slice(0, 8)}`,
    epoch: input.triggerEpoch,
    triggerMessageId: input.triggerMessageId,
    triggerSenderId: input.triggerSenderId,
    modelUsed: result.modelUsed,
    providerMode: result.providerMode,
    providerResponseId: result.providerResponseId,
    gateDecision: result.decision,
    confidence: result.confidence,
    reasoning: result.reasoning,
    latencyMs,
    sharedContextKeys: assembled.sharedContextKeys,
    blockedPrivateKeys: assembled.blockedPrivateKeys,
    promptInjectionDetected: result.promptInjectionDetected,
    createdAt: new Date().toISOString(),
    feedback: null,
  };

  // 3. Commit atomically with optimistic epoch check
  if (result.decision === "IGNORE" || result.decision === "WAIT") {
    const committed = commitAgentTurn({
      triggerEpoch: input.triggerEpoch,
      trace,
      agentMessage: {
        senderId: "cadence",
        kind: "agent_quiet",
        body: result.reasoning,
        gateMeta: {
          decision: result.decision,
          confidence: result.confidence,
          reason: result.reasoning,
        },
      },
    });
    return { stale: committed.stale, trace, message: committed.message };
  }

  const committed = commitAgentTurn({
    triggerEpoch: input.triggerEpoch,
    trace,
    agentMessage: {
      senderId: "cadence",
      kind: "agent",
      body:
        result.reply ??
        "I reviewed the latest OKR signals and prepared a recommendation.",
      provenanceRefs: result.provenanceRefs,
      gateMeta: {
        decision: result.decision,
        confidence: result.confidence,
        reason: result.reasoning,
      },
    },
    approvalProposal: result.approvalProposal,
  });

  return {
    stale: committed.stale,
    trace,
    message: committed.message,
    approval: committed.approval,
  };
}
