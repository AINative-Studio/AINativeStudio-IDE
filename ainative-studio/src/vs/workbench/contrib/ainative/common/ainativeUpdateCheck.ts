/*---------------------------------------------------------------------------------------------
 *  Copyright (c) AINative Studio. All rights reserved.
 *  Licensed under the MIT License.
 *--------------------------------------------------------------------------------------------*/

/**
 * Where the manual update check looks when auto-update is disabled
 * (Linux). Refs #187: this used to read AINative-Studio/binaries, a repo
 * with no releases at all, so every explicit check reported an error.
 * Our real releases are published on the IDE repo itself.
 */
export const AINATIVE_LATEST_RELEASE_API = 'https://api.github.com/repos/AINative-Studio/AINativeStudio-IDE/releases/latest';

/** "v2.0.0" -> "2.0.0"; trims whitespace. */
export function normalizeReleaseVersion(tag: string | undefined | null): string {
	const s = (tag ?? '').trim();
	return s.startsWith('v') || s.startsWith('V') ? s.slice(1) : s;
}

/**
 * True when the running version is the latest release (or newer).
 * Compares numeric dot-separated parts, so "v2.0.0" equals "2.0.0" and
 * "2.10.0" is newer than "2.9.0". Unparseable input counts as up to date:
 * an "update available" prompt for a version we can't read would nag the
 * user with no way to resolve it.
 */
export function isUpToDate(currentVersion: string | undefined | null, latestTag: string | undefined | null): boolean {
	const parse = (v: string) => {
		const parts = normalizeReleaseVersion(v).split(/[.+-]/).slice(0, 3);
		if (parts.length === 0 || parts.some(p => !/^\d+$/.test(p))) {
			return undefined;
		}
		return parts.map(p => parseInt(p, 10));
	};
	const cur = parse(currentVersion ?? '');
	const latest = parse(latestTag ?? '');
	if (!cur || !latest) {
		return true;
	}
	for (let i = 0; i < 3; i++) {
		const a = cur[i] ?? 0;
		const b = latest[i] ?? 0;
		if (a !== b) {
			return a > b;
		}
	}
	return true;
}
