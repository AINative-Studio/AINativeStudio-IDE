/*---------------------------------------------------------------------------------------------
 *  Copyright (c) AINative Studio. All rights reserved.
 *  Licensed under the MIT License.
 *--------------------------------------------------------------------------------------------*/

import { IChannel } from '../../../../../base/parts/ipc/common/ipc.js';
import { Event } from '../../../../../base/common/event.js';
import { IMainProcessService } from '../../../../../platform/ipc/common/mainProcessService.js';
import { AINativeShadowWorkspaceMainService } from '../../electron-main/shadowWorkspaceMainService.js';

/**
 * Test-only wiring for ShadowWorkspaceService/ShadowTypeCheckService's constructors, which now
 * take IMainProcessService (see shadowWorkspaceService.ts's header comment on why: the service
 * must not import os/fs/child_process directly, since it's reachable from the sandboxed
 * renderer's eager load path). Tests run under plain Node (same as the real electron-main
 * process), so they can use the real AINativeShadowWorkspaceMainService implementation directly
 * instead of a hand-rolled fake - the only test-only piece is the IChannel shim that
 * ProxyChannel.toService expects, which just dispatches call(methodName, args) straight to that
 * real implementation's matching method, with no actual IPC involved.
 */
export function createTestMainProcessService(): IMainProcessService {
	const realImpl = new AINativeShadowWorkspaceMainService();
	const channel: IChannel = {
		call<T>(command: string, args?: any): Promise<T> {
			const fn = (realImpl as any)[command];
			if (typeof fn !== 'function') {
				throw new Error(`createTestMainProcessService: no method "${command}" on AINativeShadowWorkspaceMainService`);
			}
			return fn.apply(realImpl, args ?? []);
		},
		listen<T>(): Event<T> {
			throw new Error('createTestMainProcessService: listen() is not used by the shadow-workspace channel');
		},
	};
	return {
		_serviceBrand: undefined,
		getChannel: () => channel as any,
	} as unknown as IMainProcessService;
}
