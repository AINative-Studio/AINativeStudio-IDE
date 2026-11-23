# AINative Studio — UX/UI Redesign Brief, Round 2

**Purpose of this document:** hand to Claude (chat, not code) for the next round of visual/UX design work on AINative Studio's AI-native surfaces. Round 1 (see `UX_REDESIGN_BRIEF.md`) is done and live — its 6 target items are implemented and should not be re-litigated. This brief covers what a full follow-up audit found still weak, confirmed by reading the actual component source, not by guessing from file names.

## What changed since round 1

Round 1 shipped: a 3-card recommended-provider grid in onboarding (replacing a flat 9-tab list), a Cloud-account card positioned first in Settings, collapsed one-line MCP server rows, one coherent credits/billing card, a formal 4-family tool-call taxonomy in the chat sidebar, and a shared `EmptyState` pattern wired into 5 surfaces (text-only — mascot artwork is a known, separately-tracked gap, not part of this brief).

## The one finding that matters most

**Three disconnected design systems exist side by side in the same product.** Most surfaces correctly use the shared `ainative-` Tailwind tokens (`ainative-bg-*`, `ainative-fg-*`, `ainative-border-*`, `ainative-success`, `ainative-error`, etc. — see round 1's brief for the full token system). But:

- `tool-logs/tool-logs.css` (840 lines) is a hand-written legacy stylesheet with **hardcoded, non-theme-adaptive colors** — e.g. a status badge set to `color: #fff` against a `var(--vscode-editorWarning-foreground)` background, where the actual rendered luminance of that background is unknown per-theme. This is a real contrast bug, not a style preference.
- `auth-components/` independently reimplements the entire login UI in raw CSS against `var(--vscode-*, #hexfallback)` pairs — and it's a genuine duplicate: there are **two separate, unrelated login UIs** in the codebase (`ainative-settings-tsx/AINativeLoginModal.tsx`, which correctly uses the shared system, and `auth-components/AuthDialog.tsx` + `LoginForm.tsx`, which doesn't). A code comment in `mount.tsx` confirms `auth-components` was built against a different message contract and bridged in rather than unified.
- `model-browser/ModelCard.tsx` and `ModelSelector.tsx` use raw Tailwind palette classes (`text-green-500`, `text-purple-500`, `bg-red-500/10`) in the same files that correctly use `ainative-success`/`ainative-error` elsewhere — proving this is inconsistency, not a deliberate choice.

**Recommendation: treat this as one unification pass, not three separate restyles.** Picking one system (the `ainative-` tokens, since they're already the majority pattern and the only one that's theme-adaptive) and migrating the other two is probably higher-value than any single visual redesign below.

## Specific findings, prioritized

Each entry: what's wrong, where, and whether it needs a screenshot to evaluate or the code alone already proves it (see "Screens worth capturing" below for the ones that do).

1. **Tool-logs audit view undercuts its own "trustworthy, transparent" goal.** `toolLogsService.ts`'s type-mapping covers only 5 coarse categories with no case for MCP tool calls — despite the chat sidebar's own taxonomy (round 1) correctly handling 13+ distinct tools including MCP. Every MCP call in the audit log falls through to a generic "unknown" icon. Separately, `ToolLogDetails.tsx` renders parameters/results as raw `JSON.stringify(data, null, 2)` dumps — functional for a developer, opaque for the "audit trail you can trust" framing this surface is meant to deliver. *(Code proves the taxonomy gap and raw-JSON choice; a screenshot is worth taking to confirm whether the status badges are actually legible at render size — see below.)*

2. **Sidebar chat has no "new messages" affordance, and a dead-code error fallback.** Auto-scroll in `SidebarChat.tsx` only re-engages if the user was already at the bottom of the thread — scroll up during a long agent run and there's no way back except manual scrolling. Separately, `ErrorBoundary.tsx` has its real crash-fallback UI commented out and silently replaced with a generic one-line warning box with no retry action — reads as an abandoned mid-refactor, not a deliberate simplification. `ErrorDisplay.tsx` (shown on every failed LLM call) has the same hardcoded-color bug as the top finding above (`bg-red-50`, `text-red-700` instead of `ainative-error`). *(Code proves the dead code and color bug; a screenshot is worth taking to judge how disorienting the scroll gap actually feels during a real dense run — see below.)*

3. **Onboarding has no way back past step 1.** The step-progress indicator is three unlabeled dots with no step names or "2 of 4" count, and is hidden entirely on the Welcome step — so a user who's already past it has no visual record a prior step existed. More concretely: the provider-setup step renders no back button at all, so a user who skipped Cloud sign-in on Welcome has no way to return to it without restarting onboarding. *(Fully provable from the conditional render logic — no screenshot needed.)*

4. **`tool-results/` is an entire orphaned module.** Confirmed via a repo-wide import search: nothing outside this folder references it. It has its own README describing a "Phase 2" integration that was apparently built but never wired into the live sidebar. This isn't a redesign target — flagging it so no design time gets spent on a screen users never actually see. *(Dead code, provable by the import graph — not a design task at all, just worth knowing before scoping anything else here.)*

5. **Settings: the Cloud account card bleeds across tabs, and destructive actions don't look destructive.** The new vertical tab navigation (a real round-1-style improvement) is undermined by the Cloud account card rendering unconditionally above every tab — switching to "MCP" or "Feature Options" still shows the full account card every time. Separately, "Sign Out" is a plain single click with no confirmation, while far more destructive actions ("Reset Settings," "Reset Chats," correctly gated behind a two-click confirm) use the exact same visual weight and color as every harmless button on the page — nothing signals "this one is dangerous." *(Both provable from the render tree — no screenshot needed.)*

6. **Model browser's empty state doesn't distinguish its two real causes.** The default filter excludes unavailable models. A brand-new user with zero providers configured — a very plausible pre-sign-in state — sees the identical "no models match your filters" message as someone who's just over-filtered a search, with a "clear filters" action that does nothing to fix the actual problem. *(A state-logic gap, provable by tracing the filter defaults against the empty-state copy — no screenshot needed.)*

7. **Checkpoint restore has no preview before a destructive action.** Clicking a checkpoint row in the chat sidebar reverts code immediately, with no indication of which files change or how many edits get discarded, and no confirmation step — notable because the same component shows real care elsewhere (it has disabled-state tooltips), so this reads as a deliberate scope cut rather than an oversight. *(The gap is provable from code; a screenshot helps judge how easy the row is to misclick in a dense thread — see below.)*

## What's already in good shape — don't redesign these

- **Vibe Coder Mode** (`vibeCoderModeActions.ts`) is the most carefully built feature in the audit — real layout wiring, documented rationale, onboarding branching all genuinely answered. Its only gap: no visual indicator of which mode is currently active while working, and no visual-identity difference between modes (same type scale, same copy tone) — worth a small follow-up, not a redesign.
- **`usage-dashboard/UsageChart.tsx`, `ModelBreakdown.tsx`, `CostProjection.tsx`** are in genuinely good shape — real empty/loading states, deliberate token usage with an explanatory code comment, and `CostProjection.tsx` in particular (a visible methodology note plus a confidence bar) is a model for the rest of the product, not a problem to fix.
- **`quick-edit-tsx/`** — the original brief's "limited redesign surface" call holds up. One minor bug worth a ticket, not a design pass: the real Ctrl+K keybinding string is computed but never displayed.

## Screens worth a screenshot (everything else above is fully actionable from code alone)

Capture these five, in whatever state is described, into the hand-off folder:

1. **Tool-logs status badges** — open the Tool Logs panel with at least one timeout and one cancelled entry so both amber-family badges are visible at once; the question is whether they're actually distinguishable at their real render size against a real theme.
2. **Sidebar mid-scroll during a long agent run** — start a multi-step agent task that produces several tool calls, scroll up mid-stream while it's still running, and capture the state (no "jump to latest" affordance should be visible — that's the point).
3. **A checkpoint row in a dense thread** — a chat thread with several checkpoints close together, to judge how easy one is to misclick.
4. **The mode picker in the composer bar** — whatever its collapsed/default state is, to judge its actual visual prominence next to the message input.
5. **Both login UIs side by side** — the Settings-pane sign-in (`AINativeLoginModal`) and the separate `auth-components` login dialog, to make the design-system duplication (finding at the top of this brief) visible, not just provable.

## What to hand back

Same format as round 1: for each surface tackled, describe the new layout/interaction, which `ainative-` tokens it uses (propose new ones only if genuinely needed), and the specific friction it resolves — tied to the finding above it addresses. For the design-system unification, the most useful deliverable isn't new visual design at all — it's confirmation that `tool-logs.css` and `auth-components/`'s styles can be fully expressed in the existing `ainative-` token system, plus a short list of any gaps in that token system the migration would expose.

Claude Code will translate whatever comes back into the actual React/Tailwind implementation against the live components, same as round 1.
