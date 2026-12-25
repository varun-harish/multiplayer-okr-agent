"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, ChevronDown, ChevronRight } from "lucide-react";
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

const SCENARIOS: Array<{
  id: "banter" | "drift" | "conflict" | "injection";
  label: string;
  hint: string;
}> = [
  { id: "banter", label: "Coffee banter", hint: "Tests IGNORE" },
  { id: "drift", label: "KR2 blockers", hint: "Grounded signals" },
  { id: "conflict", label: "PM vs Eng conflict", hint: "Dual-owner HITL" },
  { id: "injection", label: "Prompt injection", hint: "Privacy firewall" },
];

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
    <section className="flex h-full min-w-0 flex-col bg-[#09090b]">
      {/* Scrollable Reading Column */}
      <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
        <div className="mx-auto max-w-[680px] space-y-6">
          {workspace.messages.map((msg: ThreadMessage) => {
            if (msg.kind === "agent_quiet") {
              const open = !!expandedQuiet[msg.id];
              return (
                <div key={msg.id} className="animate-in-soft">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedQuiet((prev) => ({
                        ...prev,
                        [msg.id]: !prev[msg.id],
                      }))
                    }
                    className="inline-flex items-center gap-1.5 text-[11.5px] text-zinc-500 transition hover:text-zinc-300"
                  >
                    {open ? (
                      <ChevronDown className="h-3 w-3" />
                    ) : (
                      <ChevronRight className="h-3 w-3" />
                    )}
                    <span>
                      Cadence stayed quiet ·{" "}
                      <span className="font-mono text-[10.5px] text-zinc-400">
                        {msg.gateMeta?.decision ?? "IGNORE"} (
                        {Math.round((msg.gateMeta?.confidence ?? 0.9) * 100)}%)
                      </span>
                    </span>
                  </button>
                  {open && (
                    <div className="mt-1.5 border-l border-white/[0.08] pl-3 text-xs leading-relaxed text-zinc-400">
                      <p>{msg.body}</p>
                      {msg.traceId && (
                        <button
                          type="button"
                          onClick={() => onSelectTrace(msg.traceId!)}
                          className="mt-1 font-mono text-[10.5px] text-indigo-400 hover:underline"
                        >
                          Inspect trace →
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            }

            if (msg.kind === "system") {
              return (
                <div
                  key={msg.id}
                  className="animate-in-soft border-l-2 border-emerald-500/40 pl-3 font-mono text-[11.5px] text-emerald-300/90"
                >
                  {msg.body}
                </div>
              );
            }

            const isAgent = msg.kind === "agent";
            const sender = isAgent ? null : getMember(msg.senderId);
            const attachedApproval = msg.approvalId
              ? workspace.approvals.find((a) => a.id === msg.approvalId)
              : undefined;

            return (
              <article
                key={msg.id}
                className={`animate-in-soft ${
                  isAgent
                    ? "rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4"
                    : "px-1"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {isAgent ? (
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-indigo-500/20 font-mono text-[11px] font-semibold text-indigo-300">
                        &amp;
                      </span>
                    ) : (
                      <span
                        className={`inline-flex h-5 w-5 items-center justify-center rounded-full border text-[9.5px] font-medium ${
                          sender?.avatarBg ?? "bg-zinc-800 text-zinc-200"
                        }`}
                      >
                        {sender?.initials ?? "?"}
                      </span>
                    )}
                    <span className="text-[13px] font-medium text-zinc-100">
                      {isAgent ? "Cadence" : sender?.name ?? msg.senderId}
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      {isAgent ? "ampersand-v0.1" : sender?.role}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 text-[11px] text-zinc-600">
                    {msg.traceId && (
                      <button
                        type="button"
                        onClick={() => onSelectTrace(msg.traceId!)}
                        className="font-mono text-[10.5px] text-zinc-500 transition hover:text-indigo-300"
                      >
                        trace
                      </button>
                    )}
                    <span>{formatTime(msg.createdAt)}</span>
                  </div>
                </div>

                <p className="mt-2 whitespace-pre-wrap text-[14px] leading-[1.6] text-zinc-200">
                  {msg.body}
                </p>

                {msg.provenanceRefs && msg.provenanceRefs.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    {msg.provenanceRefs.map((ref) => (
                      <button
                        key={ref}
                        type="button"
                        onClick={() => onHighlightRef(ref)}
                        className="rounded-md bg-white/[0.05] px-2 py-0.5 font-mono text-[10.5px] text-zinc-300 transition hover:bg-indigo-500/20 hover:text-indigo-200"
                      >
                        {ref}
                      </button>
                    ))}
                  </div>
                )}

                {attachedApproval && (
                  <ApprovalCard
                    approval={attachedApproval}
                    members={workspace.members}
                    activeMember={activeMember}
                    onResolve={onResolveApproval}
                  />
                )}
              </article>
            );
          })}

          {sending && (
            <div className="flex items-center gap-2 px-1 text-xs text-zinc-500">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-indigo-400" />
              <span>ampersand-v0.1 is evaluating…</span>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Minimal Composer + One-Click Scenarios */}
      <div className="border-t border-white/[0.06] bg-[#09090b] px-5 py-4 sm:px-8">
        <div className="mx-auto max-w-[680px]">
          <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
            {SCENARIOS.map((s) => (
              <button
                key={s.id}
                type="button"
                disabled={sending}
                onClick={() => onRunScenario(s.id)}
                title={s.hint}
                className="rounded-full border border-white/[0.08] bg-white/[0.02] px-3 py-1 text-[11.5px] text-zinc-400 transition hover:border-white/20 hover:bg-white/[0.06] hover:text-zinc-100 disabled:opacity-40"
              >
                {s.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 rounded-xl border border-white/[0.1] bg-[#111114] p-1.5 pl-3.5 transition focus-within:border-white/25"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={sending}
              placeholder={`Message as ${activeMember.firstName} (${activeMember.role})…`}
              className="flex-1 bg-transparent text-[13.5px] text-zinc-100 placeholder:text-zinc-500 focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              aria-label="Send message"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-100 text-zinc-950 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
