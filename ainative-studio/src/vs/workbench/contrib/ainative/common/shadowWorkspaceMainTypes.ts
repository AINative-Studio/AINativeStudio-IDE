/*---------------------------------------------------------------------------------------------
 *  Copyright (c) AINative Studio. All rights reserved.
 *  Licensed under the MIT License.
 *--------------------------------------------------------------------------------------------*/

import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';

/**
 * Narrow main-process bridge for the handful of operations the shadow-workspace feature (#159)
 * needs that have no IFileService/browser-safe equivalent: synchronous symlink creation and
 * mtime-based age checks. `IFileService` covers everything else (exists/read/write/createFolder/
 * del) and already works from the sandboxed renderer - this interface exists only for the
 * genuinely Node-only remainder, following the same common/browser/electron-main split
 * ainativeSCMService.ts already uses (common/ainativeSCMTypes.ts -> browser proxy ->
 * electron-main/ainativeSCMMainService.ts).
 */
export interface IAINativeShadowWorkspaceMainService {
	/**
	 * The OS temp directory's absolute fsPath (os.tmpdir()). Fetched over this channel rather than
	 * via IEnvironmentService: the renderer-side workbench environment service only exposes tmpDir
	 * on INativeWorkbenchEnvironmentService, which lives in electron-sandbox/ - importing it from
	 * this common/-tier service would be its own layering violation. Cheap enough to call on every
	 * shadow-root computation rather than caching here (ShadowWorkspaceService itself already caches
	 * the computed root URI per thread).
	 */
	getTmpDir(): Promise<string>;

	/**
	 * Creates a symlink at `linkFsPath` pointing at `targetFsPath`. Synchronous on the main-process
	 * side (fs.symlinkSync) - exposed here as a Promise purely for the IPC round-trip, not because
	 * the underlying operation is async.
	 */
	createSymlink(targetFsPath: string, linkFsPath: string): Promise<void>;

	/**
	 * True if something exists on disk at `fsPath` (file, directory, or symlink - symlink-following,
	 * matching what a module resolver/compiler actually sees), false otherwise including on error.
	 */
	pathExists(fsPath: string): Promise<boolean>;

	/**
	 * Milliseconds since `fsPath`'s mtime, or undefined if it could not be stat'd (e.g. it no longer
	 * exists - a legitimate race with a concurrent process, not an error).
	 */
	getAgeMs(fsPath: string): Promise<number | undefined>;

	/**
	 * Runs `binaryPath` with `args` as a subprocess (fs.execFile semantics, not a shell), rejecting
	 * only on a genuine spawn failure (ENOENT, timeout, stdout exceeding the cap) - a non-zero exit
	 * code with real stdout is NOT rejected, since tools like `tsc` exit non-zero to report
	 * diagnostics, which is their normal successful-run outcome, not a failure. Used by
	 * ShadowTypeCheckService (#159 phase 2 bullet 1) to run `tsc --noEmit` against a shadow tree.
	 */
	execFile(binaryPath: string, args: string[], opts: { cwd: string; timeoutMs: number; maxBufferBytes: number }): Promise<string>;

	/**
	 * True if `binaryName` resolves on the current PATH (POSIX `which`/Windows `where`).
	 */
	isOnPath(binaryName: string): Promise<boolean>;
}

export const IAINativeShadowWorkspaceMainService = createDecorator<IAINativeShadowWorkspaceMainService>('ainativeShadowWorkspaceMainService');
