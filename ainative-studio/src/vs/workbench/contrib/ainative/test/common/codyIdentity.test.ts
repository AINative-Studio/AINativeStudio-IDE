/*---------------------------------------------------------------------------------------------
 *  Copyright (c) AINative Studio. All rights reserved.
 *  Licensed under the MIT License.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { CODY_AGENT_NAME, codyChatPlaceholder, codyIdentityPreamble } from '../../common/codyIdentity.js';

suite('Cody identity layer 1 (Refs #167)', () => {

	test('agent is named Cody', () => {
		assert.strictEqual(CODY_AGENT_NAME, 'Cody');
	});

	test('preamble names Cody and keeps the per-mode role', () => {
		assert.ok(codyIdentityPreamble('agent').startsWith('You are Cody, AINative Studio\'s expert coding agent.'));
		assert.ok(codyIdentityPreamble('gather').startsWith('You are Cody, AINative Studio\'s expert coding assistant.'));
		assert.ok(codyIdentityPreamble('normal').startsWith('You are Cody, AINative Studio\'s expert coding assistant.'));
		assert.ok(codyIdentityPreamble(undefined).includes('assistant'));
	});

	test('preamble tells Cody to name the real model when asked', () => {
		const p = codyIdentityPreamble('agent');
		assert.ok(p.includes('name the actual model honestly'));
		assert.ok(p.includes('not a model'));
	});

	test('chat placeholder invites the user to ask Cody', () => {
		assert.strictEqual(codyChatPlaceholder('Ctrl+L'), 'Ask Cody... (@ to mention, Ctrl+L to add a selection)');
		assert.strictEqual(codyChatPlaceholder(undefined), 'Ask Cody... (@ to mention)');
	});
});
