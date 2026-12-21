/*---------------------------------------------------------------------------------------------
 *  Copyright (c) AINative Studio. All rights reserved.
 *  Licensed under the MIT License.
 *--------------------------------------------------------------------------------------------*/

import { symlink } from 'fs/promises';
import { execFile } from 'child_process';
import { IShadowNodeOpsService } from '../common/shadowNodeOpsTypes.js';

// Matches shadowTypeCheckService.ts's own pre-#201 constants (TSC_TIMEOUT_MS, MAX_STDOUT_BYTES) -
// kept here rather than imported since that file is common/-tier and these are main-process-only
// subprocess limits now that the actual execFile calls live here.
const TSC_TIMEOUT_MS = 60_000;
const MAX_STDOUT_BYTES = 16 * 1024 * 1024;

export class ShadowNodeOpsMainService implements IShadowNodeOpsService {
	readonly _serviceBrand: undefined;

	async symlinkDirectory(targetFsPath: string, linkFsPath: string): Promise<void> {
		// 'dir' is the correct symlink type on Windows for a directory target; ignored on POSIX
		// platforms where fs.symlink has no notion of typed links. See shadowWorkspaceService.ts's
		// ensureNodeModulesLinked for why this is never a copy (design doc §3.3's "pnpm-style" approach).
		await symlink(targetFsPath, linkFsPath, 'dir');
	}

	runTsc(tscBinFsPath: string, tsconfigFsPath: string, cwdFsPath: string): Promise<string> {
		return new Promise<string>((resolve, reject) => {
			execFile(
				tscBinFsPath,
				['--noEmit', '-p', tsconfigFsPath, '--pretty', 'false'],
				{ cwd: cwdFsPath, timeout: TSC_TIMEOUT_MS, maxBuffer: MAX_STDOUT_BYTES },
				(error, stdout) => {
					// tsc exits non-zero (1 = compiler errors reported, 2 = diagnostics found) whenever
					// it finds anything to report - that is the expected, successful-run outcome here,
					// not a failure. Only a genuine spawn failure (ENOENT, timeout killing the process,
					// stdout exceeding maxBuffer) has no stdout to parse at all; distinguish by checking
					// whether tsc actually produced output rather than trusting the exit code.
					if (error && !stdout) {
						reject(error);
						return;
					}
					resolve(stdout ?? '');
				}
			);
		});
	}

	isOnPath(binName: string): Promise<boolean> {
		return new Promise<boolean>((resolve) => {
			const checkCommand = process.platform === 'win32' ? 'where' : 'which';
			execFile(checkCommand, [binName], (error) => resolve(!error));
		});
	}
}
