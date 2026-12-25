"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  GitPullRequest,
  Lock,
  Plus,
  Radio,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  KeyResult,
  MemberId,
  PrivateContextNote,
  PrivateNoteCategory,
  ProvenanceSignal,
  TeamMember,
  WorkspaceState,
} from "@/lib/types";

interface OkrPanelProps {
  workspace: WorkspaceState;
  activeMember: TeamMember;
  highlightedRef: string | null;
  onSelectRef: (ref: string | null) => void;
  onAddPrivateNote: (input: {
    title: string;
    content: string;
    category: PrivateNoteCategory;
  }) => Promise<void>;
}

const PACE_BADGE: Record<
  KeyResult["pace"],
  { label: string; className: string }
> = {
  on_track: {
    label: "On Track",
    className:
      "bg-emerald-500/15 text-emerald-300 border border-emerald-500/25",
  },
  drifting: {
    label: "Drifting",
    className: "bg-amber-500/15 text-amber-300 border border-amber-500/25",
  },
  at_risk: {
    label: "At Risk",
    className: "bg-rose-500/15 text-rose-300 border border-rose-500/25",
  },
};

const SIGNAL_DOT: Record<ProvenanceSignal["status"], string> = {
  blocked: "bg-rose-400",
  warning: "bg-amber-400",
  healthy: "bg-emerald-400",
  merged: "bg-indigo-400",
};

export function OkrPanel({
  workspace,
  activeMember,
  highlightedRef,
  onSelectRef,
  onAddPrivateNote,
}: OkrPanelProps) {
  const [expandedKrs, setExpandedKrs] = useState<Record<string, boolean>>({
    "kr-2": true,
  });
  const [addingNote, setAddingNote] = useState(false);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteCategory, setNoteCategory] =
    useState<PrivateNoteCategory>("personal");
  const [savingNote, setSavingNote] = useState(false);

  const toggleKr = (id: string) =>
    setExpandedKrs((prev) => ({ ...prev, [id]: !prev[id] }));

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteContent.trim()) return;
    setSavingNote(true);
    try {
      await onAddPrivateNote({
        title: noteTitle,
        content: noteContent,
        category: noteCategory,
      });
      setNoteTitle("");
      setNoteContent("");
      setAddingNote(false);
    } finally {
      setSavingNote(false);
    }
  };

  const getMember = (id: MemberId) =>
    workspace.members.find((m) => m.id === id);

  const avgProgress = Math.round(
    workspace.objective.keyResults.reduce((acc, kr) => acc + kr.progress, 0) /
      Math.max(1, workspace.objective.keyResults.length)
  );
  const driftingCount = workspace.objective.keyResults.filter(
    (kr) => kr.pace !== "on_track"
  ).length;

  return (
    <aside className="flex h-full flex-col overflow-hidden border-r border-white/[0.08] bg-[#0c0e14]/95">
      {/* Objective Header */}
      <div className="border-b border-white/[0.08] px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-2.5 py-0.5 font-mono text-[10.5px] text-zinc-300">
            <Radio className="h-3 w-3 text-emerald-400" />
            {workspace.objective.quarter} · Living OKRs
          </span>
          <span
            className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-medium ${
              driftingCount === 0
                ? "bg-emerald-500/15 text-emerald-300"
                : "bg-amber-500/15 text-amber-300"
            }`}
          >
            {driftingCount === 0
              ? "All on track"
              : `${driftingCount} drifting`}
          </span>
        </div>
        <h2 className="mt-2.5 text-[14px] font-semibold leading-snug tracking-[-0.01em] text-zinc-100">
          {workspace.objective.title}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-zinc-400">
          {workspace.objective.summary}
        </p>

        {/* Aggregate Objective Health Bar */}
        <div className="mt-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2">
          <div className="flex items-center justify-between text-[10.5px]">
            <span className="text-zinc-400">Overall Q1 pace</span>
            <span className="font-mono font-semibold text-zinc-200">
              {avgProgress}% · e{workspace.epoch}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                driftingCount === 0 ? "bg-emerald-400" : "bg-indigo-400"
              }`}
              style={{ width: `${avgProgress}%` }}
            />
          </div>
        </div>
      </div>

      {/* Key Results List */}
      <div className="flex-1 space-y-2.5 overflow-y-auto px-3.5 py-3">
        {workspace.objective.keyResults.map((kr) => {
          const owner = getMember(kr.ownerId);
          const pace = PACE_BADGE[kr.pace];
          const isExpanded =
            expandedKrs[kr.id] ||
            kr.signals.some((s) => s.ref === highlightedRef);

          return (
            <div
              key={kr.id}
              className="rounded-xl border border-white/[0.08] bg-[#13161e] transition-colors hover:border-white/[0.14]"
            >
              <button
                type="button"
                onClick={() => toggleKr(kr.id)}
                className="w-full px-3.5 py-3 text-left"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-indigo-300">
                      {kr.code}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${pace.className}`}
                    >
                      {pace.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-zinc-400">
                    {owner && (
                      <span
                        className={`inline-flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-medium ${owner.avatarBg}`}
                        title={`Owner: ${owner.name} (${owner.role})`}
                      >
                        {owner.initials}
                      </span>
                    )}
                    {isExpanded ? (
                      <ChevronDown className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5" />
                    )}
                  </div>
                </div>

                <p className="mt-1.5 text-[13px] font-medium leading-snug text-zinc-100">
                  {kr.title}
                </p>

                {/* Progress bar */}
                <div className="mt-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono text-zinc-300">
                      {kr.currentLabel}
                    </span>
                    <span className="text-zinc-500">
                      Target: {kr.targetLabel}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        kr.pace === "on_track"
                          ? "bg-emerald-400"
                          : kr.pace === "drifting"
                            ? "bg-amber-400"
                            : "bg-rose-400"
                      }`}
                      style={{ width: `${Math.min(100, kr.progress)}%` }}
                    />
                  </div>
                </div>
              </button>

              {isExpanded && (
                <div className="border-t border-white/[0.06] px-3.5 py-2.5">
                  <p className="text-[11px] leading-relaxed text-zinc-400">
                    {kr.scopeNotes}
                  </p>
                  <div className="mt-2.5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                        Live Provenance Signals
                      </span>
                      {highlightedRef && (
                        <button
                          type="button"
                          onClick={() => onSelectRef(null)}
                          className="text-[10px] text-indigo-300 hover:underline"
                        >
                          clear highlight
                        </button>
                      )}
                    </div>
                    {kr.signals.map((sig) => {
                      const isHighlighted = highlightedRef === sig.ref;
                      return (
                        <div
                          key={sig.id}
                          className={`rounded-lg border px-2.5 py-2 text-xs transition-all ${
                            isHighlighted
                              ? "border-indigo-400/50 bg-indigo-500/15"
                              : "border-white/[0.06] bg-white/[0.02]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${SIGNAL_DOT[sig.status]}`}
                              />
                              {sig.source === "github" ? (
                                <GitPullRequest className="h-3 w-3 text-zinc-400" />
                              ) : sig.status === "blocked" ||
                                sig.status === "warning" ? (
                                <AlertTriangle className="h-3 w-3 text-amber-400" />
                              ) : (
                                <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                              )}
                              <span className="font-mono text-[11px] font-medium text-zinc-200">
                                {sig.ref}
                              </span>
                            </div>
                            <span className="text-[10px] text-zinc-500">
                              {sig.updatedAt}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] font-medium text-zinc-300">
                            {sig.title}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-snug text-zinc-400">
                            {sig.summary}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {/* Scoped Private Context Box */}
        <div className="mt-4 rounded-xl border border-rose-500/20 bg-rose-950/15 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-rose-300" />
              <span className="text-xs font-semibold text-rose-200">
                Private to {activeMember.firstName}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setAddingNote((v) => !v)}
              className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-zinc-300 hover:bg-white/[0.08]"
            >
              <Plus className="h-3 w-3" />
              Note
            </button>
          </div>
          <p className="mt-1 flex items-center gap-1 text-[11px] text-rose-200/70">
            <ShieldCheck className="h-3 w-3 shrink-0 text-rose-300" />
            Isolated at API &amp; prompt layer — never sent to shared group chat.
          </p>

          {addingNote && (
            <form onSubmit={handleSaveNote} className="mt-2.5 space-y-2">
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Note title (e.g. Private budget constraint)"
                className="w-full rounded-lg border border-white/10 bg-[#0b0c0f] px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-rose-400/50 focus:outline-none"
              />
              <textarea
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                rows={2}
                placeholder="Confidential detail only you can see..."
                className="w-full rounded-lg border border-white/10 bg-[#0b0c0f] px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-rose-400/50 focus:outline-none"
              />
              <div className="flex items-center justify-between gap-2">
                <select
                  value={noteCategory}
                  onChange={(e) =>
                    setNoteCategory(e.target.value as PrivateNoteCategory)
                  }
                  className="rounded-md border border-white/10 bg-[#0b0c0f] px-2 py-1 text-[11px] text-zinc-300 focus:outline-none"
                >
                  <option value="personal">personal</option>
                  <option value="deal">deal</option>
                  <option value="calendar">calendar</option>
                </select>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAddingNote(false)}
                    className="rounded-md px-2 py-1 text-[11px] text-zinc-400 hover:text-zinc-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingNote}
                    className="rounded-md bg-rose-500/25 px-2.5 py-1 text-[11px] font-medium text-rose-100 hover:bg-rose-500/35 disabled:opacity-50"
                  >
                    {savingNote ? "Saving…" : "Save Private"}
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="mt-2.5 space-y-2">
            {workspace.privateNotes.length === 0 ? (
              <p className="text-[11px] italic text-zinc-500">
                No private notes for {activeMember.firstName}.
              </p>
            ) : (
              workspace.privateNotes.map((note: PrivateContextNote) => (
                <div
                  key={note.id}
                  className="rounded-lg border border-rose-500/15 bg-[#0e0f14] p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-zinc-200">
                      {note.title}
                    </span>
                    <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[9px] uppercase text-zinc-400">
                      {note.category}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
                    {note.content}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Footer hint */}
      <div className="border-t border-white/[0.06] px-4 py-2.5 text-[11px] text-zinc-500">
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="h-3 w-3 text-indigo-400" />
          Switch personas in header to see wire-level private note isolation.
        </span>
      </div>
    </aside>
  );
}
