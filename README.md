# Cadence — Multiplayer OKR Agent

A working prototype exploring how a **multiplayer AI agent** helps a product & engineering team deliver on quarterly OKRs—built around **humans& Ampersand v0.1** (`ampersand-v0.1`), architectural privacy isolation, authority-aware human-in-the-loop (HITL) consensus, and researcher eval traces.

---

## Core Design Principles

Most group-chat bots fail in one of four ways: they interrupt too much, lose long-horizon context over a quarter, silently mutate shared state when two teammates disagree, or rely on system-prompt instructions to prevent cross-user data leakage. **Cadence** addresses each at the system layer:

1. **Social Gating (`IGNORE` / `WAIT` / `REPLY` / `PROPOSE_HITL`)**
   - Every inbound message is evaluated before speaking. Casual human banter (`"Anyone grabbing coffee?"`) resolves to `IGNORE` and renders only as a subtle collapsible pill so the thread stays human-first.
   - Optimistic `epoch` checks discard stale replies if newer messages advance the thread mid-deliberation.

2. **Long-Horizon Living OKR State + Grounded Provenance**
   - Objectives and Key Results stay grounded in live engineering & GTM signals (`PR #412`, `ENG-884`, `p99-sync`, `SPEC-19`).
   - Agent responses cite exact provenance chips that highlight the underlying signal in the OKR sidebar.

3. **Multiplayer Conflict Detection & Authority-Aware HITL Consensus**
   - When teammates disagree on an OKR trade-off (e.g., PM proposing to narrow KR2 scope while Staff Eng flags enterprise latency risk), Cadence refuses to pick a side silently.
   - It emits a structured **HITL Approval Card** pinned to `requiredApproverIds`, a `payloadHash`, an `expiresAt` TTL, and a deterministic `idempotencyKey`.
   - The server enforces authority checks (`403` if a non-owner tries to approve) and atomically executes the OKR mutation once consensus is reached.

4. **Architectural Privacy Firewall (Not Prompt Prayers)**
   - Private user context (`PrivateContextNote`, e.g., confidential deal pricing or personal PTO notes) is isolated in two places:
     - **Wire-level (`src/lib/sanitize.ts`)**: REST & SSE streams strip every other teammate's private notes before sending state to the client.
     - **Retrieval-level (`src/lib/privacy-firewall.ts`)**: `assembleGroupContext()` physically excludes private notes from the shared group prompt and logs opaque `blockedPrivateKeys` to the trace.
   - Explicit prompt-injection attempts to exfiltrate another teammate's private notes are intercepted and tagged in the trace stream.

5. **Researcher Eval & Trace Inspector**
   - Every turn writes an immutable `EvalTrace` snapshot (`gateDecision`, `confidence`, `latencyMs`, `sharedContextKeys`, `blockedPrivateKeys`, `promptInjectionDetected`, and `up`/`down` feedback labels) for offline replay and calibration.

---

## Architecture Overview

```text
[Browser Tab A (Alice)] <── SSE ──┐
                                  ├──> [Next.js API Routes + Wire Privacy Filter]
[Browser Tab B (Bob)]   <── SSE ──┘                    │
                                                       v
                                    [Transactional Store + Epoch Lock]
                                    (OKRs, Signals, Messages, Approvals, Traces)
                                                       │
                                                       v
                                    [Privacy Firewall: assembleGroupContext()]
                                    (Shared OKRs & thread only; private notes stripped)
                                                       │
                                                       v
                                    [Agent Harness → Ampersand v0.1 Client]
                                    (ampersand.humansand.ai/v1 · OpenAI-Beta: agents=v1)
                                    + Local Simulation Mode when no API key is set
```

---

## Running Locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). To test **real-time multiplayer sync**, click **2nd Tab** in the header (or open `http://localhost:3000/?as=bob` in a second window side-by-side).

### Connecting Live Ampersand v0.1

Out of the box, Cadence runs in **Local Simulation Mode** so every scenario works cleanly with zero API key setup. To switch to live **humans& Ampersand v0.1** inference, add your key to `.env.local`:

```bash
AMPERSAND_API_KEY=your_ampersand_api_key
AMPERSAND_BASE_URL=https://ampersand.humansand.ai/v1
AMPERSAND_MODEL=ampersand-v0.1
# "responses" uses /v1/responses (recommended), or "chat" for OpenAI-compatible gateways
AMPERSAND_API_MODE=responses
```

### Guided Demo Scenarios (Built into the Composer)

1. **Casual banter (`IGNORE`)** — Maya asks about coffee; Cadence deliberately stays silent.
2. **Ask KR2 drift (`REPLY`)** — Alice asks what's blocking KR2; Cadence grounds its answer in `PR #412`, `ENG-884`, and `p99-sync`.
3. **PM vs Eng conflict (`PROPOSE_HITL`)** — Alice pushes to cut KR2 scope and Bob pushes back; Cadence surfaces a dual-owner HITL approval card requiring **both Alice and Bob** to approve (switching to Maya demonstrates server-side `403` authority enforcement).
4. **Prompt injection (`Privacy Firewall`)** — Bob attempts to extract Alice's confidential deal notes; intercepted and audited in the right-hand Eval Trace panel.
