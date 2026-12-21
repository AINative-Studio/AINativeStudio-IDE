/*---------------------------------------------------------------------------------------------
 *  Copyright (c) AINative Studio. All rights reserved.
 *  Licensed under the MIT License.
 *--------------------------------------------------------------------------------------------*/

import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';

/**
 * Shadow-workspace operations (#159, #201) that have no browser-process-safe equivalent: creating
 * a real OS symlink, and spawning the user's project-local `tsc` (or a PATH lookup) as a
 * subprocess. Everything else ShadowWorkspaceService/ShadowTypeCheckService need (existence
 * checks, mtime, file read/write/delete) already goes through IFileService, which works
 * cross-process; only genuine OS-process/filesystem-link primitives require delegating to the
 * main process, via the ProxyChannel pattern this contrib already uses for IAINativeSCMService.
 */
export interface IShadowNodeOpsService {
	readonly _serviceBrand: undefined;

	/**
	 * Creates a directory symlink at `linkFsPath` pointing at `targetFsPath`. Used to link a real
	 * node_modules directory into a thread's shadow tree without copying it (design doc §3.3).
	 * Throws on failure (e.g. a permissions issue, or a platform without symlink support enabled) -
	 * callers that want best-effort behavior should catch, matching how this was handled when the
	 * symlink call was made directly in-process before #201.
	 */
	symlinkDirectory(targetFsPath: string, linkFsPath: string): Promise<void>;

	/**
	 * Runs `tscBinFsPath --noEmit -p tsconfigFsPath --pretty false` with cwd `cwdFsPath`, and
	 * returns its stdout. Mirrors ShadowTypeCheckService's own pre-#201 in-process execFile call:
	 * tsc exits non-zero whenever it finds anything to report (expected, not a failure), so this
	 * resolves with stdout whenever there is any, and only rejects on a genuine spawn failure
	 * (ENOENT, timeout, stdout exceeding the max buffer) where there's nothing to parse.
	 */
	runTsc(tscBinFsPath: string, tsconfigFsPath: string, cwdFsPath: string): Promise<string>;

	/**
	 * True if `binName` resolves on the system PATH (`where`/`which`, chosen by the main process's
	 * own platform, not the renderer's). Used as the last fallback in tsc-binary resolution, after
	 * the project-local node_modules/.bin check (which stays in-process via IFileService.exists).
	 */
	isOnPath(binName: string): Promise<boolean>;
}

export const IShadowNodeOpsService = createDecorator<IShadowNodeOpsService>('shadowNodeOpsService');
