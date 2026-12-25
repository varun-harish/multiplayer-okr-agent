"use client";

import { useState } from "react";
import { Check, Copy, ShieldAlert, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { EvalTrace, GateDecision, ProviderStatus, WorkspaceState } from "@/lib/types";

interface TraceInspectorProps {
  workspace: WorkspaceState;
  provider: ProviderStatus | null;
  selectedTraceId: string | null;
  onSelectTrace: (id: string | null) => void;
  onFeedback: (traceId: string, feedback: "up" | "down" | null) => Promise<void>;
  onClose?: () => void;
}

const DECISION_TEXT: Record<GateDecision, string> = {
  IGNORE: "text-zinc-400",
  WAIT: "text-sky-300",
  REPLY: "text-indigo-300",
  PROPOSE_HITL: "text-amber-300",
};

export function TraceInspector({
  workspace,
  provider,
  selectedTraceId,
  onSelectTrace,
  onFeedback,
  onClose,
}: TraceInspectorProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyTrace = async (trace: EvalTrace) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(trace, null, 2));
      setCopiedId(trace.id);
      setTimeout(
        () => setCopiedId((cur) => (cur === trace.id ? null : cur)),
        1400
      );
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

  return (
    <aside className="flex h-full flex-col overflow-hidden border-l border-white/[0.06] bg-[#0b0b0e]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
        <div>
          <h2 className="text-xs font-medium text-zinc-200">
            Eval &amp; Privacy Traces
          </h2>
          <p className="mt-0.5 font-mono text-[10.5px] text-zinc-500">
            {provider?.model ?? "ampersand-v0.1"} · {totalTurns} turns ·{" "}
            {quietRate}% quiet
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-200"
            aria-label="Close traces"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Flat Trace List */}
      <div className="flex-1 divide-y divide-white/[0.05] overflow-y-auto">
        {workspace.traces.map((trace: EvalTrace) => {
          const isSelected = selectedTraceId === trace.id;
          return (
            <div
              key={trace.id}
              onClick={() => onSelectTrace(isSelected ? null : trace.id)}
              className={`cursor-pointer px-5 py-4 transition-colors ${
                isSelected ? "bg-white/[0.035]" : "hover:bg-white/[0.015]"
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                <span className={`font-semibold ${DECISION_TEXT[trace.gateDecision]}`}>
                  {trace.gateDecision}
                </span>
                <span className="text-zinc-500">
                  {Math.round(trace.confidence * 100)}% · {trace.latencyMs}ms · e
                  {trace.epoch}
                </span>
              </div>

              {trace.providerResponseId && (
                <div className="mt-1 font-mono text-[10px] text-emerald-400/80">
                  {trace.providerResponseId}
                </div>
              )}

              {trace.promptInjectionDetected && (
                <div className="mt-2 flex items-center gap-1.5 text-[11px] text-rose-300">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                  Prompt injection blocked at firewall
                </div>
              )}

              <p className="mt-2 text-xs leading-relaxed text-zinc-300">
                {trace.reasoning}
              </p>

              {/* Context Firewall Summary */}
              <div className="mt-3 space-y-1 font-mono text-[10px]">
                <div className="text-zinc-500">
                  <span className="text-emerald-400/90">Shared:</span>{" "}
                  {trace.sharedContextKeys.slice(0, 4).join(", ")}
                  {trace.sharedContextKeys.length > 4
                    ? ` +${trace.sharedContextKeys.length - 4}`
                    : ""}
                </div>
                <div className="text-zinc-500">
                  <span className="text-rose-300/90">Blocked:</span>{" "}
                  {trace.blockedPrivateKeys.join(", ")}
                </div>
              </div>

              {/* Actions */}
              <div
                className="mt-3 flex items-center justify-between"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => void handleCopyTrace(trace)}
                  className="inline-flex items-center gap-1 font-mono text-[10px] text-zinc-500 transition hover:text-zinc-200"
                >
                  {copiedId === trace.id ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      JSON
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
                    className={`rounded p-1 transition ${
                      trace.feedback === "up"
                        ? "text-emerald-300"
                        : "text-zinc-600 hover:text-zinc-200"
                    }`}
                    aria-label="Thumbs up"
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
                    className={`rounded p-1 transition ${
                      trace.feedback === "down"
                        ? "text-rose-300"
                        : "text-zinc-600 hover:text-zinc-200"
                    }`}
                    aria-label="Thumbs down"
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
