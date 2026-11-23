# AINative Studio — Platform Vision Brief

**Purpose of this document:** hand to Claude (chat, not code) to design a genuinely new surface in AINative Studio — not a restyle of what exists, a *new capability* that doesn't exist in the IDE today at all. This is a vision brief, not a status report: it describes what AINative Studio could become, grounded in the real platform underneath it, not what's already built.

## The gap this brief exists to close

AINative Studio is, today, an IDE with an AI chat layer bolted on. What it is *not* yet is the front door to the AINative platform itself. A developer using the IDE right now authenticates, picks a model, and chats — but has no way to see, create, or manage the actual AINative infrastructure their code depends on: workspaces, projects, and the ZeroDB services (vector storage, file storage, tables, event streams, dedicated Postgres) that roll up underneath them. Today that all lives in a separate dashboard the developer has to leave the editor to use, or do fully programmatically via API calls they write by hand.

This is confirmed, not assumed — read directly from AINative's own backend (`/Users/aideveloper/core/src/backend/`):

- **The real hierarchy is Workspace → Project → Collection**, stated explicitly in the backend's own API docstring (`api/v1/consolidated/workspaces.py`): *"Maps the `organizations` table to the 'Workspace' concept in the Workspace > Project > Collection information architecture."* A workspace has members with roles (OWNER/ADMIN/MEMBER), a tier (free/pro/team/enterprise), and a type (personal/client/team). A project belongs to exactly one workspace.
- **ZeroDB services roll up to a project, not a workspace.** Under `app/zerodb/api/`, a project can have: a database (tables), vector embeddings, file storage, event subscriptions, dedicated Postgres, agent execution logs, and a lakehouse/analytics layer — each independently enable-able per project via a per-project "API registry" (`project_router.py`'s `/{project_id}/api-registry` endpoints).
- **API keys are scoped to a project**, optionally (`api/v1/consolidated/api_keys.py`'s `APIKeyCreateRequest.project_id`) — a key can be workspace-wide or locked to one project, exactly the scoping model the IDE should expose rather than hide.
- **The IDE already silently depends on part of this and shows none of it.** `POST /api/v1/zerodb/projects/ensure` (`api/v1/endpoints/zerodb_projects_ensure.py`) idempotently creates-or-finds a ZeroDB project keyed by a hash of the repo's git remote — and AINative Studio already calls this today, invisibly, as part of its semantic-codebase-search feature (`codeContextEngineService.ts`/`codeContextProjectHash.ts`). The plumbing to tie a local repo to a real ZeroDB project exists and works. There is currently zero UI anywhere in the IDE that tells the user this project exists, what it's named, what services are enabled on it, or lets them manage any of it.

## What this brief is asking for

Design the IDE surface that makes Workspace → Project → ZeroDB services a first-class, visible, manageable concept — scoped to the full ambition, not a light version:

1. **Workspace creation and selection.** A brand-new user with no workspace yet should be able to create one (name, type — personal/client/team) from inside the IDE, the same action they'd otherwise have to do on the dashboard first. A returning user should be able to see and switch between workspaces they belong to.
2. **Project creation and selection, tied to the real repo.** Given the IDE already computes a repo-hash-keyed project identity silently, surface it: "this repo is linked to project `my-app` in workspace `Acme Corp`" as a real, visible fact, with a path to create a new project (in the current workspace) if one doesn't exist yet, or link to an existing one.
3. **ZeroDB services as a visible catalog, per project.** Vectors, file storage, tables, events, dedicated Postgres, agent logs — each shown with its current enabled/disabled state for the active project, with enable/disable actually wired to the real per-project API registry endpoint. This is the piece with no equivalent anywhere in the IDE today — not a redesign of something existing, a wholly new surface.
4. **Scoped API key generation**, tied to the active project, so a developer never has to leave the IDE to get a working, correctly-scoped credential for the project they're already working in.

## Real technical constraints (same as every other AINative Studio design brief)

- Theming is VS Code's CSS-variable system, remapped through the shared `ainative-bg-*`/`ainative-fg-*`/`ainative-border-*`/`ainative-success`/`ainative-error` semantic tokens — not a fixed brand palette, must work in light and dark themes.
- Tailwind with the `ainative-` prefix; React 19, no client-side router — each surface is its own isolated bundle mounted into a VS Code `EditorPane` or sidebar panel.
- This is new backend-connected UI, not a visual-only pass — every screen here needs real API calls (the endpoints above already exist and are real, not hypothetical) with real loading/error/empty states, not mockup data.
- Precedent to build from, not against: the IDE's existing Settings pane (`ainative-settings-tsx/Settings.tsx`) already has a vertical tab-nav pattern and an "AINative Cloud Account" card pattern worth extending rather than replacing — this new surface should feel like it belongs to the same product, not a separately-designed add-on.

## Design questions worth deciding, not treating as settled

- **Where does this live?** A new top-level sidebar panel (sibling to the chat sidebar)? A new section inside Settings? A command-palette-driven flow plus a lightweight status indicator (e.g. in the status bar: "Acme Corp / my-app")? Each implies a different amount of screen real estate and a different mental model for how central this is meant to feel.
- **How much of this surfaces automatically vs. requires the user to opt in?** The repo-hash project-linking already happens silently today for semantic search. Should *seeing* that linked project be automatic and ambient (a status-bar fact that's just always there), or should workspace/project management be a deliberate, navigated-to screen a user visits occasionally? These imply very different visual treatments — ambient status vs. a full management console.
- **What does zero-state look like for a brand-new user** who has no workspace, no project, and hasn't signed into AINative Cloud yet? This is the on-ramp moment for the entire vision in this brief — a first-run user should understand what a "workspace" and "project" even are in under one screen, without reading documentation first.
- **How does this relate to "Cody" as a standing identity** (a separate, open design thread — see `docs/planning/CODY_IDENTITY_DESIGN.md`)? If Cody becomes the IDE's central agent presence, is "which project is Cody working in" part of that identity, or a separate, parallel concept? Worth deciding together rather than designing twice.

## What to hand back

Not incremental component tweaks — this is new product surface, so the most valuable deliverable is the *shape* of the experience: a described flow from "I just opened AINative Studio for the first time" through "I have a workspace, a project linked to this repo, vector storage turned on, and a scoped API key in my clipboard," plus the visual language for the new screens involved (what a workspace looks like, what a project card looks like, what a service-enablement toggle looks like), expressed in the existing semantic token system. Screen-by-screen description is fine; it doesn't need to be pixel-specified. Claude Code will implement whatever comes back against the real endpoints listed above, which already exist and are live.
