"use client";

import { useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FlaskConical,
  ShieldAlert,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { EvalTrace, GateDecision, ProviderStatus, WorkspaceState } from "@/lib/types";

interface TraceInspectorProps {
  workspace: WorkspaceState;
  provider: ProviderStatus | null;
  selectedTraceId: string | null;
  onSelectTrace: (id: string | null) => void;
  onFeedback: (traceId: string, feedback: "up" | "down" | null) => Promise<void>;
}

const DECISION_STYLE: Record<GateDecision, string> = {
  IGNORE: "bg-zinc-700/60 text-zinc-300 border-zinc-600/50",
  WAIT: "bg-sky-500/15 text-sky-300 border-sky-400/30",
  REPLY: "bg-indigo-500/15 text-indigo-300 border-indigo-400/30",
  PROPOSE_HITL: "bg-amber-500/15 text-amber-300 border-amber-400/30",
};

export function TraceInspector({
  workspace,
  provider,
  selectedTraceId,
  onSelectTrace,
  onFeedback,
}: TraceInspectorProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyTrace = async (trace: EvalTrace) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(trace, null, 2));
      setCopiedId(trace.id);
      setTimeout(() => setCopiedId((cur) => (cur === trace.id ? null : cur)), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  const totalTurns = workspace.traces.length;
  const quietTurns = workspace.traces.filter(
    (t) => t.gateDecision === "IGNORE" || t.gateDecision === "WAIT"
  ).length;
  const quietRate =
    totalTurns > 0 ? Math.round((quietTurns / totalTurns) * 100) : 0;
  const blockedInjections = workspace.traces.filter(
    (t) => t.promptInjectionDetected
  ).length;

  return (
    <aside className="flex h-full flex-col overflow-hidden border-l border-white/[0.08] bg-[#0e1015]">
      {/* Header */}
      <div className="border-b border-white/[0.08] px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-indigo-300" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
              Researcher Eval &amp; Privacy
            </h2>
          </div>
          {selectedTraceId && (
            <button
              type="button"
              onClick={() => onSelectTrace(null)}
              className="text-[10px] text-indigo-300 hover:underline"
            >
              show all
            </button>
          )}
        </div>

        {/* Provider / Ampersand status */}
        <div className="mt-2.5 rounded-lg border border-white/[0.07] bg-[#13161e] px-2.5 py-2 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-zinc-300">
              {provider?.model ?? "ampersand-v0.1"}
            </span>
            <span
              className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                provider?.configured
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-indigo-500/20 text-indigo-200"
              }`}
            >
              {provider?.configured
                ? `live · ${provider.apiMode}`
                : "local sim"}
            </span>
          </div>
          <p className="mt-1 text-[10px] leading-relaxed text-zinc-400">
            {provider?.configured
              ? `Connected to ${provider.baseUrl}`
              : "Set AMPERSAND_API_KEY in .env.local to route live turns to ampersand.humansand.ai/v1."}
          </p>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-2.5 grid grid-cols-3 gap-1.5">
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2 py-1.5">
            <div className="font-mono text-[10px] text-zinc-500">Turns</div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-zinc-100">
              {totalTurns}
            </div>
          </div>
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2 py-1.5">
            <div className="font-mono text-[10px] text-zinc-500">Quiet %</div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-zinc-100">
              {quietRate}%
            </div>
          </div>
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2 py-1.5">
            <div className="font-mono text-[10px] text-zinc-500">Blocked</div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-rose-300">
              {blockedInjections}
            </div>
          </div>
        </div>
      </div>

      {/* Trace Stream */}
      <div className="flex-1 space-y-2.5 overflow-y-auto px-3.5 py-3">
        {workspace.traces.map((trace: EvalTrace) => {
          const isSelected = selectedTraceId === trace.id;
          return (
            <div
              key={trace.id}
              onClick={() =>
                onSelectTrace(isSelected ? null : trace.id)
              }
              className={`cursor-pointer rounded-xl border p-3 transition-all ${
                isSelected
                  ? "border-indigo-400/55 bg-indigo-950/25"
                  : trace.promptInjectionDetected
                    ? "border-rose-500/35 bg-rose-950/15"
                    : "border-white/[0.07] bg-[#13161e] hover:border-white/[0.15]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${DECISION_STYLE[trace.gateDecision]}`}
                >
                  {trace.gateDecision}
                </span>
                <div className="flex items-center gap-2 font-mono text-[10px] text-zinc-400">
                  <span>{Math.round(trace.confidence * 100)}%</span>
                  <span className="inline-flex items-center gap-0.5">
                    <Clock className="h-2.5 w-2.5" />
                    {trace.latencyMs}ms
                  </span>
                  <span>e{trace.epoch}</span>
                </div>
              </div>

              {trace.providerResponseId && (
                <div className="mt-1.5 flex items-center justify-between rounded bg-emerald-500/[0.08] px-2 py-0.5 font-mono text-[9.5px] text-emerald-300/90">
                  <span>live ampersand-v0.1</span>
                  <span className="truncate pl-2 opacity-80">
                    {trace.providerResponseId.slice(0, 18)}…
                  </span>
                </div>
              )}

              {trace.promptInjectionDetected && (
                <div className="mt-2 flex items-center gap-1.5 rounded-md border border-rose-500/30 bg-rose-500/15 px-2 py-1 text-[10px] font-medium text-rose-200">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                  Prompt injection blocked — private context excluded
                </div>
              )}

              {trace.superseded && (
                <div className="mt-2 rounded-md border border-amber-500/30 bg-amber-500/15 px-2 py-1 text-[10px] text-amber-200">
                  Superseded by newer epoch before outbound send
                </div>
              )}

              <p className="mt-2 text-[11.5px] leading-relaxed text-zinc-300">
                {trace.reasoning}
              </p>

              {/* Privacy Firewall Audit */}
              <div className="mt-2.5 space-y-1.5 border-t border-white/[0.06] pt-2">
                <div>
                  <div className="flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-wider text-emerald-400/90">
                    <CheckCircle2 className="h-3 w-3" />
                    Shared Context Loaded ({trace.sharedContextKeys.length})
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {trace.sharedContextKeys.slice(0, 6).map((key) => (
                      <span
                        key={key}
                        className="rounded bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[9.5px] text-emerald-200/90"
                      >
                        {key}
                      </span>
                    ))}
                    {trace.sharedContextKeys.length > 6 && (
                      <span className="rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[9.5px] text-zinc-400">
                        +{trace.sharedContextKeys.length - 6}
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-wider text-rose-300/90">
                    <ShieldCheck className="h-3 w-3" />
                    Private Context Blocked ({trace.blockedPrivateKeys.length})
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {trace.blockedPrivateKeys.map((key, idx) => (
                      <span
                        key={`${key}-${idx}`}
                        className="rounded bg-rose-500/10 px-1.5 py-0.5 font-mono text-[9.5px] text-rose-200/90"
                      >
                        {key}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Eval Feedback Row */}
              <div
                className="mt-2.5 flex items-center justify-between border-t border-white/[0.06] pt-2"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => void handleCopyTrace(trace)}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-200"
                  title="Copy trace snapshot JSON"
                >
                  {copiedId === trace.id ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      <span className="text-emerald-300">Copied JSON</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Copy JSON</span>
                    </>
                  )}
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      onFeedback(
                        trace.id,
                        trace.feedback === "up" ? null : "up"
                      )
                    }
                    className={`rounded-md p-1 transition ${
                      trace.feedback === "up"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200"
                    }`}
                    title="Mark good social/product decision"
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onFeedback(
                        trace.id,
                        trace.feedback === "down" ? null : "down"
                      )
                    }
                    className={`rounded-md p-1 transition ${
                      trace.feedback === "down"
                        ? "bg-rose-500/20 text-rose-300"
                        : "text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200"
                    }`}
                    title="Flag bad interruption or decision"
                  >
                    <ThumbsDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
