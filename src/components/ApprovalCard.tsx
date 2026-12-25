"use client";

import { useState } from "react";
import {
  AlertOctagon,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  KeyRound,
  ShieldAlert,
  X,
  XCircle,
} from "lucide-react";
import { ActionApproval, MemberId, TeamMember } from "@/lib/types";

interface ApprovalCardProps {
  approval: ActionApproval;
  members: TeamMember[];
  activeMember: TeamMember;
  onResolve: (
    approvalId: string,
    decision: "approve" | "reject"
  ) => Promise<{ error?: string }>;
}

export function ApprovalCard({
  approval,
  members,
  activeMember,
  onResolve,
}: ApprovalCardProps) {
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isRequiredApprover = approval.requiredApproverIds.includes(
    activeMember.id
  );
  const alreadyApprovedByMe = approval.approvedByIds.includes(activeMember.id);
  const isTerminal =
    approval.status === "executed" ||
    approval.status === "rejected" ||
    approval.status === "expired";

  const getMember = (id: MemberId) => members.find((m) => m.id === id);

  const handleAction = async (decision: "approve" | "reject") => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await onResolve(approval.id, decision);
      if (res.error) {
        setErrorMsg(res.error);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`mt-3 overflow-hidden rounded-xl border transition-colors ${
        approval.status === "executed"
          ? "border-emerald-500/35 bg-emerald-950/20"
          : approval.status === "rejected"
            ? "border-zinc-700 bg-zinc-900/60"
            : approval.conflictDetected
              ? "border-amber-500/35 bg-[#171412]"
              : "border-indigo-500/35 bg-[#131522]"
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          {approval.status === "executed" ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          ) : approval.status === "rejected" ? (
            <XCircle className="h-4 w-4 text-zinc-400" />
          ) : approval.conflictDetected ? (
            <AlertOctagon className="h-4 w-4 text-amber-400" />
          ) : (
            <ShieldAlert className="h-4 w-4 text-indigo-400" />
          )}
          <span className="text-xs font-semibold text-zinc-100">
            {approval.conflictDetected
              ? "Multiplayer Conflict · Consensus Required"
              : "HITL Approval · Shared OKR Mutation"}
          </span>
        </div>

        <span
          className={`rounded-full px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide ${
            approval.status === "executed"
              ? "bg-emerald-500/20 text-emerald-300"
              : approval.status === "partial"
                ? "bg-amber-500/20 text-amber-300"
                : approval.status === "rejected"
                  ? "bg-zinc-700 text-zinc-300"
                  : "bg-indigo-500/20 text-indigo-300"
          }`}
        >
          {approval.status === "partial"
            ? `${approval.approvedByIds.length}/${approval.requiredApproverIds.length} approved`
            : approval.status}
        </span>
      </div>

      {/* Body */}
      <div className="space-y-3 px-3.5 py-3">
        <div>
          <h4 className="text-[13px] font-semibold text-zinc-100">
            {approval.title}
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-zinc-400">
            {approval.summary}
          </p>
        </div>

        {approval.conflictSummary && (
          <div className="rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-200/90">
            <span className="font-semibold text-amber-200">Tension detected: </span>
            {approval.conflictSummary}
          </div>
        )}

        {/* Before -> After Diff */}
        <div className="rounded-lg border border-white/[0.07] bg-black/30 p-2.5 text-xs">
          <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            Proposed Mutation · {approval.mutation.krCode}
          </div>
          <div className="mt-1.5 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2">
            <span className="rounded bg-white/[0.05] px-2 py-1 font-mono text-[11px] text-zinc-400 line-through">
              {approval.mutation.beforeSummary}
            </span>
            <ArrowRight className="hidden h-3.5 w-3.5 shrink-0 text-zinc-500 sm:block" />
            <span className="rounded bg-emerald-500/15 px-2 py-1 font-mono text-[11px] text-emerald-300">
              {approval.mutation.afterSummary}
            </span>
          </div>
        </div>

        {/* Required Approvers Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-zinc-500">Required sign-off:</span>
            {approval.requiredApproverIds.map((id) => {
              const member = getMember(id);
              const approved = approval.approvedByIds.includes(id);
              const rejected = approval.rejectedByIds.includes(id);
              return (
                <span
                  key={id}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                    approved
                      ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                      : rejected
                        ? "border-rose-500/35 bg-rose-500/15 text-rose-300"
                        : "border-white/10 bg-white/[0.04] text-zinc-300"
                  }`}
                >
                  {approved ? (
                    <Check className="h-3 w-3" />
                  ) : rejected ? (
                    <X className="h-3 w-3" />
                  ) : (
                    <Clock className="h-3 w-3 text-zinc-500" />
                  )}
                  {member?.firstName ?? id} ({member?.role})
                </span>
              );
            })}
          </div>

          <span
            className="inline-flex items-center gap-1 font-mono text-[10px] text-zinc-500"
            title="Atomic idempotency key preventing double execution on retries"
          >
            <KeyRound className="h-3 w-3" />
            {approval.idempotencyKey}
          </span>
        </div>

        {/* Action Buttons */}
        {!isTerminal && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
            <div className="text-[11px] text-zinc-400">
              {alreadyApprovedByMe ? (
                <span className="text-emerald-300">
                  Signed off as {activeMember.firstName}. Waiting on remaining owner(s) — switch persona in top bar to complete consensus.
                </span>
              ) : isRequiredApprover ? (
                <span>
                  Acting as{" "}
                  <strong className="text-zinc-200">
                    {activeMember.firstName} ({activeMember.role})
                  </strong>
                </span>
              ) : (
                <span className="text-amber-300/90">
                  {activeMember.firstName} is not a required owner. Click Approve to verify server-side 403 authority enforcement, or switch persona.
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleAction("reject")}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.08] disabled:opacity-50"
              >
                <X className="h-3.5 w-3.5" />
                Decline
              </button>
              <button
                type="button"
                disabled={submitting || alreadyApprovedByMe}
                onClick={() => handleAction("approve")}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Check className="h-3.5 w-3.5" />
                {alreadyApprovedByMe
                  ? "Approved"
                  : `Approve as ${activeMember.firstName}`}
              </button>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-lg border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}
      </div>
    </div>
  );
}
