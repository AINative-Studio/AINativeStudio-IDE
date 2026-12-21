/*---------------------------------------------------------------------------------------------
 *  Copyright (c) AINative Studio. All rights reserved.
 *  Licensed under the MIT License.
 *--------------------------------------------------------------------------------------------*/

import { Disposable } from '../../../../base/common/lifecycle.js';
import { registerSingleton, InstantiationType } from '../../../../platform/instantiation/common/extensions.js';
import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { URI } from '../../../../base/common/uri.js';
import { VSBuffer } from '../../../../base/common/buffer.js';
import { CODY_MEMORY_FILE_HEADER, CodyMemoryEntry, appendMemoryEntryToContent, parseMemoryEntries } from './codyMemory.js';
import { Action2, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { ServicesAccessor } from '../../../../editor/browser/editorExtensions.js';
import { localize2 } from '../../../../nls.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';

/**
 * Cody identity, layer 2 (#167, docs/planning/CODY_IDENTITY_DESIGN.md §3/§6: "ship layer 1 + 2
 * as the first real slice"). Layer 1 (naming) shipped in #193. This is the data/service half of
 * layer 2 only - the file lives at `.ainative/steering/_cody-memory.md`, the exact directory
 * convention steeringDocsService.ts already uses (§4: "follow steeringDocsService.ts's exact
 * shape"), so it's automatically read into chat context by the existing steering-doc loading
 * path with zero changes needed there.
 *
 * Deliberately NOT wired to auto-append from the agent loop in this pass - the design doc's §5
 * open questions (opt-in vs default-on, user-visible vs invisible) are real product decisions,
 * not engineering unknowns, and auto-appending before those are answered would ship behavior
 * that's hard to walk back once users have memory files already accumulating content. This
 * mirrors #159's own precedent of shipping its phase-0 service primitive registered-but-unwired
 * first. `appendMemoryEntry` exists and is tested; nothing calls it automatically yet.
 */
export interface ICodyMemoryService {
	readonly _serviceBrand: undefined;
	/** Appends one entry to the current workspace's memory file, creating it (and its directory) if needed. */
	appendMemoryEntry(text: string): Promise<void>;
	/** Reads and parses all entries from the current workspace's memory file. Empty array if none exists yet. */
	readMemoryEntries(): Promise<CodyMemoryEntry[]>;
	/** Opens the memory file in the editor, creating it (with its header) first if it doesn't exist yet. */
	openMemoryFile(): Promise<void>;
}

export const ICodyMemoryService = createDecorator<ICodyMemoryService>('codyMemoryService');

class CodyMemoryService extends Disposable implements ICodyMemoryService {
	readonly _serviceBrand: undefined;

	constructor(
		@IFileService private readonly fileService: IFileService,
		@IWorkspaceContextService private readonly workspaceContextService: IWorkspaceContextService,
		@IEditorService private readonly editorService: IEditorService,
	) {
		super();
	}

	private _memoryFileUri(): URI | undefined {
		const folder = this.workspaceContextService.getWorkspace().folders[0];
		if (!folder) return undefined;
		return URI.joinPath(folder.uri, '.ainative', 'steering', '_cody-memory.md');
	}

	private async _readContent(uri: URI): Promise<string> {
		try {
			const content = await this.fileService.readFile(uri);
			return content.value.toString();
		} catch {
			return ''; // file doesn't exist yet - treated as empty, not an error
		}
	}

	async appendMemoryEntry(text: string): Promise<void> {
		const fileUri = this._memoryFileUri();
		if (!fileUri) throw new Error('No workspace folder is open.');

		const dirUri = URI.joinPath(fileUri, '..');
		const dirExists = await this.fileService.exists(dirUri);
		if (!dirExists) await this.fileService.createFolder(dirUri);

		const existingContent = await this._readContent(fileUri);
		const newContent = appendMemoryEntryToContent(existingContent, {
			date: new Date().toISOString().slice(0, 10),
			text,
		});
		await this.fileService.writeFile(fileUri, VSBuffer.fromString(newContent));
	}

	async readMemoryEntries(): Promise<CodyMemoryEntry[]> {
		const fileUri = this._memoryFileUri();
		if (!fileUri) return [];
		const content = await this._readContent(fileUri);
		return parseMemoryEntries(content);
	}

	async openMemoryFile(): Promise<void> {
		const fileUri = this._memoryFileUri();
		if (!fileUri) throw new Error('No workspace folder is open.');

		const exists = await this.fileService.exists(fileUri);
		if (!exists) {
			const dirUri = URI.joinPath(fileUri, '..');
			const dirExists = await this.fileService.exists(dirUri);
			if (!dirExists) await this.fileService.createFolder(dirUri);
			await this.fileService.createFile(fileUri, VSBuffer.fromString(CODY_MEMORY_FILE_HEADER));
		}

		await this.editorService.openEditor({
			resource: fileUri,
			options: { pinned: true, revealIfOpened: true },
		});
	}
}

registerSingleton(ICodyMemoryService, CodyMemoryService, InstantiationType.Delayed);

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'ainative.codyMemory.openMemoryFile',
			title: localize2('ainativeOpenCodyMemory', "AINative Studio: Open Cody's Memory File"),
			f1: true,
		});
	}
	async run(accessor: ServicesAccessor): Promise<void> {
		const codyMemoryService = accessor.get(ICodyMemoryService);
		const notificationService = accessor.get(INotificationService);
		try {
			await codyMemoryService.openMemoryFile();
		} catch (error) {
			notificationService.info(error instanceof Error ? error.message : String(error));
		}
	}
});
