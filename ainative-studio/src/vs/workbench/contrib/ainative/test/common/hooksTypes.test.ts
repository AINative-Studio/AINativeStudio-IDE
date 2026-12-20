/*---------------------------------------------------------------------------------------------
 *  Copyright (c) AINative Studio. All rights reserved.
 *  Licensed under the MIT License.
 *--------------------------------------------------------------------------------------------*/

import { strictEqual } from 'assert';
import { shouldProcessOnSaveHook } from '../../common/hooksTypes.js';

/**
 * Hooks #162, second built-in (on-save lint check). Covers the pure
 * scheme-filtering decision only - hooksService.ts itself needs a large DI
 * graph (ISCMService, IMainProcessService, ITextFileService, etc.) and pulls
 * in browser-tier/DOM-dependent modules transitively, so it can't run under
 * the plain-Node mocha harness at all (confirmed: importing it throws
 * "ReferenceError: MouseEvent is not defined" from an unrelated terminal.js
 * it transitively pulls in). The first built-in hook (commit-message) has no
 * test file either, for the same reason. This at least covers the one piece
 * of decision logic that's dependency-free enough to test in isolation.
 */
suite('hooksTypes - shouldProcessOnSaveHook', () => {
	test('processes a real on-disk file', () => {
		strictEqual(shouldProcessOnSaveHook({ scheme: 'file' }), true);
	});

	test('processes a remote-workspace file', () => {
		strictEqual(shouldProcessOnSaveHook({ scheme: 'vscode-remote' }), true);
	});

	test('skips an untitled (unsaved, no real path) document', () => {
		strictEqual(shouldProcessOnSaveHook({ scheme: 'untitled' }), false);
	});

	test('skips an in-memory/output-channel resource', () => {
		strictEqual(shouldProcessOnSaveHook({ scheme: 'output' }), false);
		strictEqual(shouldProcessOnSaveHook({ scheme: 'vscode' }), false);
	});
});
