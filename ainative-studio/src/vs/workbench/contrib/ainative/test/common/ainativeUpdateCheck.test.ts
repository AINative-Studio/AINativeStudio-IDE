/*---------------------------------------------------------------------------------------------
 *  Copyright (c) AINative Studio. All rights reserved.
 *  Licensed under the MIT License.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { AINATIVE_LATEST_RELEASE_API, isUpToDate, normalizeReleaseVersion } from '../../common/ainativeUpdateCheck.js';

suite('AINative update check (Refs #187)', () => {

	test('manual check reads the IDE repo releases, not the empty binaries repo', () => {
		assert.strictEqual(AINATIVE_LATEST_RELEASE_API, 'https://api.github.com/repos/AINative-Studio/AINativeStudio-IDE/releases/latest');
		assert.ok(!AINATIVE_LATEST_RELEASE_API.includes('/binaries/'));
	});

	test('strips a leading v from release tags', () => {
		assert.strictEqual(normalizeReleaseVersion('v2.0.0'), '2.0.0');
		assert.strictEqual(normalizeReleaseVersion(' 2.0.0 '), '2.0.0');
		assert.strictEqual(normalizeReleaseVersion(undefined), '');
	});

	test('same version with and without v is up to date', () => {
		assert.strictEqual(isUpToDate('2.0.0', 'v2.0.0'), true);
	});

	test('older running version is not up to date', () => {
		assert.strictEqual(isUpToDate('1.1.0', 'v2.0.0'), false);
		assert.strictEqual(isUpToDate('2.9.0', 'v2.10.0'), false);
	});

	test('newer running version (dev build) is up to date', () => {
		assert.strictEqual(isUpToDate('2.1.0', 'v2.0.0'), true);
	});

	test('unparseable versions never nag', () => {
		assert.strictEqual(isUpToDate('2.0.0', 'nightly'), true);
		assert.strictEqual(isUpToDate('', 'v2.0.0'), true);
	});
});
