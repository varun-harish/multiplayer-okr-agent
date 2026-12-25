"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, Lock, Plus } from "lucide-react";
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

const PACE_DOT: Record<KeyResult["pace"], string> = {
  on_track: "bg-emerald-400",
  drifting: "bg-amber-400",
  at_risk: "bg-rose-400",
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
    <aside className="flex h-full flex-col overflow-hidden border-r border-white/[0.06] bg-[#0b0b0e]">
      {/* Objective Summary */}
      <div className="px-5 pb-4 pt-5">
        <div className="flex items-center justify-between text-[11px] text-zinc-500">
          <span className="font-mono uppercase tracking-wider">
            {workspace.objective.quarter} Objective
          </span>
          <span
            className={`font-mono ${
              driftingCount === 0 ? "text-emerald-400" : "text-amber-400"
            }`}
          >
            {avgProgress}% ·{" "}
            {driftingCount === 0 ? "on track" : `${driftingCount} drifting`}
          </span>
        </div>
        <h2 className="mt-2 text-[14px] font-medium leading-snug tracking-[-0.015em] text-zinc-100">
          {workspace.objective.title}
        </h2>
      </div>

      {/* Key Results */}
      <div className="flex-1 divide-y divide-white/[0.05] overflow-y-auto border-t border-white/[0.06]">
        {workspace.objective.keyResults.map((kr) => {
          const owner = getMember(kr.ownerId);
          const isExpanded =
            expandedKrs[kr.id] ||
            kr.signals.some((s) => s.ref === highlightedRef);

          return (
            <div key={kr.id} className="px-5 py-3.5">
              <button
                type="button"
                onClick={() => toggleKr(kr.id)}
                className="group w-full text-left"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${PACE_DOT[kr.pace]}`}
                    />
                    <span className="font-mono text-[11px] font-medium text-zinc-300">
                      {kr.code}
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      {owner?.firstName}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-zinc-500 group-hover:text-zinc-300">
                    <span className="font-mono text-[11px]">
                      {kr.progress}%
                    </span>
                    {isExpanded ? (
                      <ChevronDown className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5" />
                    )}
                  </div>
                </div>

                <p className="mt-1.5 text-[13px] leading-snug text-zinc-200">
                  {kr.title}
                </p>

                <div className="mt-2.5 flex items-center justify-between font-mono text-[10.5px] text-zinc-500">
                  <span className="text-zinc-300">{kr.currentLabel}</span>
                  <span>{kr.targetLabel}</span>
                </div>
                <div className="mt-1.5 h-[3px] w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${PACE_DOT[kr.pace]}`}
                    style={{ width: `${Math.min(100, kr.progress)}%` }}
                  />
                </div>
              </button>

              {isExpanded && (
                <div className="mt-3 space-y-2 border-l border-white/[0.08] pl-3">
                  {highlightedRef && (
                    <button
                      type="button"
                      onClick={() => onSelectRef(null)}
                      className="text-[10px] text-indigo-400 hover:underline"
                    >
                      clear highlight
                    </button>
                  )}
                  {kr.signals.map((sig) => {
                    const isHighlighted = highlightedRef === sig.ref;
                    return (
                      <div
                        key={sig.id}
                        className={`rounded-md px-2 py-1.5 transition-colors ${
                          isHighlighted
                            ? "bg-indigo-500/15 ring-1 ring-indigo-400/30"
                            : "hover:bg-white/[0.025]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${SIGNAL_DOT[sig.status]}`}
                            />
                            <span className="font-mono text-[11px] text-zinc-200">
                              {sig.ref}
                            </span>
                          </div>
                          <span className="text-[10px] text-zinc-500">
                            {sig.updatedAt}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11.5px] leading-snug text-zinc-400">
                          {sig.summary}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Private Context Footer (Strictly Scoped to Active Persona) */}
      <div className="border-t border-white/[0.06] bg-[#09090b] px-5 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Lock className="h-3 w-3 text-zinc-400" />
            <span className="text-[11.5px] font-medium text-zinc-300">
              Private to {activeMember.firstName}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setAddingNote((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] text-zinc-500 transition hover:text-zinc-200"
          >
            <Plus className="h-3 w-3" />
            Add
          </button>
        </div>
        <p className="mt-0.5 text-[11px] text-zinc-500">
          Excluded from shared prompt &amp; other personas.
        </p>

        {addingNote && (
          <form onSubmit={handleSaveNote} className="mt-2.5 space-y-2">
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Title"
              className="w-full rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-white/25 focus:outline-none"
            />
            <textarea
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              rows={2}
              placeholder="Confidential note…"
              className="w-full rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-white/25 focus:outline-none"
            />
            <div className="flex items-center justify-between">
              <select
                value={noteCategory}
                onChange={(e) =>
                  setNoteCategory(e.target.value as PrivateNoteCategory)
                }
                className="rounded border border-white/10 bg-[#0b0b0e] px-2 py-1 text-[11px] text-zinc-300 focus:outline-none"
              >
                <option value="personal">personal</option>
                <option value="deal">deal</option>
                <option value="calendar">calendar</option>
              </select>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAddingNote(false)}
                  className="text-[11px] text-zinc-500 hover:text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingNote}
                  className="rounded-md bg-white/10 px-2.5 py-1 text-[11px] font-medium text-zinc-100 hover:bg-white/15 disabled:opacity-50"
                >
                  {savingNote ? "Saving…" : "Save"}
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="mt-2.5 max-h-28 space-y-2 overflow-y-auto">
          {workspace.privateNotes.map((note: PrivateContextNote) => (
            <div key={note.id} className="text-[11.5px] leading-relaxed">
              <div className="flex items-center gap-1.5">
                <span className="font-medium text-zinc-300">{note.title}</span>
                <span className="font-mono text-[9.5px] text-zinc-500">
                  · {note.category}
                </span>
              </div>
              <p className="text-zinc-400">{note.content}</p>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
