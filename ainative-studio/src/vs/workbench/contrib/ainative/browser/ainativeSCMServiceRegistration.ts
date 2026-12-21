/*---------------------------------------------------------------------------------------------
 *  Copyright (c) AINative Studio. All rights reserved.
 *  Licensed under the MIT License.
 *--------------------------------------------------------------------------------------------*/

import { registerSingleton, InstantiationType } from '../../../../platform/instantiation/common/extensions.js';
import { ProxyChannel } from '../../../../base/parts/ipc/common/ipc.js';
import { IMainProcessService } from '../../../../platform/ipc/common/mainProcessService.js';
import { IAINativeSCMService } from '../common/ainativeSCMTypes.js';

/**
 * #203: IAINativeSCMService had no browser-tier `registerSingleton` anywhere in the codebase.
 * Every existing consumer (ainativeSCMService.ts's GenerateCommitMessageService, hooksService.ts)
 * reaches it by calling `ProxyChannel.toService(mainProcessService.getChannel('ainative-channel-scm'))`
 * manually inside their own constructor, never through `@IAINativeSCMService` DI injection - so
 * this gap went unnoticed until codeContextIndexService.ts tried to inject it directly, which
 * throws "depends on ainativeSCMService which is NOT registered" and cascades into editCodeService,
 * the AI chat sidebar, and several other contributions failing to load.
 *
 * This class's only job is a thin DI-constructible wrapper that makes `@IAINativeSCMService`
 * injectable, backed by the exact same main-process channel every other consumer already uses -
 * ProxyChannel.toService() returns a plain object implementing the interface, which satisfies
 * `IAINativeSCMService` for any caller regardless of being wrapped in this class.
 */
class AINativeSCMServiceProxy implements IAINativeSCMService {
	readonly _serviceBrand: undefined;
	private readonly _proxy: IAINativeSCMService;

	constructor(@IMainProcessService mainProcessService: IMainProcessService) {
		this._proxy = ProxyChannel.toService<IAINativeSCMService>(mainProcessService.getChannel('ainative-channel-scm'));
	}

	gitStat(path: string): Promise<string> { return this._proxy.gitStat(path); }
	gitSampledDiffs(path: string): Promise<string> { return this._proxy.gitSampledDiffs(path); }
	gitBranch(path: string): Promise<string> { return this._proxy.gitBranch(path); }
	gitLog(path: string): Promise<string> { return this._proxy.gitLog(path); }
	gitRemoteUrl(path: string): Promise<string> { return this._proxy.gitRemoteUrl(path); }
}

registerSingleton(IAINativeSCMService, AINativeSCMServiceProxy, InstantiationType.Delayed);
