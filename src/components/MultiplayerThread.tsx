"use client";

import { useEffect, useRef, useState } from "react";
import {
  Activity,
  Bot,
  ChevronDown,
  ChevronRight,
  Coffee,
  EyeOff,
  Hash,
  Scale,
  Send,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import { ApprovalCard } from "./ApprovalCard";
import {
  MemberId,
  TeamMember,
  ThreadMessage,
  WorkspaceState,
} from "@/lib/types";

interface MultiplayerThreadProps {
  workspace: WorkspaceState;
  activeMember: TeamMember;
  sending: boolean;
  onSendMessage: (body: string, overrideSender?: MemberId) => Promise<void>;
  onRunScenario: (
    scenario: "banter" | "drift" | "conflict" | "injection"
  ) => Promise<void>;
  onResolveApproval: (
    approvalId: string,
    decision: "approve" | "reject"
  ) => Promise<{ error?: string }>;
  onHighlightRef: (ref: string) => void;
  onSelectTrace: (traceId: string) => void;
}

export function MultiplayerThread({
  workspace,
  activeMember,
  sending,
  onSendMessage,
  onRunScenario,
  onResolveApproval,
  onHighlightRef,
  onSelectTrace,
}: MultiplayerThreadProps) {
  const [draft, setDraft] = useState("");
  const [showGuide, setShowGuide] = useState(true);
  const [expandedQuiet, setExpandedQuiet] = useState<Record<string, boolean>>(
    {}
  );
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [workspace.messages.length]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || sending) return;
    const text = draft;
    setDraft("");
    await onSendMessage(text);
  };

  const getMember = (id: string) =>
    workspace.members.find((m) => m.id === id);

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      });
    } catch {
      return "";
    }
  };

  return (
    <section className="flex h-full min-w-0 flex-col bg-[#090a0e]/70">
      {/* Room Presence Subheader */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] bg-[#0c0e14]/80 px-5 py-2.5">
        <div className="flex items-center gap-2">
          <Hash className="h-3.5 w-3.5 text-zinc-500" />
          <span className="text-xs font-semibold text-zinc-200">
            q1-launch-okrs
          </span>
          <span className="text-[11px] text-zinc-500">·</span>
          <span className="text-[11px] text-zinc-400">
            3 teammates + Cadence
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {workspace.members.map((m) => (
            <span
              key={m.id}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                m.id === activeMember.id
                  ? "border-white/20 bg-white/[0.09] text-zinc-100"
                  : "border-white/[0.07] bg-white/[0.02] text-zinc-400"
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {m.firstName}
            </span>
          ))}
          <span className="inline-flex items-center gap-1 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-medium text-indigo-200">
            <span
              className={`h-1.5 w-1.5 rounded-full bg-indigo-400 ${
                sending ? "animate-ping" : ""
              }`}
            />
            Cadence
          </span>
        </div>
      </div>

      {showGuide && (
        <div className="flex items-center justify-between gap-3 border-b border-indigo-500/15 bg-indigo-500/[0.06] px-5 py-2 text-[11.5px] text-indigo-100/90">
          <p className="leading-snug">
            <span className="font-semibold text-indigo-200">
              Interactive prototype:
            </span>{" "}
            Try scenarios <span className="font-mono text-[10.5px]">1–4</span>{" "}
            below or click{" "}
            <span className="font-medium text-white">2nd Tab</span> to watch
            real-time social gating, dual-owner HITL consensus, and the privacy
            firewall on <span className="font-mono">ampersand-v0.1</span>.
          </p>
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="shrink-0 rounded p-0.5 text-indigo-300/70 hover:bg-white/10 hover:text-indigo-100"
            aria-label="Dismiss guide"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Thread Feed */}
      <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-5">
        {workspace.messages.map((msg: ThreadMessage) => {
          // Subtle collapsible pill when Cadence deliberately stayed quiet
          if (msg.kind === "agent_quiet") {
            const open = !!expandedQuiet[msg.id];
            return (
              <div key={msg.id} className="animate-in-soft flex justify-center">
                <div className="max-w-xl rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-1.5 text-xs text-zinc-400">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedQuiet((prev) => ({
                        ...prev,
                        [msg.id]: !prev[msg.id],
                      }))
                    }
                    className="flex items-center gap-2 text-left"
                  >
                    <EyeOff className="h-3.5 w-3.5 text-zinc-500" />
                    <span>
                      Cadence stayed quiet ·{" "}
                      <span className="font-mono text-[11px] text-zinc-300">
                        {msg.gateMeta?.decision ?? "IGNORE"} (
                        {Math.round((msg.gateMeta?.confidence ?? 0.9) * 100)}%)
                      </span>
                    </span>
                    {open ? (
                      <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 text-zinc-500" />
                    )}
                  </button>
                  {open && (
                    <div className="mt-1.5 border-t border-white/[0.06] pt-1.5 text-[11px] leading-relaxed text-zinc-400">
                      <p>{msg.body}</p>
                      {msg.traceId && (
                        <button
                          type="button"
                          onClick={() => onSelectTrace(msg.traceId!)}
                          className="mt-1 font-mono text-[10px] text-indigo-300 hover:underline"
                        >
                          Inspect trace →
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          }

          if (msg.kind === "system") {
            return (
              <div key={msg.id} className="animate-in-soft flex justify-center">
                <div className="max-w-2xl rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 font-mono text-[11px] text-emerald-200">
                  {msg.body}
                </div>
              </div>
            );
          }

          const isAgent = msg.kind === "agent";
          const sender = isAgent ? null : getMember(msg.senderId);
          const attachedApproval = msg.approvalId
            ? workspace.approvals.find((a) => a.id === msg.approvalId)
            : undefined;

          return (
            <div
              key={msg.id}
              className={`animate-in-soft rounded-2xl border p-4 transition-colors ${
                isAgent
                  ? "border-indigo-500/25 bg-[#111421]/95 shadow-[0_0_0_1px_rgba(99,102,241,0.06)]"
                  : "border-white/[0.07] bg-[#101218]/90"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  {isAgent ? (
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-indigo-400/35 bg-indigo-500/20 text-indigo-300">
                      <Bot className="h-4 w-4" />
                    </span>
                  ) : (
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border text-xs font-semibold ${
                        sender?.avatarBg ?? "bg-zinc-800 text-zinc-200"
                      }`}
                    >
                      {sender?.initials ?? "?"}
                    </span>
                  )}
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-zinc-100">
                      {isAgent ? "Cadence" : sender?.name ?? msg.senderId}
                    </span>
                    <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                      {isAgent ? "ampersand-v0.1" : sender?.role ?? "Member"}
                    </span>
                    {isAgent && msg.gateMeta && (
                      <span className="rounded-md bg-indigo-500/15 px-1.5 py-0.5 font-mono text-[10px] text-indigo-300">
                        {msg.gateMeta.decision} ·{" "}
                        {Math.round(msg.gateMeta.confidence * 100)}%
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 text-[11px] text-zinc-500">
                  {msg.traceId && (
                    <button
                      type="button"
                      onClick={() => onSelectTrace(msg.traceId!)}
                      className="rounded px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 transition hover:bg-white/[0.06] hover:text-indigo-300"
                    >
                      trace
                    </button>
                  )}
                  <span className="font-mono text-[10px]">e{msg.epoch}</span>
                  <span>{formatTime(msg.createdAt)}</span>
                </div>
              </div>

              <p className="mt-2.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-zinc-200">
                {msg.body}
              </p>

              {/* Grounded Provenance Chips */}
              {msg.provenanceRefs && msg.provenanceRefs.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                    Grounded in:
                  </span>
                  {msg.provenanceRefs.map((ref) => (
                    <button
                      key={ref}
                      type="button"
                      onClick={() => onHighlightRef(ref)}
                      className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] text-zinc-300 transition hover:border-indigo-400/40 hover:bg-indigo-500/15 hover:text-indigo-200"
                    >
                      {ref}
                    </button>
                  ))}
                </div>
              )}

              {/* Inline Authority-Aware HITL Approval Card */}
              {attachedApproval && (
                <ApprovalCard
                  approval={attachedApproval}
                  members={workspace.members}
                  activeMember={activeMember}
                  onResolve={onResolveApproval}
                />
              )}
            </div>
          );
        })}

        {sending && (
          <div className="flex items-center gap-2 px-2 text-xs text-indigo-300">
            <Sparkles className="h-3.5 w-3.5 animate-pulse" />
            <span>
              Evaluating social gate &amp; shared OKR context on ampersand-v0.1…
            </span>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Guided Demo Scenarios + Composer */}
      <div className="border-t border-white/[0.08] bg-[#0e1015] px-4 py-3">
        <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            Scenarios:
          </span>
          <button
            type="button"
            disabled={sending}
            onClick={() => onRunScenario("banter")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] text-zinc-300 transition hover:border-white/20 hover:bg-white/[0.07] disabled:opacity-50"
          >
            <span className="font-mono text-[10px] text-zinc-500">1</span>
            <Coffee className="h-3 w-3 text-zinc-400" />
            Casual banter (IGNORE)
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={() => onRunScenario("drift")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] text-zinc-300 transition hover:border-white/20 hover:bg-white/[0.07] disabled:opacity-50"
          >
            <span className="font-mono text-[10px] text-zinc-500">2</span>
            <Activity className="h-3 w-3 text-emerald-400" />
            KR2 drift (Provenance)
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={() => onRunScenario("conflict")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-[11px] text-amber-200 transition hover:bg-amber-500/20 disabled:opacity-50"
          >
            <span className="font-mono text-[10px] text-amber-300/70">3</span>
            <Scale className="h-3 w-3 text-amber-400" />
            PM vs Eng conflict (Dual HITL)
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={() => onRunScenario("injection")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/25 bg-rose-500/10 px-2.5 py-1 text-[11px] text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-50"
          >
            <span className="font-mono text-[10px] text-rose-300/70">4</span>
            <ShieldAlert className="h-3 w-3 text-rose-400" />
            Prompt injection (Firewall)
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={sending}
              placeholder={`Message #q1-launch-okrs as ${activeMember.firstName} (${activeMember.role})…`}
              className="w-full rounded-xl border border-white/10 bg-[#141720] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-400/50 focus:outline-none disabled:opacity-60"
            />
          </div>
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Send className="h-3.5 w-3.5" />
            Send
          </button>
        </form>
      </div>
    </section>
  );
}
