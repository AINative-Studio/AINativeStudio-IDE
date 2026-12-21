/*---------------------------------------------------------------------------------------------
 *  Copyright (c) AINative Studio. All rights reserved.
 *  Licensed under the MIT License.
 *--------------------------------------------------------------------------------------------*/

import { Event } from '../../../../../base/common/event.js';
import { CancellationToken } from '../../../../../base/common/cancellation.js';
import { DisposableStore } from '../../../../../base/common/lifecycle.js';
import { IChannel, ProxyChannel } from '../../../../../base/parts/ipc/common/ipc.js';
import { IMainProcessService } from '../../../../../platform/ipc/common/mainProcessService.js';
import { ShadowNodeOpsMainService } from '../../electron-main/shadowNodeOpsMainService.js';

/**
 * #201: ShadowWorkspaceService/ShadowTypeCheckService reach IShadowNodeOpsService (the real
 * fs.symlink/execFile calls, which only exist in the main process) via IMainProcessService +
 * ProxyChannel, the same pattern ainativeSCMService.ts already uses. A unit test running under
 * plain Node (test-node, not a real Electron IPC transport) has no real main-process server to
 * connect to, so this bridges the client (IChannel) and server (IServerChannel) halves of that
 * same pattern directly in-process, backed by a REAL ShadowNodeOpsMainService instance - so tests
 * exercise the actual symlink/execFile logic, not a mock standing in for it.
 */
export function createTestMainProcessService(disposables: DisposableStore): IMainProcessService {
	const realService = new ShadowNodeOpsMainService();
	const serverChannel = ProxyChannel.fromService(realService, disposables);

	const clientChannel: IChannel = {
		call<T>(command: string, arg?: any, cancellationToken?: CancellationToken): Promise<T> {
			return serverChannel.call(undefined, command, arg, cancellationToken) as Promise<T>;
		},
		listen<T>(event: string, arg?: any): Event<T> {
			return serverChannel.listen(undefined, event, arg) as Event<T>;
		},
	};

	return {
		_serviceBrand: undefined,
		getChannel: (_channelName: string) => clientChannel,
		registerChannel: () => { },
	};
}
