/*---------------------------------------------------------------------------------------------
 *  Copyright (c) AINative Studio. All rights reserved.
 *  Licensed under the MIT License.
 *--------------------------------------------------------------------------------------------*/

import { Action2, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { ServicesAccessor } from '../../../../editor/browser/editorExtensions.js';
import { IEditorService } from '../../../services/editor/common/editorService.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { localize2 } from '../../../../nls.js';
import { IChatThreadService } from './chatThreadService.js';
import { IShadowWorkspaceService } from '../common/shadowWorkspaceService.js';

/**
 * Shadow workspace (#159), phase 3 (stretch), first slice.
 *
 * SHADOW_WORKSPACE_DESIGN.md §6 phase 3 scopes a full `ainative-shadow://` URI
 * scheme + filesystem provider as a "nice-to-have" so a user can watch/open the
 * live shadow copy during streaming, rather than only seeing the chat-panel
 * status list and the end-of-turn aggregate diff. That full scheme/provider is
 * a real new-architecture addition (§2.5/§3.1) and is deliberately NOT what
 * this slice builds.
 *
 * Per §2.5's own decision, the shadow copy is already a REAL file on disk
 * (not an in-memory FS) - `IShadowWorkspaceService.shadowUriFor` already
 * computes its real file:// path. So the smallest possible step toward "let a
 * user inspect a shadow copy" needs no new scheme at all: open the real
 * shadow-directory file (which already exists on disk once synced) side by
 * side with the real file, in a normal diff editor. The custom scheme/
 * provider remains future work if this simpler path doesn't cover what users
 * actually want.
 */
registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'ainative.shadowWorkspace.openShadowCopyOfActiveFile',
			title: localize2('ainativeOpenShadowCopy', 'AINative Studio: Open Shadow Copy of Active File'),
			f1: true,
		});
	}

	async run(accessor: ServicesAccessor): Promise<void> {
		const editorService = accessor.get(IEditorService);
		const workspaceContextService = accessor.get(IWorkspaceContextService);
		const chatThreadService = accessor.get(IChatThreadService);
		const shadowWorkspaceService = accessor.get(IShadowWorkspaceService);
		const notificationService = accessor.get(INotificationService);

		const activeResource = editorService.activeEditor?.resource;
		if (!activeResource) {
			notificationService.info(localize2('ainativeShadowCopyNoActiveFile', 'No active file to find a shadow copy for.').value);
			return;
		}

		const threadId = chatThreadService.state.currentThreadId;
		const shadow = threadId ? shadowWorkspaceService.getShadowForThread(threadId) : undefined;
		if (!threadId || !shadow || !shadow.syncedFsPaths.has(activeResource.fsPath)) {
			notificationService.info(localize2(
				'ainativeShadowCopyNotSynced',
				'This file has no shadow copy yet - the agent has not edited it in shadow mode for the current thread.'
			).value);
			return;
		}

		const workspaceFolder = workspaceContextService.getWorkspaceFolder(activeResource);
		if (!workspaceFolder) {
			notificationService.info(localize2(
				'ainativeShadowCopyOutsideWorkspace',
				'This file is outside any open workspace folder, so it has no shadow copy to show.'
			).value);
			return;
		}

		const shadowUri = shadowWorkspaceService.shadowUriFor(threadId, workspaceFolder.uri, activeResource);

		await editorService.openEditor({
			original: { resource: activeResource },
			modified: { resource: shadowUri },
			label: localize2('ainativeShadowCopyDiffLabel', 'Real ↔ Shadow: {0}', activeResource.path.split('/').pop() || activeResource.path).value,
		});
	}
});
