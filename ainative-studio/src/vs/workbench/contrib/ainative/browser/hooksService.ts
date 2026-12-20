/*--------------------------------------------------------------------------------------
 *  Copyright 2025 AINative Studio All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE.txt for more information.
 *--------------------------------------------------------------------------------------*/

import { Disposable, DisposableMap } from '../../../../base/common/lifecycle.js'
import { registerSingleton, InstantiationType } from '../../../../platform/instantiation/common/extensions.js'
import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js'
import { ISCMService, ISCMRepository } from '../../scm/common/scm.js'
import { IMainProcessService } from '../../../../platform/ipc/common/mainProcessService.js'
import { ProxyChannel } from '../../../../base/parts/ipc/common/ipc.js'
import { INotificationService, Severity } from '../../../../platform/notification/common/notification.js'
import { IClipboardService } from '../../../../platform/clipboard/common/clipboardService.js'
import { ThrottledDelayer } from '../../../../base/common/async.js'
import { localize2 } from '../../../../nls.js'
import { Action2, registerAction2 } from '../../../../platform/actions/common/actions.js'
import { ServicesAccessor } from '../../../../editor/browser/editorExtensions.js'
import { IAINativeSettingsService } from '../common/ainativeSettingsService.js'
import { IAINativeSCMService } from '../common/ainativeSCMTypes.js'
import { IConvertToLLMMessageService } from './convertToLLMMessageService.js'
import { ILLMMessageService } from '../common/sendLLMMessageService.js'
import { gitCommitMessage_systemMessage, gitCommitMessage_userMessage } from '../common/prompt/prompts.js'
import { CancellationError, isCancellationError } from '../../../../base/common/errors.js'
import { ITextFileService, ITextFileSaveEvent } from '../../../services/textfile/common/textfiles.js'
import { URI } from '../../../../base/common/uri.js'
import { IMarkerService, MarkerSeverity } from '../../../../platform/markers/common/markers.js'
import { LintErrorItem } from '../common/toolsServiceTypes.js'
import { shouldProcessOnSaveHook } from '../common/hooksTypes.js'

/**
 * Hooks: event-driven agent automation (issue #162).
 *
 * First built-in hook (previous slice): "summarize the commit that was just
 * made," triggered by observing SCM resource changes + a HEAD diff (see
 * HOOKS_DESIGN.md §4a for why a true `onDidCommit` event isn't reachable
 * from the workbench side without a new extension-host IPC bridge).
 *
 * Second built-in hook (this slice, HOOKS_DESIGN.md §4b): on-save lint
 * check. `ITextFileService.onDidSave` is a stable, directly-observable
 * workbench-side event (no extension-host hop needed, unlike on-commit).
 * Scoped narrowly for this pass: it surfaces lint/type errors the language
 * service *already computed* for the saved file (the same source
 * `read_lint_errors` reads via `IMarkerService`) rather than invoking the
 * agent loop - a full "ask Cody to fix this" pass through
 * `addUserMessageAndStreamResponse` is a reasonable next slice once this
 * narrower, cheaper check has validated the on-save wiring.
 *
 * Generic hook authoring is out of scope here; see HOOKS_DESIGN.md for the
 * full design and future phases.
 */

const POST_COMMIT_DEBOUNCE_MS = 500
const SAVE_DEBOUNCE_MS = 300
const MAX_LINT_ERRORS_TO_SHOW = 100

export interface IHooksService {
	readonly _serviceBrand: undefined
}

export const IHooksService = createDecorator<IHooksService>('ainativeHooksService')

class HooksService extends Disposable implements IHooksService {
	readonly _serviceBrand: undefined

	private readonly _repoDisposables = this._register(new DisposableMap<string, { dispose(): void }>())
	private readonly _lastSeenHeadOfRepo = new Map<string, string>()
	private readonly _ainativeSCM: IAINativeSCMService
	private readonly _saveDelayersByResource = new Map<string, ThrottledDelayer<void>>()

	constructor(
		@ISCMService private readonly _scmService: ISCMService,
		@IMainProcessService mainProcessService: IMainProcessService,
		@IAINativeSettingsService private readonly _settingsService: IAINativeSettingsService,
		@IConvertToLLMMessageService private readonly _convertToLLMMessageService: IConvertToLLMMessageService,
		@ILLMMessageService private readonly _llmMessageService: ILLMMessageService,
		@INotificationService private readonly _notificationService: INotificationService,
		@IClipboardService private readonly _clipboardService: IClipboardService,
		@ITextFileService private readonly _textFileService: ITextFileService,
		@IMarkerService private readonly _markerService: IMarkerService,
	) {
		super()
		this._ainativeSCM = ProxyChannel.toService<IAINativeSCMService>(mainProcessService.getChannel('ainative-channel-scm'))

		for (const repo of this._scmService.repositories) {
			this._watchRepo(repo)
		}
		this._register(this._scmService.onDidAddRepository(repo => this._watchRepo(repo)))
		this._register(this._textFileService.files.onDidSave(e => this._onFileSaved(e)))
		this._register(this._scmService.onDidRemoveRepository(repo => {
			this._repoDisposables.deleteAndDispose(repo.id)
			this._lastSeenHeadOfRepo.delete(repo.id)
		}))
	}

	private _isGitRepo(repo: ISCMRepository): boolean {
		return (repo.provider as any).contextValue === 'git'
	}

	private _watchRepo(repo: ISCMRepository) {
		if (!this._isGitRepo(repo)) return

		const delayer = new ThrottledDelayer<void>(POST_COMMIT_DEBOUNCE_MS)
		const listener = repo.provider.onDidChangeResources(() => {
			delayer.trigger(() => this._checkForNewCommit(repo)).catch(() => { /* superseded trigger, ignore */ })
		})
		this._repoDisposables.set(repo.id, { dispose: () => { listener.dispose(); delayer.dispose() } })

		// seed the baseline so we don't fire on startup / initial repo discovery
		this._checkForNewCommit(repo, { seedOnly: true })
	}

	private async _checkForNewCommit(repo: ISCMRepository, opts?: { seedOnly?: boolean }) {
		const enabled = this._settingsService.state.globalSettings.enableCommitMessageHook
		if (!opts?.seedOnly && !enabled) return

		const rootUri = (repo.provider as any).rootUri
		if (!rootUri?.fsPath) return

		let log: string
		try {
			log = await this._ainativeSCM.gitLog(rootUri.fsPath)
		} catch {
			return // not a git repo on disk, or git unavailable - nothing to do
		}

		const latestHash = log.split('\n')[0]?.split('|')[0]
		if (!latestHash) return

		const prevHash = this._lastSeenHeadOfRepo.get(repo.id)
		this._lastSeenHeadOfRepo.set(repo.id, latestHash)

		if (opts?.seedOnly || prevHash === undefined) return // first observation - just establish baseline
		if (prevHash === latestHash) return // resources changed but HEAD didn't move - not a commit

		await this._onNewCommitDetected(repo, rootUri.fsPath)
	}

	private async _onNewCommitDetected(repo: ISCMRepository, path: string) {
		try {
			const [stat, sampledDiffs, branch, log] = await Promise.all([
				this._ainativeSCM.gitStat(path),
				this._ainativeSCM.gitSampledDiffs(path),
				this._ainativeSCM.gitBranch(path),
				this._ainativeSCM.gitLog(path),
			])

			const modelSelection = this._settingsService.state.modelSelectionOfFeature['SCM'] ?? null
			const modelSelectionOptions = modelSelection
				? this._settingsService.state.optionsOfModelSelection['SCM'][modelSelection.providerName]?.[modelSelection.modelName]
				: undefined
			const overridesOfModel = this._settingsService.state.overridesOfModel

			// note: stat/diffs reflect the working tree post-commit, which is typically
			// empty right after a clean commit; the log's latest entry carries the
			// actual commit subject, which is what we primarily summarize/surface here.
			const prompt = gitCommitMessage_userMessage(stat, sampledDiffs, branch, log)
			const simpleMessages = [{ role: 'user', content: prompt } as const]
			const { messages, separateSystemMessage } = this._convertToLLMMessageService.prepareLLMSimpleMessages({
				simpleMessages,
				systemMessage: gitCommitMessage_systemMessage,
				modelSelection,
				featureName: 'SCM',
			})

			const summary = await new Promise<string>((resolve, reject) => {
				this._llmMessageService.sendLLMMessage({
					messagesType: 'chatMessages',
					messages,
					separateSystemMessage: separateSystemMessage!,
					chatMode: null,
					modelSelection,
					modelSelectionOptions,
					overridesOfModel,
					onText: () => { },
					onFinalMessage: (params: { fullText: string }) => {
						const match = params.fullText.match(/<output>([\s\S]*?)<\/output>/i)
						resolve(match ? match[1].trim() : params.fullText.trim())
					},
					onError: (error) => reject(error),
					onAbort: () => reject(new CancellationError()),
					logging: { loggingName: 'AINativeHooks - Post-Commit Summary' },
				})
			})

			if (!summary) return

			this._notificationService.notify({
				severity: Severity.Info,
				message: localize2('ainativeHooksCommitSummary', 'Cody: suggested summary for the last commit:\n"{0}"', summary).value,
				actions: {
					primary: [{
						id: 'ainative.hooks.copyCommitSummary',
						label: localize2('ainativeHooksCopySummary', 'Copy').value,
						tooltip: '',
						class: undefined,
						enabled: true,
						run: () => { this._clipboardService.writeText(summary) },
					}],
				},
			})
		} catch (error) {
			if (!isCancellationError(error)) {
				console.error('[ainative hooks] failed to summarize commit', error)
			}
		}
	}

	private _onFileSaved(e: ITextFileSaveEvent): void {
		if (!this._settingsService.state.globalSettings.enableFormatOnSaveHook) return

		const resource = e.model.resource
		if (!shouldProcessOnSaveHook(resource)) return

		const key = resource.toString()
		let delayer = this._saveDelayersByResource.get(key)
		if (!delayer) {
			delayer = new ThrottledDelayer<void>(SAVE_DEBOUNCE_MS)
			this._saveDelayersByResource.set(key, delayer)
		}
		delayer.trigger(() => this._checkLintErrorsAfterSave(resource))
			.catch(() => { /* superseded trigger, ignore */ })
			.finally(() => {
				// Nothing else queued for this resource - drop the delayer so the
				// map doesn't grow unbounded across every file ever saved in the session.
				if (this._saveDelayersByResource.get(key) === delayer && !delayer!.isTriggered()) {
					delayer!.dispose()
					this._saveDelayersByResource.delete(key)
				}
			})
	}

	private async _checkLintErrorsAfterSave(resource: URI): Promise<void> {
		const lintErrors = this._markerService
			.read({ resource })
			.filter(m => m.severity === MarkerSeverity.Error || m.severity === MarkerSeverity.Warning)
			.slice(0, MAX_LINT_ERRORS_TO_SHOW)
			.map((m): LintErrorItem => ({
				code: typeof m.code === 'string' ? m.code : m.code?.value || '',
				message: (m.severity === MarkerSeverity.Error ? '(error) ' : '(warning) ') + m.message,
				startLineNumber: m.startLineNumber,
				endLineNumber: m.endLineNumber,
			}))

		if (!lintErrors.length) return

		const errorCount = lintErrors.filter(l => l.message.startsWith('(error)')).length
		const warningCount = lintErrors.length - errorCount
		const fileName = resource.path.split('/').pop() || resource.path

		this._notificationService.notify({
			severity: errorCount > 0 ? Severity.Warning : Severity.Info,
			message: localize2(
				'ainativeHooksSaveLintSummary',
				'Cody: {0} has {1} lint issue(s) after save ({2} error(s), {3} warning(s)).',
				fileName, lintErrors.length, errorCount, warningCount
			).value,
		})
	}

	override dispose(): void {
		for (const delayer of this._saveDelayersByResource.values()) {
			delayer.dispose()
		}
		this._saveDelayersByResource.clear()
		super.dispose()
	}
}

registerSingleton(IHooksService, HooksService, InstantiationType.Eager)

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'ainative.hooks.toggleCommitMessageHook',
			title: localize2('ainativeToggleCommitMessageHook', 'AINative Studio: Toggle "Summarize Commit" Hook'),
			f1: true,
		})
	}
	async run(accessor: ServicesAccessor): Promise<void> {
		const settingsService = accessor.get(IAINativeSettingsService)
		const notificationService = accessor.get(INotificationService)
		const newVal = !settingsService.state.globalSettings.enableCommitMessageHook
		await settingsService.setGlobalSetting('enableCommitMessageHook', newVal)
		notificationService.info(newVal
			? localize2('ainativeHookEnabled', 'Commit-summary hook enabled: a suggested one-line summary will be shown after each commit.').value
			: localize2('ainativeHookDisabled', 'Commit-summary hook disabled.').value)
	}
})

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'ainative.hooks.toggleFormatOnSaveHook',
			title: localize2('ainativeToggleFormatOnSaveHook', 'AINative Studio: Toggle "Lint Check on Save" Hook'),
			f1: true,
		})
	}
	async run(accessor: ServicesAccessor): Promise<void> {
		const settingsService = accessor.get(IAINativeSettingsService)
		const notificationService = accessor.get(INotificationService)
		const newVal = !settingsService.state.globalSettings.enableFormatOnSaveHook
		await settingsService.setGlobalSetting('enableFormatOnSaveHook', newVal)
		notificationService.info(newVal
			? localize2('ainativeSaveHookEnabled', 'Lint-check-on-save hook enabled: saved files will be checked for lint/type errors.').value
			: localize2('ainativeSaveHookDisabled', 'Lint-check-on-save hook disabled.').value)
	}
})
