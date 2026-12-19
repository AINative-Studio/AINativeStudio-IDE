/*---------------------------------------------------------------------------------------------
 *  Copyright (c) AINative Studio. All rights reserved.
 *  Licensed under the MIT License.
 *--------------------------------------------------------------------------------------------*/

/**
 * Cody identity, layer 1 (Refs #167, docs/planning/CODY_IDENTITY_DESIGN.md §3).
 *
 * Names the IDE's existing chat agent "Cody" consistently: system prompt and
 * chat copy. No new state or storage; layers 2 (cross-session memory) and 3
 * (model routing) are separate slices.
 */

export const CODY_AGENT_NAME = 'Cody';
export const CODY_PRODUCT_NAME = 'AINative Studio';

export type CodyChatMode = 'agent' | 'gather' | 'normal';

/**
 * Opening of the chat system prompt. Keeps the role wording the prompt had
 * before ("expert coding agent/assistant") and adds the name. The honesty
 * line matters: Cody is a name, not a model, so when a user asks what model
 * they're talking to the answer must be the real one.
 */
export function codyIdentityPreamble(mode: CodyChatMode | string | undefined | null): string {
	const role = mode === 'agent' ? 'agent' : 'assistant';
	return `You are ${CODY_AGENT_NAME}, ${CODY_PRODUCT_NAME}'s expert coding ${role}. ` +
		`Refer to yourself as ${CODY_AGENT_NAME}. ` +
		`If the user asks which AI model or provider you run on, name the actual model honestly; ` +
		`${CODY_AGENT_NAME} is the agent's name, not a model.`;
}

/** Chat input placeholder, e.g. "Ask Cody... (@ to mention, Ctrl+L to add a selection)". */
export function codyChatPlaceholder(keybinding?: string | null): string {
	const hints = ['@ to mention'];
	if (keybinding) {
		hints.push(`${keybinding} to add a selection`);
	}
	return `Ask ${CODY_AGENT_NAME}... (${hints.join(', ')})`;
}
