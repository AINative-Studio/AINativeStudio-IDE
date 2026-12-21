/*---------------------------------------------------------------------------------------------
 *  Copyright (c) AINative Studio. All rights reserved.
 *  Licensed under the MIT License.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { URI } from '../../../../../base/common/uri.js';
import { resolveShadowCopyTarget } from '../../common/shadowWorkspaceService.js';

/**
 * resolveShadowCopyTarget: the pure decision logic behind the "Open Shadow Copy of Active
 * File" command (#159 phase 3 slice, shadowWorkspaceActions.ts). Extracted from the Action2's
 * run() specifically so this can be unit-tested without a ServicesAccessor/instantiation-service
 * test harness - see the function's own doc comment in shadowWorkspaceService.ts.
 */
suite('shadowWorkspaceActions - resolveShadowCopyTarget', () => {
	const realUri = URI.file('/workspace/src/foo.ts');
	const shadowUri = URI.file('/tmp/ainative-shadow/thread-1/src/foo.ts');
	const workspaceFolderUri = URI.file('/workspace');
	const shadowUriFor = (_threadId: string, _root: URI, _real: URI): URI => shadowUri;

	test('no active file -> no-active-file', () => {
		const result = resolveShadowCopyTarget({
			activeResource: undefined,
			threadId: 'thread-1',
			shadow: { syncedFsPaths: new Set([realUri.fsPath]) },
			workspaceFolderUri,
			shadowUriFor,
		});
		assert.strictEqual(result.ok, false);
		assert.strictEqual((result as { reason: string }).reason, 'no-active-file');
	});

	test('no current thread -> not-synced', () => {
		const result = resolveShadowCopyTarget({
			activeResource: realUri,
			threadId: undefined,
			shadow: undefined,
			workspaceFolderUri,
			shadowUriFor,
		});
		assert.strictEqual(result.ok, false);
		assert.strictEqual((result as { reason: string }).reason, 'not-synced');
	});

	test('thread has no shadow workspace at all -> not-synced', () => {
		const result = resolveShadowCopyTarget({
			activeResource: realUri,
			threadId: 'thread-1',
			shadow: undefined,
			workspaceFolderUri,
			shadowUriFor,
		});
		assert.strictEqual(result.ok, false);
		assert.strictEqual((result as { reason: string }).reason, 'not-synced');
	});

	test('shadow exists but this file was never synced into it -> not-synced', () => {
		const result = resolveShadowCopyTarget({
			activeResource: realUri,
			threadId: 'thread-1',
			shadow: { syncedFsPaths: new Set(['/workspace/src/other.ts']) },
			workspaceFolderUri,
			shadowUriFor,
		});
		assert.strictEqual(result.ok, false);
		assert.strictEqual((result as { reason: string }).reason, 'not-synced');
	});

	test('file is synced but outside any open workspace folder -> outside-workspace', () => {
		const result = resolveShadowCopyTarget({
			activeResource: realUri,
			threadId: 'thread-1',
			shadow: { syncedFsPaths: new Set([realUri.fsPath]) },
			workspaceFolderUri: undefined,
			shadowUriFor,
		});
		assert.strictEqual(result.ok, false);
		assert.strictEqual((result as { reason: string }).reason, 'outside-workspace');
	});

	test('synced file inside the workspace -> resolves the real/shadow URI pair', () => {
		const result = resolveShadowCopyTarget({
			activeResource: realUri,
			threadId: 'thread-1',
			shadow: { syncedFsPaths: new Set([realUri.fsPath]) },
			workspaceFolderUri,
			shadowUriFor,
		});
		assert.strictEqual(result.ok, true);
		const ok = result as { ok: true; realUri: URI; shadowUri: URI };
		assert.strictEqual(ok.realUri.toString(), realUri.toString());
		assert.strictEqual(ok.shadowUri.toString(), shadowUri.toString());
	});

	test('passes threadId, workspace root, and the real file URI through to shadowUriFor', () => {
		let captured: [string, URI, URI] | undefined;
		resolveShadowCopyTarget({
			activeResource: realUri,
			threadId: 'thread-42',
			shadow: { syncedFsPaths: new Set([realUri.fsPath]) },
			workspaceFolderUri,
			shadowUriFor: (threadId, root, real) => {
				captured = [threadId, root, real];
				return shadowUri;
			},
		});
		assert.ok(captured);
		assert.strictEqual(captured![0], 'thread-42');
		assert.strictEqual(captured![1].toString(), workspaceFolderUri.toString());
		assert.strictEqual(captured![2].toString(), realUri.toString());
	});
});
