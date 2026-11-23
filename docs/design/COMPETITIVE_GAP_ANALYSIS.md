# AINative Studio vs. Trae — Competitive Gap Analysis

**Purpose of this document:** a grounded comparison of what Trae (trae.ai, a competing AI-native VS Code fork) shows a user today against what AINative Studio already has in its own backend but doesn't yet surface — and a short list of things Trae genuinely does that AINative has no equivalent of at all. This is not a redesign brief; it's the research input for one. Pair it with `AINATIVE_PLATFORM_VISION_BRIEF.md` (the workspace/project surface) and `UX_REDESIGN_BRIEF_ROUND_2.md` (the existing-UI audit) when handing design work to Claude.

**Source material:** 27 screenshots of Trae's real onboarding, auth, and settings flows (`/Users/aideveloper/Desktop/tre/`), read directly — not summarized from marketing copy — plus direct reading of AINative's own backend (`/Users/aideveloper/core/src/backend/`) and AINative Studio's own source (`ainative-studio/src/vs/workbench/contrib/ainative/`).

## The headline finding

**AINative already has the backend capability to match or exceed most of what Trae shows. The gap is almost entirely UI, not engineering.** Case in point: Trae has a polished "Indexing & Docs" settings page with a live progress bar, a success state, an inline privacy statement, and a linked data-handling agreement — all for codebase indexing. AINative Studio has the equivalent backend capability today (`ICodeContextEngineService`, confirmed in `codeContextEngineService.ts`, backed by the real `zerodb/projects/ensure` + embedding endpoints) — it already indexes the codebase for semantic search — but exposes **zero UI for it.** A user has no way to see that it happened, whether it's current, or that it's covered by any privacy commitment at all. This same pattern repeats across several items below: the capability exists, the visibility doesn't.

## Gaps where AINative has the backend already — pure UI work

These are the highest-value, lowest-risk items: no new backend engineering, just surfacing what's real.

1. **Codebase indexing status, as a real settings page.** Trae's "Indexing & Docs" page (progress %, success checkmark, on/off toggle, "Ignore Files" control, linked user agreement, plus a separate "Docs" section for adding external documentation as AI context via URL/upload). AINative's `ICodeContextEngineService` + `codeContextIndexService.ts` already does the indexing work silently on sign-in and file-save (confirmed: `codeContextIndexContribution.ts`). There is no settings page for it at all today. This is close to a direct port of Trae's pattern onto AINative's real, already-working service.

2. **Project identity as a visible fact, not silent plumbing.** Covered in depth in `AINATIVE_PLATFORM_VISION_BRIEF.md` — `POST /api/v1/zerodb/projects/ensure` already runs today, invisibly. Trae's project-creation flow (an inline chat prompt — "Please open a folder to save the files in this project" with `Open Folder` / `Create a new project` buttons right in the message thread, not a separate dialog) is a concrete, better pattern than a modal for this exact moment, worth matching.

3. **Model catalog as a real settings table.** AINative already has a live, multi-provider model registry (`aiModelRegistryService.ts`'s `listModels()`/`_fetchModelsFromAPI()` — confirmed real, not hypothetical) and a `model-browser/` surface. Trae's "Models" settings page (grouped Built-in/Custom, provider column, clean table) is close to what AINative's `model-browser/` likely already renders — worth a direct side-by-side comparison screenshot (see shot list below) rather than assuming a gap exists here.

4. **MCP marketplace, with richer empty-state illustration.** AINative already closed #176 (MCP registry/OAuth/install flow) — real, working capability. Trae's MCP settings empty state uses an illustrated hub-and-spoke graphic (MCP Servers radiating to real provider icons) instead of text — directly actionable evidence for the mascot-artwork gap already flagged in `UX_REDESIGN_BRIEF_ROUND_2.md`'s empty-states finding. This screenshot is a concrete style reference, not just a description.

## Gaps where Trae has something AINative has no equivalent of

These need a product decision (build it, or deliberately skip it), not just a UI pass.

5. **Named, user-authorable custom agents.** Trae's "Create Agent" form: name, a free-text prompt (role/tone/workflow/rules), a "Callable by other agents" toggle (one agent can invoke another), a "When to Call" trigger description, scoped tool access (MCP + built-in), and a "Smart Generate Agent" modal that turns a plain-language description into a full agent config automatically. This is structurally close to — and more advanced than — the "Cody identity" concept in `CODY_IDENTITY_DESIGN.md`. Worth reading that proposal's Layer 3 against this: Trae's answer to "what does a standing agent identity mean" is **user-authored, multiple, composable agents**, not one fixed named persona. This is a real alternative framing worth considering before committing to Cody's shape.

6. **Granular, named autonomy controls, split by mode.** Trae's "Conversation" settings page splits nearly every agent behavior into IDE-mode vs. SOLO-mode toggles: a to-do list the agent maintains, "Agent Questioning Proactively" (agent can ask clarifying questions — named and toggleable, not just implicit model behavior), auto-fix lints, code review scope ("Review all changes" dropdown), and — most notably — **"Command Execution" sandbox levels** ("Sandbox with Allowlist: commands auto-run in a sandbox; allowlisted commands can bypass it"). AINative's approval-gate model (`approvalTypeOfBuiltinToolName` in `chatThreadService.ts`) is a single binary gate per tool-call-type. Trae's model is a named spectrum of autonomy the user explicitly configures. This is a meaningfully different (and more trust-legible) design, not a visual nit.

7. **Agent-controllable browser, with visible screenshots.** "Allow AI to Control Built-in Browser," a default-browser-for-AI-tasks picker, and "Auto Screenshot" (explicitly labeled "does not consume tokens" — a deliberate trust-building detail). AINative's `webFetchService.ts` can fetch web content but there's no browser the agent visibly drives with a screenshot trail a user can watch. This is a real capability gap, not a UI one.

8. **A named, explained Privacy Mode toggle.** Trae's Account settings: "When Privacy Mode is enabled, TRAE will not use your information like your chat interactions... for analytics, product improvement, and model training," with a linked explainer. Confirmed: no equivalent exists anywhere in AINative Studio's settings today.

9. **Deliberate, multi-step OAuth handoff UX.** The thing you specifically asked to capture: Trae's login flow is three distinct, named browser states — a "Log in to TRAE Desktop App" confirmation screen (with a visual app-icon-to-desktop-icon link animation) *before* the provider picker even loads, then GitHub/Google/email choices, then an explicit "Login Successful — you can now close the window" completion screen with the same link icon now checkmarked. Every beat is visible and named. This is worth comparing directly against AINative's own Cloud sign-in flow (`AINativeLoginModal.tsx` / the website-side OAuth handoff) — screenshot both side by side (see shot list) before concluding anything, since AINative's flow may already be structured similarly; the Trae screenshots prove the *pattern* is worth matching, not that AINative is missing it.

10. **Granular message/notification preferences.** Four independently toggleable categories (offers/promotions, tips/suggestions, account notifications, feedback surveys) vs. AINative's current all-or-nothing approach (unconfirmed — worth checking AINative's own settings for an equivalent before treating this as a confirmed gap).

11. **Smart Import (dependency auto-detection).** Beta feature: "Intelligently detect and import dependencies in TypeScript, Python and Go projects." No equivalent found anywhere in AINative's codebase during this session's research. Lower priority than the items above — flagging for completeness, not urgency.

## What NOT to chase

- Theme picker as onboarding step one, keybinding-scheme import, VS Code settings import — AINative Studio (as a VS Code fork itself) likely already inherits most of this from the base editor. Confirm before treating as a gap.
- The domain-specific "lakehouse/analytics" layer surfaced in AINative's own ZeroDB backend (vessel tracking, threat heatmaps) is a specific customer deployment, not a general platform capability — do not present this as a generic AINative differentiator in any design brief.

## What to hand Claude Design alongside this doc

The screenshots at `/Users/aideveloper/Desktop/tre/` themselves are useful references for items 1, 4, 6, and 9 above — they show real, shipped UI, not a verbal description of one. Recommend sharing the specific files for: the Indexing & Docs page (`Screenshot 2026-10-07 at 3.23.34 PM.png`), the MCP servers empty state with the hub-and-spoke illustration (`Screenshot 2026-10-07 at 3.20.18 PM.png`), the Conversation/autonomy settings (`Screenshot 2026-10-07 at 3.23.08 PM.png`), and the three-beat OAuth handoff (login choice: `Screenshot 2026-10-07 at 2.57.53 PM.png`; GitHub/Google/email picker: `Screenshot 2026-10-07 at 2.59.22 PM.png`; app-to-desktop handoff confirmation: `Screenshot 2026-10-07 at 3.16.15 PM.png`; success/return state: `Screenshot 2026-10-07 at 3.16.45 PM.png`) as direct visual precedent, not just this document's prose description of them.

## Suggested next screenshot pass (AINative Studio's own current screens, for direct comparison)

To settle the "is this really a gap or do we already have it, just styled differently" question for items 3, 9, and 10 above, capture AINative Studio's own: Settings → Models tab, the Cloud sign-in modal and its website-side OAuth handoff pages, and Settings → notification/message preferences (if one exists) — the same screens this document's companion round-2 audit already identified as worth a screenshot trip.
