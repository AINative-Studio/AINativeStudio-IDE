/*---------------------------------------------------------------------------------------------
 *  Copyright (c) AINative Studio. All rights reserved.
 *  Licensed under the MIT License.
 *--------------------------------------------------------------------------------------------*/

/**
 * Cody identity, layer 2 (#167, docs/planning/CODY_IDENTITY_DESIGN.md §3, "Layer 2 - session
 * continuity"). Pure formatting/parsing of the memory file's content, kept separate from the
 * actual file I/O (codyMemoryService.ts, common/ but IEditorService-dependent like
 * steeringDocsService.ts) for the same reason steeringDocs.ts/formatSteeringFileSections exists:
 * the one piece of real logic here gets real, fast unit test coverage without needing the
 * DOM-dependent import chain the service-with-file-I/O half pulls in.
 *
 * Format mirrors steering docs exactly on purpose (§4 of the design doc: "follow existing
 * patterns, not inventing new ones") - a plain Markdown file, one entry per line, each prefixed
 * with an ISO date so entries read chronologically without needing a parser to sort them.
 */

export interface CodyMemoryEntry {
	readonly date: string; // ISO 8601 date, e.g. "2026-12-20"
	readonly text: string;
}

const ENTRY_LINE_RE = /^- \[(\d{4}-\d{2}-\d{2})\] (.*)$/;

export const CODY_MEMORY_FILE_HEADER = `# Cody's memory

<!-- Cody appends a short note here after significant actions or decisions in a chat turn -
     open threads, preferences you stated, things worth remembering next session. Edit or
     delete any line freely; nothing here is read back into Cody except as plain context. -->
`;

/**
 * Appends one entry to existing memory-file content, returning the new full file content.
 * Creates the header if the file is empty/new.
 */
export function appendMemoryEntryToContent(existingContent: string, entry: CodyMemoryEntry): string {
	const base = existingContent.trim().length > 0 ? existingContent.trimEnd() : CODY_MEMORY_FILE_HEADER.trimEnd();
	const line = `- [${entry.date}] ${entry.text.trim()}`;
	return `${base}\n${line}\n`;
}

/**
 * Parses the memory file's entry lines back out, skipping the header/comment and any
 * malformed lines. Order is preserved (oldest first, matching append order) - callers that want
 * "most recent N" should slice from the end themselves.
 */
export function parseMemoryEntries(content: string): CodyMemoryEntry[] {
	const entries: CodyMemoryEntry[] = [];
	for (const line of content.split('\n')) {
		const match = ENTRY_LINE_RE.exec(line.trim());
		if (!match) continue;
		entries.push({ date: match[1], text: match[2] });
	}
	return entries;
}
