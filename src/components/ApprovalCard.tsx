"use client";

import { useState } from "react";
import { ArrowRight, Check, Clock, X } from "lucide-react";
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
      if (res.error) setErrorMsg(res.error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`mt-3 rounded-xl border p-4 transition-colors ${
        approval.status === "executed"
          ? "border-emerald-500/25 bg-emerald-500/[0.04]"
          : approval.status === "rejected"
            ? "border-white/[0.07] bg-white/[0.02]"
            : approval.conflictDetected
              ? "border-amber-400/25 bg-amber-400/[0.03]"
              : "border-white/[0.1] bg-white/[0.025]"
      }`}
    >
      {/* Top Meta Line */}
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span
          className={`font-medium ${
            approval.status === "executed"
              ? "text-emerald-300"
              : approval.conflictDetected
                ? "text-amber-300"
                : "text-indigo-300"
          }`}
        >
          {approval.conflictDetected
            ? "Conflict detected · Consensus required"
            : "Approval required · Shared OKR"}
        </span>
        <span className="font-mono text-[10.5px] text-zinc-400">
          {approval.status === "partial"
            ? `${approval.approvedByIds.length}/${approval.requiredApproverIds.length} signed off`
            : approval.status}
        </span>
      </div>

      {/* Proposal Title & Summary */}
      <h4 className="mt-1.5 text-[13.5px] font-medium text-zinc-100">
        {approval.title}
      </h4>
      <p className="mt-1 text-xs leading-relaxed text-zinc-400">
        {approval.summary}
      </p>

      {/* Clean Diff */}
      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-black/35 px-3 py-2 font-mono text-[11px]">
        <span className="text-zinc-500">{approval.mutation.krCode}</span>
        <span className="text-zinc-500 line-through">
          {approval.mutation.beforeSummary}
        </span>
        <ArrowRight className="h-3 w-3 shrink-0 text-zinc-600" />
        <span className="text-emerald-300">
          {approval.mutation.afterSummary}
        </span>
      </div>

      {/* Approvers & Actions */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          {approval.requiredApproverIds.map((id) => {
            const member = getMember(id);
            const approved = approval.approvedByIds.includes(id);
            const rejected = approval.rejectedByIds.includes(id);
            return (
              <span
                key={id}
                className={`inline-flex items-center gap-1 text-[11.5px] ${
                  approved
                    ? "text-emerald-300"
                    : rejected
                      ? "text-rose-300"
                      : "text-zinc-400"
                }`}
              >
                {approved ? (
                  <Check className="h-3 w-3" />
                ) : rejected ? (
                  <X className="h-3 w-3" />
                ) : (
                  <Clock className="h-3 w-3 text-zinc-600" />
                )}
                {member?.firstName ?? id}
              </span>
            );
          })}
          <span
            className="font-mono text-[10px] text-zinc-600"
            title={`Idempotency key: ${approval.idempotencyKey}`}
          >
            · {approval.idempotencyKey.slice(-10)}
          </span>
        </div>

        {!isTerminal && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleAction("reject")}
              className="rounded-lg px-2.5 py-1 text-xs text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-200 disabled:opacity-40"
            >
              Decline
            </button>
            <button
              type="button"
              disabled={submitting || alreadyApprovedByMe}
              onClick={() => handleAction("approve")}
              className="rounded-lg bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-950 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              {alreadyApprovedByMe
                ? "Signed off"
                : `Approve as ${activeMember.firstName}`}
            </button>
          </div>
        )}
      </div>

      {!isTerminal && !isRequiredApprover && !errorMsg && (
        <p className="mt-2 text-[11px] text-zinc-500">
          {activeMember.firstName} isn&apos;t an owner on this KR — click Approve
          to verify 403 authority enforcement, or switch persona above.
        </p>
      )}

      {!isTerminal && alreadyApprovedByMe && (
        <p className="mt-2 text-[11px] text-zinc-500">
          Waiting on remaining owner — switch persona in the top bar (or 2nd Tab)
          to complete consensus.
        </p>
      )}

      {errorMsg && (
        <p className="mt-2 rounded-lg border border-rose-500/25 bg-rose-500/10 px-2.5 py-1.5 text-[11.5px] text-rose-200">
          {errorMsg}
        </p>
      )}
    </div>
  );
}
