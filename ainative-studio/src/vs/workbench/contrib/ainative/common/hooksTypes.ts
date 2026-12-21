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

export interface OnSaveLintMarkerLike {
	readonly severity: number; // MarkerSeverity: Error = 8, Warning = 4
	readonly message: string;
}

export interface OnSaveLintNotification {
	readonly severity: 'warning' | 'info';
	readonly message: string;
}

/** Mirrors platform/markers/common/markers.ts MarkerSeverity, duplicated here so this
 * module stays free of any dependency the plain-Node mocha harness can't resolve. */
export const enum OnSaveMarkerSeverity {
	Warning = 4,
	Error = 8,
}

/**
 * Pure transform from the raw markers IMarkerService.read() returns for a saved
 * resource into the notification hooksService.ts should show - or undefined if
 * there's nothing to show. Extracted so the actual decision logic (which markers
 * count, how the summary message is worded, the warning-vs-info severity split)
 * is unit-testable without hooksService.ts's full DI graph (see hooksTypes.test.ts).
 */
export function buildOnSaveLintNotification(
	markers: readonly OnSaveLintMarkerLike[],
	fileName: string,
	maxMarkers: number,
): OnSaveLintNotification | undefined {
	const relevant = markers
		.filter(m => m.severity === OnSaveMarkerSeverity.Error || m.severity === OnSaveMarkerSeverity.Warning)
		.slice(0, maxMarkers);

	if (!relevant.length) return undefined;

	const errorCount = relevant.filter(m => m.severity === OnSaveMarkerSeverity.Error).length;
	const warningCount = relevant.length - errorCount;

	return {
		severity: errorCount > 0 ? 'warning' : 'info',
		message: `Cody: ${fileName} has ${relevant.length} lint issue(s) after save (${errorCount} error(s), ${warningCount} warning(s)).`,
	};
}
