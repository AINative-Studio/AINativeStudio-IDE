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
import { IShadowWorkspaceService, resolveShadowCopyTarget } from '../common/shadowWorkspaceService.js';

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
		const threadId = chatThreadService.state.currentThreadId;
		const shadow = threadId ? shadowWorkspaceService.getShadowForThread(threadId) : undefined;
		const workspaceFolder = activeResource ? workspaceContextService.getWorkspaceFolder(activeResource) : undefined;

		const result = resolveShadowCopyTarget({
			activeResource,
			threadId,
			shadow,
			workspaceFolderUri: workspaceFolder?.uri,
			shadowUriFor: (tid, root, real) => shadowWorkspaceService.shadowUriFor(tid, root, real),
		});

		if (!result.ok) {
			const message = result.reason === 'no-active-file'
				? localize2('ainativeShadowCopyNoActiveFile', 'No active file to find a shadow copy for.').value
				: result.reason === 'not-synced'
					? localize2('ainativeShadowCopyNotSynced', 'This file has no shadow copy yet - the agent has not edited it in shadow mode for the current thread.').value
					: localize2('ainativeShadowCopyOutsideWorkspace', 'This file is outside any open workspace folder, so it has no shadow copy to show.').value;
			notificationService.info(message);
			return;
		}

		await editorService.openEditor({
			original: { resource: result.realUri },
			modified: { resource: result.shadowUri },
			label: localize2('ainativeShadowCopyDiffLabel', 'Real ↔ Shadow: {0}', result.realUri.path.split('/').pop() || result.realUri.path).value,
		});
	}
});
