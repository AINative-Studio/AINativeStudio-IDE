/*---------------------------------------------------------------------------------------------
 *  Copyright (c) AINative Studio. All rights reserved.
 *  Licensed under the MIT License.
 *--------------------------------------------------------------------------------------------*/

import { strictEqual } from 'assert';
import { shouldProcessOnSaveHook, buildOnSaveLintNotification, OnSaveMarkerSeverity } from '../../common/hooksTypes.js';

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

/**
 * buildOnSaveLintNotification: the actual notification-building decision logic
 * for the on-save hook (hooksService.ts's _checkLintErrorsAfterSave previously
 * inlined this; extracted here so it's unit-testable without the DI graph that
 * blocks testing hooksService.ts directly - see the module comment above).
 */
suite('hooksTypes - buildOnSaveLintNotification', () => {
	test('returns undefined when there are no markers', () => {
		strictEqual(buildOnSaveLintNotification([], 'foo.ts', 100), undefined);
	});

	test('returns undefined when markers exist but none are error/warning severity', () => {
		const markers = [{ severity: 1 /* Hint */, message: 'x' }, { severity: 2 /* Info */, message: 'y' }];
		strictEqual(buildOnSaveLintNotification(markers, 'foo.ts', 100), undefined);
	});

	test('builds an info notification when only warnings are present', () => {
		const markers = [{ severity: OnSaveMarkerSeverity.Warning, message: 'unused var' }];
		const result = buildOnSaveLintNotification(markers, 'foo.ts', 100);
		strictEqual(result?.severity, 'info');
		strictEqual(result?.message, 'Cody: foo.ts has 1 lint issue(s) after save (0 error(s), 1 warning(s)).');
	});

	test('builds a warning notification when at least one error is present', () => {
		const markers = [
			{ severity: OnSaveMarkerSeverity.Error, message: 'type mismatch' },
			{ severity: OnSaveMarkerSeverity.Warning, message: 'unused var' },
		];
		const result = buildOnSaveLintNotification(markers, 'foo.ts', 100);
		strictEqual(result?.severity, 'warning');
		strictEqual(result?.message, 'Cody: foo.ts has 2 lint issue(s) after save (1 error(s), 1 warning(s)).');
	});

	test('caps the number of markers considered at maxMarkers', () => {
		const markers = Array.from({ length: 150 }, () => ({ severity: OnSaveMarkerSeverity.Error, message: 'e' }));
		const result = buildOnSaveLintNotification(markers, 'foo.ts', 100);
		strictEqual(result?.message, 'Cody: foo.ts has 100 lint issue(s) after save (100 error(s), 0 warning(s)).');
	});
});
