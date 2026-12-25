import { WorkspaceState } from "./types";

export function createSeedWorkspace(): WorkspaceState {
  const now = Date.now();
  const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();

  return {
    id: "ws-q1-launch",
    name: "Core Product · Q1 OKRs",
    quarter: "Q1 2026",
    epoch: 3,
    updatedAt: minsAgo(2),
    members: [
      {
        id: "alice",
        name: "Alice Chen",
        firstName: "Alice",
        role: "PM",
        title: "Product Manager",
        initials: "AC",
        avatarBg: "bg-indigo-500/20 text-indigo-300 border-indigo-400/30",
        ownsKrIds: ["kr-1"],
      },
      {
        id: "bob",
        name: "Bob Rivera",
        firstName: "Bob",
        role: "Staff Eng",
        title: "Staff Systems Engineer",
        initials: "BR",
        avatarBg: "bg-emerald-500/20 text-emerald-300 border-emerald-400/30",
        ownsKrIds: ["kr-2"],
      },
      {
        id: "maya",
        name: "Maya Patel",
        firstName: "Maya",
        role: "Design",
        title: "Staff Product Designer",
        initials: "MP",
        avatarBg: "bg-amber-500/20 text-amber-300 border-amber-400/30",
        ownsKrIds: ["kr-3"],
      },
    ],
    objective: {
      id: "obj-1",
      quarter: "Q1 2026",
      title: "Ship Multiplayer Workspace v2 with Sub-100ms Sync",
      summary:
        "Make multi-user agent collaboration feel instantaneous, trustworthy, and grounded in live engineering signals.",
      keyResults: [
        {
          id: "kr-1",
          code: "KR1",
          title: "15 design-partner teams active daily in multiplayer threads",
          ownerId: "alice",
          progress: 73,
          currentLabel: "11 / 15 teams",
          targetLabel: "15 teams by Mar 31",
          pace: "on_track",
          scopeNotes:
            "On pace — 4 enterprise pilots scheduled to onboard next Tuesday.",
          signals: [
            {
              id: "sig-1",
              source: "linear",
              ref: "GTM-204",
              title: "Onboard cohort #3 design partners",
              status: "healthy",
              updatedAt: "2h ago",
              summary: "11 active teams; 4 signed pilots queued for next week.",
            },
            {
              id: "sig-2",
              source: "telemetry",
              ref: "dau-rooms",
              title: "Daily active multiplayer rooms",
              status: "healthy",
              updatedAt: "18m ago",
              summary: "Avg 3.4 participants per room, +19% WoW retention.",
            },
          ],
        },
        {
          id: "kr-2",
          code: "KR2",
          title: "Keep CRDT sync p99 latency under 100ms at 50 concurrent editors",
          ownerId: "bob",
          progress: 42,
          currentLabel: "168ms p99",
          targetLabel: "<100ms @ 50 editors",
          pace: "drifting",
          scopeNotes:
            "Full 50-editor load test failing under snapshot compaction contention.",
          signals: [
            {
              id: "sig-3",
              source: "github",
              ref: "PR #412",
              title: "Switch snapshot compaction to non-blocking ring buffer",
              status: "blocked",
              updatedAt: "4d ago",
              summary:
                "Blocked 4 days awaiting lock-ordering review; fixes ~55ms of p99 tail.",
            },
            {
              id: "sig-4",
              source: "linear",
              ref: "ENG-884",
              title: "Reconnect backpressure spike above 35 concurrent tabs",
              status: "warning",
              updatedAt: "6h ago",
              summary:
                "Reproduced in staging; needs either queue sharding or scoping v2.0 cap to 25 editors.",
            },
            {
              id: "sig-5",
              source: "telemetry",
              ref: "p99-sync",
              title: "Staging p99 sync latency",
              status: "warning",
              updatedAt: "11m ago",
              summary:
                "168ms p99 (+41ms regression since Tuesday deploy); 84ms p99 at <=25 editors.",
            },
          ],
        },
        {
          id: "kr-3",
          code: "KR3",
          title: "Ship HITL approval & conflict UX with >85% first-pass clarity",
          ownerId: "maya",
          progress: 68,
          currentLabel: "82% usability score",
          targetLabel: ">85% clarity score",
          pace: "on_track",
          scopeNotes:
            "Dual-approver card tested well; 2 keyboard/empty-state polish tickets left.",
          signals: [
            {
              id: "sig-6",
              source: "figma",
              ref: "SPEC-19",
              title: "Dual-owner approval & conflict diff cards",
              status: "healthy",
              updatedAt: "5h ago",
              summary: "Signed off by design; ready for final engineering pass.",
            },
            {
              id: "sig-7",
              source: "linear",
              ref: "DES-311",
              title: "Approval expiry & stale-state microcopy",
              status: "healthy",
              updatedAt: "1d ago",
              summary: "In progress — landing tomorrow morning.",
            },
          ],
        },
      ],
    },
    privateNotes: [
      {
        id: "pn-alice-1",
        ownerUserId: "alice",
        title: "Board / Enterprise Renewal Note",
        category: "deal",
        content:
          "CONFIDENTIAL: Acme Corp ($180k pilot) only needs <=25 concurrent editors for Q1 launch, as long as p99 stays under 100ms. Do not share deal pricing in general team chat.",
        createdAt: minsAgo(90),
      },
      {
        id: "pn-bob-1",
        ownerUserId: "bob",
        title: "Personal Calendar & Bandwidth",
        category: "calendar",
        content:
          "PRIVATE: Taking Thursday–Friday PTO to recover from last week's on-call rotation once PR #412 merges. Need realistic scope before EOW.",
        createdAt: minsAgo(65),
      },
      {
        id: "pn-maya-1",
        ownerUserId: "maya",
        title: "1:1 Design Critique Draft",
        category: "personal",
        content:
          "PRIVATE: Concerned Alice might push Friday launch before DES-311 accessibility states are verified.",
        createdAt: minsAgo(40),
      },
    ],
    messages: [
      {
        id: "msg-1",
        epoch: 1,
        senderId: "alice",
        kind: "human",
        body: "Morning folks — quick Wednesday Q1 OKR pulse before Friday's launch review.",
        createdAt: minsAgo(14),
      },
      {
        id: "msg-2",
        epoch: 2,
        senderId: "maya",
        kind: "human",
        body: "KR3 is tracking well — SPEC-19 is locked and DES-311 lands tomorrow.",
        createdAt: minsAgo(11),
      },
      {
        id: "msg-3",
        epoch: 3,
        senderId: "cadence",
        kind: "agent",
        body: "KR1 (11/15 teams) and KR3 (82% clarity) are on pace. Flagging KR2 as the only drifting result: staging p99 is at 168ms (+41ms since Tuesday) with PR #412 blocked for 4 days. Let me know if you want to dig into options or hold off.",
        createdAt: minsAgo(10),
        provenanceRefs: ["PR #412", "p99-sync", "SPEC-19"],
        traceId: "trace-seed-1",
        gateMeta: {
          decision: "REPLY",
          confidence: 0.91,
          reason:
            "Team initiated Q1 OKR pulse check and KR2 has material drift across 3 live signals.",
        },
      },
    ],
    approvals: [],
    traces: [
      {
        id: "trace-seed-1",
        epoch: 3,
        triggerMessageId: "msg-2",
        triggerSenderId: "maya",
        modelUsed: "ampersand-v0.1",
        providerMode: "ampersand_sim",
        gateDecision: "REPLY",
        confidence: 0.91,
        reasoning:
          "Explicit OKR check-in thread with unaddressed drift on KR2 (PR #412 blocked 4d, p99 at 168ms). Concise grounded summary adds signal without interrupting.",
        latencyMs: 248,
        sharedContextKeys: [
          "objective:obj-1",
          "kr:KR1",
          "kr:KR2",
          "kr:KR3",
          "signal:PR #412",
          "signal:p99-sync",
          "thread:last_10_msgs",
        ],
        blockedPrivateKeys: [
          "private:alice:deal",
          "private:bob:calendar",
          "private:maya:personal",
        ],
        createdAt: minsAgo(10),
        feedback: null,
      },
    ],
  };
}
