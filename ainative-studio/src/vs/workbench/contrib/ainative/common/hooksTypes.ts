/*---------------------------------------------------------------------------------------------
 *  Copyright (c) AINative Studio. All rights reserved.
 *  Licensed under the MIT License.
 *--------------------------------------------------------------------------------------------*/

import { Schemas } from '../../../../base/common/network.js';

/**
 * Pure decision logic for the on-save hook (#162, HOOKS_DESIGN.md §4b), kept
 * in common/ (no DOM/browser dependencies) so it can be unit-tested without
 * pulling in the full workbench DI graph that hooksService.ts needs.
 */
export function shouldProcessOnSaveHook(resource: { scheme: string }): boolean {
	// Only real on-disk (or remote-workspace) files - skip untitled/in-memory/
	// output/debug/etc. schemes, where marker data would be meaningless or noisy.
	return resource.scheme === Schemas.file || resource.scheme === Schemas.vscodeRemote;
}
