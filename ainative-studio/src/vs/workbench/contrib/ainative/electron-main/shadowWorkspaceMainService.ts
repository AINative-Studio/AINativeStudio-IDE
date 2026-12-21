/*---------------------------------------------------------------------------------------------
 *  Copyright (c) AINative Studio. All rights reserved.
 *  Licensed under the MIT License.
 *--------------------------------------------------------------------------------------------*/

import * as fs from 'fs';
import { execFile as _execFile } from 'child_process';
import { tmpdir } from 'os';
import { IAINativeShadowWorkspaceMainService } from '../common/shadowWorkspaceMainTypes.js';

export class AINativeShadowWorkspaceMainService implements IAINativeShadowWorkspaceMainService {

	async getTmpDir(): Promise<string> {
		return tmpdir();
	}

	async createSymlink(targetFsPath: string, linkFsPath: string): Promise<void> {
		// 'dir' is the correct symlink type on Windows for a directory target; ignored on POSIX
		// platforms where fs.symlinkSync has no notion of typed links.
		fs.symlinkSync(targetFsPath, linkFsPath, 'dir');
	}

	async pathExists(fsPath: string): Promise<boolean> {
		try {
			return fs.existsSync(fsPath);
		} catch {
			return false;
		}
	}

	async getAgeMs(fsPath: string): Promise<number | undefined> {
		try {
			return Date.now() - fs.statSync(fsPath).mtimeMs;
		} catch {
			return undefined;
		}
	}

	execFile(binaryPath: string, args: string[], opts: { cwd: string; timeoutMs: number; maxBufferBytes: number }): Promise<string> {
		return new Promise<string>((resolve, reject) => {
			_execFile(
				binaryPath,
				args,
				{ cwd: opts.cwd, timeout: opts.timeoutMs, maxBuffer: opts.maxBufferBytes },
				(error, stdout) => {
					// A non-zero exit with real stdout (e.g. tsc reporting diagnostics) is the expected
					// successful-run outcome, not a failure - only a genuine spawn failure (no stdout at
					// all) should reject. See this method's own interface doc comment.
					if (error && !stdout) {
						reject(error);
						return;
					}
					resolve(stdout ?? '');
				}
			);
		});
	}

	isOnPath(binaryName: string): Promise<boolean> {
		return new Promise<boolean>((resolve) => {
			const checkCommand = process.platform === 'win32' ? 'where' : 'which';
			_execFile(checkCommand, [binaryName], (error) => resolve(!error));
		});
	}
}
